# Terraboom

Jogo de conquista de território para celular na vertical. TypeScript estrito, Phaser 4, Vite. Leia `docs/HEROIS_PLAN.md` para saber a etapa atual (o `docs/V3_PLAN.md` continua valendo onde ele não contradiz) e `docs/DECISIONS.md` antes de mudar uma decisão.

## Comandos

```bash
npm install
npm run dev          # abre em http://localhost:5173 e na rede local
npm run typecheck
npm test             # regras do jogo (Vitest)
npm run build        # o jogo das pessoas, sem porta de teste
npm run build:teste && npm run test:e2e     # joga no navegador em 390 x 844; os testes entram por `?teste`, que só existe neste build
npm run simulate -- --matches 160 --vs out/antes.json   # partidas só de bots, antes e depois nas mesmas sementes
npm run check        # tipos + testes + build + tamanho, obrigatório antes de cada commit
npm run tamanho      # mede o jogo pronto e dá erro se passar do limite (docs/TAMANHO.md)
node tools/perf.mjs --qualidade low --lotado 200   # precisa do build:teste; tempo por quadro, memória e abertura, com o processador 6x mais lento
npx tsx tools/carga.ts --partidas 60     # quantas partidas cabem num servidor ao mesmo tempo, se um dia houver um
npm run apk          # APK de teste em android/app/build/outputs/apk/release (precisa do Node 24 e do SDK do Android; docs/APK.md)
npm run loja         # pacote da Google Play; antes, uma vez, npm run loja:chave; depois, npm run loja:testar (docs/LOJA.md)
node tools/loja-arte.mjs destaque    # refaz as imagens da loja; `capturas` refaz as telas, `icones` os ícones
npm run test:pronto  # joga o build das pessoas, sem porta de teste

cd admin             # painel: leia docs/ADMIN_PLAN.md antes
npm run check        # tipos + testes do servidor + build
npm run game && npm run test:e2e   # jogo, coletor e painel juntos no navegador
npm run local        # tudo na máquina, com a entrada simulada

cd online            # servidor das partidas entre pessoas: leia docs/ONLINE.md antes
npm run check

cd conta             # conta do jogador: leia docs/CONTA.md antes
npm run check && npm run game && npm run test:e2e
```

## Pastas

| Pasta | Papel | Pode importar |
|---|---|---|
| `src/config/` | todo número de balanceamento | nada |
| `src/sim/` | regras, passo fixo de 30 Hz, com semente | `config` |
| `src/ai/` | bots: leem o estado e devolvem o mesmo comando que uma pessoa | `sim`, `config` |
| `src/game/` | sessão, replay, partida guardada (`snapshot.ts`) e regras da loja | `sim`, `ai`, `config` |
| `src/net/` | mesa, recados e ligação da partida entre pessoas | `config` |
| `src/render/` | desenha o estado com Phaser, não decide regra | `sim`, `config` |
| `src/audio/` | sons, vozes e música gerados por código; só escuta os eventos | `sim`, `config` |
| `src/ui/` | placar, dicas e telas em HTML | `sim`, `config`, `i18n` |
| `src/services/` | salvamento, contagem anônima e o contrato dos eventos; anúncios e compras entram na fase 3 | nada |
| `admin/` | painel privado, coletor e avisos; pacote separado, fora do jogo | só `src/services/events.ts` |
| `conta/` | servidor da conta do jogador; pacote e banco separados do painel | só `src/services/progress.ts` |
| `online/` | servidor das partidas entre pessoas e do saguão (nick, amigos, grupo); pacote separado | só `src/net/table.ts`, `crew.ts`, `tag.ts` e `src/config/` |
| `android/` | casca do APK de teste (Capacitor); o jogo entra pronto, de `dist/` | nada |
| `tools/` | simulador, medidor e scripts | `sim`, `ai`, `config` |

## Regras

