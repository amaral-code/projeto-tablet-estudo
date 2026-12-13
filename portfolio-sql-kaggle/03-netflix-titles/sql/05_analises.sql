/* =============================================================================
   05 · ANÁLISES — catálogo Netflix
   -----------------------------------------------------------------------------
   P1 Catálogo por ano (pivot filmes x séries + acumulado)
   P2 Defasagem lançamento -> entrada na Netflix, por década
   P3 Países: participação e crescimento entre períodos
   P4 Gêneros que andam juntos (co-ocorrência + índice de Jaccard)
   P5 Duplas ator-diretor mais recorrentes
   P6 Graus de separação entre atores (CTE RECURSIVA, estilo "Kevin Bacon")
   P7 Distribuição de duração (histograma com width_bucket + percentis)
   P8 Perfil etário do catálogo por país
   P9 Busca full-text (ts_rank) e busca aproximada de título (pg_trgm)
   P10 Gênero "assinatura" de cada país (DISTINCT ON + índice de especialização)
   ============================================================================= */

\pset footer off

\echo '\n=== P1. Títulos adicionados por ano: filmes x séries, % séries e acumulado ==='
SELECT extract(year FROM data_adicao)::int                         AS ano,
       count(*) FILTER (WHERE tipo = 'Movie')                       AS filmes,
       count(*) FILTER (WHERE tipo = 'TV Show')                     AS series,
       round(100.0 * count(*) FILTER (WHERE tipo = 'TV Show') / count(*), 1) AS pct_series,
       sum(count(*)) OVER (ORDER BY extract(year FROM data_adicao)::int) AS catalogo_acumulado
FROM netflix.titulo
WHERE data_adicao IS NOT NULL
GROUP BY 1
ORDER BY 1;


\echo '\n=== P2. Quanto tempo um título leva para chegar à Netflix (por década de lançamento) ==='
SELECT (ano_lancamento / 10 * 10)::text || 's'                                     AS decada,
       count(*)                                                                    AS titulos,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY extract(year FROM data_adicao) - ano_lancamento) AS mediana_anos,
       round(100.0 * avg((extract(year FROM data_adicao) - ano_lancamento <= 1)::int), 1) AS pct_estreia_em_ate_1_ano,
       round(100.0 * count(*) FILTER (WHERE tipo = 'TV Show') / count(*), 1)       AS pct_series
FROM netflix.titulo
WHERE data_adicao IS NOT NULL AND ano_lancamento IS NOT NULL
GROUP BY ano_lancamento / 10
ORDER BY ano_lancamento / 10;


\echo '\n=== P3. Países: participação e crescimento (2016-18 x 2019-21, janelas de 3 anos) ==='
-- Janelas do MESMO tamanho; comparar "até 2018" com "2019+" distorce o crescimento.
WITH base AS (
    SELECT p.nome AS pais, extract(year FROM t.data_adicao) AS ano
    FROM netflix.titulo_pais tp
    JOIN netflix.pais   p USING (pais_id)
    JOIN netflix.titulo t USING (show_id)
    WHERE t.data_adicao IS NOT NULL
)
SELECT pais,
       count(*)                                                AS titulos,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1)      AS pct_catalogo,
       count(*) FILTER (WHERE ano BETWEEN 2016 AND 2018)       AS t_2016_18,
       count(*) FILTER (WHERE ano BETWEEN 2019 AND 2021)       AS t_2019_21,
       round(100.0 * (count(*) FILTER (WHERE ano BETWEEN 2019 AND 2021)::numeric
                    / nullif(count(*) FILTER (WHERE ano BETWEEN 2016 AND 2018), 0) - 1), 1) AS crescimento_pct,
       rank() OVER (ORDER BY count(*) DESC)                    AS posicao
FROM base
GROUP BY pais
ORDER BY titulos DESC
LIMIT 10;


\echo '\n=== P4. Gêneros que andam juntos (co-ocorrência e Jaccard) ==='
-- Jaccard(A,B) = |A ∩ B| / |A ∪ B| -> normaliza pelo tamanho dos gêneros
WITH tam AS (SELECT genero_id, count(*) AS n FROM netflix.titulo_genero GROUP BY genero_id),
pares AS (
    SELECT a.genero_id AS ga, b.genero_id AS gb, count(*) AS juntos
    FROM netflix.titulo_genero a
    JOIN netflix.titulo_genero b ON a.show_id = b.show_id AND a.genero_id < b.genero_id
    GROUP BY 1, 2
)
SELECT g1.nome AS genero_a, g2.nome AS genero_b, p.juntos,
       round(p.juntos::numeric / (ta.n + tb.n - p.juntos), 3) AS jaccard
