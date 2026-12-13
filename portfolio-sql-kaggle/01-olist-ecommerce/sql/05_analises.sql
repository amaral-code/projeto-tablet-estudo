/* =============================================================================
   05 · ANÁLISES DE NEGÓCIO
   -----------------------------------------------------------------------------
   Cada bloco responde a uma pergunta de negócio. Técnicas usadas:
   CTEs encadeadas, funções de janela (LAG, LEAD, NTILE, SUM OVER com frame,
   DENSE_RANK), agregação condicional com FILTER, percentis, corr(),
   GROUPING SETS, generate_series para preencher meses vazios.

   Convenção: receita = itens + frete dos pedidos não cancelados/indisponíveis.
   ============================================================================= */

\pset footer off

-- Visão reutilizada pelas análises: pedidos que contam como venda
CREATE OR REPLACE VIEW olist_dw.vw_vendas AS
SELECT f.*, d.ano_mes, d.ano, d.mes, d.dia_semana, d.nome_dia
FROM olist_dw.fct_pedidos f
JOIN olist_dw.dim_data d ON d.data_sk = f.data_compra_sk
WHERE f.status NOT IN ('canceled', 'unavailable')
  AND f.qtd_itens > 0;


\echo '\n=== P1. Receita mensal: crescimento MoM, média móvel 3m e YoY ==='
-- generate_series garante que um mês sem venda apareça como 0 (e não "pule"
-- o LAG, que compararia meses errados).
WITH meses AS (
    SELECT generate_series(min(ano_mes), max(ano_mes), interval '1 month')::date AS ano_mes
    FROM olist_dw.vw_vendas
),
mensal AS (
    SELECT m.ano_mes,
           count(v.order_id)                AS pedidos,
           coalesce(sum(v.valor_total), 0)  AS receita
    FROM meses m
    LEFT JOIN olist_dw.vw_vendas v USING (ano_mes)
    GROUP BY m.ano_mes
)
SELECT to_char(ano_mes, 'YYYY-MM')                                   AS mes,
       pedidos,
       round(receita, 2)                                             AS receita,
       round(receita / nullif(pedidos, 0), 2)                        AS ticket_medio,
       round(100 * (receita / nullif(lag(receita) OVER w, 0) - 1), 1)     AS mom_pct,
       round(avg(receita) OVER (w ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS media_movel_3m,
       round(100 * (receita / nullif(lag(receita, 12) OVER w, 0) - 1), 1) AS yoy_pct,
       round(sum(receita) OVER (PARTITION BY extract(year FROM ano_mes) ORDER BY ano_mes), 2) AS acumulado_ano
FROM mensal
WINDOW w AS (ORDER BY ano_mes)
ORDER BY ano_mes;


\echo '\n=== P2. Retenção por coorte (% de clientes que voltam a comprar N meses depois) ==='
WITH primeira AS (
    SELECT cliente_sk, min(ano_mes) AS coorte
    FROM olist_dw.vw_vendas
    GROUP BY cliente_sk
),
atividade AS (
    SELECT DISTINCT v.cliente_sk, p.coorte,
           (extract(year FROM age(v.ano_mes, p.coorte)) * 12
          + extract(month FROM age(v.ano_mes, p.coorte)))::int AS mes_n
    FROM olist_dw.vw_vendas v
    JOIN primeira p USING (cliente_sk)
)
SELECT to_char(coorte, 'YYYY-MM') AS coorte,
       count(DISTINCT cliente_sk)  AS clientes,
       round(100.0 * count(DISTINCT cliente_sk) FILTER (WHERE mes_n = 1)  / count(DISTINCT cliente_sk), 2) AS m1,
       round(100.0 * count(DISTINCT cliente_sk) FILTER (WHERE mes_n = 2)  / count(DISTINCT cliente_sk), 2) AS m2,
       round(100.0 * count(DISTINCT cliente_sk) FILTER (WHERE mes_n = 3)  / count(DISTINCT cliente_sk), 2) AS m3,
       round(100.0 * count(DISTINCT cliente_sk) FILTER (WHERE mes_n = 6)  / count(DISTINCT cliente_sk), 2) AS m6,
       round(100.0 * count(DISTINCT cliente_sk) FILTER (WHERE mes_n = 12) / count(DISTINCT cliente_sk), 2) AS m12,
       round(100.0 * count(DISTINCT cliente_sk) FILTER (WHERE mes_n > 0)  / count(DISTINCT cliente_sk), 2) AS voltou_alguma_vez
FROM atividade
GROUP BY coorte
ORDER BY coorte;


\echo '\n=== P3. Segmentação RFM (Recência, Frequência, Valor) ==='
-- Data de referência = dia seguinte à última compra do dataset (não now(),
-- senão todo mundo vira "perdido" num dataset histórico).
WITH ref AS (
    SELECT max(comprado_em)::date + 1 AS hoje FROM olist_dw.vw_vendas
),
base AS (
    SELECT cliente_sk,
           (SELECT hoje FROM ref) - max(comprado_em)::date AS recencia_dias,
           count(*)                                       AS frequencia,
           sum(valor_total)                               AS valor
    FROM olist_dw.vw_vendas
    GROUP BY cliente_sk
),
notas AS (
    SELECT *,
           ntile(5) OVER (ORDER BY recencia_dias DESC) AS r,
           -- ~95% compra 1 vez: NTILE em frequência espalharia empates
           -- aleatoriamente; usamos faixas fixas, que é o correto aqui.
           CASE WHEN frequencia >= 4 THEN 5 WHEN frequencia = 3 THEN 4
                WHEN frequencia = 2 THEN 3 ELSE 1 END     AS f,
           ntile(5) OVER (ORDER BY valor)                 AS m
    FROM base
),
segmentos AS (
    SELECT *,
           CASE
               WHEN r >= 4 AND f >= 3 AND m >= 4 THEN '1. Campeões'
               WHEN f >= 3                       THEN '2. Fiéis'
               WHEN r >= 4 AND m >= 4            THEN '3. Novos de alto valor'
               WHEN r >= 4                       THEN '4. Novos'
               WHEN r = 3                        THEN '5. Precisam de atenção'
               WHEN m >= 4                       THEN '6. Não pode perder'
               ELSE                                   '7. Hibernando'
           END AS segmento
    FROM notas
)
SELECT segmento,
       count(*)                                              AS clientes,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1)    AS pct_clientes,
       round(avg(recencia_dias))                             AS recencia_media_dias,
       round(avg(frequencia), 2)                             AS frequencia_media,
       round(avg(valor), 2)                                  AS valor_medio,
       round(100.0 * sum(valor) / sum(sum(valor)) OVER (), 1) AS pct_receita
FROM segmentos
GROUP BY segmento
ORDER BY segmento;


\echo '\n=== P4. Pareto de vendedores: quantos % dos vendedores fazem 80% da receita? ==='
WITH receita_vendedor AS (
    SELECT vendedor_sk, sum(preco + frete) AS receita
    FROM olist_dw.fct_itens i
    JOIN olist_dw.vw_vendas v USING (order_id)
    GROUP BY vendedor_sk
),
acumulado AS (
    SELECT vendedor_sk, receita,
           sum(receita) OVER (ORDER BY receita DESC, vendedor_sk) / sum(receita) OVER () AS pct_acum,
           row_number() OVER (ORDER BY receita DESC, vendedor_sk)                       AS posicao,
           count(*) OVER ()                                                              AS total
    FROM receita_vendedor
)
SELECT total                                            AS vendedores_com_venda,
       min(posicao) FILTER (WHERE pct_acum >= 0.8)      AS vendedores_para_80pct,
       round(100.0 * min(posicao) FILTER (WHERE pct_acum >= 0.8) / total, 1) AS pct_vendedores_para_80pct,
       round(100 * max(pct_acum) FILTER (WHERE posicao <= 10), 1)            AS pct_receita_top10
FROM acumulado
GROUP BY total;


\echo '\n=== P5. SLA de entrega por UF do cliente (mediana, p90, % no prazo) ==='
SELECT c.uf,
       count(*)                                                                 AS entregas,
       round(percentile_cont(0.5) WITHIN GROUP (ORDER BY v.dias_entrega)::numeric, 1) AS mediana_dias,
       round(percentile_cont(0.9) WITHIN GROUP (ORDER BY v.dias_entrega)::numeric, 1) AS p90_dias,
       round(100.0 * avg(v.entregue_no_prazo::int), 1)                          AS pct_no_prazo,
       round(avg(v.dias_atraso) FILTER (WHERE v.dias_atraso > 0), 1)            AS atraso_medio_quando_atrasa,
       rank() OVER (ORDER BY avg(v.entregue_no_prazo::int) DESC)                AS ranking_prazo
FROM olist_dw.vw_vendas v
JOIN olist_dw.dim_cliente c USING (cliente_sk)
WHERE v.dias_entrega IS NOT NULL
GROUP BY c.uf
HAVING count(*) >= 20             -- evita conclusão com amostra minúscula
ORDER BY pct_no_prazo;


\echo '\n=== P6. Atraso derruba a nota? (nota média por faixa de atraso + correlação) ==='
WITH faixas AS (
    SELECT nota_review, dias_atraso,
           CASE WHEN dias_atraso <= -10 THEN '1. 10+ dias adiantado'
                WHEN dias_atraso <= 0   THEN '2. no prazo'
                WHEN dias_atraso <= 3   THEN '3. atraso 1-3 dias'
                WHEN dias_atraso <= 10  THEN '4. atraso 4-10 dias'
                ELSE                         '5. atraso 10+ dias' END AS faixa
    FROM olist_dw.vw_vendas
    WHERE nota_review IS NOT NULL AND dias_atraso IS NOT NULL
)
SELECT faixa,
       count(*)                                               AS pedidos,
       round(avg(nota_review), 2)                             AS nota_media,
       round(100.0 * avg((nota_review <= 2)::int), 1)         AS pct_notas_1_2,
       round((SELECT corr(dias_atraso, nota_review) FROM faixas)::numeric, 3) AS corr_geral
FROM faixas
GROUP BY faixa
ORDER BY faixa;


\echo '\n=== P7. Pagamentos: participação, ticket e parcelamento (com subtotal via GROUPING SETS) ==='
WITH pag AS (
    SELECT forma_pagamento, valor_pago,
           CASE WHEN parcelas = 1 THEN 1 WHEN parcelas <= 3 THEN 2
                WHEN parcelas <= 6 THEN 3 ELSE 4 END AS faixa
    FROM olist_dw.vw_vendas
    WHERE valor_pago IS NOT NULL
)
SELECT CASE WHEN GROUPING(forma_pagamento) = 1 THEN 'TOTAL' ELSE forma_pagamento END AS forma_pagamento,
       CASE WHEN GROUPING(faixa) = 1 THEN '(todas)'
            ELSE (ARRAY['à vista', '2-3x', '4-6x', '7x+'])[faixa] END            AS parcelamento,
       count(*)                                            AS pedidos,
       round(avg(valor_pago), 2)                           AS ticket_medio,
       -- denominador = linha do total geral (GROUPING = 1 nas duas colunas)
       round(100.0 * sum(valor_pago)
             / sum(CASE WHEN GROUPING(forma_pagamento) = 1 THEN sum(valor_pago) END) OVER (), 1) AS pct_receita
FROM pag
GROUP BY GROUPING SETS ((forma_pagamento, faixa), (forma_pagamento), ())
-- detalhe por parcela só faz sentido no cartão de crédito
HAVING GROUPING(faixa) = 1 OR forma_pagamento = 'credit_card'
ORDER BY GROUPING(forma_pagamento), forma_pagamento, GROUPING(faixa) DESC, faixa;


\echo '\n=== P8. Top 3 categorias por região (DENSE_RANK por partição) ==='
WITH regiao AS (
    SELECT uf,
           CASE WHEN uf IN ('SP','RJ','MG','ES')                     THEN 'Sudeste'
                WHEN uf IN ('PR','SC','RS')                          THEN 'Sul'
                WHEN uf IN ('MT','MS','GO','DF')                     THEN 'Centro-Oeste'
                WHEN uf IN ('AM','PA','AC','RO','RR','AP','TO')      THEN 'Norte'
                ELSE 'Nordeste' END AS regiao
    FROM (SELECT DISTINCT uf FROM olist_dw.dim_cliente) u
),
vendas_cat AS (
    SELECT r.regiao, p.categoria, sum(i.preco) AS receita, count(*) AS itens
    FROM olist_dw.fct_itens i
    JOIN olist_dw.vw_vendas   v USING (order_id)
    JOIN olist_dw.dim_produto p USING (produto_sk)
    JOIN olist_dw.dim_cliente c ON c.cliente_sk = i.cliente_sk
    JOIN regiao r USING (uf)
    GROUP BY r.regiao, p.categoria
),
ranqueado AS (
    SELECT *,
           dense_rank() OVER (PARTITION BY regiao ORDER BY receita DESC) AS pos,
           round(100 * receita / sum(receita) OVER (PARTITION BY regiao), 1) AS pct_regiao
    FROM vendas_cat
)
SELECT regiao, pos, categoria, round(receita, 2) AS receita, itens, pct_regiao
FROM ranqueado
WHERE pos <= 3
ORDER BY regiao, pos;


\echo '\n=== P9. Frete x distância: quanto custa o km e onde o frete pesa mais no preço ==='
SELECT faixa_km,
       count(*)                                   AS itens,
       round(avg(distancia_km))                   AS km_medio,
       round(avg(frete), 2)                       AS frete_medio,
       round(avg(frete / nullif(preco, 0)) * 100, 1) AS frete_pct_do_preco,
       round(regr_slope(frete, distancia_km)::numeric * 100, 2) AS reais_por_100km  -- regressão linear
FROM (
    SELECT i.*,
           width_bucket(distancia_km, 0, 2000, 4) AS b,
           CASE width_bucket(distancia_km, 0, 2000, 4)
                WHEN 1 THEN '0-500 km' WHEN 2 THEN '500-1000 km'
                WHEN 3 THEN '1000-1500 km' WHEN 4 THEN '1500-2000 km'
                ELSE '2000+ km' END AS faixa_km
    FROM olist_dw.fct_itens i
    WHERE distancia_km IS NOT NULL
) x
GROUP BY b, faixa_km
ORDER BY b;


\echo '\n=== P10. Recompra: tempo até a 2ª compra (LEAD) e conversão 1ª -> 2ª ==='
WITH sequencia AS (
    SELECT cliente_sk, comprado_em, ordem_compra_cliente,
           lead(comprado_em) OVER (PARTITION BY cliente_sk ORDER BY comprado_em) AS proxima
    FROM olist_dw.vw_vendas
)
SELECT count(*) FILTER (WHERE ordem_compra_cliente = 1)                          AS clientes,
       count(proxima) FILTER (WHERE ordem_compra_cliente = 1)                    AS recompraram,
       round(100.0 * count(proxima) FILTER (WHERE ordem_compra_cliente = 1)
                   / count(*) FILTER (WHERE ordem_compra_cliente = 1), 2)       AS pct_recompra,
       round(percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(day FROM proxima - comprado_em))
             FILTER (WHERE ordem_compra_cliente = 1)::numeric, 0)               AS mediana_dias_ate_2a,
       round(100.0 * count(*) FILTER (WHERE ordem_compra_cliente = 1
                                        AND proxima - comprado_em <= interval '90 days')
                   / nullif(count(proxima) FILTER (WHERE ordem_compra_cliente = 1), 0), 1) AS pct_recompra_em_90d
FROM sequencia;


\echo '\n=== P11. Sazonalidade: dia da semana x hora (participação nas vendas) ==='
SELECT nome_dia,
       round(100.0 * count(*) FILTER (WHERE extract(hour FROM comprado_em) BETWEEN 0 AND 5)   / sum(count(*)) OVER (), 1) AS madrugada,
       round(100.0 * count(*) FILTER (WHERE extract(hour FROM comprado_em) BETWEEN 6 AND 11)  / sum(count(*)) OVER (), 1) AS manha,
       round(100.0 * count(*) FILTER (WHERE extract(hour FROM comprado_em) BETWEEN 12 AND 17) / sum(count(*)) OVER (), 1) AS tarde,
       round(100.0 * count(*) FILTER (WHERE extract(hour FROM comprado_em) BETWEEN 18 AND 23) / sum(count(*)) OVER (), 1) AS noite,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1)                                                                 AS total
FROM olist_dw.vw_vendas
GROUP BY dia_semana, nome_dia
ORDER BY dia_semana;
