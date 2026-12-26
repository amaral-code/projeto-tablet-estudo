# Contrato entre os agentes

Este arquivo diz o que cada parte promete às outras. Quem mudar uma promessa muda este arquivo no mesmo commit.

## 1. Direção de arte

O jogo deixa de ser cartoon. O alvo é **3D realista pré-renderizado**, como os clássicos de estratégia vistos de cima: volume, material crível (tecido, couro, bronze, pelo, pedra, areia, neve), luz de sol com sombra, cor natural. Sem contorno preto. Sem sangue: quem cai some numa nuvem de poeira.

- Tudo é original. Os modelos são construídos por código em `tools/bake/` e renderizados com Blender (Cycles). Nada de imagem baixada.
- Civilizações com respeito: roupa e arquitetura inspiradas em referência histórica, sem caricatura, sem divindade como inimigo ou piada, sem símbolo religioso ou político moderno.
- Proporção humana realista (cerca de 6,5 cabeças; mãos e arma um pouco maiores para ler em tela pequena).
- Leitura vem antes do detalhe: a peça precisa ser reconhecida com 100 pixels de altura, em cima de qualquer bioma.

## 2. Sprites

Tudo sai de `tools/bake/kit.py`: mesma câmera, mesma luz, mesma escala para todos.

| Item | Valor |
|---|---|
| Escala | 80 pixels por célula do mapa. 1 unidade do Blender = 1 célula |
| Câmera | ortográfica, 50 graus acima do horizonte, olhando do sul para o norte |
| Sol | da esquerda, um pouco à frente; a sombra cai para a direita e um pouco para trás |
| Apoio | a origem (0,0,0) do Blender é o ponto que encosta no chão |
| Altura | herói 1,55 célula; soldado 1,4; lobo 0,85 na cernelha |
| Direções | `s`, `se`, `e`, `ne`, `n`. As outras três são espelhadas pelo jogo |
| Animações de unidade | `idle` 1 quadro ou mais, `walk` 8, `attack` 6. Fera também `weak` 1 |
| Cor do império | material `kit.cloth()`: sai numa camada separada, em cinza, que o jogo pinta |

Cada modelo é um arquivo `tools/bake/models/<nome>.py` e gera `art/<nome>.webp` mais `art/<nome>.json`. `tools/bake/pack.py` junta todos em `src/assets/art/`. Nome de quadro: `<nome>/<anim>/<dir>/<i>` para unidade, `<nome>` para peça parada. Sufixo `~c` é a camada de cor do império; `~s` é a sombra no chão.

## 3. Mundo

`GameMap` ganha:

```ts
h        // altura total da grade, com as cavernas embaixo
landH    // altura da superfície: câmera, minimapa e conquista usam só até aqui
biome    // Uint8Array por célula: EARTH 0, SAND 1, DESERT 2, ICE 3, CAVE 4
caves    // { id, biome, door: {x,y}, exit: {x,y}, box: {x0,y0,x1,y1}, chest: {x,y} }[]
lairs    // { x, y, boss: SpeciesId }[]
```

`terrain` ganha `FROZEN = 3`: água congelada do bioma de gelo. Dá para andar (escorrega), não dá para conquistar nem construir.

- **Biomas:** terra, areia, deserto e gelo formam regiões grandes e contínuas, com fronteira irregular. Cada um muda recursos, animais e o jeito de andar, sempre com efeito pequeno e igual para todos.
- **Cavernas:** ficam na mesma grade, em linhas abaixo da superfície, separadas por rocha. Pisar na entrada leva o herói para dentro e o bando atrás. Não contam para os 70%. Dentro há recursos ricos, animais e um guardião diante do tesouro.
- **Chefes:** um por região, num covil. Muito fortes para o começo da partida. Derrubar dá uma relíquia, vantagem até o fim da partida. Chefe não se doma.
- **Animais secretos:** um por bioma e um na caverna. Difíceis de achar, fogem de quem chega correndo; quem chega devagar (dedo a meio curso) consegue domar. Entram no álbum de descobertas.

`Unit.kind` passa a ser `'hero' | 'soldier' | 'beast' | 'boss'`; fera e chefe têm `species`, soldado tem `troop`.

| Tipo | Ids |
|---|---|
| Animais | `lobo`, `javali`, `urso`, `hiena`, `crocodilo` |
| Secretos | `cervo-branco` (terra), `leao-dourado` (areia), `feneco` (deserto), `leopardo-das-neves` (gelo), `pantera` (caverna) |
| Chefes | `urso-anciao` (terra), `crocodilo-rei` (areia), `escorpiao-gigante` (deserto), `mamute` (gelo), `guardiao-de-pedra` (caverna) |
| Tropas | `lanceiro`, `arqueiro`, `guarda` |
| Civilizações | `egito`, `nordicos`, `japao`, `maias` |

Nome de sprite: feras e chefes usam o próprio id. Pessoas usam `heroi-<civ>`, `lanceiro-<civ>`, `arqueiro-<civ>`, `guarda-<civ>`. Construções usam `posto-<civ>`, `torre-<civ>`, `trono1-<civ>`, `trono2-<civ>`, `trono3-<civ>`. Recursos usam `arvore-<bioma>-<n>`, `pedra-<bioma>-<n>`, `comida-<bioma>-<n>`, com `-vazio` quando esgotados. Bioma no nome: `terra`, `areia`, `deserto`, `gelo`, `caverna`.

## 4. Regras de convivência

- Cada missão tem arquivos próprios. Precisa mexer em arquivo de outro? Escreva no relatório em vez de editar.
- Máquina pequena (4 núcleos): um navegador por vez, comandos lentos em até um minuto, nada de laço infinito. O kit de arte já faz fila sozinho.
- Não encerre processo que não foi você que abriu. Porta de teste: 5200 + número da missão.
- Só diga que funciona depois de rodar e **olhar** a captura. Toda mudança visível entrega antes e depois em `out/prints/<número>-<nome>/`.
- Ninguém envia ao GitHub, abre PR ou publica. O líder integra.
- As regras de `CLAUDE.md` valem para todos.

## 5. Relatório

Até 25 linhas: o que mudou, arquivos, como foi testado, caminhos dos prints, o que ficou faltando. Erro encontrado: gravidade (trava, atrapalha, detalhe), como repetir e print.
