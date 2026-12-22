# Quando um desconto se paga?

Um desconto aumenta as vendas, mas também dá dinheiro a quem compraria de qualquer jeito. Com 1.070 compras de suco de laranja entre duas marcas, Citrus Hill (CH) e Minute Maid (MM), este projeto calcula **a margem mínima para uma promoção da Minute Maid dar lucro**.

## Resposta

**Não faça desconto geral; use cupom dirigido.** Para US$ 0,20 de desconto se pagarem:

| Público | Ganho de participação | Margem mínima por unidade | % do preço médio |
|---|---|---|---|
| Todos | +6,9 p.p. | US$ 1,34 (1,05 a 1,78) | 68% |
| Leais à MM | +5,3 p.p. | US$ 3,36 (2,52 a 4,71) | 171%, impossível |
| Divididos | +11,1 p.p. | US$ 0,97 (0,79 a 1,25) | 49% |
| **Leais à CH** | +4,5 p.p. | **US$ 0,58 (0,48 a 0,75)** | **30%** |

O maior ganho de vendas está nos divididos, mas o desconto **mais fácil de pagar** é o dos leais à concorrente: quase ninguém ali compraria MM pelo preço cheio, então pouco desconto é desperdiçado.

![Margem mínima](reports/2-margem-minima.png)

## Por que margem mínima?

A base não tem custos, e inventar um produziria um "preço ótimo" sem fundamento. A margem mínima vira a pergunta ao contrário: quem conhece o próprio custo compara e decide.

> margem mínima = desconto × participação com desconto ÷ ganho de participação

## Método

- **Logit** da escolha com o preço das duas marcas, lealdade e loja. Elasticidade-preço da MM: **−1,7** (IC 95%: −2,3 a −1,2).
- **Teste em semanas futuras:** treina nas primeiras semanas e prevê as últimas 303 compras. AUC de 0,90, contra 0,78 sem a lealdade.
- **Incerteza:** bootstrap por loja e semana, porque quem compra junto vê os mesmos preços.
- **Robustez:** com um modelo separado por segmento, a ordem se mantém (US$ 5,83, 0,88 e 0,61).

Sem controlar a lealdade, o ganho estimado de um desconto de US$ 0,20 sobe de 6,9 para 9,8 p.p.

![Resposta por lealdade](reports/1-resposta-por-lealdade.png)

## Limitações

- Só há quem comprou uma das duas marcas. O modelo mede **troca de marca**, não aumento do consumo total nem estoque em casa. Se o desconto atrair compras novas, a margem mínima real é menor.
- A lealdade é calculada a partir de compras passadas, que também dependeram de preço. Parte do efeito de longo prazo do desconto fica escondida nela.
- Os preços não foram sorteados. O ideal é confirmar com um teste A/B de cupons antes de escalar.
- A base não identifica o cliente, então compras repetidas da mesma pessoa contam como independentes dentro do modelo.

## Dados

`oj.csv`: conjunto `OJ` do livro *An Introduction to Statistical Learning*, pacote `ISLP`.

## Rodar

`pip install -r requirements.txt`, depois `python src/analise.py` e `python -m pytest`.
