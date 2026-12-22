# Qual companhia aérea falha mais em condições iguais?

Rankings de pontualidade misturam a companhia com a rota, o dia e o horário em que ela voa. Este projeto compara as companhias **na mesma rota, no mesmo dia e na mesma hora**, em 336.776 voos que saíram de Nova York em 2013.

"Falha" é voo cancelado, desviado ou que chegou com mais de 15 minutos de atraso.

## Resposta

**A diferença entre companhias é real.** Eu esperava que o ajuste a reduzisse, mas a distância entre a melhor e a pior passou de 17 para 19 pontos percentuais.

- **Delta** é a melhor: 16,9% de falhas ajustadas, abaixo de todas as outras.
- **ExpressJet** é a pior: 35,8%.
- **Virgin America** lidera o ranking bruto, mas cai para o empate técnico com a American depois do ajuste. Ela voava em condições mais fáceis.

![Ranking](reports/1-ranking.png)

## Outros achados

**O horário importa tanto quanto a companhia.** A falha sai de 11% às 5h e chega a 39% às 21h.

![Por hora](reports/2-por-hora.png)

**O atraso se propaga.** Quando a mesma aeronave já saiu de Nova York com mais de 1 hora de atraso no dia, o voo seguinte falha 66% das vezes, contra 29% quando a saída anterior foi no horário (já descontados companhia, rota, dia e hora).

**Ignorar cancelamentos favorece algumas companhias.** A Endeavor tem 6,3% de voos sem chegada registrada. Contando só os voos realizados, a falha dela cairia de 29,7% para 24,9%.

## O que fazer com isso

- **Quem compra passagens corporativas:** priorizar voos pela manhã rende tanto quanto escolher a companhia.
- **Quem opera:** proteger as primeiras saídas do dia e manter folga após atrasos acima de 1 hora, onde o efeito dominó é maior.

## Método

1. O SQL em [`sql/`](sql) cria a tabela de voos, o ranking bruto e a sequência diária de cada aeronave com `lag`.
2. Uma regressão linear com efeitos fixos de rota, data e hora isola a companhia. Só entram rotas com pelo menos duas companhias (82% dos voos).
3. O intervalo de confiança é agrupado por dia, porque uma tempestade atrasa centenas de voos juntos.

O ponto "Bruta" do gráfico usa os mesmos voos da taxa ajustada, para a comparação ser direta.

## Limitações

- ExpressJet, Endeavor e Envoy são regionais que voam para as grandes. Parte da falha delas pode vir de decisões da contratante, como cancelar primeiro o voo regional.
- Tipo de aeronave não foi controlado, por ser uma escolha da própria companhia.
- US Airways e Southwest têm pouco mais da metade dos voos em rotas disputadas; o resultado delas representa só essa parte.
- O efeito dominó só enxerga saídas de Nova York, não o trecho de volta. É associação, não prova de causa.
- O DOT conta atraso a partir de 15 minutos; aqui o corte é acima de 15.

## Dados

`voos.parquet`: base `nycflights13` (CC0), com dados do Bureau of Transportation Statistics dos EUA.

## Rodar

`pip install -r requirements.txt`, depois `python src/analise.py` e `python -m pytest`.
