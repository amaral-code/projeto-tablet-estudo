/* =============================================================================
   02 · STAGING — tipagem, limpeza, padronização e quarentena
   -----------------------------------------------------------------------------
   Problemas reais do dataset tratados aqui:
   - Cidades com e sem acento / caixa mista ("São Paulo", "sao paulo", "SAO PAULO").
   - CEP (prefixo) perdeu o zero à esquerda no CSV ("1001" em vez de "01001").
   - Geolocalização: vários pontos por CEP e pontos FORA do Brasil.
   - Reviews: o mesmo review_id aparece em pedidos diferentes e alguns pedidos
     têm mais de uma avaliação.
   - Pagamentos com payment_type = 'not_defined' e valor zero.
   - Pedidos "delivered" sem data de entrega e datas fora de ordem.
   - Categoria de produto vazia ou sem tradução.

   Técnicas: pg_input_is_valid() (PG16+) para cast seguro, DISTINCT ON,
   percentile_cont, mode() WITHIN GROUP, função IMMUTABLE, tabela de quarentena
   com o registro original em JSONB.
   ============================================================================= */

DROP SCHEMA IF EXISTS olist_stg CASCADE;
CREATE SCHEMA olist_stg;

-- -----------------------------------------------------------------------------
-- Funções utilitárias
-- -----------------------------------------------------------------------------

-- Normaliza nomes de cidade: sem acento, minúsculo, sem espaços duplicados.
-- Feito com translate() (sem depender da extensão unaccent) e IMMUTABLE para
-- poder ser usado em índice de expressão.
CREATE FUNCTION olist_stg.normaliza_texto(p text)
RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
RETURN nullif(
    regexp_replace(
        lower(translate(btrim(p),
            'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
            'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')),
        '\s+', ' ', 'g'),
    '');

-- Cast seguro: devolve NULL em vez de erro quando o texto não é um valor válido.
CREATE FUNCTION olist_stg.to_ts(p text)
RETURNS timestamp
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN CASE WHEN pg_input_is_valid(nullif(btrim(p), ''), 'timestamp')
            THEN btrim(p)::timestamp END;

CREATE FUNCTION olist_stg.to_num(p text)
RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN CASE WHEN pg_input_is_valid(nullif(replace(btrim(p), ',', '.'), ''), 'numeric')
            THEN replace(btrim(p), ',', '.')::numeric END;

CREATE FUNCTION olist_stg.to_int(p text)
RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE
-- aceita "3" e "3.0" (pandas costuma exportar inteiros como float)
RETURN CASE WHEN btrim(p) ~ '^-?\d+(\.0+)?$' THEN split_part(btrim(p), '.', 1)::integer END;

-- -----------------------------------------------------------------------------
-- Quarentena: tudo que for descartado fica registrado, com o motivo.
-- -----------------------------------------------------------------------------
CREATE TABLE olist_stg.quarentena (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tabela      text        NOT NULL,
    motivo      text        NOT NULL,
    registro    jsonb       NOT NULL,
    criado_em   timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Clientes
-- customer_id é por PEDIDO; a pessoa é customer_unique_id.
-- -----------------------------------------------------------------------------
CREATE TABLE olist_stg.customers AS
SELECT DISTINCT ON (btrim(customer_id))
       btrim(customer_id)                             AS customer_id,
       btrim(customer_unique_id)                      AS customer_unique_id,
       lpad(btrim(customer_zip_code_prefix), 5, '0')  AS zip_prefix,
       olist_stg.normaliza_texto(customer_city)       AS city,
       upper(btrim(customer_state))                   AS state
FROM olist_raw.customers
WHERE nullif(btrim(customer_id), '') IS NOT NULL
ORDER BY btrim(customer_id);

ALTER TABLE olist_stg.customers ADD PRIMARY KEY (customer_id);

-- -----------------------------------------------------------------------------
-- Geolocalização: 1 linha por prefixo de CEP.
-- Mediana (robusta a outlier) em vez de média; só pontos dentro do Brasil.
-- -----------------------------------------------------------------------------
INSERT INTO olist_stg.quarentena (tabela, motivo, registro)
SELECT 'geolocation', 'coordenada fora do Brasil ou inválida', to_jsonb(g)
FROM olist_raw.geolocation g
WHERE NOT (olist_stg.to_num(geolocation_lat) BETWEEN -33.75 AND 5.27
       AND olist_stg.to_num(geolocation_lng) BETWEEN -73.99 AND -34.79)
   OR olist_stg.to_num(geolocation_lat) IS NULL
   OR olist_stg.to_num(geolocation_lng) IS NULL;

CREATE TABLE olist_stg.geolocation AS
SELECT lpad(btrim(geolocation_zip_code_prefix), 5, '0')                                         AS zip_prefix,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY olist_stg.to_num(geolocation_lat))::numeric(9,6) AS lat,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY olist_stg.to_num(geolocation_lng))::numeric(9,6) AS lng,
       mode() WITHIN GROUP (ORDER BY olist_stg.normaliza_texto(geolocation_city))               AS city,
       mode() WITHIN GROUP (ORDER BY upper(btrim(geolocation_state)))                           AS state,
       count(*)                                                                                  AS n_pontos
