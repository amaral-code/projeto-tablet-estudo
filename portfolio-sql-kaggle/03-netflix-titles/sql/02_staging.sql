/* =============================================================================
   02 · STAGING — manipulação de strings e normalização (1FN)
   -----------------------------------------------------------------------------
   Técnicas: string_to_table + WITH ORDINALITY (explode lista mantendo a ordem),
   regexp_match com grupos de captura, to_date com máscara por extenso,
   correção de colunas trocadas, padronização com initcap/btrim/regexp_replace.
   ============================================================================= */

DROP SCHEMA IF EXISTS netflix_stg CASCADE;
CREATE SCHEMA netflix_stg;

-- Texto -> NULL quando vazio, sem espaços duplicados nas pontas/no meio
CREATE FUNCTION netflix_stg.limpa(p text)
RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
RETURN nullif(regexp_replace(btrim(p), '\s+', ' ', 'g'), '');

-- -----------------------------------------------------------------------------
-- Títulos (1 linha por show_id)
-- -----------------------------------------------------------------------------
CREATE TABLE netflix_stg.titulos AS
WITH base AS (
    SELECT netflix_stg.limpa(show_id)      AS show_id,
           netflix_stg.limpa(type)         AS tipo,
           netflix_stg.limpa(title)        AS titulo,
           netflix_stg.limpa(date_added)   AS date_added,
           netflix_stg.limpa(release_year) AS release_year,
           netflix_stg.limpa(description)  AS descricao,
           -- Bug conhecido do dataset: em 3 filmes a duração ("74 min") está em
           -- rating e duration está vazia. Detecta pelo padrão e destroca.
           CASE WHEN netflix_stg.limpa(rating) ~ '^\d+ min$' THEN NULL
                ELSE upper(netflix_stg.limpa(rating)) END                     AS rating,
           CASE WHEN netflix_stg.limpa(rating) ~ '^\d+ min$' THEN netflix_stg.limpa(rating)
                ELSE netflix_stg.limpa(duration) END                          AS duracao_txt,
           netflix_stg.limpa(rating) ~ '^\d+ min$'                            AS corrigido_rating
    FROM netflix_raw.titles
)
SELECT show_id,
       tipo,
       titulo,
       -- "September 25, 2021" / " August 4, 2017" -> date (FM ignora preenchimento)
       CASE WHEN date_added ~ '^[A-Za-z]+ \d{1,2}, \d{4}$'
            THEN to_date(date_added, 'FMMonth FMDD, YYYY') END                AS data_adicao,
       CASE WHEN release_year ~ '^\d{4}$' THEN release_year::smallint END     AS ano_lancamento,
       coalesce(rating, 'NAO CLASSIFICADO')                                   AS rating,
       -- "90 min" -> 90 minutos ; "3 Seasons" / "1 Season" -> 3 / 1 temporadas
       (regexp_match(duracao_txt, '^(\d+) min$'))[1]::int                     AS duracao_min,
       (regexp_match(duracao_txt, '^(\d+) Seasons?$'))[1]::int                AS temporadas,
       descricao,
       corrigido_rating
FROM base
WHERE show_id IS NOT NULL;

ALTER TABLE netflix_stg.titulos ADD PRIMARY KEY (show_id);

-- -----------------------------------------------------------------------------
-- Explosão das listas em tabelas-ponte (1FN)
-- WITH ORDINALITY preserva a posição: no elenco, posição 1 = protagonista.
-- -----------------------------------------------------------------------------
CREATE TABLE netflix_stg.titulo_lista AS
SELECT netflix_stg.limpa(r.show_id) AS show_id, l.papel, x.posicao::smallint AS posicao,
       netflix_stg.limpa(x.valor)   AS valor
FROM netflix_raw.titles r
CROSS JOIN LATERAL (VALUES ('ator',    r."cast"),
                           ('diretor', r.director),
                           ('pais',    r.country),
                           ('genero',  r.listed_in)) AS l(papel, lista)
CROSS JOIN LATERAL string_to_table(l.lista, ',') WITH ORDINALITY AS x(valor, posicao)
WHERE netflix_stg.limpa(x.valor) IS NOT NULL;   -- descarta vazio de vírgula sobrando ("Brazil,")

\echo '--- Correções aplicadas ---'
SELECT 'rating continha a duração (destrocado)' AS correcao, count(*) FROM netflix_stg.titulos WHERE corrigido_rating
UNION ALL
SELECT 'date_added com espaço/sem data',
       count(*) FILTER (WHERE r.date_added <> btrim(r.date_added) OR nullif(btrim(r.date_added), '') IS NULL)
FROM netflix_raw.titles r
UNION ALL
SELECT 'itens vazios removidos das listas (vírgula sobrando)',
       (SELECT count(*) FROM netflix_raw.titles WHERE country ~ ',\s*$' OR "cast" ~ ',\s*$');

\echo '--- Itens extraídos das listas ---'
SELECT papel, count(*) AS vinculos, count(DISTINCT valor) AS distintos
FROM netflix_stg.titulo_lista GROUP BY papel ORDER BY papel;
