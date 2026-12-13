/* =============================================================================
   03 · DW — modelo dimensional (star schema)
   -----------------------------------------------------------------------------
        dim_data ─┐
     dim_cliente ─┼── fct_pedidos (1 linha por pedido)
                  │        │
     dim_produto ─┼── fct_itens  (1 linha por item de pedido)
    dim_vendedor ─┘

   Decisões:
   - Surrogate keys (identity) nas dimensões; a chave natural fica com UNIQUE.
   - dim_cliente é a PESSOA (customer_unique_id), não o customer_id do pedido —
     sem isso, recompra e retenção ficam zeradas (erro clássico neste dataset).
   - Métricas de logística calculadas uma vez na fato (dias de entrega, atraso),
     para todas as análises usarem a mesma definição.
   - Valores do pedido vêm da soma dos itens; pagamento fica separado para
     permitir conciliação (ver 04_qualidade.sql).
   - Constraints de verdade (PK, FK, CHECK): o banco garante a integridade.
   ============================================================================= */

DROP SCHEMA IF EXISTS olist_dw CASCADE;
CREATE SCHEMA olist_dw;

-- -----------------------------------------------------------------------------
-- dim_data: calendário gerado (cobre todo o período com folga)
-- -----------------------------------------------------------------------------
CREATE TABLE olist_dw.dim_data (
    data_sk        integer  PRIMARY KEY,          -- AAAAMMDD
    data           date     NOT NULL UNIQUE,
    ano            smallint NOT NULL,
    trimestre      smallint NOT NULL,
    mes            smallint NOT NULL,
    nome_mes       text     NOT NULL,
    ano_mes        date     NOT NULL,             -- 1º dia do mês, ótimo p/ GROUP BY
    dia_semana     smallint NOT NULL,             -- 1 = segunda ... 7 = domingo (ISO)
    nome_dia       text     NOT NULL,
    fim_de_semana  boolean  NOT NULL
);

INSERT INTO olist_dw.dim_data
SELECT to_char(d, 'YYYYMMDD')::int,
       d,
       extract(year    FROM d),
       extract(quarter FROM d),
       extract(month   FROM d),
       (ARRAY['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'])[extract(month FROM d)],
       date_trunc('month', d)::date,
       extract(isodow FROM d),
       (ARRAY['seg','ter','qua','qui','sex','sáb','dom'])[extract(isodow FROM d)],
       extract(isodow FROM d) IN (6, 7)
FROM generate_series(
        (SELECT date_trunc('year', min(purchased_at))::date FROM olist_stg.orders),
        (SELECT (date_trunc('year', max(coalesce(delivered_customer_at, purchased_at))) + interval '1 year - 1 day')::date
           FROM olist_stg.orders),
        interval '1 day') AS g(d);

-- -----------------------------------------------------------------------------
-- dim_cliente: uma linha por pessoa; localização = a do pedido mais recente
-- -----------------------------------------------------------------------------
CREATE TABLE olist_dw.dim_cliente (
    cliente_sk          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_unique_id  text    NOT NULL UNIQUE,
    cep_prefixo         char(5),
    cidade              text,
    uf                  char(2),
    lat                 numeric(9,6),
    lng                 numeric(9,6)
);

INSERT INTO olist_dw.dim_cliente (customer_unique_id, cep_prefixo, cidade, uf, lat, lng)
SELECT DISTINCT ON (c.customer_unique_id)
       c.customer_unique_id, c.zip_prefix, c.city, c.state, g.lat, g.lng
FROM olist_stg.customers c
JOIN olist_stg.orders o USING (customer_id)
LEFT JOIN olist_stg.geolocation g ON g.zip_prefix = c.zip_prefix
ORDER BY c.customer_unique_id, o.purchased_at DESC;

-- -----------------------------------------------------------------------------
-- dim_vendedor / dim_produto
-- -----------------------------------------------------------------------------
CREATE TABLE olist_dw.dim_vendedor (
    vendedor_sk  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seller_id    text    NOT NULL UNIQUE,
    cep_prefixo  char(5),
    cidade       text,
    uf           char(2),
    lat          numeric(9,6),
    lng          numeric(9,6)
);

