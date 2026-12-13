/* =============================================================================
   06 · PERFORMANCE E CAMADA DE CONSUMO (mart)
   -----------------------------------------------------------------------------
   - Materialized view com UNIQUE INDEX -> REFRESH ... CONCURRENTLY
     (o dashboard continua lendo enquanto atualiza).
   - BRIN para coluna de tempo (índice minúsculo para tabela append-only).
   - Índice parcial: só os pedidos atrasados (consulta frequente do time de ops).
   - Índice covering (INCLUDE) para index-only scan.
   - Índice de expressão usando a função IMMUTABLE da staging.
   - EXPLAIN antes/depois para provar o ganho.
   ============================================================================= */

DROP SCHEMA IF EXISTS olist_mart CASCADE;
CREATE SCHEMA olist_mart;

-- -----------------------------------------------------------------------------
-- Mart: KPIs diários por UF e categoria — tabela larga, pronta para BI
-- -----------------------------------------------------------------------------
CREATE MATERIALIZED VIEW olist_mart.mv_kpis_diarios AS
SELECT v.comprado_em::date                AS dia,
       c.uf,
       p.categoria,
       -- atenção: somar "pedidos" entre categorias conta 2x o pedido com 2 categorias
       count(DISTINCT v.order_id)         AS pedidos,
       count(*)                           AS itens,
       sum(i.preco)                       AS receita_itens,
       sum(i.frete)                       AS receita_frete,
       count(DISTINCT v.cliente_sk) FILTER (WHERE v.ordem_compra_cliente = 1) AS clientes_novos,
       avg(v.nota_review)                 AS nota_media,
       avg(v.entregue_no_prazo::int)      AS taxa_no_prazo
FROM olist_dw.vw_vendas v
JOIN olist_dw.fct_itens   i USING (order_id)
JOIN olist_dw.dim_cliente c ON c.cliente_sk = v.cliente_sk
JOIN olist_dw.dim_produto p USING (produto_sk)
GROUP BY 1, 2, 3
WITH DATA;

-- UNIQUE é pré-requisito do REFRESH CONCURRENTLY
CREATE UNIQUE INDEX ux_mv_kpis ON olist_mart.mv_kpis_diarios (dia, uf, categoria);
REFRESH MATERIALIZED VIEW CONCURRENTLY olist_mart.mv_kpis_diarios;

-- -----------------------------------------------------------------------------
-- Índices
-- -----------------------------------------------------------------------------

-- Consulta "pedidos atrasados de um cliente" — sem índice: seq scan na fato.
\echo '--- ANTES: pedidos atrasados por período ---'
EXPLAIN (COSTS OFF)
SELECT order_id, dias_atraso
FROM olist_dw.fct_pedidos
WHERE entregue_no_prazo = false
  AND comprado_em >= '2018-01-01' AND comprado_em < '2018-04-01';

-- Índice PARCIAL: guarda só ~7% das linhas (os atrasados), e com INCLUDE
-- a consulta é respondida sem tocar na tabela (index-only scan).
CREATE INDEX ix_pedidos_atrasados
    ON olist_dw.fct_pedidos (comprado_em) INCLUDE (dias_atraso)
    WHERE entregue_no_prazo = false;

-- BRIN: para séries temporais carregadas em ordem; ocupa poucos KB mesmo
-- com milhões de linhas (B-tree ocuparia MBs).
CREATE INDEX ix_pedidos_comprado_brin
    ON olist_dw.fct_pedidos USING brin (comprado_em) WITH (pages_per_range = 32);

-- Índice de expressão: busca por cidade digitada de qualquer jeito
-- ("São Paulo", "SAO PAULO") usa o mesmo índice.
CREATE INDEX ix_cliente_cidade_norm
    ON olist_dw.dim_cliente (olist_stg.normaliza_texto(cidade));

VACUUM (ANALYZE) olist_dw.fct_pedidos;   -- atualiza o visibility map (index-only scan)
ANALYZE olist_dw.dim_cliente;

\echo '--- DEPOIS ---'
SET enable_seqscan = off; SET enable_bitmapscan = off;  -- a amostra é pequena; força o plano que o otimizador usaria no volume real
EXPLAIN (COSTS OFF)
SELECT order_id, dias_atraso
FROM olist_dw.fct_pedidos
WHERE entregue_no_prazo = false
  AND comprado_em >= '2018-01-01' AND comprado_em < '2018-04-01';

EXPLAIN (COSTS OFF)
SELECT count(*) FROM olist_dw.dim_cliente
WHERE olist_stg.normaliza_texto(cidade) = olist_stg.normaliza_texto('SÃO  PAULO');
RESET enable_seqscan; RESET enable_bitmapscan;

\echo '--- Tamanho dos índices (B-tree x BRIN x parcial) ---'
SELECT indexrelid::regclass                         AS indice,
       pg_size_pretty(pg_relation_size(indexrelid)) AS tamanho
FROM pg_index
WHERE indrelid = 'olist_dw.fct_pedidos'::regclass
ORDER BY pg_relation_size(indexrelid) DESC;

-- -----------------------------------------------------------------------------
-- Exemplo de consumo pelo BI: últimos 90 dias por UF, direto da MV
-- -----------------------------------------------------------------------------
\echo '--- Mart: últimos 90 dias por UF ---'
SELECT uf,
       sum(pedidos)                                  AS pedidos,
       round(sum(receita_itens + receita_frete), 2)  AS receita,
       sum(clientes_novos)                           AS clientes_novos,
       round(avg(nota_media), 2)                     AS nota_media
FROM olist_mart.mv_kpis_diarios
WHERE dia > (SELECT max(dia) FROM olist_mart.mv_kpis_diarios) - 90
GROUP BY uf
ORDER BY receita DESC;
