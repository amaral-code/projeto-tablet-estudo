/* =============================================================================
   05 · ANÁLISES DE NEGÓCIO — Online Retail II
   -----------------------------------------------------------------------------
   P1 Receita bruta x devoluções x líquida       P6 Sequência de meses ativos (gaps & islands)
   P2 Curva ABC de produtos                      P7 Países com ROLLUP
   P3 Market basket (suporte, confiança, lift)   P8 Produtos campeões de devolução
   P4 Curva de LTV por coorte                    P9 Ticket por versão do produto (SCD2)
   P5 Churn com limiar personalizado por cliente
   ============================================================================= */

\pset footer off

\echo '\n=== P1. Receita mensal: bruta, devoluções, líquida e taxa de devolução ==='
SELECT to_char(date_trunc('month', data_fatura), 'YYYY-MM')               AS mes,
       count(DISTINCT invoice) FILTER (WHERE tipo_linha = 'venda')         AS faturas,
       round(sum(valor) FILTER (WHERE tipo_linha = 'venda'), 2)            AS receita_bruta,
       round(-sum(valor) FILTER (WHERE tipo_linha = 'cancelamento'), 2)    AS devolucoes,
       round(sum(valor), 2)                                                AS receita_liquida,
       round(100.0 * -sum(valor) FILTER (WHERE tipo_linha = 'cancelamento')
                   / nullif(sum(valor) FILTER (WHERE tipo_linha = 'venda'), 0), 2) AS taxa_devolucao_pct,
       round(100.0 * sum(valor) FILTER (WHERE tipo_linha = 'venda' AND cliente_id IS NULL)
                   / nullif(sum(valor) FILTER (WHERE tipo_linha = 'venda'), 0), 1) AS pct_receita_anonima
FROM retail_dw.vw_vendas_validas
GROUP BY 1
ORDER BY 1;


\echo '\n=== P2. Curva ABC: A = 80% da receita, B = próximos 15%, C = 5% finais ==='
WITH receita AS (
    SELECT stock_code, sum(valor) AS receita
    FROM retail_dw.vw_vendas_validas
    GROUP BY stock_code
    HAVING sum(valor) > 0
),
acum AS (
    SELECT *,
           sum(receita) OVER (ORDER BY receita DESC, stock_code) / sum(receita) OVER () AS pct_acum
    FROM receita
),
classe AS (
    SELECT *,
           -- classifica pelo acumulado ANTES do produto: o item que cruza 80% ainda é A
           CASE WHEN pct_acum - receita / sum(receita) OVER () < 0.80 THEN 'A'
                WHEN pct_acum - receita / sum(receita) OVER () < 0.95 THEN 'B'
                ELSE 'C' END AS abc
    FROM acum
)
SELECT abc,
       count(*)                                              AS produtos,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1)    AS pct_produtos,
       round(sum(receita), 2)                                AS receita,
       round(100 * sum(receita) / sum(sum(receita)) OVER (), 1) AS pct_receita
FROM classe
GROUP BY abc
ORDER BY abc;


\echo '\n=== P3. Market basket: pares de produtos comprados juntos ==='
-- suporte(A,B)  = faturas com A e B / total de faturas
-- confiança A→B = faturas com A e B / faturas com A
-- lift          = confiança / suporte(B)   (>1 = aparecem juntos mais que o acaso)
WITH cestas AS (
    SELECT DISTINCT invoice, stock_code
    FROM retail_dw.vw_vendas_validas
    WHERE tipo_linha = 'venda'
),
total AS (SELECT count(DISTINCT invoice)::numeric AS n FROM cestas),
freq AS (
    SELECT stock_code, count(*) AS n_faturas
    FROM cestas GROUP BY stock_code
    HAVING count(*) >= 0.01 * (SELECT n FROM total)   -- poda: suporte mínimo de 1%
),
pares AS (
    SELECT a.stock_code AS produto_a, b.stock_code AS produto_b, count(*) AS n_juntos
    FROM cestas a
    JOIN cestas b ON a.invoice = b.invoice AND a.stock_code < b.stock_code   -- cada par 1 vez
    WHERE a.stock_code IN (SELECT stock_code FROM freq)
      AND b.stock_code IN (SELECT stock_code FROM freq)
    GROUP BY 1, 2
    HAVING count(*) >= 5
)
SELECT p.produto_a, p.produto_b, p.n_juntos,
       round(p.n_juntos / t.n, 4)                                   AS suporte,
       round(p.n_juntos::numeric / fa.n_faturas, 3)                 AS confianca_a_b,
       round((p.n_juntos::numeric / fa.n_faturas) / (fb.n_faturas / t.n), 2) AS lift
