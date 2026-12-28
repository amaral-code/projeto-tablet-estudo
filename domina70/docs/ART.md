# Direção de arte

## A ideia

Um tabuleiro de areia visto de cima, com peças grandes de contorno grosso, como brinquedos de madeira pintada. Quem toma o mapa é a tinta: o território é cor chapada e forte sobre areia clara. Numa miniatura de 100 pixels ainda dá para ver quem está ganhando.

## Regras de desenho

- Contorno único em berinjela escura (`#2A1636`), nunca preto puro. Espessura igual em todas as peças.
- Cor chapada com uma sombra em bloco, sem degradê e sem brilho de vidro.
- Luz sempre de cima à esquerda, sombra oval no chão.
- Cabeça grande, corpo curto, sem rosto detalhado. O herói tem capa e lança, o soldado tem escudo.
- Egito com respeito: linho, faixa na cabeça, tijolo de barro, pilono, papiro e palmeira. Sem múmia, sem maldição, sem deus como piada.

## Paleta do mundo

| Uso | Cor |
|---|---|
| Areia (neutro) | `#F0D59A` e `#E8C985` |
| Água | `#3FB8AF`, espuma `#D8F5E6` |
| Montanha | `#B4603F` e `#8C4530` |
| Contorno e textos escuros | `#2A1636` |
| Papel claro da interface | `#FFF8E7` |
| Ação e destaque | `#FFC21A` |
| Domar | `#FF5D8F` |
| Caçar | `#F07A1F` |

## Impérios: cor e símbolo

Cor nunca é a única pista. Cada império tem um símbolo repetido no próprio território, na bandeira, na barra do topo e no minimapa final.

| Império | Cor | Símbolo |
|---|---|---|
| Você | lápis-lazúli `#2F5BEA` | estrela |
| 2 | carmim `#E23D4B` | triângulo |
| 3 | verde `#1FA35B` | folha |
| 4 | roxo `#8A46D8` | lua |
| 5 | laranja `#F28A1C` | sol |
| 6 | magenta `#E04FA8` | onda |

Você é sempre azul com estrela, em toda partida.

## Letra

- **Lalezar** para números grandes, título e botões: letra de cartaz pintado, grossa e com curva.
- **Cairo** para textos curtos.

As duas têm licença livre (OFL) e vão dentro do jogo.

## Movimento

- A tinta avança do posto para fora, com frente clara, em cerca de 0,7 segundo.
- Peça que nasce cai do alto, amassa e volta. Peça que some vira poeira.
- Tudo que o herói acerta treme e solta um número.

## Personagens por raridade

- Todos dividem o mesmo corpo, o rosto e o contorno. O que separa um do outro é a **cabeça**: chapéu, cabelo ou máscara que se reconhece só pela sombra, em 40 pixels.
- A cor da raridade fica na moldura da loja (cinza, verde, azul, roxo, dourado), nunca no personagem: a cor dele na partida é a do império.
- Cinco roupas, da comum à lendária: troca de cor, depois peça nova, depois capa, e por fim ombreiras douradas com brilho.
- Secreto aparece como sombra na loja, com a façanha escrita.
- Braço tem ombro, cotovelo e mão. As poses ficam em `ARMS` (`src/render/art/people.ts`): parado, ferramenta e remo. A mão fecha na frente do cabo.
- Chefe tem mais que o dobro do tamanho do herói, uma coroa ou um brilho no peito e uma cor que não é de império nenhum.

## Cena de início e loja

- A cena de início é uma pintura parada com peças por cima: herói, bando, lobo, barco, bandeiras e gaivotas. Cada peça é pintada uma vez e só se desloca ou gira, devagar. Nada pisca nem treme.
- Item da loja é objeto com luz e raios atrás, nunca só um símbolo. Pacote é cena: os heróis no tapete do castelo, os cinco desastres em quadros.
- O chefe de pedra é feito de blocos com três tons, uma luz de cima à esquerda e vida crescendo em cima: musgo, broto, flor e cogumelo. O brilho fica só no cristal do peito e nos olhos.
- Natureza e construções: volume primeiro, textura depois, em poucos traços grandes. Copa é feita de tufos com um contorno só em volta (`clumps`); parede tem no máximo metade das pedras marcada (`masonry`); telha é escama (`tiles`). Risco que parece rosto não entra.
