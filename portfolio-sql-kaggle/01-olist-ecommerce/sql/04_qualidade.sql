/* =============================================================================
   04 · QUALIDADE DE DADOS — testes automatizados (estilo dbt tests, em SQL puro)
   -----------------------------------------------------------------------------
   Cada teste devolve o nº de linhas que FALHARAM. Severidade:
     - 'erro'  -> derruba o pipeline (RAISE EXCEPTION no final);
     - 'aviso' -> só reporta (problema conhecido da fonte, documentado).
   O histórico fica em olist_dw.dq_resultados, para acompanhar a evolução.
   ============================================================================= */

CREATE TABLE IF NOT EXISTS olist_dw.dq_resultados (
    execucao    timestamptz NOT NULL DEFAULT now(),
    teste       text        NOT NULL,
    severidade  text        NOT NULL CHECK (severidade IN ('erro', 'aviso')),
    falhas      bigint      NOT NULL,
    PRIMARY KEY (execucao, teste)
);

INSERT INTO olist_dw.dq_resultados (teste, severidade, falhas)
VALUES
-- Completude: nenhum item pode se perder entre staging e DW
('itens_staging_vs_dw', 'erro',
    (SELECT abs((SELECT count(*) FROM olist_stg.order_items)
              - (SELECT count(*) FROM olist_dw.fct_itens)))),

-- Unicidade da chave natural na dimensão de cliente
('cliente_unique_id_duplicado', 'erro',
    (SELECT count(*) FROM (SELECT customer_unique_id FROM olist_dw.dim_cliente
                           GROUP BY 1 HAVING count(*) > 1) d)),

-- Toda pessoa tem exatamente uma "primeira compra"
('cliente_sem_primeira_compra', 'erro',
    (SELECT count(*) FROM olist_dw.dim_cliente c
     WHERE NOT EXISTS (SELECT 1 FROM olist_dw.fct_pedidos f
                       WHERE f.cliente_sk = c.cliente_sk AND f.ordem_compra_cliente = 1))),

-- Sequência de itens 1..n sem buracos dentro do pedido
('item_seq_com_buraco', 'erro',
    (SELECT count(*) FROM (SELECT order_id FROM olist_dw.fct_itens GROUP BY order_id
                           HAVING max(item_seq) <> count(*)) x)),

-- Conciliação financeira: pago x (itens + frete), tolerância de R$ 1
('pagamento_diverge_do_pedido', 'aviso',
    (SELECT count(*) FROM olist_dw.fct_pedidos
     WHERE valor_pago IS NOT NULL AND abs(valor_pago - valor_total) > 1)),

-- Pedido entregue sem data de entrega (problema conhecido da fonte)
('entregue_sem_data', 'aviso',
    (SELECT count(*) FROM olist_stg.orders WHERE flag_entregue_sem_data)),

-- Datas fora de ordem (aprovação antes da compra etc.)
('datas_fora_de_ordem', 'aviso',
    (SELECT count(*) FROM olist_stg.orders WHERE flag_datas_fora_ordem)),

-- Pedidos sem nenhum item (ex.: cancelados/indisponíveis)
('pedido_sem_item', 'aviso',
    (SELECT count(*) FROM olist_dw.fct_pedidos WHERE qtd_itens = 0)),

-- Reviews que apontam para pedido inexistente
('review_orfa', 'aviso',
    (SELECT count(*) FROM olist_stg.order_reviews r
     WHERE NOT EXISTS (SELECT 1 FROM olist_stg.orders o WHERE o.order_id = r.order_id))),

-- Cobertura de geolocalização (CEP sem coordenada)
('cliente_sem_geolocalizacao', 'aviso',
    (SELECT count(*) FROM olist_dw.dim_cliente WHERE lat IS NULL)),

-- Frescor: o dado mais recente não pode ser futuro
('compra_no_futuro', 'erro',
    (SELECT count(*) FROM olist_dw.fct_pedidos WHERE comprado_em > now()));

\echo '--- Resultado dos testes de qualidade ---'
SELECT teste, severidade, falhas,
       CASE WHEN falhas = 0 THEN 'ok' WHEN severidade = 'erro' THEN 'FALHOU' ELSE 'atenção' END AS status
FROM olist_dw.dq_resultados
WHERE execucao = (SELECT max(execucao) FROM olist_dw.dq_resultados)
ORDER BY severidade, falhas DESC, teste;

DO $$
DECLARE
    v_falhas text;
BEGIN
    SELECT string_agg(teste || '=' || falhas, ', ')
      INTO v_falhas
      FROM olist_dw.dq_resultados
     WHERE execucao = (SELECT max(execucao) FROM olist_dw.dq_resultados)
       AND severidade = 'erro' AND falhas > 0;

    IF v_falhas IS NOT NULL THEN
        RAISE EXCEPTION 'Testes de qualidade com severidade erro falharam: %', v_falhas;
    END IF;
END $$;