FROM pares p
CROSS JOIN total t
JOIN freq fa ON fa.stock_code = p.produto_a
JOIN freq fb ON fb.stock_code = p.produto_b
ORDER BY lift DESC, n_juntos DESC
LIMIT 10;


\echo '\n=== P4. Curva de LTV: receita acumulada por cliente N meses após a 1ª compra ==='
WITH por_mes AS (
    SELECT c.cliente_id,
           date_trunc('quarter', c.coorte_mes)::date AS coorte_tri,
           (extract(year FROM age(date_trunc('month', v.data_fatura), c.coorte_mes)) * 12
          + extract(month FROM age(date_trunc('month', v.data_fatura), c.coorte_mes)))::int AS mes_n,
           v.valor
    FROM retail_dw.vw_vendas_validas v
    JOIN retail_dw.dim_cliente c USING (cliente_id)
)
SELECT to_char(coorte_tri, 'YYYY-"T"Q')                                       AS coorte,
       count(DISTINCT cliente_id)                                             AS clientes,
       round(sum(valor) FILTER (WHERE mes_n = 0)  / count(DISTINCT cliente_id), 2) AS ltv_m0,
       round(sum(valor) FILTER (WHERE mes_n <= 3) / count(DISTINCT cliente_id), 2) AS ltv_m3,
       round(sum(valor) FILTER (WHERE mes_n <= 6) / count(DISTINCT cliente_id), 2) AS ltv_m6,
       round(sum(valor) FILTER (WHERE mes_n <= 12) / count(DISTINCT cliente_id), 2) AS ltv_m12,
       -- coorte ainda não "maturou" 12 meses dentro do dataset -> não compara
       CASE WHEN coorte_tri + interval '15 months' > (SELECT max(data_fatura) FROM retail_dw.fct_linhas)
            THEN 'imatura' ELSE 'ok' END                                      AS maturidade_12m
FROM por_mes
GROUP BY coorte_tri
ORDER BY coorte_tri;


\echo '\n=== P5. Churn personalizado: cliente sumiu além do SEU ritmo normal de compra ==='
-- Em vez de "sem comprar há 90 dias" para todos, o limiar é o p90 do intervalo
-- entre compras de cada cliente (mín. 30 dias). Só clientes com 3+ faturas.
WITH faturas AS (
    SELECT DISTINCT cliente_id, invoice, data_fatura::date AS dia
    FROM retail_dw.vw_vendas_validas
    WHERE tipo_linha = 'venda' AND cliente_id IS NOT NULL
),
intervalos AS (
    SELECT cliente_id, dia,
           dia - lag(dia) OVER (PARTITION BY cliente_id ORDER BY dia) AS gap
    FROM faturas
),
perfil AS (
    SELECT cliente_id,
           count(*)                                                    AS n_faturas,
           max(dia)                                                    AS ultima,
           greatest(30, percentile_cont(0.9) WITHIN GROUP (ORDER BY gap)) AS limiar_dias
    FROM intervalos
    GROUP BY cliente_id
    HAVING count(*) >= 3
),
status AS (
    SELECT p.*,
           (SELECT max(data_fatura)::date FROM retail_dw.fct_linhas) - ultima AS dias_sem_comprar
    FROM perfil p
)
SELECT CASE WHEN dias_sem_comprar <= limiar_dias       THEN '1. ativo'
            WHEN dias_sem_comprar <= 2 * limiar_dias   THEN '2. em risco'
            ELSE                                            '3. churn' END AS status,
       count(*)                                                AS clientes,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1)      AS pct,
       round(avg(limiar_dias))                                 AS limiar_medio_dias,
       round(avg(dias_sem_comprar))                            AS dias_sem_comprar_medio
FROM status
GROUP BY 1
ORDER BY 1;


