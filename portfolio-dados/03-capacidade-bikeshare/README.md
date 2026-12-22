# Quantas bicicletas deixar prontas a cada hora?

Se falta bicicleta, perde-se a viagem e talvez o cliente. Se sobra, paga-se por algo parado. Quando a falta custa mais, **prever a média é mirar no alvo errado**: o certo é um quantil mais alto da demanda.

Com a falta custando 4 vezes a sobra, o alvo é o quantil 80% (problema do jornaleiro: 4 / (4 + 1)).

## Resposta

**Comece pela regra simples: use o maior valor do mesmo dia e hora nas últimas 4 semanas.** Ela corta o custo em 23% e cabe em uma planilha. O modelo quantílico chega a 25%.

| Política | Custo por hora | Economia | Viagens perdidas |
|---|---|---|---|
| Média das últimas 4 semanas (base) | 88,7 | | 9,7% |
| Modelo que prevê a média | 76,0 | 14% | 6,8% |
| Média + folga fixa | 74,7 | 16% | 4,1% |
| **Maior das últimas 4 semanas** | **68,6** | **23%** | **2,3%** |
| Quantil recalibrado | 67,8 | 24% | 2,7% |
| **Modelo quantílico** | **66,3** | **25%** | **2,1%** |
| *Quantil com clima perfeito (teto teórico)* | *60,9* | *31%* | *3,1%* |

Contra a regra simples, o modelo economiza mais **3,4%** (IC 95%: 0,4% a 6,3%). O ganho existe, mas é pequeno, e precisa pagar a manutenção de um modelo em produção.

![Custo por política](reports/1-custo-por-politica.png)

## A escolha depende do custo da falta

Custo por hora em cada cenário (o menor em negrito):

| Falta custa | Média 4 semanas | Maior 4 semanas | Modelo da média | Quantil |
|---|---|---|---|---|
| 1x a sobra | **41,1** | 57,2 | 42,4 | 41,3 |
| 2x | 57,0 | 61,0 | 53,6 | **53,2** |
| 4x | 88,7 | 68,6 | 76,0 | **66,3** |
| 9x | 168,2 | 87,6 | 131,9 | **83,2** |

Com custos iguais, a média simples resolve. O valor do modelo é se adaptar quando o custo muda, o que a regra fixa não faz. Por isso, **estimar o custo real da falta vale mais do que refinar o algoritmo**.

![Uma semana](reports/2-semana.png)

## Método

- **Backtest de origem móvel:** para cada mês de julho a dezembro, o modelo treina só com o passado (4.395 horas testadas).
- **Sem espiar o futuro:** só entram informações com 24 horas ou mais. O clima do momento aparece apenas no teto teórico, que mostra quanto valeria uma previsão perfeita do tempo.
- **Horas ausentes:** faltam 115 horas no arquivo. Os atrasos são calculados por data e hora, não por linha, para não desalinhar a série.
- **Incerteza:** bootstrap de semanas inteiras.

**Uma correção no caminho:** a primeira versão usava o dia do ano como variável. Todo dia de teste era inédito e a árvore não extrapola; o custo do quantil era 77,8. Removi a variável, e o custo caiu para 66,3. Como vi o resultado do teste antes de mudar, o desempenho em dados novos pode ser um pouco pior.

## Limitações

- A base registra viagens **realizadas**. Onde faltou bicicleta, a demanda real foi maior e não aparece.
- É o total da cidade. A operação precisa decidir por estação, com redistribuição entre elas.
- Uma bicicleta pode fazer mais de uma viagem por hora; aqui, cada viagem exige uma.
- Os custos 4 e 1 são premissas, e há só um ano de dados.

## Dados

`bikeshare.csv`: Capital Bikeshare, Washington, 2011 (Fanaee-T e Gama, UCI), na versão do pacote `ISLP`.

## Rodar

`pip install -r requirements.txt`, depois `python src/analise.py` (cerca de 35 segundos com 4 núcleos) e `python -m pytest`.
