/* =============================================================================
   03 · MODELO RELACIONAL (3FN) + BUSCA
   -----------------------------------------------------------------------------
     titulo ──< titulo_pessoa >── pessoa
        │ ──< titulo_pais   >── pais
        │ ──< titulo_genero >── genero
        └── rating ── faixa_etaria (tabela de domínio)

   - Uma pessoa que atua E dirige é a MESMA linha em pessoa (papel na ponte).
   - Busca textual: tsvector gerado (GENERATED ... STORED) + índice GIN.
   - Busca aproximada de título (erro de digitação): pg_trgm + índice GIN.
   ============================================================================= */

DROP SCHEMA IF EXISTS netflix CASCADE;
CREATE SCHEMA netflix;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Tabela de domínio: rating -> faixa etária (regra de negócio versionável)
CREATE TABLE netflix.rating (
    rating        text PRIMARY KEY,
    faixa_etaria  text NOT NULL CHECK (faixa_etaria IN ('Infantil', 'Livre', 'Adolescente', 'Adulto', 'Não classificado')),
    idade_minima  smallint
);
INSERT INTO netflix.rating VALUES
    ('TV-Y', 'Infantil', 0), ('TV-Y7', 'Infantil', 7), ('TV-Y7-FV', 'Infantil', 7),
    ('G', 'Livre', 0), ('TV-G', 'Livre', 0), ('PG', 'Livre', 0), ('TV-PG', 'Livre', 0),
    ('PG-13', 'Adolescente', 13), ('TV-14', 'Adolescente', 14),
    ('R', 'Adulto', 17), ('TV-MA', 'Adulto', 17), ('NC-17', 'Adulto', 17),
    ('NR', 'Não classificado', NULL), ('UR', 'Não classificado', NULL),
    ('NAO CLASSIFICADO', 'Não classificado', NULL);

-- Qualquer rating novo que não esteja no domínio entra como "Não classificado"
INSERT INTO netflix.rating
SELECT DISTINCT rating, 'Não classificado', NULL::smallint
FROM netflix_stg.titulos
ON CONFLICT (rating) DO NOTHING;

CREATE TABLE netflix.titulo (
    show_id         text     PRIMARY KEY,
    tipo            text     NOT NULL CHECK (tipo IN ('Movie', 'TV Show')),
    titulo          text     NOT NULL,
    data_adicao     date,
    ano_lancamento  smallint CHECK (ano_lancamento BETWEEN 1900 AND 2100),
    rating          text     NOT NULL REFERENCES netflix.rating,
    duracao_min     integer  CHECK (duracao_min > 0),
    temporadas      integer  CHECK (temporadas > 0),
    descricao       text,
    -- filme tem minutos, série tem temporadas (nunca os dois)
    CHECK (NOT (duracao_min IS NOT NULL AND temporadas IS NOT NULL)),
    busca tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(titulo, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(descricao, '')), 'B')
    ) STORED
);

INSERT INTO netflix.titulo (show_id, tipo, titulo, data_adicao, ano_lancamento, rating,
                            duracao_min, temporadas, descricao)
SELECT show_id, tipo, titulo, data_adicao, ano_lancamento, rating, duracao_min, temporadas, descricao
FROM netflix_stg.titulos;

CREATE INDEX ix_titulo_busca ON netflix.titulo USING gin (busca);
CREATE INDEX ix_titulo_trgm  ON netflix.titulo USING gin (lower(titulo) gin_trgm_ops);

-- Dimensões de lista (surrogate key + nome único)
CREATE TABLE netflix.pessoa (pessoa_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nome text NOT NULL UNIQUE);
CREATE TABLE netflix.pais   (pais_id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nome text NOT NULL UNIQUE);
CREATE TABLE netflix.genero (genero_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nome text NOT NULL UNIQUE);

INSERT INTO netflix.pessoa (nome) SELECT DISTINCT valor FROM netflix_stg.titulo_lista WHERE papel IN ('ator', 'diretor') ORDER BY 1;
INSERT INTO netflix.pais   (nome) SELECT DISTINCT valor FROM netflix_stg.titulo_lista WHERE papel = 'pais'   ORDER BY 1;
INSERT INTO netflix.genero (nome) SELECT DISTINCT valor FROM netflix_stg.titulo_lista WHERE papel = 'genero' ORDER BY 1;