INSERT INTO olist_dw.dim_vendedor (seller_id, cep_prefixo, cidade, uf, lat, lng)
SELECT s.seller_id, s.zip_prefix, s.city, s.state, g.lat, g.lng
FROM olist_stg.sellers s
LEFT JOIN olist_stg.geolocation g USING (zip_prefix);

CREATE TABLE olist_dw.dim_produto (
    produto_sk     integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id     text    NOT NULL UNIQUE,
    categoria      text    NOT NULL,
    categoria_en   text    NOT NULL,
    qtd_fotos      integer,
    peso_g         integer CHECK (peso_g >= 0),
    volume_cm3     integer CHECK (volume_cm3 >= 0)
);

INSERT INTO olist_dw.dim_produto (product_id, categoria, categoria_en, qtd_fotos, peso_g, volume_cm3)
SELECT product_id, category_pt, category_en, photos_qty, weight_g, volume_cm3
FROM olist_stg.products;

-- -----------------------------------------------------------------------------
-- fct_pedidos: grão = pedido
-- -----------------------------------------------------------------------------
CREATE TABLE olist_dw.fct_pedidos (
    order_id               text          PRIMARY KEY,
    cliente_sk             integer       NOT NULL REFERENCES olist_dw.dim_cliente,
    data_compra_sk         integer       NOT NULL REFERENCES olist_dw.dim_data,
    comprado_em            timestamp     NOT NULL,
    status                 text          NOT NULL,
    qtd_itens              smallint      NOT NULL DEFAULT 0,
    qtd_vendedores         smallint      NOT NULL DEFAULT 0,
    valor_itens            numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_itens >= 0),
    valor_frete            numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_frete >= 0),
    valor_pago             numeric(12,2),
    forma_pagamento        text,          -- forma principal (maior valor)
    parcelas               smallint,
    nota_review            smallint       CHECK (nota_review BETWEEN 1 AND 5),
    -- logística (NULL quando não entregue ou com datas inconsistentes)
    dias_aprovacao         numeric(6,2),
    dias_entrega           numeric(6,2),
    dias_atraso            integer,       -- positivo = atrasou; negativo = adiantou
    entregue_no_prazo      boolean,
    ordem_compra_cliente   smallint       NOT NULL,  -- 1 = primeira compra da pessoa
    valor_total            numeric(12,2)  GENERATED ALWAYS AS (valor_itens + valor_frete) STORED
);

INSERT INTO olist_dw.fct_pedidos
WITH itens AS (
    SELECT order_id,
           count(*)                  AS qtd_itens,
           count(DISTINCT seller_id) AS qtd_vendedores,
           sum(price)                AS valor_itens,
           sum(freight_value)        AS valor_frete
    FROM olist_stg.order_items
    GROUP BY order_id
),
pagamentos AS (
    SELECT order_id,
           sum(payment_value) AS valor_pago,
           -- forma "principal" = a de maior valor; desempate determinístico
           (array_agg(payment_type ORDER BY payment_value DESC, payment_sequential))[1] AS forma_pagamento,
           max(installments)  AS parcelas
    FROM olist_stg.order_payments
    GROUP BY order_id
)
SELECT o.order_id,
       dc.cliente_sk,
       to_char(o.purchased_at, 'YYYYMMDD')::int,
       o.purchased_at,
       o.order_status,
       coalesce(i.qtd_itens, 0),
       coalesce(i.qtd_vendedores, 0),
       coalesce(i.valor_itens, 0),
       coalesce(i.valor_frete, 0),
       p.valor_pago,
       p.forma_pagamento,
       p.parcelas,
       r.score,
       round((extract(epoch FROM o.approved_at - o.purchased_at) / 86400)::numeric, 2),
       CASE WHEN NOT o.flag_datas_fora_ordem
            THEN round((extract(epoch FROM o.delivered_customer_at - o.purchased_at) / 86400)::numeric, 2) END,
       CASE WHEN NOT o.flag_datas_fora_ordem
            THEN o.delivered_customer_at::date - o.estimated_delivery_date END,
       CASE WHEN NOT o.flag_datas_fora_ordem AND o.delivered_customer_at IS NOT NULL
            THEN o.delivered_customer_at::date <= o.estimated_delivery_date END,
       row_number() OVER (PARTITION BY c.customer_unique_id ORDER BY o.purchased_at, o.order_id)
