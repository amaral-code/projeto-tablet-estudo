# 01 · E-commerce brasileiro (Olist): modelagem dimensional e análise de clientes

**Dataset:** [Brazilian E-Commerce Public Dataset by Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce): cerca de 100 mil pedidos de 2016 a 2018, em 9 arquivos relacionados (pedidos, itens, pagamentos, avaliações, clientes, vendedores, produtos, geolocalização e tradução de categorias).

## Perguntas de negócio

| # | Pergunta | Técnicas |
|---|----------|----------|
| P1 | Como a receita evolui mês a mês? Qual o crescimento MoM e YoY? | `generate_series` para não pular meses, `LAG`, média móvel com `ROWS BETWEEN`, acumulado no ano |
| P2 | Quantos clientes voltam a comprar 1, 2, 3, 6 e 12 meses depois? | coorte por mês de 1ª compra, `age()`, `count(DISTINCT) FILTER` |
| P3 | Quem são os clientes Campeões, Novos, Em risco e Hibernando? | RFM com `NTILE(5)` e faixas fixas de frequência (por quê: ~97% compram uma vez só) |
| P4 | Quantos % dos vendedores fazem 80% da receita? | Pareto com `SUM() OVER (ORDER BY ...)` |
| P5 | Quais estados têm o pior SLA de entrega? | `percentile_cont` (mediana e p90), `RANK`, `HAVING` para amostra mínima |
| P6 | O atraso derruba a nota da avaliação? | faixas de atraso, `corr()` |
| P7 | Como o cliente paga? O parcelamento sobe o ticket? | `GROUPING SETS` com subtotal e total, `GROUPING()` |
| P8 | Quais são as 3 categorias líderes em cada região? | `DENSE_RANK() OVER (PARTITION BY ...)` |
| P9 | Quanto o frete cresce com a distância? | haversine em função SQL `IMMUTABLE`, `width_bucket`, `regr_slope` |
| P10 | Quanto tempo leva até a 2ª compra? | `LEAD`, mediana |
| P11 | Em que dia e horário as pessoas compram? | pivot com `FILTER` |

## Modelo

```mermaid
erDiagram
    dim_cliente  ||--o{ fct_pedidos : faz
    dim_data     ||--o{ fct_pedidos : "data da compra"
    fct_pedidos  ||--|{ fct_itens   : contem
    dim_produto  ||--o{ fct_itens   : ""
    dim_vendedor ||--o{ fct_itens   : ""
    dim_cliente {
        int cliente_sk PK
        text customer_unique_id UK
        char uf
    }
    fct_pedidos {
        text order_id PK
        int cliente_sk FK
        numeric valor_total
        int dias_atraso
        smallint ordem_compra_cliente
    }
    fct_itens {
        text order_id PK
        smallint item_seq PK
        numeric preco
        numeric frete
        numeric distancia_km
    }
```

## Armadilhas do dataset (e como foram tratadas)

1. **`customer_id` não é o cliente.** O Olist gera um `customer_id` novo a cada pedido; a pessoa é o `customer_unique_id`. Quem modela pelo `customer_id` encontra recompra zero. Por isso `dim_cliente` usa o `customer_unique_id`.
2. **Geolocalização com vários pontos por CEP, alguns fora do Brasil.** Os pontos fora do Brasil são filtrados por bounding box e mandados para a quarentena. Cada CEP fica com a mediana das coordenadas, que resiste melhor a outliers do que a média.
3. **CEP perdeu o zero à esquerda** (`1001` → `01001`): corrigido com `lpad`.
4. **Cidades escritas de várias formas** ("São Paulo", "sao paulo"): a função `normaliza_texto` é `IMMUTABLE`, então também pode ser usada em índice de expressão.
5. **`review_id` repetido e pedido com mais de uma avaliação**: fica a avaliação mais recente por pedido (`DISTINCT ON`), e as outras vão para a quarentena.
6. **Pedido `delivered` sem data de entrega e datas fora de ordem**: viram flags em colunas geradas. O pedido continua contando na receita, mas sai das métricas de logística.
7. **`payment_type = 'not_defined'`** com valor zero: vai para a quarentena.
8. **Colunas com erro de digitação** (`product_name_lenght`): ficam iguais na raw, para a carga ser auditável, e são corrigidas na staging.

## Testes de qualidade (`04_qualidade.sql`)

Os testes de severidade **erro** interrompem o pipeline: perda de itens entre staging e DW, chave natural duplicada, pessoa sem "primeira compra", buraco na sequência de itens e compra com data futura.
Os de severidade **aviso** documentam problemas da fonte: divergência entre o valor pago e o valor do pedido, review órfã e CEP sem coordenada.
O histórico de execuções fica em `olist_dw.dq_resultados`.

## Performance (`06_performance.sql`)

- `mv_kpis_diarios` é uma materialized view com `UNIQUE INDEX`, o que permite `REFRESH CONCURRENTLY` sem bloquear o BI.
- O índice parcial com `INCLUDE` guarda só os pedidos atrasados (menos de 10% da tabela).
- O BRIN em `comprado_em` ocupa poucos KB, enquanto um B-tree ocuparia MBs.
- `EXPLAIN` antes e depois mostra o ganho.

## Como rodar

```bash
scripts/rodar_projeto.sh 01-olist-ecommerce data/kaggle/olist
```

## Principais achados

> Preencha depois de rodar com os dados reais (`resultados/kaggle/01-olist-ecommerce.txt`). Exemplos do que vale destacar: a taxa de recompra (P10), as UFs com pior SLA (P5) e a diferença de nota entre pedidos atrasados e no prazo (P6).
