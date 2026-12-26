# Heróis lendários, bases maiores, som e desempenho

Pedido de 26/12/2026. Uma etapa por vez; a próxima só começa quando a pessoa dona do jogo pedir. Onde este pedido contradiz um anterior, vale este. Anúncios ficam fora.

| Etapa | Conteúdo | Situação |
|---|---|---|
| **1** | som ao quebrar a base, bases maiores, desempenho em celular fraco | **pronta para conferir**; números em `BASELINE.md` e `PERF.md` |
| **1,5** (0.6.0) | ilhas em volta, cinco poderes por herói achados pelo mapa, arma de herói, mapa inteiro; pedidos de 26/12/2026, fora do documento original | **pronta para conferir**; decisões em `DECISIONS.md` |
| 2 | poder marcante e jeito de cada herói atual; os seis heróis do V3 | não começou |
| 3 | lendários Yumi, Nagi, Aika e Nina | não começou |
| 4 | lendários Estela, Tomo, Cometa e Kairo, com a aba da loja | não começou |

O que este pedido trocou do V3: os quatro "poderes lendários" saem, o poder marcante entra no lugar, e as versões A e B do poder que evolui ficam adiadas.

## Etapa 1, na ordem em que foi feita

1. **Medir antes.** Som acima de 400 Hz, tempo por quadro, memória e abertura da versão 0.4.0 (`tools/perf.mjs`).
2. **Som.** Quatro materiais (`sim/wear.ts` diz qual), rachadura em 75, 50 e 25% da vida no som e no desenho, casa que desaba com meio segundo de silêncio e comemoração. O teste `som.spec.ts` cobra 34 sons acima de 400 Hz.
3. **Bases.** Os números da tabela do pedido em `config/balance.ts`; oito árvores garantidas; porta de cinco com folhas; terreno da base que só aparece e só cobra de quem pode pagar; tropa em guarda; câmera mais longe dentro da base; formato 3 da partida guardada, com aviso gentil e o ouro dela pago.
4. **Desempenho.** Uma mudança de cada vez, na ordem do pedido, com antes e depois em `PERF.md`.
5. **Prova.** Tabela da seção 7 do pedido, capturas em 390 x 844 e 844 x 390, APK de teste.

## Antes de começar a etapa 2

- **Cada herói agora já tem cinco poderes** (`config/powers.ts`). O poder marcante da etapa 2 precisa de uma decisão da pessoa dona do jogo: entra como o de nascença, trocando o atual, ou como um sexto. Não decidir sozinho.
- Lendário novo precisa dos cinco poderes, do desenho da arma e de uma linha em `config/weapons.ts`.
- O poder marcante nunca foi medido: cada um entra com 600 aparições ou mais antes de ser liberado.
- `Mod` em `config/mods.ts` já serve para o "jeito" de cada herói: é bônus permanente, soma no mesmo teto.
- As folhas de imagem crescem sozinhas (`render/art/atlas.ts`). Herói em peças não esbarra mais em limite de altura.
