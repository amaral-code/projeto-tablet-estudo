/* =============================================================================
   03 · MODELO — SCD tipo 2 + fato particionada
   -----------------------------------------------------------------------------
   - dim_produto é SCD tipo 2: o mesmo StockCode muda de descrição ao longo do
     tempo. Cada versão tem um intervalo de vigência (tsrange), e uma
     EXCLUSION CONSTRAINT impede, no próprio banco, duas versões sobrepostas
     do mesmo produto. As versões saem de um "gaps and islands" com LAG.
   - fct_linhas é particionada por ano (RANGE) -> partition pruning nas
     consultas por período e manutenção barata (DETACH/DROP de ano antigo).
   - dim_cliente: país = o mais frequente do cliente (mode()).
   ============================================================================= */

DROP SCHEMA IF EXISTS retail_dw CASCADE;
CREATE SCHEMA retail_dw;
CREATE EXTENSION IF NOT EXISTS btree_gist;   -- permite "=" dentro de EXCLUDE USING gist

-- -----------------------------------------------------------------------------
-- dim_produto (SCD2)
-- -----------------------------------------------------------------------------
CREATE TABLE retail_dw.dim_produto (
    produto_sk   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stock_code   text      NOT NULL,
    descricao    text      NOT NULL,
    versao       smallint  NOT NULL,
    vigencia     tsrange   NOT NULL,
    atual        boolean   NOT NULL,
    UNIQUE (stock_code, versao),
    -- regra de negócio garantida pelo banco: vigências do mesmo produto não se sobrepõem
    EXCLUDE USING gist (stock_code WITH =, vigencia WITH &&)
);

INSERT INTO retail_dw.dim_produto (stock_code, descricao, versao, vigencia, atual)
WITH linhas AS (
    SELECT stock_code, descricao, data_fatura
    FROM retail_stg.transacoes
    WHERE descricao IS NOT NULL
      AND tipo_linha IN ('venda', 'servico_taxa', 'cancelamento')
),
marcadas AS (   -- 1 quando a descrição muda em relação à linha anterior do produto
    SELECT *,
           CASE WHEN descricao IS DISTINCT FROM lag(descricao) OVER w THEN 1 ELSE 0 END AS mudou
    FROM linhas
    WINDOW w AS (PARTITION BY stock_code ORDER BY data_fatura, descricao)
),
ilhas AS (      -- soma acumulada das mudanças = id da "ilha" (versão)
    SELECT *, sum(mudou) OVER (PARTITION BY stock_code ORDER BY data_fatura, descricao) AS ilha
    FROM marcadas
),
versoes AS (
    SELECT stock_code, ilha, min(descricao) AS descricao, min(data_fatura) AS inicio
    FROM ilhas
    GROUP BY stock_code, ilha
),
-- Ruído: descrição que vale só por instantes (mesma fatura) vira várias versões
-- com início idêntico; mantemos a primeira de cada instante.
sem_empate AS (
    SELECT DISTINCT ON (stock_code, inicio) *
    FROM versoes
    ORDER BY stock_code, inicio, ilha
)
SELECT stock_code,
       descricao,
       row_number() OVER w,
       -- 1ª versão vale desde sempre; a última, até "infinito"
       tsrange(CASE WHEN row_number() OVER w = 1 THEN '-infinity'::timestamp ELSE inicio END,
               coalesce(lead(inicio) OVER w, 'infinity'::timestamp), '[)'),
       lead(inicio) OVER w IS NULL
FROM sem_empate
WINDOW w AS (PARTITION BY stock_code ORDER BY inicio);

-- Produtos que só aparecem sem descrição ainda precisam existir na dimensão
INSERT INTO retail_dw.dim_produto (stock_code, descricao, versao, vigencia, atual)
SELECT DISTINCT stock_code, '(sem descrição)', 1, tsrange('-infinity', 'infinity'), true
FROM retail_stg.transacoes t
WHERE NOT EXISTS (SELECT 1 FROM retail_dw.dim_produto p WHERE p.stock_code = t.stock_code);

-- -----------------------------------------------------------------------------
-- dim_cliente
-- -----------------------------------------------------------------------------
CREATE TABLE retail_dw.dim_cliente (
    cliente_id      integer PRIMARY KEY,
    pais            text    NOT NULL,
    primeira_compra timestamp NOT NULL,
    coorte_mes      date      NOT NULL
);

