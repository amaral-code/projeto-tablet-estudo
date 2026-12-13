/* =============================================================================
   01 · RAW — Online Retail II (UCI / Kaggle: mashlakov/online-retail-ii-uci)
   -----------------------------------------------------------------------------
   ~1 milhão de linhas de um varejista online do Reino Unido (dez/2009 a dez/2011).
   Uma linha = um produto dentro de uma fatura (Invoice).
   Tudo TEXT: o arquivo traz "Customer ID" como float ("13085.0"), faturas com
   prefixo C (cancelamento) e A (ajuste), quantidades negativas etc.
   ============================================================================= */

DROP SCHEMA IF EXISTS retail_raw CASCADE;
CREATE SCHEMA retail_raw;

CREATE TABLE retail_raw.transactions (
    invoice       text,
    stock_code    text,
    description   text,
    quantity      text,
    invoice_date  text,
    price         text,
    customer_id   text,   -- "Customer ID" no CSV
    country       text
);
