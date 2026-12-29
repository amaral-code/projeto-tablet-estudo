# Partida entre pessoas

## Como funciona

Cada aparelho roda a partida inteira, com a mesma semente. O servidor não joga: junta os comandos de cada décimo de segundo e devolve a mesma lista para todos (`src/net/table.ts`). Comando igual, na mesma ordem, dá a mesma partida em qualquer aparelho, porque a regra não usa sorteio nem conta que varie.

1. Cada pessoa joga na própria região, achada pelo fuso horário do aparelho (`src/net/place.ts`; nada é perguntado e o fuso não sai dali). Só quem tem aparelho sem fuso escolhe na lista de seis, com a demora medida na hora. A pessoa joga com o nome que escolheu, conferido pelas mesmas regras no aparelho, no servidor e em quem recebe (`src/config/names.ts`); nome repetido na mesa ganha um número, e o recusado vira um apelido da lista. **Servidor publicado antes da 0.17.0 ignora o nome:** nele os outros veem o apelido da lista até a próxima atualização. Custo: nenhum recado a mais, só umas letras no pedido de entrada e no começo.
2. A mesa espera até 12 segundos e começa antes se encher (4 lugares, mapa e tempo da partida rápida).
3. Lugar vazio é do computador, no nível difícil, pelas mesmas regras: sem bônus, e os rivais tratam todos igual.
4. Quem perde a internet ou esconde o jogo é substituído pelo computador e volta para o mesmo lugar, alcançando a partida. Depois de 30 segundos sem ligação, segue sozinho contra o computador, com aviso.
5. A cada 5 segundos os aparelhos comparam a conta. Se um diverge, refaz a partida pela lista.

Fica fora: arma do herói, roda da sorte, mochila, bônus de raridade e de anúncio, chefe, pausa. A partida guardada contra o computador não é tocada, e o nível automático não muda.

**Honestidade:** a tela diz que o computador completa as vagas, na escolha, na espera e na apresentação. Durante a partida ninguém é marcado, a pedido da pessoa dona do jogo (27/12/2026). Não há contagem inventada de gente online nem aviso falso de "fulano entrou".

## Servidor (`online/`)

Cloudflare Worker com dois objetos: `Queue` (uma fila por região e por versão das regras) e `Room` (uma mesa). A mesa e a fila não guardam nome, comando, IP nem partida. O saguão, descrito abaixo, guarda o nick e as amizades. Só aceita os endereços de `ORIGINS`, freia por endereço, recusa recado grande ou enxurrada e fecha a mesa vazia.

```bash
cd online
npm install
npm run check                       # tipos e testes com o motor de verdade, na máquina
npm run local                       # servidor em http://127.0.0.1:8792
VITE_ONLINE_URL=http://127.0.0.1:8792 npm run dev -- --port 5330     # na pasta do jogo
node tools/jogo.mjs http://127.0.0.1:5330 http://127.0.0.1:5331      # duas pessoas no navegador; leia o topo do arquivo
```

**Limites conhecidos**

- Pela documentação da Cloudflare, objeto pedido para a América do Sul nasce hoje no leste da América do Norte. A fila sul-americana é separada, mas a máquina fica lá. A demora mostrada na tela é medida, então não engana. Servidor físico no Brasil pede outro fornecedor.
- O teto gratuito é por dia e muda: confira a página de preços antes de abrir ao público.
- Trapaça: o comando é limitado pelo servidor e a regra roda em todos, então ninguém cria recurso. Quem altera o próprio jogo consegue ver o mapa todo ou jogar com um robô.
- Em 28/12/2026 passou com o servidor de teste no ar: duas pessoas em navegadores, queda e volta (`node tools/jogo.mjs http://localhost:5173 -`). Falta celular real, rede móvel e muita gente ao mesmo tempo.

## Saguão: nick, amigos e grupo (`online/server/crew.ts`, `src/net/lobby.ts`, `src/ui/friends.ts`)

- **Nick sem repetição.** Maiúscula, acento, espaço, ponto e número no lugar de letra não contam: "Bia" e "b.í4" são o mesmo. Troca uma vez só. Quem diz de quem é o nick é uma chave sorteada no aparelho; o servidor guarda só a marca embaralhada dela. **Apagar o jogo ou trocar de celular perde o nick**, até a conta ser ligada.
- **Amigos.** Pedir pelo nick, aceitar, tirar, bloquear. Até 50. Quem foi bloqueado recebe a mesma resposta de nick que não existe. Não há conversa.
- **Grupo de até quatro**, só com amigos. O primeiro manda. Ele escolhe o tamanho, o servidor sorteia um código e todos sentam na mesma mesa, pela fila de sempre. Ranqueada não aceita grupo.
- **Onde mora.** Num objeto a mais da classe `Queue`, com o nome `amigos` e o banco que a classe já tem: nenhum Worker, classe ou banco novo. É um só no mundo, porque nick único pede um lugar só.
- **Custo.** Um pedido por abertura do jogo e poucos recados por toque em botão. O objeto dorme entre recados: quem fica parado na tela de início não conta tempo ligado. **Não muda o tempo nem os recados por partida.** O grupo pode jogar 5 e 10 minutos entre pessoas, e essas mesas ficam abertas por mais tempo que as de 2.
- **Servidor antigo.** Sem `/amigos`, o jogo tenta de novo aos poucos, a tela diz que a lista não respondeu e sobra o código de amigo.
- **Falta antes de abrir ao público:** um teto de nicks novos por endereço (hoje só o freio geral da porta) e um jeito de denunciar nick. Na mesa, o nome ainda é o que o aparelho diz: um jogo alterado pode se sentar com o nick de outra pessoa.

## Para ligar (depende da pessoa dona do jogo)

1. Criar a conta na Cloudflare e autorizar a publicação.
2. Pôr em `ORIGINS`, no `online/wrangler.jsonc`, os endereços onde o jogo vai rodar.
3. `npx wrangler deploy --env teste`, conferir, e só então `--env producao`.
4. Gerar o jogo com `VITE_ONLINE_URL` apontando para o endereço criado. Sem isso o botão não aparece.
5. Antes da loja: atualizar política de privacidade e formulários (o jogo passa a se comunicar com um servidor).

## Mesa do link de teste (`src/net/nearby.ts`)

No link privado do jogo não há servidor: quem chega primeiro hospeda a mesa no próprio aparelho, e só entram pessoas com o mesmo link aberto. A tela diz isso. Se quem hospeda fecha a página, os outros seguem contra o computador.
