# Portfólio de análise de dados

Cinco projetos que terminam em uma **decisão**, não em um gráfico. Todos usam dados reais, rodam com um comando e têm testes automáticos.

| Projeto | Pergunta | Resposta curta | Técnicas |
|---|---|---|---|
| [1. Prop 99](01-controle-sintetico-prop99) | A lei antitabaco da Califórnia reduziu o consumo? | Queda estimada de 13%, mas a evidência até 1992 ainda não é conclusiva (p = 0,11) | Controle sintético, placebos |
| [2. Atrasos aéreos](02-atrasos-aereos-ajustados) | Qual companhia falha mais em condições iguais? | A diferença é real: 17% na Delta contra 36% na ExpressJet | SQL (DuckDB), efeitos fixos, erro agrupado |
| [3. Capacidade de bicicletas](03-capacidade-bikeshare) | Quantas bicicletas deixar prontas a cada hora? | Uma regra simples captura quase todo o ganho; o modelo soma mais 3% | Regressão quantílica, backtest, custo assimétrico |
| [4. Política de crédito](04-politica-credito) | Quem aprovar para maximizar o lucro? | Aprovar 62% dos pedidos; idade e estado civil não fazem falta | Scorecard WoE, calibração, análise de viés |
| [5. Pricing](05-pricing-escolha-discreta) | Quando um desconto se paga? | Desconto geral exige margem de 68% do preço; cupom dirigido, de 30% | Logit, elasticidade, bootstrap |

## Como rodar

Cada pasta é independente e pode virar um repositório próprio. Testado em Python 3.13.

```bash
cd 01-controle-sintetico-prop99
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python src/analise.py   # recria tudo em reports/
python -m pytest        # rode dentro da pasta do projeto
```

Em cada projeto: `data/` tem a base, `src/analise.py` a análise, `tests/` os testes e `reports/` os gráficos e o `resultados.json`, de onde saem os números dos READMEs.