\echo '\n=== P6. Gaps & islands: maior sequência de meses consecutivos comprando ==='
WITH meses AS (
    SELECT DISTINCT cliente_id, date_trunc('month', data_fatura)::date AS mes
    FROM retail_dw.vw_vendas_validas
    WHERE tipo_linha = 'venda' AND cliente_id IS NOT NULL
),
ilhas AS (
    -- mês - (nº da linha) meses = constante dentro de uma sequência contínua
    SELECT cliente_id, mes,
           (mes - make_interval(months => row_number() OVER (PARTITION BY cliente_id ORDER BY mes)::int))::date AS ilha
    FROM meses
),
sequencias AS (
    SELECT cliente_id, ilha, count(*) AS meses_seguidos, min(mes) AS inicio, max(mes) AS fim
    FROM ilhas
    GROUP BY cliente_id, ilha
),
melhor AS (
    SELECT DISTINCT ON (cliente_id) *
    FROM sequencias
    ORDER BY cliente_id, meses_seguidos DESC, inicio
)
SELECT CASE WHEN meses_seguidos >= 12 THEN '12+' ELSE lpad(meses_seguidos::text, 2) END AS maior_sequencia_meses,
       count(*)                                           AS clientes,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1) AS pct
FROM melhor
GROUP BY 1
ORDER BY 1;


\echo '\n=== P7. Receita por país (exceto Reino Unido) com subtotal e total via ROLLUP ==='
WITH base AS (
    SELECT CASE WHEN pais IN ('Germany','France','EIRE','Spain','Netherlands','Belgium','Portugal',
                              'Switzerland','Italy','Sweden','Norway','Denmark','Finland','Austria',
                              'Poland','Greece','Cyprus','Channel Islands','Iceland','Lithuania','Malta')
                THEN 'Europa' ELSE 'Resto do mundo' END AS regiao,
           pais, cliente_id, valor
    FROM retail_dw.vw_vendas_validas
    WHERE pais <> 'United Kingdom'
)
SELECT coalesce(regiao, '== TOTAL ==')                          AS regiao,
       CASE WHEN GROUPING(pais) = 1 AND GROUPING(regiao) = 0 THEN '-- subtotal --'
            ELSE coalesce(pais, '') END                          AS pais,
       count(DISTINCT cliente_id)                               AS clientes,
       round(sum(valor), 2)                                     AS receita_liquida,
       round(sum(valor) / nullif(count(DISTINCT cliente_id), 0), 2) AS receita_por_cliente
FROM base
GROUP BY ROLLUP (regiao, pais)
ORDER BY GROUPING(regiao), regiao, GROUPING(pais), sum(valor) DESC;


\echo '\n=== P8. Produtos com maior taxa de devolução (mín. 20 vendas) ==='
WITH vendas AS (
    SELECT t.stock_code, count(*) AS linhas_venda, sum(t.quantidade) AS qtd_vendida
    FROM retail_stg.transacoes t
    WHERE t.tipo_linha = 'venda' AND NOT t.outlier AND t.cliente_id IS NOT NULL
    GROUP BY t.stock_code
    HAVING count(*) >= 20
),
dev AS (
    SELECT stock_code, sum(qtd_devolvida) AS qtd_devolvida,
           percentile_disc(0.5) WITHIN GROUP (ORDER BY dias_ate_devolver) AS mediana_dias
    FROM retail_stg.devolucoes
    WHERE linha_venda IS NOT NULL
    GROUP BY stock_code
)
SELECT v.stock_code,
       (SELECT descricao FROM retail_dw.dim_produto p WHERE p.stock_code = v.stock_code AND p.atual) AS descricao,
       v.qtd_vendida, d.qtd_devolvida,
       round(100.0 * d.qtd_devolvida / v.qtd_vendida, 2) AS taxa_devolucao_pct,
       d.mediana_dias AS mediana_dias_ate_devolver
FROM vendas v
JOIN dev d USING (stock_code)
ORDER BY taxa_devolucao_pct DESC
LIMIT 10;


\echo '\n=== P9. SCD2 na prática: a troca de descrição mudou o volume vendido? ==='
-- Join temporal já resolvido na fato: cada venda aponta para a versão vigente.
SELECT p.stock_code, p.versao, p.descricao,
       lower(p.vigencia)::date                                  AS desde,
       count(*)                                                 AS linhas_venda,
       round(avg(f.quantidade), 1)                              AS qtd_media,
       round(sum(f.valor) / nullif(
             extract(epoch FROM least(upper(p.vigencia), max(f.data_fatura))
                              - greatest(lower(p.vigencia), min(f.data_fatura))) / 86400 / 30, 0), 2) AS receita_por_mes
FROM retail_dw.dim_produto p
JOIN retail_dw.fct_linhas f USING (produto_sk)
WHERE f.tipo_linha = 'venda' AND NOT f.outlier
  AND p.stock_code IN (SELECT stock_code FROM retail_dw.dim_produto GROUP BY stock_code HAVING count(*) > 1 ORDER BY stock_code LIMIT 3)
GROUP BY p.produto_sk
ORDER BY p.stock_code, p.versao;