- `src/sim/` e `src/ai/` não usam Phaser, DOM, `Math.random`, `Date` nem `Math.sin/cos/atan2/pow/exp/log`: esses variam entre aparelhos e quebram a repetição exata. Só `+ - * /` e `Math.sqrt`. O teste `tests/unit/architecture.test.ts` cobra isso.
- As ações do jogo nascem do movimento do herói. O comando de um império é `{ dx, dy, tool, power, use, dash, pick, swap, arm, spin }`, igual para pessoa e bot. A ferramenta automática (`src/sim/arsenal.ts`) é a mesma para os dois.
- Arte só em desenho de cartoon por código. O 3D realista foi recusado.
- Nada treme na tela sem a pessoa ligar. A construção que apanha balança por um instante, e isso também desliga.
- Peça de arte nova entra na lista de `src/render/art/atlas.ts` e é pintada quando aparece. O que fica parado no mapa vai em `src/render/scenery.ts`; o que está longe da câmera não tem imagem.
- Nada de criar lista, função ou texto novo a cada quadro ou a cada unidade em cada passo. Mudou o desenho ou o laço das regras? Rode `tools/perf.mjs` antes e depois e anote em `docs/PERF.md`.
- Qualidade (`src/config/quality.ts`) só muda capricho. Aviso de perigo aparece em todas.
- Som importante precisa de pico acima de 0,2 depois do corte em 400 Hz: entra na lista de `tests/e2e/som.spec.ts`.
- Bônus de dano, velocidade, recarga, cura e preço só se somam em `src/sim/mods.ts`. Efeito novo é um `Mod` na configuração, nunca uma condição solta.
- Personagem é dado em `src/config/heroes.ts`, com raridade, cinco roupas, cinco poderes, arma, nome e desenho em `src/render/art/cast.ts`. A raridade só dá o que está em `RARITY`, escrito na loja, e desliga entre pessoas (`MatchSetup.ranks`). Secreto se ganha por façanha (`Feat`): nunca por compra ou sorteio.
- Consumível, item forte do mapa e desastre escolhido estão em `src/config/items.ts` e `src/sim/items.ts`. Item gasto na partida sai do inventário pelo evento `item`, uma vez só. Compra nova passa por `src/game/wardrobe.ts` e entra em `tests/e2e/loja.spec.ts`.
- Chefe secreto (`src/sim/boss.ts`) sempre avisa antes, luta igual contra pessoa e rival e nunca derruba casa. O golpe especial de cada um só pega gente e sempre deixa por onde sair.
- Feras (`fera: true` em `src/config/species.ts`) são sorteadas à parte em `withFeras` (`src/sim/map.ts`), para o resto dos mapas oficiais não mudar. Tesouro guardado fica em `src/sim/hoard.ts`: os guardas só atacam quem chega perto.
- Aviso com lugar no mapa usa a placa de `src/ui/pins.ts`: lado, passos e tempo, sem precisar abrir o mapa.
- O Phaser é montado só com as partes usadas (`src/render/motor/entrada.cjs`). Usou parte nova? Acrescente lá e rode a e2e, que joga o build de verdade.
- A tela de carregamento (`#carga` em `index.html`, `src/ui/loading.ts`) só avança quando uma etapa termina de verdade.
- Poder é dado em `src/config/powers.ts` (cinco por herói, o primeiro é o de nascença) e quem age é `src/sim/powers.ts`, pelo tipo. Poder novo pede desenho em `powerIcons.ts`, nome e uma frase curta em PT e EN; `tests/unit/rules.test.ts` cobra que ele tenha efeito. Alcance de empurrão fica até 2 células.
- Cabem quatro poderes por vez no herói (`orbs.kit`), um por tecla de 1 a 4. No computador, `save.steer` diz se anda com teclado ou mouse, nunca com os dois (`tests/e2e/computador.spec.ts`).
- Cristal e ponto de arma nascem por sorteio em `src/sim/orbs.ts`, em qualquer célula livre. Nunca use lista fixa de lugares. Arma de herói é só da pessoa contra o computador e nunca entra em partida entre pessoas.
- Anel na água é sempre de `src/render/wake.ts` (lista fixa). Remada: desenho e som leem `move.raft.rowSec`; mudou um, mudou o outro.
- Cama (`src/sim/bed.ts`): vale igual para pessoa e rival e fica fora de todo terreno. Terreno novo na base passa por `tests/unit/bed.test.ts`.
- Bicho selvagem: o bando bate no que o herói está batendo e no que atacar o império (`nearestFoe` em `src/sim/units.ts`).
- Desastre (`src/config/disasters.ts`, `src/sim/disasters.ts`) sempre avisa 12 segundos antes, igual para pessoa e rival, nunca derruba casa e devolve o mapa como era. O desenho fica em `src/render/storm.ts` e no fim do sombreador de `ground.ts`. Desastre novo entra nos testes de `tests/unit/disasters.test.ts`.
- Roda da sorte (`src/sim/wheel.ts`, `src/ui/wheel.ts`): quem sorteia é a regra, toda volta ganha, a chance aparece antes do botão, anúncio nunca abre sozinho e não há dinheiro. Não acrescente quase ganhar fingido, contagem falsa nem volta automática.
- O mapa tem o continente e seis ilhas (`src/sim/isles.ts`). O continente dos mapas oficiais não muda de lugar quando as ilhas mudam. Quem anda em grupo atravessa de jangada junto com o herói.
- Voo (`src/sim/fly.ts`): quem está no ar (`aloft`) não ergue posto, só apanha de flecha e de quem também voa, e só desce em chão livre. Regra nova de alcance ou de chão pergunta a `aloft` antes.
- Fantasma e dupla (`src/sim/ghost.ts`): fantasma não mexe em nada do mapa. Nada abre sozinho na tela de quem caiu.
- Navio (`src/sim/ship.ts`), portais e tatu (`src/sim/wonders.ts`) vêm um de cada vez, saem quando alguém vence e são desenhados em `src/render/wonders.ts`. Imagem com soma de cor volta à reserva com a mistura normal.
- Passe de Estilo: peças em `src/config/wear.ts` (peça nova só no fim da lista: o número dela fica guardado), baús, chances e missões com prazo em `src/config/pass.ts`, contas em `src/game/pass.ts`. `outfit` nas regras e na rede é a aparência inteira (`lookOf`): para saber só a roupa use `outfitIn`. Baú nunca se vende, nunca vem de anúncio e mostra as chances. Nada de prazo, contagem ou sequência.
- Chegada de dragão: quem cai onde em `src/game/arrival.ts`, tela em `src/ui/arrival.ts`, cena em `src/render/art/landing.ts`. A escolha vira `homes` no plano antes de a partida nascer; as regras não têm fase de chegada. Só contra o computador.
- Mapa grande (chegada e "Mapa inteiro"): chão em `src/render/terrain.ts`, coisas em cima dele em `src/render/chart.ts`. Luz de cima e da esquerda, sombra para baixo e para a direita. A costa é entortada só no desenho.
- Álbum e filhotes em `src/config/album.ts`; Mapa do Dia em `src/config/day.ts` (a regra do dia só troca números de `Balance`). Bicho novo pede figura: `tests/unit/album.test.ts` cobra. Nada de sequência de dias nem prazo.
- Relíquia é dado em `src/config/relics.ts`: entra com família, cor, desenho em `relicIcons.ts` e uma frase de até 10 palavras em PT e EN. Dano de relíquia não acende outra relíquia, menos nas combinações.
- Relíquia nova ou mudada só entra depois de `npm run simulate -- --matches 1200 --relics uma` (12% a 22%) e `--matches 2100 --relics pares` (nenhum par acima de 30%). Em 330 partidas o acaso engana.
- Número de balanceamento só em `src/config/`. Mudança de equilíbrio só com antes e depois nas mesmas sementes, cobrindo os 8 mapas.
- Campo novo em `Match`, `Unit` ou `Bot` que muda durante a partida precisa entrar em `src/game/snapshot.ts`; o teste de guardar e continuar acusa. Se o formato mudar, suba `FORMAT`.
- Tamanhos de partida em `src/config/modes.ts`: `normal` 10 min, `rapida` 5, `relampago` 2, `ranqueada` 3 (só entre pessoas), `duplas` 10 e `noite` 6 (só contra o computador, com os cinco chefes). `BALANCE` é a base; cada um muda só os seus números. Regra lê sempre `m.cfg`, nunca `BALANCE`. Mudou economia, casa ou cerco? Meça todos (`npm run simulate -- --mode relampago --matches 160`): a curta vai ao relógio em 2 de cada 3, a de 10 acaba perto dos 8.
- Terrenos em `src/config/lands.ts`, um por semente. Mexeu em tamanho de mapa, base ou terreno? Refaça as listas com `tools/mapas.ts` e a primeira partida com `tools/comeco.ts`: as listas só valem para os números com que foram feitas, e `tests/unit/duplas.test.ts` acusa.
- Quem é inimigo se pergunta a `allied` (`src/sim/team.ts`), nunca comparando donos: nas duplas o parceiro não apanha. Vitória, meta e lugar são do time (`teamShare`).
- O online separa tamanho e código de amigo pelo número da fila (`src/net/tag.ts`); o servidor não sabe o que há dentro e tem sempre quatro cadeiras. Grupo de amigos usa o mesmo caminho, com um código sorteado pelo servidor.
- Tela de início (`src/ui/title.css`): abas em cima, partidas numa coluna pequena à direita, a pessoa e o grupo no meio, cada um no seu pedestal. Todo botão dela tem cor e figura próprias, para quem ainda não lê, e o que se ganha aparece com barra (`nearCard`). Quem mede o vão e põe cada placa de nick no pé do dono é `render/art/vista.ts`. Mexeu? `tests/e2e/inicio.spec.ts` confere sete tamanhos de tela.
- Nick não repete e troca uma vez só; quem decide é o servidor (`online/server/crew.ts`). Sem servidor vale no aparelho e é conferido depois. Escolher outro porque o seu já tinha dono não gasta a troca.
- Novidade grande entra em `NEWS`: não aparece na primeira partida. Teste de navegador que precisa dela põe `app.save.matches = 9` antes de `app.start`.
- Missão é dado em `src/config/missions.ts`, sem prazo, com vários pares de número e ouro (`steps`): cada volta usa o seguinte. Conta em `src/game/missions.ts`, com texto em PT e EN; no texto, `|` separa um de mais de um.
- O nome do jogo é Terraboom: `GAME_NAME` em `src/config/game.ts` e a marca em `src/render/art/brand.ts`. As chaves de salvamento (`domina70`, `domina80-...`) e a pasta não mudam de nome.
- A versão da loja (`STORE` em `src/config/store.ts`) sai sem anúncio, sem conta e sem contagem. Ligar qualquer um deles pede mudar antes a política, os formulários e os textos de `loja/`.
- Quem se alista nasce em chão livre: `spawnUnit` cuida disso quando o lugar pedido é água, pedra ou muro.
- Jeito e nível dos rivais (`src/config/bots.ts`, `src/ai/habits.ts`) só mudam decisão, nunca recurso ou força. Disputa no mesmo passo segue `inTurn`/`beat` de `src/sim/turn.ts`, nunca a ordem dos lugares nem `tick % n`. Mexeu nos rivais? Rode `tools/fiscal.ts`, que acha quem ficou parado.
- A casa perde no máximo uma parte da vida por segundo (`endure` em `src/sim/combat.ts`). Mudou cerco, vida ou dano em casa? Rode `tools/cerco.ts` nas duas partidas.
- Peso do golpe, da queda e da conquista é só desenho, em `src/config/feel.ts`. Imagem recortada volta à reserva com `setCrop()`. Não leia tamanho da tela (`innerWidth`, `offsetWidth`) a cada quadro.
- Melodia fica em `src/audio/songs.ts`. Som com nota entra em `TUNED`; som da pessoa usa `key: true`.
- O analógico é preso (`src/ui/input.ts`): só o toque nele move o herói.
- Personagem na tela de início e na loja é montado em peças (`heroPart` em `people.ts`); peça animada usa só `transform` e `opacity`. Imagem de item ou pacote fica em `src/render/art/wares.ts`.
- Salvamento (`domina70`) só muda de versão com migração em `migrate` e teste. Nunca perca o que a pessoa ganhou.
- Texto visível só em `src/i18n/`, sempre em português do Brasil, inglês e espanhol (`tests/unit/lang.test.ts` cobra os três).
- Rival tem apelido (`src/config/nicks.ts`), sorteado pela semente da partida, sem etiqueta BOT: pedido da pessoa dona do jogo em 26/12/2026. A tela inicial diz que os rivais da partida comum são do computador.
- Online (`docs/ONLINE.md`): ninguém é marcado como computador durante a partida, a pedido da pessoa dona do jogo (27/12/2026), mas a escolha, a espera e a apresentação dizem que o computador completa as vagas: não tire essas linhas. Nada de contagem falsa de gente nem "fulano entrou" inventado.
- Entre pessoas a partida nunca para e tudo que muda a regra passa por `Cut` (`src/net/table.ts`). Comando novo entra lá e em `src/game/online.ts`; `tests/unit/online.test.ts` prova que os aparelhos fazem a mesma conta.
- Arquivo de arte, fonte ou som só entra com origem e licença em `docs/ASSETS.md`.
- Jogar sem conta é sempre um toque. O e-mail nunca fica legível no servidor, no aparelho nem na contagem. O painel não acessa o banco das contas. Mudou a regra de juntar progresso? Rode `conta/tests/aparelhos.test.ts`.
- Nenhuma chave no código. O jogo nunca tem tela, link ou código do painel.
- Evento novo ou campo novo entra primeiro em `src/services/events.ts`; nenhum campo pode apontar para uma pessoa ou um aparelho.
- Número sem dado aparece como "sem dados", nunca como zero. Dado inventado leva a etiqueta "Exemplo" e não passa pelo servidor.
- Só diga que algo funciona depois de rodar e olhar a captura de tela.
- Não deixe função falsa ou incompleta sem avisar.
