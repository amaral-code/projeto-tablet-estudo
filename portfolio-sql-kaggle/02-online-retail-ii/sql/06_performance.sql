/* =============================================================================
   06 · PERFORMANCE — partition pruning e manutenção por partição
   ============================================================================= */

\echo '--- Partition pruning: só a partição de 2011 é lida ---'
EXPLAIN (COSTS OFF)
SELECT sum(valor)
FROM retail_dw.fct_linhas
WHERE data_fatura >= '2011-03-01' AND data_fatura < '2011-04-01';

\echo '--- Árvore de partições e tamanho em disco ---'
SELECT relid::regclass                                    AS tabela,
       parentrelid::regclass                              AS pai,
       isleaf                                             AS folha,
       pg_size_pretty(pg_total_relation_size(relid))      AS tamanho
FROM pg_partition_tree('retail_dw.fct_linhas');

-- Arquivamento de um ano inteiro = operação de metadado (instantânea),
-- em vez de um DELETE gigante que gera bloat e WAL.
-- Demonstração dentro de uma transação que é desfeita:
BEGIN;
ALTER TABLE retail_dw.fct_linhas DETACH PARTITION retail_dw.fct_linhas_2009;
\echo '--- Após DETACH de 2009 (rollback em seguida) ---'
SELECT min(data_fatura)::date AS primeira_data_visivel FROM retail_dw.fct_linhas;
ROLLBACK;

\echo '--- Top-N por grupo com LATERAL: 3 últimas faturas de 5 clientes (usa o índice cliente_id, data_fatura) ---'
SELECT c.cliente_id, u.invoice, u.data_fatura::date AS dia, u.valor
FROM (SELECT cliente_id FROM retail_dw.dim_cliente ORDER BY cliente_id LIMIT 5) c
CROSS JOIN LATERAL (
    SELECT invoice, max(data_fatura) AS data_fatura, round(sum(valor), 2) AS valor
    FROM retail_dw.fct_linhas f
    WHERE f.cliente_id = c.cliente_id AND f.tipo_linha = 'venda'
    GROUP BY invoice
    ORDER BY max(data_fatura) DESC
    LIMIT 3
) u
ORDER BY c.cliente_id, u.data_fatura DESC;