CREATE TABLE netflix.titulo_pessoa (
    show_id    text     NOT NULL REFERENCES netflix.titulo ON DELETE CASCADE,
    pessoa_id  integer  NOT NULL REFERENCES netflix.pessoa,
    papel      text     NOT NULL CHECK (papel IN ('ator', 'diretor')),
    posicao    smallint NOT NULL,
    PRIMARY KEY (show_id, papel, pessoa_id)
);
CREATE TABLE netflix.titulo_pais (
    show_id   text     NOT NULL REFERENCES netflix.titulo ON DELETE CASCADE,
    pais_id   integer  NOT NULL REFERENCES netflix.pais,
    principal boolean  NOT NULL,     -- 1º país da lista = país de produção principal
    PRIMARY KEY (show_id, pais_id)
);
CREATE TABLE netflix.titulo_genero (
    show_id    text    NOT NULL REFERENCES netflix.titulo ON DELETE CASCADE,
    genero_id  integer NOT NULL REFERENCES netflix.genero,
    PRIMARY KEY (show_id, genero_id)
);

-- GROUP BY: o arquivo real repete o mesmo nome dentro da mesma lista
INSERT INTO netflix.titulo_pessoa
SELECT l.show_id, p.pessoa_id, l.papel, min(l.posicao)
FROM netflix_stg.titulo_lista l JOIN netflix.pessoa p ON p.nome = l.valor
WHERE l.papel IN ('ator', 'diretor')
GROUP BY 1, 2, 3;

INSERT INTO netflix.titulo_pais
SELECT l.show_id, p.pais_id, min(l.posicao) = 1
FROM netflix_stg.titulo_lista l JOIN netflix.pais p ON p.nome = l.valor
WHERE l.papel = 'pais'
GROUP BY 1, 2;

INSERT INTO netflix.titulo_genero
SELECT DISTINCT l.show_id, g.genero_id
FROM netflix_stg.titulo_lista l JOIN netflix.genero g ON g.nome = l.valor
WHERE l.papel = 'genero';

CREATE INDEX ON netflix.titulo_pessoa (pessoa_id);
CREATE INDEX ON netflix.titulo_pais   (pais_id);
CREATE INDEX ON netflix.titulo_genero (genero_id);
ANALYZE netflix.titulo, netflix.pessoa, netflix.titulo_pessoa, netflix.titulo_pais, netflix.titulo_genero;

-- View "desnormalizada de volta" para quem consome em planilha/BI
CREATE VIEW netflix.vw_catalogo AS
SELECT t.show_id, t.tipo, t.titulo, t.ano_lancamento, t.data_adicao, t.rating, r.faixa_etaria,
       t.duracao_min, t.temporadas,
       (SELECT string_agg(p.nome, ', ' ORDER BY tp.posicao) FROM netflix.titulo_pessoa tp
          JOIN netflix.pessoa p USING (pessoa_id) WHERE tp.show_id = t.show_id AND tp.papel = 'diretor') AS diretores,
       (SELECT string_agg(p.nome, ', ' ORDER BY tp.posicao) FROM netflix.titulo_pessoa tp
          JOIN netflix.pessoa p USING (pessoa_id) WHERE tp.show_id = t.show_id AND tp.papel = 'ator')    AS elenco,
       (SELECT string_agg(pa.nome, ', ' ORDER BY NOT tpa.principal, pa.nome) FROM netflix.titulo_pais tpa
          JOIN netflix.pais pa USING (pais_id) WHERE tpa.show_id = t.show_id)                              AS paises,
       (SELECT string_agg(g.nome, ', ' ORDER BY g.nome) FROM netflix.titulo_genero tg
          JOIN netflix.genero g USING (genero_id) WHERE tg.show_id = t.show_id)                            AS generos
FROM netflix.titulo t
JOIN netflix.rating r USING (rating);

\echo '--- Modelo carregado ---'
SELECT 'titulo' AS tabela, count(*) FROM netflix.titulo
UNION ALL SELECT 'pessoa', count(*) FROM netflix.pessoa
UNION ALL SELECT 'pais', count(*) FROM netflix.pais
UNION ALL SELECT 'genero', count(*) FROM netflix.genero
UNION ALL SELECT 'titulo_pessoa', count(*) FROM netflix.titulo_pessoa
UNION ALL SELECT 'titulo_pais', count(*) FROM netflix.titulo_pais
UNION ALL SELECT 'titulo_genero', count(*) FROM netflix.titulo_genero;
