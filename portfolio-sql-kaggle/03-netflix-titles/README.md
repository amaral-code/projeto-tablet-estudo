# 03 · Catálogo Netflix: manipulação de strings, 3FN e grafos em SQL

**Dataset:** [Netflix Movies and TV Shows](https://www.kaggle.com/datasets/shivamb/netflix-shows): cerca de 8.800 títulos, com elenco, diretores, países e gêneros guardados como **listas separadas por vírgula** dentro de uma única coluna.

## Manipulação de strings (`02_staging.sql`)

| Problema no CSV | Solução em SQL |
|-----------------|----------------|
| `cast`, `director`, `country`, `listed_in` são listas em texto | `string_to_table(..., ',') WITH ORDINALITY`: explode a lista **mantendo a ordem** (posição 1 = protagonista / país principal) |
| `"Brazil,"` (vírgula sobrando) e espaços | `btrim` + descarte de item vazio |
| `date_added` por extenso, às vezes com espaço na frente (`" August 4, 2017"`) | `to_date(..., 'FMMonth FMDD, YYYY')` |
| `duration` mistura `"90 min"` e `"2 Seasons"` | `regexp_match` com grupo de captura, separando em `duracao_min` e `temporadas` |
| Em 3 filmes a duração caiu na coluna `rating` (`"74 min"`) | detecta o padrão e **destroca** as colunas |
| `CAST` é palavra reservada | coluna entre aspas na raw (`"cast"`) |

## Modelo relacional (`03_modelo.sql`)

```mermaid
erDiagram
    titulo ||--o{ titulo_pessoa : ""
    pessoa ||--o{ titulo_pessoa : "ator / diretor"
    titulo ||--o{ titulo_pais   : ""
    pais   ||--o{ titulo_pais   : ""
    titulo ||--o{ titulo_genero : ""
    genero ||--o{ titulo_genero : ""
    rating ||--o{ titulo        : "faixa etária"
```

- Uma pessoa que **atua e dirige** é uma só linha em `pessoa`; o papel fica na tabela-ponte.
- `CHECK`: filme tem minutos, série tem temporadas, e nunca os dois.
- `rating` é uma tabela de domínio que mapeia cada classificação para uma faixa etária (regra de negócio em dado, não em `CASE` espalhado pelo código).
- Uma coluna `tsvector` gerada e com pesos (título A, descrição B) tem índice GIN, e `pg_trgm` tem outro índice GIN no título.
- `vw_catalogo` desnormaliza de novo com `string_agg ... ORDER BY`, para quem consome em planilha.

## Perguntas (`05_analises.sql`)

| # | Pergunta | Técnicas |
|---|----------|----------|
| P1 | Como o catálogo cresceu? Filmes ou séries? | pivot com `FILTER`, acumulado |
| P2 | Quanto tempo um título leva para chegar à Netflix? | mediana por década (`percentile_disc`) |
| P3 | Quais países crescem no catálogo? | janelas de 3 anos comparáveis, `RANK` |
| P4 | Quais gêneros aparecem juntos? | self-join na ponte + **índice de Jaccard** |
| P5 | Quais duplas ator e diretor mais repetem parceria? | self-join + `string_agg` ordenado |
| P6 | **Graus de separação** entre atores | **CTE recursiva** fazendo BFS **por nível** (fronteira + visitados em arrays), que não explode como a recursão ingênua por caminhos |
| P7 | Como se distribui a duração dos filmes? | histograma em texto com `width_bucket` + `repeat('█')`, percentis em array |
| P8 | Qual o perfil etário de cada país? | pivot % com tabela de domínio |
| P9 | Busca "detective & (murder \| heist)" e "midnite kingdon" (com erro de digitação) | `to_tsquery`, `ts_rank`, `ts_headline`; `similarity`, operador `%` |
| P10 | Qual gênero é a "assinatura" de cada país? | índice de especialização (share no país ÷ share global) + `DISTINCT ON` |

## Testes de qualidade (`04_qualidade.sql`)

O teste principal **reconstrói** a contagem de gêneros a partir do texto original e compara com a tabela-ponte, o que prova que a explosão das listas não perdeu nem duplicou itens. Também há testes para filme sem duração, série sem temporadas, título adicionado antes do lançamento e pessoa duplicada por diferença de caixa.

## Como rodar

```bash
scripts/rodar_projeto.sh 03-netflix-titles data/kaggle/netflix
```

## Principais achados

> Preencha depois de rodar com os dados reais (`resultados/kaggle/03-netflix-titles.txt`): a evolução da % de séries, os países que mais crescem e quantos graus separam o ator mais frequente do resto do elenco.
