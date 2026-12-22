# A Proposition 99 reduziu o consumo de cigarros?

Em janeiro de 1989 a Califórnia aumentou o imposto do cigarro em 25 centavos por maço e financiou campanhas antitabaco. O consumo já vinha caindo antes, então comparar antes e depois não basta. **Quanto da queda se deve à lei?**

## Resposta

O consumo ficou em média **11 maços por habitante por ano abaixo do esperado** entre 1989 e 1992 (−13%), e a diferença cresceu até quase 14 maços em 1992. São cerca de 1,3 bilhão de maços em quatro anos.

**A evidência é sugestiva, não conclusiva.** No teste de placebo, 3 dos 36 estados sem a lei tiveram desvio relativo maior que o da Califórnia (p = 0,11).

![Califórnia real e sintética](reports/1-real-vs-sintetica.png)

## Método

O controle sintético monta uma "Califórnia sem lei" com a média ponderada de outros estados que melhor reproduz o consumo de 1970 a 1988. Os pesos ficaram em Utah (39%), Montana (24%), Nevada (21%), Connecticut (11%) e New Hampshire (5%), muito próximo do estudo original de Abadie, Diamond e Hainmueller (2010): os quatro primeiros também estão lá, e o quinto, Colorado, não existe nesta base.

Estados com programa antitabaco próprio ou aumento grande de imposto ficaram fora da comparação, como no estudo original.

## O resultado se sustenta?

| Teste | Efeito (maços/hab.) | Leitura |
|---|---|---|
| **Estimativa principal** | **−11,1** | |
| Incluindo todos os estados | −11,0 | Não depende da exclusão |
| Retirando um doador por vez | −12,0 a −7,7 | O sinal nunca muda; o tamanho, sim |
| Ajuste desde 1963 | −14,5 | Mesmo sentido, efeito maior |
| Lei falsa em 1983 | −3,9 | Deveria dar perto de zero |
| Diferença em diferenças simples | −18,6 | Exagera: a Califórnia já caía mais rápido |

A lei falsa de 1983 é o alerta mais importante: parte da queda pode ser uma tendência própria da Califórnia que o método não capturou.

![Placebos](reports/2-placebos.png)

## Limitações

- A base termina em 1992. O artigo original vai até 2000 e, com mais anos, encontra evidência mais forte.
- Os dados medem **vendas**, não consumo. Compras em estados vizinhos e contrabando contariam como queda.
- O ajuste usa só o histórico de vendas, sem renda, preço ou idade da população.
- Imposto e campanha começaram juntos, então não dá para separar os efeitos.

## Dados

`cigar.csv`: painel de 46 estados de 1963 a 1992 (Baltagi), extraído do conjunto `Cigar` do pacote R `plm`.

## Rodar

`pip install -r requirements.txt`, depois `python src/analise.py` e `python -m pytest`.
