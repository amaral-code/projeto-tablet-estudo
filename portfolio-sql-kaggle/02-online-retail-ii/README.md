# 02 · Online Retail II: limpeza transacional, SCD2 e particionamento

**Dataset:** [Online Retail II (UCI)](https://www.kaggle.com/datasets/mashlakov/online-retail-ii-uci): cerca de 1 milhão de linhas de faturas de um varejista online do Reino Unido, de dez/2009 a dez/2011. Cada linha é um produto dentro de uma fatura.

Este é um dataset muito usado para treinar limpeza de dados: tem cancelamentos, ajustes de estoque, linhas que não são produto, clientes anônimos, duplicatas e outliers absurdos.

## Limpeza (`02_staging.sql`)

| Problema | Tratamento |
|----------|-----------|
| Linhas duplicadas idênticas | `DISTINCT`, com a cópia extra registrada na quarentena |
| `Customer ID` como float (`13085.0`) | regex + `split_part` → `integer` |
| Fatura `C…` (cancelamento, qtd negativa) | classificada como `cancelamento` e **casada com a venda original** via `LATERAL … LIMIT 1` |
| Fatura `A…`, preço 0, qtd negativa sem `C` | `ajuste`, fora da receita |
| `POST`, `M`, `BANK CHARGES`, `AMAZONFEE`… | `servico_taxa`: só é produto quem segue o padrão `^\d{5}[A-Z]{0,2}$` |
| Quantidade absurda (ex.: 80.995 unidades) | outlier pela regra de Tukey (Q3 + 3·IQR) **por produto**, mais um limite absoluto |
| Data em 2 formatos (Kaggle e Excel original) | função `to_ts` aceita os dois |
| ~20% das linhas sem cliente | mantidas, porque são receita, mas ficam fora das análises por cliente |

## Modelo (`03_modelo.sql`)

- **`dim_produto` como SCD tipo 2.** O mesmo `StockCode` muda de descrição com o tempo. As versões são detectadas com *gaps & islands* (`LAG` + soma acumulada), e cada versão tem uma vigência `tsrange`. A constraint
  `EXCLUDE USING gist (stock_code WITH =, vigencia WITH &&)` faz o banco **recusar versões sobrepostas**.
- **Join temporal:** cada linha da fato aponta para a versão vigente na data da fatura (`vigencia @> data_fatura`).
- **`fct_linhas` particionada por ano** (`PARTITION BY RANGE`). As partições são criadas por SQL dinâmico a partir do período carregado, sem datas fixas no código. Também há uma partição `DEFAULT`, e um teste de qualidade garante que ela fique vazia.

## Perguntas de negócio (`05_analises.sql`)

| # | Pergunta | Técnicas |
|---|----------|----------|
| P1 | Receita bruta, devoluções e líquida por mês | `FILTER` |
| P2 | Curva ABC: quais produtos fazem 80% da receita? | acumulado com janela; o item que cruza os 80% continua na classe A |
| P3 | Quais produtos são comprados juntos? | market basket: suporte, confiança e **lift**, com poda por suporte mínimo |
| P4 | Quanto vale um cliente em 3, 6 e 12 meses? | curva de LTV por coorte trimestral, com flag de coorte "imatura" |
| P5 | Quem está em churn? | limiar **personalizado**: p90 do intervalo entre compras de cada cliente |
| P6 | Quantos meses seguidos os clientes compram? | gaps & islands com `make_interval` |
| P7 | Receita por país | `ROLLUP` com subtotal por região e total |
| P8 | Quais produtos são mais devolvidos? | devolução casada com a venda e mediana de dias até devolver |
| P9 | A troca de descrição afetou as vendas? | consulta na SCD2 |

## Testes de qualidade (`04_qualidade.sql`)

Severidade **erro**: linhas perdidas no join temporal, mais de uma versão "atual" por produto, vigências com buraco, linhas na partição `DEFAULT` e venda com quantidade negativa.
Severidade **aviso**: cancelamento sem venda original (a compra aconteceu antes de dez/2009), devolução maior que a venda e preço fora do padrão.

## Performance (`06_performance.sql`)

- `EXPLAIN` mostra o **partition pruning**: só a partição do ano consultado é lida.
- `DETACH PARTITION` arquiva um ano inteiro com uma operação de metadado, em vez de um `DELETE` gigante. A demonstração roda dentro de uma transação desfeita com `ROLLBACK`.
- Top-N por grupo com `LATERAL`, apoiado no índice `(cliente_id, data_fatura)`.

## Como rodar

```bash
scripts/rodar_projeto.sh 02-online-retail-ii data/kaggle/online_retail
```

Se o CSV der `invalid byte sequence for encoding "UTF8"`, acrescente `LATIN1` como 3ª coluna em `carga.txt`.

## Principais achados

> Preencha depois de rodar com os dados reais (`resultados/kaggle/02-online-retail-ii.txt`): a taxa de devolução, quantos % dos produtos são classe A, os pares com maior lift e a fatia de clientes em churn.
