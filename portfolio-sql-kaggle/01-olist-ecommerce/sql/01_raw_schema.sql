/* =============================================================================
   01 · RAW — cópia fiel dos CSVs do Kaggle (olistbr/brazilian-ecommerce)
   -----------------------------------------------------------------------------
   Decisão de design: na camada raw TODAS as colunas são TEXT.
   - A carga nunca quebra por causa de uma linha suja (data inválida, vírgula
     decimal, número com espaço...).
   - A tipagem e a validação acontecem na staging, onde dá para medir e
     colocar em quarentena o que não presta — em vez de perder a linha
     silenciosamente ou derrubar o pipeline inteiro.
   - Os nomes de coluna seguem o arquivo original (inclusive o erro de
     digitação "lenght"), para a carga ser 1:1 e auditável.
   ============================================================================= */

DROP SCHEMA IF EXISTS olist_raw CASCADE;
CREATE SCHEMA olist_raw;
COMMENT ON SCHEMA olist_raw IS 'Olist: cópia fiel dos CSVs do Kaggle, tudo TEXT';

CREATE TABLE olist_raw.customers (
    customer_id               text,
    customer_unique_id        text,
    customer_zip_code_prefix  text,
    customer_city             text,
    customer_state            text
);

CREATE TABLE olist_raw.geolocation (
    geolocation_zip_code_prefix text,
    geolocation_lat             text,
    geolocation_lng             text,
    geolocation_city            text,
    geolocation_state           text
);

CREATE TABLE olist_raw.orders (
    order_id                       text,
    customer_id                    text,
    order_status                   text,
    order_purchase_timestamp       text,
    order_approved_at              text,
    order_delivered_carrier_date   text,
    order_delivered_customer_date  text,
    order_estimated_delivery_date  text
);

CREATE TABLE olist_raw.order_items (
    order_id             text,
    order_item_id        text,
    product_id           text,
    seller_id            text,
    shipping_limit_date  text,
    price                text,
    freight_value        text
);

CREATE TABLE olist_raw.order_payments (
    order_id              text,
    payment_sequential    text,
    payment_type          text,
    payment_installments  text,
    payment_value         text
);

CREATE TABLE olist_raw.order_reviews (
    review_id                text,
    order_id                 text,
    review_score             text,
    review_comment_title     text,
    review_comment_message   text,
    review_creation_date     text,
    review_answer_timestamp  text
);

CREATE TABLE olist_raw.products (
    product_id                  text,
    product_category_name       text,
    product_name_lenght         text,
    product_description_lenght  text,
    product_photos_qty          text,
    product_weight_g            text,
    product_length_cm           text,
    product_height_cm           text,
    product_width_cm            text
);

CREATE TABLE olist_raw.sellers (
    seller_id               text,
    seller_zip_code_prefix  text,
    seller_city             text,
    seller_state            text
);

CREATE TABLE olist_raw.category_translation (
    product_category_name          text,
    product_category_name_english  text
);