FROM pares p
JOIN tam ta ON ta.genero_id = p.ga
JOIN tam tb ON tb.genero_id = p.gb
JOIN netflix.genero g1 ON g1.genero_id = p.ga
JOIN netflix.genero g2 ON g2.genero_id = p.gb
WHERE p.juntos >= 10
ORDER BY jaccard DESC
LIMIT 10;


\echo '\n=== P5. Duplas ator-diretor que mais repetem parceria ==='
SELECT d.nome AS diretor, a.nome AS ator, count(*) AS titulos_juntos,
       string_agg(t.titulo, ' | ' ORDER BY t.ano_lancamento) AS titulos
FROM netflix.titulo_pessoa td
JOIN netflix.titulo_pessoa ta ON ta.show_id = td.show_id AND ta.papel = 'ator'
JOIN netflix.pessoa d ON d.pessoa_id = td.pessoa_id
JOIN netflix.pessoa a ON a.pessoa_id = ta.pessoa_id
JOIN netflix.titulo t ON t.show_id = td.show_id
WHERE td.papel = 'diretor'
  AND td.pessoa_id <> ta.pessoa_id          -- quem dirige e atua no mesmo título não conta
GROUP BY d.nome, a.nome
HAVING count(*) >= 3
ORDER BY titulos_juntos DESC, diretor, ator
LIMIT 10;


\echo '\n=== P6. Graus de separação a partir do ator mais frequente (CTE recursiva / BFS) ==='
-- Grafo: dois atores são vizinhos se atuaram no mesmo título.
-- BFS de verdade em SQL: cada iteração da recursão é UM NÍVEL inteiro
-- (a fronteira vira um array) e um array de "visitados" impede revisitar nós.
-- Isso evita a explosão combinatória da recursão ingênua (que enumera todos os
-- CAMINHOS) e escala para o grafo real (~36 mil atores).
-- NOT IN (SELECT unnest(...)) vira hashed subplan -> anti-join barato.
WITH RECURSIVE
arestas AS MATERIALIZED (
    SELECT DISTINCT a.pessoa_id AS de, b.pessoa_id AS para
    FROM netflix.titulo_pessoa a
    JOIN netflix.titulo_pessoa b ON a.show_id = b.show_id AND a.pessoa_id <> b.pessoa_id
    WHERE a.papel = 'ator' AND b.papel = 'ator'
),
origem AS (
    SELECT pessoa_id FROM netflix.titulo_pessoa WHERE papel = 'ator'
    GROUP BY pessoa_id ORDER BY count(*) DESC, pessoa_id LIMIT 1
),
bfs (grau, fronteira, visitados) AS (
    SELECT 0, ARRAY[pessoa_id], ARRAY[pessoa_id] FROM origem
    UNION ALL
    SELECT b.grau + 1, n.novos, b.visitados || n.novos
    FROM bfs b
    CROSS JOIN LATERAL (
        SELECT array_agg(DISTINCT e.para) AS novos
        FROM arestas e
        WHERE e.de IN (SELECT unnest(b.fronteira))
          AND e.para NOT IN (SELECT unnest(b.visitados))
    ) n
    WHERE n.novos IS NOT NULL AND b.grau < 6
)
SELECT (SELECT p.nome FROM netflix.pessoa p JOIN origem o USING (pessoa_id)) AS origem,
       grau,
       cardinality(fronteira) AS atores_neste_grau,
       round(100.0 * cardinality(visitados)
             / (SELECT count(DISTINCT pessoa_id) FROM netflix.titulo_pessoa WHERE papel = 'ator'), 1) AS pct_alcancado_acumulado
FROM bfs
ORDER BY grau;


