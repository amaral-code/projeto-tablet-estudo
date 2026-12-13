# Portfólio SQL: 3 projetos com datasets do Kaggle (PostgreSQL 16)

Três pipelines de dados de ponta a ponta, escritos só em SQL: carga, limpeza, modelagem, testes de qualidade, análises de negócio e performance. Cada um usa um dataset público e conhecido do Kaggle, e cada um mostra um conjunto diferente de competências.

| # | Projeto | Dataset (Kaggle) | Foco principal |
|---|---------|------------------|----------------|
| 01 | [E-commerce brasileiro](01-olist-ecommerce/) | [`olistbr/brazilian-ecommerce`](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) | **Modelagem dimensional** (star schema), coortes, RFM, SLA logístico, materialized view |
| 02 | [Varejo online](02-online-retail-ii/) | [`mashlakov/online-retail-ii-uci`](https://www.kaggle.com/datasets/mashlakov/online-retail-ii-uci) | **Limpeza de dados transacionais**, SCD tipo 2, particionamento, market basket, churn |
| 03 | [Catálogo Netflix](03-netflix-titles/) | [`shivamb/netflix-shows`](https://www.kaggle.com/datasets/shivamb/netflix-shows) | **Manipulação de strings**, normalização (3FN), CTE recursiva em grafo, full-text search |

## Arquitetura (igual nos 3 projetos)

```mermaid
flowchart LR
    CSV[CSV do Kaggle] -->|COPY FROM STDIN| RAW[raw<br/>tudo TEXT, cópia fiel]
    RAW -->|tipagem, limpeza,<br/>quarentena| STG[staging]
    STG -->|chaves, constraints,<br/>regras de negócio| DW[modelo<br/>dw / 3FN]
    DW --> DQ{testes de<br/>qualidade}
    DQ -->|ok| AN[análises]
    DQ -->|erro| X[pipeline para]
    DW --> MART[mart / views<br/>para BI]
```

- **raw**: todas as colunas como `TEXT`. A carga nunca quebra por causa de uma linha suja.
- **staging**: cast seguro (`pg_input_is_valid`, do PG16), padronização e deduplicação. O que é descartado vai para uma tabela de **quarentena**, em JSONB e com o motivo, para nada sumir sem rastro.
- **modelo**: PK, FK, `CHECK`, `EXCLUDE` e colunas geradas, para que o banco garanta as regras.
- **qualidade**: testes no estilo dbt, em SQL puro. Severidade `erro` interrompe o pipeline; `aviso` só documenta problemas conhecidos da fonte.

## Competências demonstradas

| Tema | Onde |
|------|------|
| Funções de janela: `LAG/LEAD`, `NTILE`, `RANK/DENSE_RANK`, frames `ROWS BETWEEN`, `FIRST_VALUE` | 01·P1, P3, P4, P10 · 02·P2, P5 |
| Agregação avançada: `FILTER`, `GROUPING SETS`, `ROLLUP`, `percentile_cont`, `mode()`, `corr`, `regr_slope` | 01·P5, P6, P7, P9 · 02·P7 |
| Gaps & islands | 02·SCD2 e P6 |
| CTE recursiva (BFS em grafo, por nível) | 03·P6 |
| `LATERAL` (top-N por grupo e casamento de devolução com venda) | 02·staging, 06 |
| Modelagem dimensional e surrogate keys | 01·03_dw_modelo |
| SCD tipo 2 com `tsrange` + `EXCLUDE USING gist` | 02·03_modelo |
| Particionamento declarativo, pruning, `DETACH` | 02·03_modelo, 06 |
| Normalização 3FN de colunas multivaloradas (`string_to_table WITH ORDINALITY`) | 03·02_staging, 03_modelo |
| Regex: `regexp_match`, `regexp_replace`, validação de formato | 02·02, 03·02 |
| Full-text (`tsvector`, `ts_rank`, `ts_headline`) e fuzzy search (`pg_trgm`) | 03·P9 |
| Índices: parcial, covering (`INCLUDE`), BRIN, expressão, GIN; `EXPLAIN` | 01·06, 03·03 |
| Materialized view com `REFRESH CONCURRENTLY` | 01·06 |
| Qualidade de dados automatizada + CI | `*/04_qualidade.sql`, `.github/workflows` |
| PL/pgSQL e SQL dinâmico (`format`, `EXECUTE`) | 02·03_modelo |

## Como rodar

Requisitos: PostgreSQL 16+, `psql` e Python 3 (só para gerar a amostra; usa apenas a biblioteca padrão).

```bash
# 1) banco (ou use um PostgreSQL 16 que você já tenha)
docker compose up -d
export PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres PGDATABASE=portfolio

# 2a) rodar tudo com DADOS DE AMOSTRA (gerados na hora, sem conta no Kaggle)
scripts/rodar_tudo.sh

# 2b) rodar com os DADOS REAIS do Kaggle
pip install kaggle            # e coloque seu token em ~/.kaggle/kaggle.json
scripts/baixar_kaggle.sh      # baixa para data/kaggle/
scripts/rodar_tudo.sh kaggle  # saída salva em resultados/kaggle/
```

Para rodar um projeto só: `scripts/rodar_projeto.sh 02-online-retail-ii data/kaggle/online_retail`.

> **Sobre a amostra:** `scripts/gerar_amostra.py` cria CSVs com o mesmo layout dos arquivos do Kaggle e com a mesma sujeira deles (duplicatas, IDs como float, datas com espaço, cancelamentos, coluna trocada…). Ela existe para o CI e para testar sem baixar nada. **Os números da amostra são sintéticos.** As conclusões de negócio devem sair da execução com os dados reais (`resultados/kaggle/`).

## Estrutura

```
portfolio-sql-kaggle/
├── 01-olist-ecommerce/      carga.txt + sql/01..06
├── 02-online-retail-ii/     carga.txt + sql/01..06
├── 03-netflix-titles/       carga.txt + sql/01..05
├── scripts/
│   ├── baixar_kaggle.sh     download via Kaggle CLI
│   ├── gerar_amostra.py     dados sintéticos com o layout do Kaggle
│   ├── rodar_projeto.sh     raw -> carga -> 02..06 (para no 1º erro)
│   └── rodar_tudo.sh
├── docker-compose.yml
└── .github/workflows/ci.yml roda os 3 pipelines a cada push
```

## Convenções

- Um arquivo por camada, numerado na ordem de execução, e todos idempotentes (`DROP SCHEMA ... CASCADE` no início).
- Um schema por camada e por projeto (`olist_raw`, `olist_stg`, `olist_dw`, `olist_mart`…). Os 3 projetos convivem no mesmo banco.
- Cada análise começa com a pergunta de negócio que responde e explica no comentário o *porquê* das decisões menos óbvias.
- `psql -v ON_ERROR_STOP=1`: qualquer erro interrompe o pipeline.