FROM olist_stg.orders o
JOIN olist_stg.customers  c  USING (customer_id)
JOIN olist_dw.dim_cliente dc ON dc.customer_unique_id = c.customer_unique_id
LEFT JOIN itens      i USING (order_id)
LEFT JOIN pagamentos p USING (order_id)
LEFT JOIN olist_stg.order_reviews r USING (order_id);

-- -----------------------------------------------------------------------------
-- fct_itens: grão = item do pedido
-- -----------------------------------------------------------------------------
CREATE TABLE olist_dw.fct_itens (
    order_id        text          NOT NULL REFERENCES olist_dw.fct_pedidos,
    item_seq        smallint      NOT NULL,
    produto_sk      integer       NOT NULL REFERENCES olist_dw.dim_produto,
    vendedor_sk     integer       NOT NULL REFERENCES olist_dw.dim_vendedor,
    cliente_sk      integer       NOT NULL REFERENCES olist_dw.dim_cliente,
    data_compra_sk  integer       NOT NULL REFERENCES olist_dw.dim_data,
    preco           numeric(12,2) NOT NULL CHECK (preco >= 0),
    frete           numeric(12,2) NOT NULL CHECK (frete >= 0),
    distancia_km    numeric(8,1),  -- vendedor -> cliente (haversine)
    PRIMARY KEY (order_id, item_seq)
);

-- Distância em linha reta pela fórmula de haversine (raio médio da Terra 6371 km)
CREATE FUNCTION olist_dw.haversine_km(lat1 numeric, lng1 numeric, lat2 numeric, lng2 numeric)
RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
RETURN round((2 * 6371 * asin(sqrt(
           sin(radians(lat2 - lat1) / 2) ^ 2
         + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2
       )))::numeric, 1);

INSERT INTO olist_dw.fct_itens
SELECT i.order_id,
       i.order_item_id,
       dp.produto_sk,
       dv.vendedor_sk,
       f.cliente_sk,
       f.data_compra_sk,
       i.price,
       i.freight_value,
       olist_dw.haversine_km(dv.lat, dv.lng, dc.lat, dc.lng)
FROM olist_stg.order_items i
JOIN olist_dw.fct_pedidos   f  USING (order_id)
JOIN olist_dw.dim_produto   dp USING (product_id)
JOIN olist_dw.dim_vendedor  dv USING (seller_id)
JOIN olist_dw.dim_cliente   dc ON dc.cliente_sk = f.cliente_sk;

-- Índices de FK (o PostgreSQL NÃO cria sozinho) — essenciais para joins e DELETE em cascata
CREATE INDEX ON olist_dw.fct_pedidos (cliente_sk);
CREATE INDEX ON olist_dw.fct_pedidos (data_compra_sk);
CREATE INDEX ON olist_dw.fct_itens (produto_sk);
CREATE INDEX ON olist_dw.fct_itens (vendedor_sk);
CREATE INDEX ON olist_dw.fct_itens (cliente_sk);

ANALYZE olist_dw.dim_data, olist_dw.dim_cliente, olist_dw.dim_vendedor,
        olist_dw.dim_produto, olist_dw.fct_pedidos, olist_dw.fct_itens;

COMMENT ON TABLE olist_dw.fct_pedidos IS 'Grão: 1 linha por pedido. Valores = soma dos itens; pagamento separado p/ conciliação.';
COMMENT ON COLUMN olist_dw.fct_pedidos.dias_atraso IS 'data de entrega - data estimada (dias). >0 = atraso';
COMMENT ON COLUMN olist_dw.fct_pedidos.ordem_compra_cliente IS '1 = primeira compra da pessoa (customer_unique_id)';

\echo '--- Linhas no DW ---'
SELECT 'dim_cliente' AS tabela, count(*) FROM olist_dw.dim_cliente
UNION ALL SELECT 'dim_vendedor', count(*) FROM olist_dw.dim_vendedor
UNION ALL SELECT 'dim_produto',  count(*) FROM olist_dw.dim_produto
UNION ALL SELECT 'fct_pedidos',  count(*) FROM olist_dw.fct_pedidos
UNION ALL SELECT 'fct_itens',    count(*) FROM olist_dw.fct_itens;