\echo '\n=== P7. Duração dos filmes: histograma (faixas de 30 min) e percentis ==='
WITH f AS (SELECT duracao_min FROM netflix.titulo WHERE tipo = 'Movie' AND duracao_min IS NOT NULL),
p AS (
    SELECT percentile_cont(ARRAY[0.1, 0.5, 0.9]) WITHIN GROUP (ORDER BY duracao_min)::numeric[] AS pcts FROM f
)
SELECT CASE WHEN b = 0 THEN '< 60' WHEN b = 6 THEN '240+'
            ELSE (60 + (b - 1) * 30)::text || '-' || (60 + b * 30 - 1)::text END AS faixa_min,
       count(*)                                              AS filmes,
       repeat('█', (50.0 * count(*) / max(count(*)) OVER ())::int) AS histograma,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1)    AS pct,
       (SELECT format('p10=%s p50=%s p90=%s', round(pcts[1]), round(pcts[2]), round(pcts[3])) FROM p) AS percentis
FROM (SELECT width_bucket(duracao_min, 60, 240, 6) AS b FROM f) x
GROUP BY b
ORDER BY b;


\echo '\n=== P8. Perfil etário do catálogo nos 8 maiores países (pivot %) ==='
WITH top AS (
    SELECT pais_id FROM netflix.titulo_pais GROUP BY pais_id ORDER BY count(*) DESC LIMIT 8
)
SELECT p.nome AS pais,
       count(*) AS titulos,
       round(100.0 * count(*) FILTER (WHERE r.faixa_etaria = 'Infantil')    / count(*), 1) AS infantil,
       round(100.0 * count(*) FILTER (WHERE r.faixa_etaria = 'Livre')       / count(*), 1) AS livre,
       round(100.0 * count(*) FILTER (WHERE r.faixa_etaria = 'Adolescente') / count(*), 1) AS adolescente,
       round(100.0 * count(*) FILTER (WHERE r.faixa_etaria = 'Adulto')      / count(*), 1) AS adulto
FROM netflix.titulo_pais tp
JOIN top USING (pais_id)
JOIN netflix.pais   p USING (pais_id)
JOIN netflix.titulo t USING (show_id)
JOIN netflix.rating r USING (rating)
GROUP BY p.nome
ORDER BY adulto DESC;


\echo '\n=== P9a. Busca full-text: "detective" E ("murder" OU "heist"), ranqueada ==='
SELECT show_id, titulo, tipo,
       round(ts_rank(busca, q)::numeric, 4) AS relevancia,
       ts_headline('english', descricao, q, 'StartSel=[, StopSel=]') AS trecho
FROM netflix.titulo,
     to_tsquery('english', 'detective & (murder | heist)') AS q
WHERE busca @@ q
ORDER BY relevancia DESC, show_id
LIMIT 5;

\echo '\n=== P9b. Busca tolerante a erro de digitação (pg_trgm): "midnite kingdon" ==='
SELECT titulo, round(similarity(lower(titulo), 'midnite kingdon')::numeric, 3) AS similaridade
FROM netflix.titulo
WHERE lower(titulo) % 'midnite kingdon'           -- usa o índice GIN trigram
ORDER BY similaridade DESC, titulo
LIMIT 5;


\echo '\n=== P10. Gênero "assinatura" de cada país (mais super-representado que a média global) ==='
-- índice de especialização = % do gênero no país / % do gênero no catálogo todo
WITH pg AS (
    SELECT tp.pais_id, tg.genero_id, count(*) AS n
    FROM netflix.titulo_pais tp
    JOIN netflix.titulo_genero tg USING (show_id)
    GROUP BY 1, 2
),
calc AS (
    SELECT pais_id, genero_id, n,
           n::numeric / sum(n) OVER (PARTITION BY pais_id)                      AS share_pais,
           sum(n) OVER (PARTITION BY genero_id)::numeric / sum(n) OVER ()       AS share_global,
           sum(n) OVER (PARTITION BY pais_id)                                   AS total_pais
    FROM pg
)
SELECT DISTINCT ON (p.nome)
       p.nome AS pais, g.nome AS genero_assinatura, c.n AS titulos,
       round(100 * c.share_pais, 1) AS pct_no_pais,
       round(c.share_pais / c.share_global, 2) AS indice_especializacao
FROM calc c
JOIN netflix.pais   p USING (pais_id)
JOIN netflix.genero g USING (genero_id)
WHERE c.total_pais >= 50 AND c.n >= 10
ORDER BY p.nome, c.share_pais / c.share_global DESC;