FROM olist_raw.geolocation
WHERE olist_stg.to_num(geolocation_lat) BETWEEN -33.75 AND 5.27
  AND olist_stg.to_num(geolocation_lng) BETWEEN -73.99 AND -34.79
GROUP BY 1;

ALTER TABLE olist_stg.geolocation ADD PRIMARY KEY (zip_prefix);

-- -----------------------------------------------------------------------------
-- Pedidos
-- -----------------------------------------------------------------------------
CREATE TABLE olist_stg.orders AS
SELECT btrim(order_id)                                     AS order_id,
       btrim(customer_id)                                  AS customer_id,
       lower(btrim(order_status))                          AS order_status,
       olist_stg.to_ts(order_purchase_timestamp)           AS purchased_at,
       olist_stg.to_ts(order_approved_at)                  AS approved_at,
       olist_stg.to_ts(order_delivered_carrier_date)       AS delivered_carrier_at,
       olist_stg.to_ts(order_delivered_customer_date)      AS delivered_customer_at,
       olist_stg.to_ts(order_estimated_delivery_date)::date AS estimated_delivery_date
FROM olist_raw.orders
WHERE olist_stg.to_ts(order_purchase_timestamp) IS NOT NULL;

ALTER TABLE olist_stg.orders ADD PRIMARY KEY (order_id);

-- Flags de inconsistência: não apagamos o pedido (ele é receita real), mas
-- marcamos para que as métricas de logística possam excluí-lo.
ALTER TABLE olist_stg.orders
    ADD COLUMN flag_entregue_sem_data boolean
        GENERATED ALWAYS AS (order_status = 'delivered' AND delivered_customer_at IS NULL) STORED,
    ADD COLUMN flag_datas_fora_ordem boolean
        GENERATED ALWAYS AS (
            coalesce(approved_at < purchased_at, false)
         OR coalesce(delivered_customer_at < purchased_at, false)
         OR coalesce(delivered_customer_at < delivered_carrier_at, false)
        ) STORED;

-- -----------------------------------------------------------------------------
-- Produtos (corrige o "lenght" do arquivo original e traduz a categoria)
-- -----------------------------------------------------------------------------
CREATE TABLE olist_stg.products AS
SELECT btrim(p.product_id)                                           AS product_id,
       coalesce(nullif(btrim(p.product_category_name), ''), 'sem_categoria') AS category_pt,
       coalesce(nullif(btrim(t.product_category_name_english), ''),
                nullif(btrim(p.product_category_name), ''),
                'uncategorized')                                     AS category_en,
       olist_stg.to_int(p.product_name_lenght)                       AS name_length,
       olist_stg.to_int(p.product_description_lenght)                AS description_length,
       olist_stg.to_int(p.product_photos_qty)                        AS photos_qty,
       olist_stg.to_int(p.product_weight_g)                          AS weight_g,
       -- volume em cm³ (usado para analisar frete)
       olist_stg.to_int(p.product_length_cm)
         * olist_stg.to_int(p.product_height_cm)
         * olist_stg.to_int(p.product_width_cm)                      AS volume_cm3
FROM olist_raw.products p
LEFT JOIN olist_raw.category_translation t
       ON btrim(t.product_category_name) = btrim(p.product_category_name);

ALTER TABLE olist_stg.products ADD PRIMARY KEY (product_id);

-- -----------------------------------------------------------------------------
-- Vendedores
-- -----------------------------------------------------------------------------
CREATE TABLE olist_stg.sellers AS
SELECT btrim(seller_id)                             AS seller_id,
       lpad(btrim(seller_zip_code_prefix), 5, '0')  AS zip_prefix,
       olist_stg.normaliza_texto(seller_city)       AS city,
       upper(btrim(seller_state))                   AS state
FROM olist_raw.sellers;

ALTER TABLE olist_stg.sellers ADD PRIMARY KEY (seller_id);