INSERT INTO retail_dw.dim_cliente
SELECT cliente_id,
       mode() WITHIN GROUP (ORDER BY pais),
       min(data_fatura),
       date_trunc('month', min(data_fatura))::date
FROM retail_stg.transacoes
WHERE cliente_id IS NOT NULL AND tipo_linha = 'venda'
GROUP BY cliente_id;

-- -----------------------------------------------------------------------------
-- fct_linhas: particionada por ano da fatura
-- -----------------------------------------------------------------------------
CREATE TABLE retail_dw.fct_linhas (
    linha_id     bigint        NOT NULL,
    invoice      text          NOT NULL,
    data_fatura  timestamp     NOT NULL,
    produto_sk   integer       NOT NULL REFERENCES retail_dw.dim_produto,
    cliente_id   integer       REFERENCES retail_dw.dim_cliente,   -- NULL = cliente anônimo
    pais         text,
    tipo_linha   text          NOT NULL CHECK (tipo_linha IN ('venda','cancelamento','ajuste','servico_taxa')),
    quantidade   integer       NOT NULL,
    preco        numeric(12,2) NOT NULL,
    valor        numeric(14,2) NOT NULL,
    outlier      boolean       NOT NULL,
    PRIMARY KEY (linha_id, data_fatura)        -- a chave de partição precisa estar na PK
) PARTITION BY RANGE (data_fatura);

-- Cria uma partição por ano do período carregado (dinâmico, sem hardcode)
DO $$
DECLARE
    a int;
BEGIN
    FOR a IN SELECT generate_series(extract(year FROM min(data_fatura))::int,
                                    extract(year FROM max(data_fatura))::int)
             FROM retail_stg.transacoes
    LOOP
        EXECUTE format('CREATE TABLE retail_dw.fct_linhas_%s PARTITION OF retail_dw.fct_linhas
                        FOR VALUES FROM (%L) TO (%L)', a, make_date(a, 1, 1), make_date(a + 1, 1, 1));
    END LOOP;
END $$;
CREATE TABLE retail_dw.fct_linhas_default PARTITION OF retail_dw.fct_linhas DEFAULT;

-- Resolve a versão do produto VIGENTE na data da fatura (join temporal com @>)
INSERT INTO retail_dw.fct_linhas
SELECT t.linha_id, t.invoice, t.data_fatura, p.produto_sk,
       CASE WHEN c.cliente_id IS NOT NULL THEN t.cliente_id END,
       t.pais, t.tipo_linha, t.quantidade, t.preco, t.valor, t.outlier
FROM retail_stg.transacoes t
JOIN retail_dw.dim_produto p
  ON p.stock_code = t.stock_code
 AND p.vigencia @> t.data_fatura
LEFT JOIN retail_dw.dim_cliente c ON c.cliente_id = t.cliente_id;

-- Índices criados no pai propagam para todas as partições
CREATE INDEX ON retail_dw.fct_linhas (cliente_id, data_fatura) WHERE cliente_id IS NOT NULL;
CREATE INDEX ON retail_dw.fct_linhas (invoice);
CREATE INDEX ON retail_dw.fct_linhas (produto_sk);

ANALYZE retail_dw.dim_produto, retail_dw.dim_cliente, retail_dw.fct_linhas;

-- -----------------------------------------------------------------------------
-- View de consumo: vendas líquidas "limpas" (o que o negócio chama de venda)
-- -----------------------------------------------------------------------------
CREATE VIEW retail_dw.vw_vendas_validas AS
SELECT f.*, p.stock_code, p.descricao
FROM retail_dw.fct_linhas f
JOIN retail_dw.dim_produto p USING (produto_sk)
WHERE f.tipo_linha IN ('venda', 'cancelamento')
  AND NOT f.outlier;

\echo '--- Partições e linhas ---'
SELECT tableoid::regclass AS particao, count(*) AS linhas,
       min(data_fatura)::date AS de, max(data_fatura)::date AS ate
FROM retail_dw.fct_linhas
GROUP BY tableoid
ORDER BY 1;

\echo '--- SCD2: produtos com mais versões de descrição ---'
SELECT stock_code, count(*) AS versoes,
       string_agg(descricao || ' [' || coalesce(lower(vigencia)::date::text, '...') || ']', '  →  ' ORDER BY versao) AS historico
FROM retail_dw.dim_produto
GROUP BY stock_code
HAVING count(*) > 1
ORDER BY versoes DESC, stock_code
LIMIT 5;
