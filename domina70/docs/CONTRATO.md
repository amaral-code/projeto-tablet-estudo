# Contrato entre as partes

Este arquivo diz o que cada parte promete às outras. Quem mudar uma promessa muda este arquivo no mesmo commit.

## 1. Direção de arte

**Desenho de cartoon feito por código** (`src/render/art/`): contorno escuro único, cor viva, luz em cima à esquerda e sombra embaixo à direita (`brush.ts`). O dono do jogo recusou o 3D realista em 26/12/2026: nada de `tools/bake/` entra no jogo.

- Tudo é original e desenhado no repositório. Nada de imagem baixada.
- Civilizações com respeito: sem caricatura, sem divindade como inimigo ou piada, sem símbolo religioso ou político moderno.
- Leitura vem antes do detalhe: a peça precisa ser reconhecida pequena, em cima de qualquer região.
- **Nada treme.** Tremor da câmera nasce desligado, passo leve, golpe com no máximo três clarões por segundo. `tools/qa/tremor-tela.cjs` mede.

## 2. Peças

Escala de 80 pixels por célula, apoio em (0, 0), tudo num atlas (`atlas.ts`). O herói de cada império é repintado no começo da partida (`paintHeroes`). Região `b` e variação `v` entram no nome: `tree{b}-{v}`, `rock`, `bush`, `mesa`, `deco`, `shore`. Animal solto é `wild-{especie}`, domado é `beast{imperio}-{especie}`.

## 3. Mundo

> O que existe hoje: `biome` com cinco regiões (`config/biomes.ts`), um animal e um gigante domável por região (`config/species.ts`), oito heróis com poder (`config/heroes.ts`). Cavernas, baús e gelo que escorrega ainda são plano.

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
