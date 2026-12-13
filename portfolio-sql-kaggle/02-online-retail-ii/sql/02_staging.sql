/* =============================================================================
   02 · STAGING — limpeza pesada de dados transacionais
   -----------------------------------------------------------------------------
   O que este dataset tem de sujo (e como cada ponto é tratado):
   1. Linhas duplicadas idênticas ............ removidas (contadas na quarentena)
   2. "Customer ID" como float ("13085.0") ... convertido para integer
   3. ~20-25% das linhas sem cliente ......... mantidas (são receita!) mas
                                               fora das análises por cliente
   4. Faturas "C..." = cancelamento .......... classificadas e casadas com a
                                               venda original (LATERAL)
   5. Faturas "A..." / preço 0 / qtd < 0 sem C = ajuste de estoque
   6. StockCode que não é produto ............ POST, M, BANK CHARGES, AMAZONFEE...
   7. Quantidades absurdas (ex.: 80.995) ..... marcadas como outlier por IQR
   8. Data em 2 formatos possíveis ........... "2010-12-01 08:26:00" (Kaggle)
                                               e "12/1/2010 8:26" (Excel UCI)
   9. Descrição vazia / com espaços / caixa .. padronizada
   ============================================================================= */

DROP SCHEMA IF EXISTS retail_stg CASCADE;
CREATE SCHEMA retail_stg;

CREATE TABLE retail_stg.quarentena (
    motivo    text  NOT NULL,
    registro  jsonb NOT NULL
);

-- Converte os dois formatos de data que circulam deste dataset
CREATE FUNCTION retail_stg.to_ts(p text)
RETURNS timestamp
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN CASE
    WHEN btrim(p) ~ '^\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}(:\d{2})?$'
         AND pg_input_is_valid(btrim(p), 'timestamp')
        THEN btrim(p)::timestamp
    WHEN btrim(p) ~ '^\d{1,2}/\d{1,2}/\d{4} \d{1,2}:\d{2}$'
        THEN to_timestamp(btrim(p), 'MM/DD/YYYY HH24:MI')::timestamp
END;

-- -----------------------------------------------------------------------------
-- 1) Duplicatas exatas -> quarentena
-- -----------------------------------------------------------------------------
INSERT INTO retail_stg.quarentena (motivo, registro)
SELECT 'linha duplicada (cópia extra)', to_jsonb(t) - 'n'
FROM (SELECT r.*, row_number() OVER (PARTITION BY r.*::text) AS n
      FROM retail_raw.transactions r) t
WHERE n > 1;

-- -----------------------------------------------------------------------------
-- 2) Tipagem + classificação de cada linha
-- -----------------------------------------------------------------------------
CREATE TABLE retail_stg.transacoes AS
WITH distintas AS (
    SELECT DISTINCT * FROM retail_raw.transactions
),
tipada AS (
    SELECT upper(btrim(invoice))                                  AS invoice,
           upper(btrim(stock_code))                               AS stock_code,
           nullif(regexp_replace(upper(btrim(description)), '\s+', ' ', 'g'), '') AS descricao,
           CASE WHEN btrim(quantity) ~ '^-?\d+$' THEN btrim(quantity)::int END AS quantidade,
           retail_stg.to_ts(invoice_date)                         AS data_fatura,
           CASE WHEN pg_input_is_valid(btrim(price), 'numeric') THEN btrim(price)::numeric(12,2) END AS preco,
           -- "13085.0" -> 13085
           CASE WHEN btrim(customer_id) ~ '^\d+(\.0+)?$'
                THEN split_part(btrim(customer_id), '.', 1)::int END AS cliente_id,
           nullif(btrim(country), '')                             AS pais
    FROM distintas
)
SELECT row_number() OVER (ORDER BY data_fatura, invoice, stock_code, quantidade) AS linha_id,
       t.*,
       CASE
           WHEN invoice LIKE 'C%'                              THEN 'cancelamento'
           WHEN invoice LIKE 'A%' OR preco = 0 OR quantidade < 0 THEN 'ajuste'
           -- produto de verdade = 5 dígitos + sufixo opcional de variação (85123A)
           WHEN stock_code !~ '^\d{5}[A-Z]{0,2}$'              THEN 'servico_taxa'
           ELSE 'venda'
       END AS tipo_linha,
       quantidade * preco AS valor
