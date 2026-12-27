# Nome do jogo

**Escolhido em 27/12/2026 pela pessoa dona do jogo: Terraboom.** Faltam as consultas da parte "Antes de decidir": enquanto nada for publicado, ainda dá para trocar.

"Domina 80" era provisório. Buscas na internet feitas em 27/12/2026. **Isto não substitui a consulta no INPI**, que não abriu nesta sessão, nem a busca dentro da Google Play, que também não abriu. O buscador às vezes ignora as aspas e mostra coisa parecida: "não apareceu" quer dizer só isso, e não "está livre".

## Por que trocar "Domina"

- Existe um jogo de computador chamado [Domina](https://wikipedia.com/wiki/Domina_(video_game)), de 2017, sobre gladiadores.
- "Domina" tem um segundo sentido adulto em português e em inglês (dominatrix). Isso atrapalha a busca, o anúncio e o convite a quem tem menos idade.
- "80" não diz nada antes de jogar, e prende o nome a uma regra que pode mudar.

## Recomendado: **Terraboom**

- **Diz o que o jogo é:** terra, mais o estrondo de quando ela muda de cor ou a casa cai. Em inglês, "boom" também é crescer depressa.
- **Nas duas línguas:** o brasileiro lê "terrabum" e entende; em inglês se escreve como se ouve. Escreva sempre com dois "o": "bum" tem sentido ruim em inglês.
- **O que apareceu:** nenhum jogo, aplicativo ou marca com esse nome em três buscas. Nomes perto: [Terra Bomber](https://steambase.io/games/terra-bomber/info) e [Terrablast](https://westgaming.itch.io/terrablast), jogos pequenos de outro tipo, e Terra Smash, de iPhone.
- **Segunda busca (27/12/2026):** nenhum jogo de novo, mas uma [caixa de som para brinde](https://www.linkedin.com/in/paul-clement-designer/) é vendida como "TerraBoom" fora do Brasil, segundo o resumo da busca. É outro ramo; mostre ao advogado. Não apareceu conta com esse nome no TikTok, Instagram ou YouTube, mas a busca não prova que está livre.
- **Na loja:** o nome sozinho não explica o jogo. Use com complemento, até 30 letras: "Terraboom: Conquiste o Mapa" (27) e "Terraboom: Conquer the Map" (26).
- **Cuidado:** "terra" é comum em nome de jogo (Terraria). Peça ao advogado para olhar esse ponto.

## Os outros

| Nome | Por que serve | O que apareceu na busca | Nota minha |
|---|---|---|---|
| **Terrabando** | terra e bando, que é o coração do jogo; soa brasileiro | nenhum jogo; perto de "contrabando" e da marca de alimentos [Terrabusi](https://en.wikipedia.com/wiki/Terrabusi) | segundo lugar; em inglês não diz nada |
| **Conquistoon** | conquista e cartoon | nenhum jogo; perto de [Conquistadorio](https://www.dlcompare.com/games/100024687/buy-conquistadorio-steam-key) e Conquistador | claro nas duas línguas, mas comprido |
| **Territoon** | território e cartoon | nenhum jogo; perto de [Territorial.io](https://apps.apple.com/br/app/territorial-io/id1581110913?l=en), do mesmo gênero | ótimo em inglês; em português a leitura é incerta |
| **Mapaboom** | mapa e estrondo | nenhum jogo; vários com "boom" no nome | fácil de falar, menos bonito escrito |
| **Mapocalipse** | mapa e apocalipse, pelos desastres | nenhum jogo; em inglês, "Mapocalypse" foi [apelido de imprensa](https://macdailynews.com/tag/mapocalypse/) | engraçado, mas muda de escrita em inglês |
| **Ilharada** | palavra nossa para muitas ilhas | nenhum jogo nem marca | bonito em português, fraco em inglês |

**Descartados:** Isla Rumble (existe [Island Rumble](https://apps.apple.com/us/app/id6502892237), de estratégia em ilha), Isloko (perto de Loko, jogo adulto de festa) e Tomaterra (lembra tomate; a busca só trouxe tomate).

## Antes de decidir

1. Procure o nome na Google Play e na App Store pelo celular.
2. Procure no INPI, de graça: em [gov.br/inpi](https://www.gov.br/inpi/pt-br), Marcas, Busca. Olhe as classes 9 (programa de computador) e 41 (entretenimento). Procure também grafias parecidas.
3. Veja se o nome está livre no TikTok, Instagram e YouTube.
4. Diga o nome em voz alta para cinco pessoas e peça para escreverem. Se três errarem, escolha outro.
5. Quer proteger? O pedido de marca custa R$ 880 por classe, ou R$ 440 com desconto, que vale para pessoa física sem empresa do ramo, MEI e empresa pequena. A primeira década, depois de aprovada, está em R$ 0. [Tabela oficial do INPI](https://www.gov.br/inpi/pt-br/servicos/custos-e-pagamento/NovaTabeladeRetribuiesINPI_MARCAS_Final_20_dez_25.pdf), aberta em 27/12/2026.

## Como trocar

Mude `nome` em `loja/identidade.json` (nome embaixo do ícone) e `GAME_NAME` em `src/config/game.ts` (tela de início, imagem de destaque e imagem de link); um teste cobra que os dois combinem. Depois rode `node tools/loja-arte.mjs destaque` e `npm run loja`, e troque o nome nos textos de `loja/pt-BR` e `loja/en-US` e na política de privacidade. O letreiro da tela de carregar é desenho, em `index.html`: refaça com `tools/letreiro.py`. O título da página mora no mesmo arquivo. As chaves de salvamento (`domina70`, `domina80-conta`, `domina80-contagem`) não mudam nunca: são o progresso de quem já joga.

**O identificador não muda junto.** `app.conquistadeilhas.jogo` descreve o tipo de jogo, não o nome, justamente para sobreviver à troca. Depois do primeiro envio ele é para sempre: a Google não deixa trocar. Ele só aparece no endereço da página da loja.
