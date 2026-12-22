# Quem aprovar no crédito?

Um modelo de risco só tem valor quando vira regra de decisão. Este projeto transforma a probabilidade de calote em uma **política de aprovação por lucro esperado** e testa se ela trata bem os clientes. São 4.454 contratos, 28% deles maus pagadores.

## Resposta

Aprovar todo mundo dá prejuízo. A política aprova **62% dos pedidos**, reduz a inadimplência de 28% para **12%** e transforma um prejuízo de 5,9 mil em lucro de **85,6 mil** a cada mil pedidos (unidade monetária da base).

![Curva de lucro](reports/1-curva-de-lucro.png)

## Decisões

**1. Scorecard em vez de boosting.** O boosting acerta um pouco mais, mas o ganho de lucro não se distingue de zero. Sem ganho claro, fica o modelo que dá para explicar ao cliente e ao auditor.

| | AUC | Aprovação | Inadimplência | Lucro por mil pedidos |
|---|---|---|---|---|
| **Scorecard (WoE + logística)** | 0,838 | 62,3% | 12,4% | 85,6 mil |
| Boosting | 0,848 | 61,9% | 11,4% | 88,3 mil |

Diferença: +2,7 mil (IC 95%: −0,7 mil a +6,0 mil).

**2. Idade e estado civil ficam fora.** Incluí-los mudaria o lucro em 0,2 mil (IC 95%: −0,6 mil a +1,0 mil). Não há motivo econômico para usá-los.

**3. Mas tirar a idade não elimina a diferença entre idades.**

| Idade | Maus pagadores | Aprovação | Bons pagadores aprovados |
|---|---|---|---|
| 18 a 25 | 37,0% | 41,2% | **54,9%** |
| 26 a 35 | 27,0% | 62,6% | 75,1% |
| 36 a 50 | 29,1% | 64,9% | 80,4% |
| 51 ou mais | 18,9% | 78,3% | **86,2%** |

Quase metade dos jovens que pagariam em dia é recusada. Uma causa provável é o tempo de emprego, a variável mais informativa do modelo, que naturalmente é menor entre os jovens. **Recomendação:** testar limite inicial menor para esse grupo em vez de recusar.

## Método

- **Corte por contrato:** aprova quando a probabilidade de calote é menor que margem / (margem + perda). A fórmula vem das premissas, sem procurar o melhor corte nos dados.
- **Probabilidades fora da amostra:** validação cruzada de 5 partes, repetida 5 vezes. A transformação WoE é refeita em cada treino, para não vazar informação.
- **Calibração conferida,** porque o corte depende do valor da probabilidade, não só da ordem.
- **Dado ausente é uma categoria própria:** não informar a renda também é informação.

![Calibração](reports/2-calibracao.png)

## E se as premissas mudarem?

Lucro por mil pedidos, com a política e (entre parênteses) aprovando todos:

| Margem ao ano | Perda de 40% | Perda de 55% | Perda de 70% |
|---|---|---|---|
| 8% | 54,7 mil (−14,8 mil) | 46,0 mil (−63,6 mil) | 39,8 mil (−112,4 mil) |
| 12% | 98,9 mil (42,9 mil) | **85,6 mil (−5,9 mil)** | 76,6 mil (−54,7 mil) |
| 18% | 171,4 mil (129,5 mil) | 153,8 mil (80,7 mil) | 138,8 mil (31,8 mil) |

A política vence em todos os cenários.

## Limitações

- Margem de 12% ao ano e perda de 55% são **premissas**, não dados da base.
- A base só tem contratos já classificados. Clientes recusados no passado não aparecem, e o modelo pode errar com eles.
- Não há data, então não dá para testar a estabilidade no tempo. Em produção, isso é obrigatório.
- O lucro ignora custo de captação variável, cobrança e pagamento antecipado.

## Dados

`credit_data.csv`: conjunto `credit_data` do pacote R `modeldata`.

## Rodar

`pip install -r requirements.txt`, depois `python src/analise.py` e `python -m pytest`.