FROM tipada t
WHERE data_fatura IS NOT NULL AND quantidade IS NOT NULL AND preco IS NOT NULL;

ALTER TABLE retail_stg.transacoes ADD PRIMARY KEY (linha_id);

INSERT INTO retail_stg.quarentena (motivo, registro)
SELECT 'data, quantidade ou preço inválido', to_jsonb(r)
FROM retail_raw.transactions r
WHERE retail_stg.to_ts(invoice_date) IS NULL
   OR btrim(quantity) !~ '^-?\d+$'
   OR NOT pg_input_is_valid(btrim(price), 'numeric');

-- -----------------------------------------------------------------------------
-- 3) Outliers de quantidade: regra de Tukey (Q3 + 3·IQR) por produto,
--    só para produtos com histórico suficiente; e limite absoluto de segurança.
-- -----------------------------------------------------------------------------
ALTER TABLE retail_stg.transacoes ADD COLUMN outlier boolean NOT NULL DEFAULT false;

WITH limites AS (
    SELECT stock_code,
           percentile_cont(0.75) WITHIN GROUP (ORDER BY quantidade)
         + 3 * (percentile_cont(0.75) WITHIN GROUP (ORDER BY quantidade)
              - percentile_cont(0.25) WITHIN GROUP (ORDER BY quantidade)) AS limite
    FROM retail_stg.transacoes
    WHERE tipo_linha = 'venda'
    GROUP BY stock_code
    HAVING count(*) >= 30
)
UPDATE retail_stg.transacoes t
SET outlier = true
FROM limites l
WHERE t.stock_code = l.stock_code
  AND t.tipo_linha IN ('venda', 'cancelamento')
  AND abs(t.quantidade) > greatest(l.limite, 100);

UPDATE retail_stg.transacoes SET outlier = true
WHERE abs(quantidade) >= 10000 AND NOT outlier;

-- -----------------------------------------------------------------------------
-- 4) Casamento cancelamento -> venda original
--    Para cada linha cancelada, a venda MAIS RECENTE anterior do mesmo cliente
--    e produto. LATERAL + LIMIT 1 = "top-1 por grupo" eficiente com índice.
-- -----------------------------------------------------------------------------
CREATE INDEX ON retail_stg.transacoes (cliente_id, stock_code, data_fatura)
    WHERE tipo_linha = 'venda';

CREATE TABLE retail_stg.devolucoes AS
SELECT c.linha_id               AS linha_cancelamento,
       c.invoice                AS fatura_cancelamento,
       v.linha_id               AS linha_venda,
       v.invoice                AS fatura_venda,
       c.cliente_id,
       c.stock_code,
       -c.quantidade            AS qtd_devolvida,
       -c.valor                 AS valor_devolvido,
       c.data_fatura::date - v.data_fatura::date AS dias_ate_devolver
FROM retail_stg.transacoes c
LEFT JOIN LATERAL (
    SELECT s.linha_id, s.invoice, s.data_fatura
    FROM retail_stg.transacoes s
    WHERE s.tipo_linha = 'venda'
      AND s.cliente_id = c.cliente_id
      AND s.stock_code = c.stock_code
      AND s.data_fatura <= c.data_fatura
    ORDER BY s.data_fatura DESC
    LIMIT 1
) v ON true
WHERE c.tipo_linha = 'cancelamento';

\echo '--- Composição das linhas após a limpeza ---'
SELECT tipo_linha,
       count(*)                                                AS linhas,
       round(100.0 * count(*) / sum(count(*)) OVER (), 2)      AS pct,
       count(*) FILTER (WHERE cliente_id IS NULL)              AS sem_cliente,
       count(*) FILTER (WHERE outlier)                         AS outliers,
       round(sum(valor), 2)                                    AS valor
FROM retail_stg.transacoes
GROUP BY tipo_linha
ORDER BY linhas DESC;

\echo '--- Quarentena ---'
SELECT motivo, count(*) FROM retail_stg.quarentena GROUP BY motivo;

\echo '--- Cancelamentos casados com a venda original ---'
SELECT count(*)                                         AS cancelamentos,
       count(linha_venda)                               AS casados,
       round(100.0 * count(linha_venda) / count(*), 1)  AS pct_casados,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY dias_ate_devolver) AS mediana_dias_ate_devolver
FROM retail_stg.devolucoes;
