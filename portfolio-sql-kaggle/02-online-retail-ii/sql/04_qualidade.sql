/* =============================================================================
   04 · QUALIDADE DE DADOS
   -----------------------------------------------------------------------------
   Mesmo padrão do projeto 01: cada teste conta falhas; 'erro' derruba o pipeline.
   ============================================================================= */

CREATE TABLE retail_dw.dq_resultados (
    teste       text   PRIMARY KEY,
    severidade  text   NOT NULL CHECK (severidade IN ('erro', 'aviso')),
    falhas      bigint NOT NULL
);

INSERT INTO retail_dw.dq_resultados VALUES
-- Toda linha da staging chegou na fato (o join temporal do SCD2 não pode perder linha)
('linhas_staging_vs_fato', 'erro',
    (SELECT abs((SELECT count(*) FROM retail_stg.transacoes) - (SELECT count(*) FROM retail_dw.fct_linhas)))),

-- SCD2: exatamente uma versão "atual" por produto
('scd2_versao_atual_unica', 'erro',
    (SELECT count(*) FROM (SELECT stock_code FROM retail_dw.dim_produto
                           GROUP BY stock_code HAVING count(*) FILTER (WHERE atual) <> 1) x)),

-- SCD2: vigências contíguas (fim de uma = início da próxima, sem buraco)
('scd2_vigencia_com_buraco', 'erro',
    (SELECT count(*) FROM (
        SELECT upper(vigencia) AS fim,
               lead(lower(vigencia)) OVER (PARTITION BY stock_code ORDER BY versao) AS prox_inicio
        FROM retail_dw.dim_produto) x
     WHERE prox_inicio IS NOT NULL AND fim <> prox_inicio)),

-- Nada caiu na partição DEFAULT (seria sinal de partição faltando)
('linhas_na_particao_default', 'erro',
    (SELECT count(*) FROM retail_dw.fct_linhas_default)),

-- Sinal correto por tipo de linha
('venda_com_quantidade_negativa', 'erro',
    (SELECT count(*) FROM retail_dw.fct_linhas WHERE tipo_linha = 'venda' AND quantidade <= 0)),
('cancelamento_com_quantidade_positiva', 'aviso',
    (SELECT count(*) FROM retail_dw.fct_linhas WHERE tipo_linha = 'cancelamento' AND quantidade > 0)),

-- Cancelamento devolvendo mais do que foi comprado na venda casada
('devolucao_maior_que_venda', 'aviso',
    (SELECT count(*) FROM retail_stg.devolucoes d
     JOIN retail_stg.transacoes v ON v.linha_id = d.linha_venda
     WHERE d.qtd_devolvida > v.quantidade)),

-- Cancelamento sem venda correspondente (venda anterior ao período do dataset)
('cancelamento_sem_venda_original', 'aviso',
    (SELECT count(*) FROM retail_stg.devolucoes WHERE linha_venda IS NULL)),

-- Preço unitário diverge muito do preço típico do produto (> 5x a mediana)
('preco_fora_do_padrao', 'aviso',
    (WITH med AS (SELECT stock_code, percentile_cont(0.5) WITHIN GROUP (ORDER BY preco) AS mediana
                  FROM retail_stg.transacoes WHERE tipo_linha = 'venda' GROUP BY stock_code)
     SELECT count(*) FROM retail_stg.transacoes t JOIN med USING (stock_code)
     WHERE t.tipo_linha = 'venda' AND t.preco > 5 * med.mediana));

\echo '--- Resultado dos testes de qualidade ---'
SELECT teste, severidade, falhas,
       CASE WHEN falhas = 0 THEN 'ok' WHEN severidade = 'erro' THEN 'FALHOU' ELSE 'atenção' END AS status
FROM retail_dw.dq_resultados
ORDER BY severidade, falhas DESC, teste;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM retail_dw.dq_resultados WHERE severidade = 'erro' AND falhas > 0) THEN
        RAISE EXCEPTION 'Testes de qualidade falharam: %',
            (SELECT string_agg(teste || '=' || falhas, ', ')
               FROM retail_dw.dq_resultados WHERE severidade = 'erro' AND falhas > 0);
    END IF;
END $$;