-- -----------------------------------------------------------------------------
-- Itens do pedido
-- -----------------------------------------------------------------------------
INSERT INTO olist_stg.quarentena (tabela, motivo, registro)
SELECT 'order_items', 'preço/frete inválido ou negativo', to_jsonb(i)
FROM olist_raw.order_items i
WHERE coalesce(olist_stg.to_num(price) < 0, true)
   OR coalesce(olist_stg.to_num(freight_value) < 0, true);

CREATE TABLE olist_stg.order_items AS
SELECT btrim(order_id)                          AS order_id,
       olist_stg.to_int(order_item_id)          AS order_item_id,
       btrim(product_id)                        AS product_id,
       btrim(seller_id)                         AS seller_id,
       olist_stg.to_ts(shipping_limit_date)     AS shipping_limit_at,
       olist_stg.to_num(price)::numeric(12,2)         AS price,
       olist_stg.to_num(freight_value)::numeric(12,2) AS freight_value
FROM olist_raw.order_items
WHERE olist_stg.to_num(price) >= 0
  AND olist_stg.to_num(freight_value) >= 0;

ALTER TABLE olist_stg.order_items ADD PRIMARY KEY (order_id, order_item_id);

-- -----------------------------------------------------------------------------
-- Pagamentos
-- -----------------------------------------------------------------------------
INSERT INTO olist_stg.quarentena (tabela, motivo, registro)
SELECT 'order_payments', 'payment_type not_defined / valor inválido', to_jsonb(p)
FROM olist_raw.order_payments p
WHERE lower(btrim(payment_type)) = 'not_defined'
   OR olist_stg.to_num(payment_value) IS NULL;

CREATE TABLE olist_stg.order_payments AS
SELECT btrim(order_id)                               AS order_id,
       olist_stg.to_int(payment_sequential)          AS payment_sequential,
       lower(btrim(payment_type))                    AS payment_type,
       -- parcelas = 0 aparece no real em cartão; tratamos como à vista
       greatest(olist_stg.to_int(payment_installments), 1) AS installments,
       olist_stg.to_num(payment_value)::numeric(12,2) AS payment_value
FROM olist_raw.order_payments
WHERE lower(btrim(payment_type)) <> 'not_defined'
  AND olist_stg.to_num(payment_value) IS NOT NULL;

ALTER TABLE olist_stg.order_payments ADD PRIMARY KEY (order_id, payment_sequential);

-- -----------------------------------------------------------------------------
-- Reviews: 1 avaliação por pedido (a respondida mais recentemente).
-- O review_id NÃO é único no arquivo original; a chave real é o pedido.
-- -----------------------------------------------------------------------------
WITH tipado AS (
    SELECT r.*,
           olist_stg.to_int(review_score)                          AS score,
           olist_stg.to_ts(review_answer_timestamp)                AS answered_at,
           row_number() OVER (PARTITION BY btrim(order_id)
                              ORDER BY olist_stg.to_ts(review_answer_timestamp) DESC NULLS LAST,
                                       review_id) AS rn
    FROM olist_raw.order_reviews r
)
INSERT INTO olist_stg.quarentena (tabela, motivo, registro)
SELECT 'order_reviews',
       CASE WHEN rn > 1 THEN 'avaliação duplicada do mesmo pedido' ELSE 'nota fora de 1..5' END,
       to_jsonb(t) - 'rn' - 'score' - 'answered_at'
FROM tipado t
WHERE rn > 1 OR score NOT BETWEEN 1 AND 5 OR score IS NULL;

CREATE TABLE olist_stg.order_reviews AS
SELECT DISTINCT ON (btrim(order_id))
       btrim(review_id)                                   AS review_id,
       btrim(order_id)                                    AS order_id,
       olist_stg.to_int(review_score)::smallint           AS score,
       nullif(btrim(review_comment_title), '')            AS comment_title,
       nullif(btrim(review_comment_message), '')          AS comment_message,
       olist_stg.to_ts(review_creation_date)              AS created_at,
       olist_stg.to_ts(review_answer_timestamp)           AS answered_at
FROM olist_raw.order_reviews
WHERE olist_stg.to_int(review_score) BETWEEN 1 AND 5
ORDER BY btrim(order_id), olist_stg.to_ts(review_answer_timestamp) DESC NULLS LAST, review_id;

ALTER TABLE olist_stg.order_reviews ADD PRIMARY KEY (order_id);

-- -----------------------------------------------------------------------------
-- Resumo da limpeza
-- -----------------------------------------------------------------------------
\echo '--- Quarentena (linhas descartadas por motivo) ---'
SELECT tabela, motivo, count(*) AS linhas
FROM olist_stg.quarentena
GROUP BY tabela, motivo
ORDER BY tabela, linhas DESC;
