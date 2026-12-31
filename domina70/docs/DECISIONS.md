# Decisões

Uma linha de contexto, uma de escolha. A mais nova em cima dentro de cada seção.

## Projeto

- **Onde mora o código.** O repositório aberto nesta sessão é o do app de estudo. O jogo ficou isolado em `domina70/`, sem tocar em nada do app, e sai de lá com histórico por `git subtree split --prefix=domina70`.
- **Versões, conferidas em 26/12/2026.** Phaser 4.3.0, Vite 8.4.6, TypeScript 7.1.2, Vitest 5.1.2: as estáveis mais recentes. Playwright ficou em 1.63.0 porque é a versão que casa com o navegador já instalado no ambiente.
- **AdMob, RevenueCat e Sentry** só entram na fase 3 ou 4, quando houver o que testar. Instalar antes só envelhece dependência. O Capacitor entrou em 26/12/2026, para o APK de teste.

- **Painel em `admin/`, com pacotes próprios.** React e servidor nunca entram no jogo. As duas partes só dividem o contrato `src/services/events.ts`. O porquê de cada escolha está em `ADMIN_PLAN.md`.
- **O jogo pergunta antes de contar** e não usa identificador nenhum. Sem `VITE_COLETOR_URL`, nem pergunta nem envia.

## Vídeos do TikTok (29/12/2026)

- **Gravados do jogo de verdade**, quadro a quadro, com som e música do próprio jogo (`tools/tiktok/`). A cena é arrumada para o assunto aparecer logo; o resto são as regras.
- **Textos em inglês**, um assunto por vídeo, de 6 a 16 segundos. Não prometem data nem loja enquanto o jogo não estiver lá.
- **Zernio para agendar**, no plano grátis: no máximo uma conta do TikTok e uma do Instagram, sem cartão. Post só sai com o sim da pessoa dona do jogo.

## Chefes redesenhados, com golpe próprio e fúria (28/12/2026, versão 0.19.0)

Pedido da pessoa dona do jogo: melhorar ainda mais o Kraken e os outros chefes.

- **Desenho dos cinco refeito ou reforçado.** O Rei Dragão ganhou corpo próprio (`render/art/rei.ts`): asa inteira, barriga em brasa, peitoral de ouro. Antes era o dragão comum esticado. O Kraken tem barbatanas, anéis acesos, bocarra, e segura o mastro e a âncora do navio que levou. O Titã deixou de ser um Colosso azul: presas, barba de pingentes, coroa de cristal e neve. O Colosso leva uma ruína antiga nas costas e tem dedos nas duas mãos. O Verme tem crista, brasa entre as placas e o ferrão saindo da areia.
- **Pose de armar o golpe** (`arma-*` no atlas): punho, tentáculos ou asas no alto enquanto a marca vermelha enche. Ele estica devagar e desce com o peso todo, sem tremer.
- **Um golpe especial de cada um**, a cada três golpes: fila de pedras que corre até o alvo (Colosso), roda de gelo com lugar seguro colado nele (Titã), sopro em leque (Rei Dragão), roda de tentáculos com uma saída (Kraken) e três mergulhos seguidos (Verme). O aviso é de 1,05 segundo, contra 0,75 do pisão, e cada mancha cai na sua hora. Só pega gente: não derruba posto, torre nem casa.
- **Fúria na metade da vida**, uma vez só: ruge, acende o chão, bate 18% mais rápido e usa o especial a cada dois golpes. Vale igual para pessoa e rival.
- **Mais visível:** 88% de opacidade quando passa na frente do herói (antes 72%), clarão mais fraco ao apanhar e careta só de vez em quando.
- **Medido** em 160 partidas completas, mesmas sementes, contra a 0.18.0: duração 11:59 e 12:02, primeira casa 6:05 e 6:03, quedas de cada herói por minuto 0,31 e 0,33, relógio 4% e 3%. A partida rápida não tem chefe e não mudou.
- **As regras mudaram:** partida entre pessoas só encontra quem tem a mesma versão. Partida guardada da versão anterior não abre (formato 12); ouro, heróis e compras ficam.

## Criaturas gigantes, desafios novos e texturas (28/12/2026, versão 0.18.0)

Pedido da pessoa dona do jogo: texturas e detalhes melhores, um kraken grande, mais chance do chefe raro, outras criaturas fortes e outros tipos de desafio.

- **Chefe em 85% das partidas completas**, a partir da terceira partida da pessoa, entre 4:20 e 7:20. Antes eram 60%, a partir da quarta, entre 5:00 e 8:00. Nunca derruba casa, como sempre.
- **Kraken**: nasce no mar raso, perto da praia, e bate em até quatro lugares de uma vez com os tentáculos, sempre marcados antes. Nada depressa e anda devagar em terra.
- **Verme das Dunas**: some debaixo do chão, sai no lugar marcado e fica exposto por 2 segundos. Quem espera o golpe passar bate à vontade.
- **Feras** (mamute, gorila e naja): no máximo uma de cada por mapa, 35% maiores e bem mais fortes que o bicho comum da região. São domáveis, por mais comida. São sorteadas à parte: o resto dos mapas oficiais ficou igual. O gigante de cada região continua o de antes.
- **Tesouro guardado**: baú com guardas em volta, igual para pessoa e rival. Eles só acordam quando alguém chega perto; vencidos, o primeiro herói a tocar leva moedas, recursos e um item forte. Dura 150 segundos. Entra na segunda partida da pessoa.
- **Estouro da manada**: quinto desastre. Uma faixa marcada no chão, 12 segundos de aviso e três passadas de búfalos. Joga gente para o lado, derruba posto dentro da faixa e nunca a casa.
- **Texturas**: copa em tufos com folhas, capim no pé de árvore e pedra, musgo, neve, camadas e franja nas montanhas; telhas em escama, pedras, tábuas com veio e pregos, janelas com floreira, porta com batente. No chão, as manchas têm beirada, sombra e risquinhos, só na qualidade alta. Continua tudo desenhado por código.
- **`tone()` devolve a cor no formato em que recebe.** Antes, clarear uma cor já mudada virava preto.
- **As regras mudaram:** partida entre pessoas só encontra quem tem a mesma versão.

## Nome, tela de início e festa da vitória (28/12/2026, versão 0.17.0)

Pedidos da pessoa dona do jogo: nadar melhor, escolher o nome ao entrar, Google e e-mail na entrada, online só com conta, tela de início menos cheia e uma festa quando se vence.

- **Tela de início só para jogar.** Em cima, quem é a pessoa (retrato, nome e conta); no meio, a marca e o herói; embaixo, os modos e quatro portas: Loja, Heróis, Itens e Missões. A banca com quatro produtos saiu. O selo mostra o ouro e a coleção; a bolinha verde só acende quando o ouro já paga um herói novo.
- **Nome escolhido na entrada,** com sugestão pronta: quem tem pressa só confirma. Troca a regra antiga de que ninguém escrevia texto livre, por isso o filtro. O alfabeto é só o latino, para ninguém imitar letra com outra parecida.
- **Online pede conta só quando houver servidor de contas.** Veja `CONTA.md`.
- **Festa da vitória** (`render/art/victory.ts`): depois do mapa inteiro, a câmera volta ao herói com a taça, a tropa que terminou a partida com ele aparece atrás (soldados e bichos de verdade, até 62 e 17) e o joga para o alto quatro vezes. Quem venceu quase sozinho festeja com a gente da casa: 11 soldados. Dura 11 segundos, um toque pula, e a mesma chave das cenas desliga. O ouro e a vitória são guardados antes de ela começar.
- **Conta de quem é dono do jogo, com tudo liberado,** separada das outras: o servidor é quem diz, por um segredo; até ele existir, há um aplicativo à parte. Nenhum botão ou código escondido no jogo das outras pessoas. Veja `CONTA.md`.
- **Nado refeito:** corpo deitado, braçada completa e pernas batendo, com respingo e esteira; antes ele ficava em pé na água.

## Tela de fim em janela quase quadrada (28/12/2026)

- Em janela de computador com 521 ou mais de altura e até 1060 de largura, o mapa do fim encolhe com a largura. Antes ficava com 430 de altura e espremia o texto, e o botão Compartilhar cobria a porcentagem. Com 720 ou menos, o mapa sai.
- O teste da tela de fim agora também confere 600x560, 784x627, 900x700, 1024x768, 1061x640 e 1366x768.

## Segunda porta na muralha (28/12/2026, versão 0.16.0)

- **Toda muralha tem duas portas:** a da frente, embaixo, no lado que a pessoa escolhe, e a dos fundos, no meio do lado de cima. Não custa nada a mais e vale para todos, também no online. Dá para sair e fugir pelos dois lados, e o inimigo também pode entrar pelos dois.
- **A guarda deixa os dois vãos livres**, e o aríete passa a ter dois lugares, dos lados.
- **Partida guardada de antes** continua com a muralha fechada em cima.
- **Medido** em 48 partidas com e sem a porta dos fundos, mesmas sementes: primeira casa cai em 6:19 e 6:09, duração 12:03 e 11:54, casas tomadas por partida 5 e 5, quedas de cada herói por minuto 0,29 e 0,27. A base não ficou mais fácil de invadir.

## Cenas ao entrar na partida (28/12/2026, versão 0.16.0)

Pedido da pessoa dona do jogo: uma animação ao tocar em jogar, com o personagem dela.

- **Quatro cenas que se revezam** (`render/art/trip.ts`): correr, pular dois blocos, nadar e voar no dragão até a montanha; atravessar a mata no lobo e ver as montanhas do penhasco; acordar com o despertador, trocar o pijama e pegar a espada; remar fugindo do tubarão até a base. Usam o herói e a roupa da pessoa e os mesmos pincéis do jogo, sem vídeo nem imagem baixada.
- **Nunca atrasam ninguém.** Contra o computador a partida espera parada e um toque, uma tecla ou o voltar do celular pula; o mesmo toque não aperta nada do que vem depois. No online a cena passa atrás do aviso de espera, e a partida começa quando a mesa fecha, no meio da cena ou não.
- **Dá para desligar** em Opções ("Cenas de entrada e de vitória"). Quem pediu menos movimento no aparelho não vê.
- **Tudo é função do tempo.** Nenhum valor sorteado por quadro: nada treme.
- **Memória:** os desenhos são feitos na hora, de 3 a 13 MB conforme a tela, e devolvidos quando a cena acaba. O mapa não é desenhado enquanto ela passa.

## Online liso e cada um na sua região (28/12/2026, versão 0.15.1)

- **Região pelo fuso do aparelho** (`net/place.ts`). Antes valia a resposta mais rápida do instante, e alguém no Brasil podia cair na fila da América do Norte por 10 ms. Agora Brasil e vizinhos, Estados Unidos e vizinhos, Europa, Ásia, Oceania e África não se misturam, e a lista não aparece. Preço: amigos em regiões diferentes não se encontram.
- **Folga que se ajusta à ligação** (`net/beat.ts`). Era fixa, de 4 passos. Agora mede quanto as rodadas oscilam nos últimos 24 segundos e espera só o necessário. Em rede simulada (`tools/rede.ts`, mesmos dados), tela parada por minuto, no 4G: de 740 a 770 ms para 130 a 160, nas seis regiões; no Wi-Fi bom continua em zero e a tela fica uns 35 ms mais perto do servidor. No 4G ela fica uns 170 ms mais atrás: é a troca por não travar.
- **O herói da pessoa pode ir até 0,9 segundo na frente da regra** (era 0,55), para não esbarrar no limite em ligação distante.
- **Qualidade automática busca 60 quadros.** Descia só abaixo de 42 por segundo; agora desce abaixo de uns 51. A baixa deixou de ser presa em 30: só volta a 30, iguais, se não passar de 41.

## Tubarão da beirada (28/12/2026, versão 0.15.0)

- **Onde:** só no mar aberto da beirada do mapa, a 4 células ou mais de qualquer terra e a 8 ou menos da borda (`sim/shark.ts`, `BALANCE.shark`). Nenhum caminho entre continente e ilha passa ali; o teste confere isso nos 8 mapas oficiais. Um tubarão por canto.
- **Como age:** só a barbatana aparece. Quem entra no fundo de jangada recebe o aviso e tem cerca de 3 segundos com a barbatana rodeando; ficou, ele pula em cima do barco, come e a pessoa volta para a base, como numa queda normal (5 segundos). Voltou para perto da terra antes do pulo, ele desiste. Depois do pulo não há mais escapatória.
- **Não é bicho do jogo:** não tem vida nem dono, ninguém bate nele e ninguém o doma. Vale igual para pessoa e rival, também no online. O rival do computador evita o fundo ao escolher caminho.
- **Sem roda da sorte:** as outras quedas oferecem uma volta com prêmio; esta não, para ninguém procurar o tubarão de propósito.
- **Só o herói é comido.** A tropa que o segue não. Sem sangue: some na boca, o barco vira lascas.
- **Medido:** 96 partidas com e sem a zona, mesmas sementes: duração 12:11 e 12:07, quedas de herói 1,4 por minuto nas duas. Em 24 partidas só de computador, nenhum rival entrou no fundo.
- **Caído, a placa amarela de dica some.** Ela ficava embaixo do "Você volta em".

## Remo de verdade, bichos na água e resposta na hora (28/12/2026, versão 0.14.5)

Pedido da pessoa dona do jogo: o remo se mexia sozinho, os bichos ficavam em pé na jangada e o boneco demorava a obedecer W e A.

- **O remo está nas mãos.** `rower` e `paddler` (`people.ts`) pintam corpo, braços e remo a partir de uma conta só (`paddle`): o tronco vai para a frente quando a pá entra e volta puxando. Parado, o remo descansa atravessado, ainda nas duas mãos. A espuma sai do mesmo lugar (`BLADES`). Dez quadros no herói da pessoa; cinco nos rivais, na tropa e em aparelho fraco. O compasso continua sendo `move.raft.rowSec`, o mesmo do som.
- **Cada bicho atravessa do seu jeito** (`art/afloat.ts`): lobo nada, urso vai num tronco, escorpião numa folha, aranha pisa na água, tricera, rex e Colosso andam no fundo, Geleira vai numa placa de gelo, dragão e Rei Dragão voam. É só desenho.
- **O herói da pessoa responde no quadro do comando** (`render/lead.ts`). A regra continua igual, e entre pessoas ela ainda espera o servidor; o desenho anda na frente e a regra alcança. Medido da tecla ao boneco sair do lugar: online de 230 a 420 ms para 60 a 75 ms; contra o computador já era 55 a 60 ms. Arrancada, tombo e empurrão seguem a regra.
- **Entre duas teclas opostas vale a última.** Antes, apertar D sem soltar A parava o herói.
- **Jangada mais ligeira:** velocidade de 45% para 60% da corrida, e entrar na água pede 0,2 segundo de empurrão em vez de 0,35. Em 96 partidas iguais a duração foi de 12:07 para 12:11, os rivais com posto em ilha de 5,2 para 5,1 e nada mais saiu do lugar.

## Círculos à vista, degraus do império e tela inicial (28/12/2026, versão 0.14.3)

- **O círculo tapado passa para a frente da tropa.** Borda, ícone e preço são desenhados por cima enquanto alguém está em cima dele e por mais 0,6 s, para não piscar. Só perto do herói e só na tela: a regra não mudou.
- **Onze degraus, de Acampamento a Império** (`src/config/ranks.ts`), com barra embaixo da porcentagem, aviso ao subir e o degrau alcançado no resultado. São curtos no começo, onde a porcentagem parecia parada. Vale o ponto mais alto da partida. É só placar: não dá força, preço nem ouro, então o equilíbrio é o mesmo.
- **Tela inicial:** a caixa escura do meio virou uma faixa dourada com uma linha embaixo, o herói cresceu, os botões ganharam volume, medalha e cor própria (Online verde), a loja ganhou toldo e o tablet e o computador ganharam medidas próprias. A linha "Você contra 5 rivais do computador" continua.
- **Personagens (pedido em 28/12/2026).** O braço é uma curva só, do ombro à mão, com um contorno único: sem dobra de boneco articulado e sem mão solta. O aceno gira o braço inteiro no ombro. Soldado e mercador ganharam braço. Cabelo embaixo de chapéu usa sempre `tucked` (`people.ts`), que pinta só dentro do rosto; capuz usa `bangs`. A coleira dos bichos dá a volta no pescoço, é pintada antes da cabeça e a medalha vai por último. O chapéu do Cogumelo subiu para não cortar os olhos. Na 0.14.4, o dragão domado perdeu os espinhos da bochecha, que cobriam a coleira; o selvagem continua com eles. Na 0.14.5, a aranha e o escorpião ganharam coleira que segue o corpo.

## Dica certa na hora certa e servidor de teste (28/12/2026, versão 0.14.2)

- **Defender e refazer a tropa vêm antes de atacar.** Três rivais perto de casa: "Defenda sua casa!". Tropa abaixo de 60%: recrutar. Antes a dica mandava atacar com um soldado só.
- **A dica só troca se durar duas olhadas** (0,6 s), menos a de perigo.
- **Quem para de navegar já em terra guarda a jangada.** Soldados ficavam em cima dela na base para sempre.
- **"+terreno!" menor e mais alto**, para não cobrir o herói.
- **Nota do segundo crítico: 7,3 sem som** (a anterior, sem som, daria 7,45). Não houve ganho; os defeitos acima saíram desse relatório.
- **Equilíbrio em 288 partidas:** 12:14 em média, cada jeito entre 11% e 25%. O jeito "fortaleza" é o mais forte: olhar de novo antes de mexer em casa ou muralha.
- **O servidor de teste está no ar**, publicado pela pessoa dona do jogo. O endereço não fica no repositório: entra por `VITE_ONLINE_URL` na hora de montar. Produção continua desligada.

## Bando que abre espaço e começo mais rápido (28/12/2026, versão 0.14.1)

- **A tropa clareia em cima do que a pessoa precisa ver.** Terreno, maçã e coração perto do herói empurram os soldados para o lado e deixam transparente quem ficar por cima (`FEEL.clear`). É só desenho: a regra não muda.
- **Os primeiros postos custam menos.** O primeiro sai por 8 (era 12), cada um encarece 1,2, e o teto de 20 é o mesmo. Todos começam com 12 de madeira e 10 de comida. Medido com um piloto a 65% da velocidade, em 64 partidas (`tools/ritmo.ts`): o sexto posto sai em 59 s em vez de 88 s, e a terra aos 2 minutos vai de 10,6% para 11,9%.
- **O número de terra aos 3 minutos quase não se move, e isso está certo.** São seis impérios: a parte justa é 17%. Dar mais que isso à pessoa seria bônus escondido.
- **Equilíbrio nas mesmas sementes (224 partidas antes e depois):** duração média 12:27 para 12:06; cada jeito de rival vence entre 12% e 19%.
- **O piloto fácil no lugar da pessoa tinha medo de si mesmo e nunca saía de casa.** Consertado em `spares`. Só afeta medição: toda conta antiga feita com `--player facil` não vale.
- **Dica com até cinco ou seis palavras.** O desenho e a seta já dizem o resto.

## Online, espanhol e início novo (27/12/2026, versão 0.14.0)

- **O servidor só repassa comandos.** A regra já era exata e igual em todo aparelho; mandar o mapa inteiro custaria muito mais e pediria servidor pago. Detalhes em `ONLINE.md`.
- **Vaga vazia é do computador, dito na tela uma vez por etapa, sem marcar quem.** O pedido era "sem a pessoa saber"; ficou o meio-termo que não engana: o apelido não entrega ninguém, e o jogo não afirma que todos são gente.
- **Quatro lugares e partida rápida.** Com pouca gente, mesa pequena enche antes e a espera é curta.
- **Sem servidor configurado o botão some.** No link de teste a tela diz que os servidores ainda não foram ligados.
- **Raridade, arma, roda e mochila ficam fora.** Nada comprado decide partida entre pessoas.
- **Espanhol neutro da América Latina.** O botão de idioma abre a lista dos três. O "¿" sai na letra dos textos, porque na dos títulos ele vem espelhado.
- **Início por modos.** O botão largo é o melhor passo de agora: continuar a guardada, a primeira partida (que ensina) ou, depois dela, Online.

## Versão 0.13.0: mapas mais bonitos e herói que anda com as pernas (27/12/2026)

- **O herói tem um passo de 8 quadros.** As pernas se revezam, o joelho dobra, o braço livre e a capa acompanham. A mão da ferramenta fica firme, para o machado não sacudir. O desenho dele é o mesmo. Rival usa 4 quadros; soldado e mercador, 2 e a pose parada. Na qualidade baixa os rivais ficam sem passo, para não gastar memória.
- **Custo medido, máquina livre, processador 6 vezes mais lento:** quadro médio aos 8 minutos de 16,4 para 16,9 ms, dentro da variação. Imagens de 16,8 para 20,8 MB: uma folha a mais.
- **O mapa inteiro virou maquete.** Terra com altura sobre o mar, serras, árvores, postos, torres e casas com o desenho do próprio jogo e na cor do dono, ondas e rosa dos ventos. A comida saiu do mapa: eram pontinhos demais.
- **No computador o mapa ocupa a altura toda** e a lista fica ao lado.
- **O chão ganhou tufos, flores e pedrinhas**, só na qualidade alta, e a cor do império ficou mais viva: o azul sobre areia parecia cinza.
- **A legenda "Espaço" não aparece mais por cima do mapa inteiro.**

## Versão 0.12.1: primeiro teste da pessoa dona do jogo no computador (27/12/2026)

- **Torre de canto não prende mais ninguém.** Ela subia em cima do herói, empurrava para o muro, e o muro devolvia. Acontecia nos 16 mapas. Agora quem fica dentro de uma obra sai para a célula livre mais perto, o dono para dentro da muralha (`stepAside` em `sim/base.ts`, `tests/unit/stuck.test.ts`). Vale também para partida guardada com o herói já preso.
- **Tela branca era a placa de vídeo largando o jogo**, não a pausa. A partida agora é guardada e para, a tela diz que a imagem está voltando, e depois de 4 segundos um toque abre a página de novo. O motivo de a placa cair não foi visto no computador da pessoa.
- **Computador: teclado ou mouse, nunca os dois.** Pergunta uma vez, antes da primeira partida, e troca nas opções. No mouse, WASD não anda. No teclado, o mouse fica livre. Ponteiro em cima de botão nunca puxa o herói.
- **Quatro poderes por vez, um por tecla, de 1 a 4** (`orbs.kit`). Cada herói continua com cinco na lista; cheio, o cristal só recarrega. A tecla é da ordem em que o poder chegou. As ferramentas manuais passaram para Z, X e C.
- **Atalho do navegador não é comando:** letra com Ctrl, Alt ou Command é ignorada.
- **Música:** saíram a ponte quase vazia e a estrofe de chama e resposta. A pessoa disse que há partes chatas sem dizer quais; esta foi a escolha.
- **Mesmas sementes, antes e depois de tudo isto:** rápida (120 partidas) 4:49 para 4:51, fim pelo relógio 2% para 1%; normal (32) 11:00 para 12:17, relógio 3% nos dois. A base é a da 0.11.1.

## Versão 0.12.0: a empresa inteira olha o jogo (27/12/2026)

Pedido de quem é dono do jogo: chegar a 9 ou 10 na loja, com vários agentes, cada um com uma obrigação. Trinta funções: seis fizeram, vinte e quatro avaliaram sem poder mexer no código. O que cada uma achou virou uma lista só, e cada conserto foi conferido por captura ou teste.

### Primeira partida

- **Mais mansa, para todos** (`gentle`): começa com madeira para o primeiro posto, comida para dois soldados e nenhum bicho gigante a menos de 26 células de uma casa. Os rivais ganham o mesmo. Da segunda em diante nada disso vale.
- **Ninguém nasce em cima de terreno.** O herói começava parado no de recrutar e gastava a comida antes do primeiro toque.
- **Dica que ensina some sozinha** depois de 20 segundos na tela, somados. Ficava até a pessoa fazer, e quem não queria fazer lia a mesma frase a partida toda.
- **Primeira carta:** a tela diz o que fazer ("Toque em uma: você fica mais forte até o fim").

### Placar e luta

- **Lugar na disputa** embaixo da porcentagem, no lugar da meta depois de 15 segundos. A porcentagem anda devagar no meio da partida; o lugar muda e a pessoa sente que avançou.
- **Preço em cima da cabeça** de quem está pagando, junto do que se paga, e o aro do terreno acende. O corpo do herói tapava o número.
- **Caiu:** contagem grande e viva até voltar, e quem derrubou.
- **Cura pronta com vida baixa:** o botão brilha devagar, e ao usar sobe "+55" com um coração.
- **Pausa:** Continuar e Sair no alto, sempre à vista. As opções vêm depois.
- **Desastre:** com o herói dentro da área, a placa some (tapava o rosto dele) e a saída vira uma trilha verde no chão. As listras são uma clara e uma escura, para o aviso azul aparecer sobre o mar.
- **Estrada só a partir do quarto posto.** Antes disso gastava a madeira do próximo.

### Tropa de elite: a moeda ganha um segundo destino

- **Problema medido:** sobravam perto de 930 moedas no fim, porque só a casa e a muralha pediam moeda.
- **Escolha:** um terreno novo no pátio, a partir do segundo nível da casa, com cinco níveis. Cada um deixa os soldados de agora e os próximos com 7% a mais de dano e 10% a mais de vida. A moeda vira pergunta: casa mais forte ou tropa mais forte? Rival briguento treina antes; rival construtor sobe a casa primeiro.
- **Aparece no corpo:** capacete e escudo dourados, e uma estrela com o nível no contador de soldados.

### Anúncio, medidas e segurança do progresso

- **"Não tinha anúncio" não é "fechou antes"** (`AdEnd`). Quando a rede não entrega, a tela diz isso, sem culpar ninguém.
- **De onde a pessoa veio** (`?de=tiktok`, `reels`, `shorts`, `amigo` ou `loja`): só uma palavra desta lista, só com consentimento. Serve para saber qual vídeo traz gente que fica.
- **Partida guardada por versão mais velha** que não tem uma peça que a regra de hoje espera é descartada antes de abrir, e o ouro dela é pago. Abrir quebrada seria pior.
- **Celular parado em versão antiga** (iOS 15, WebView anterior ao 99) abria o título e "Jogar" não respondia. O que faltava agora vem com o jogo (`services/compat.ts`).

### Bateria e memória

- **Parado, quase não desenha.** Quatro segundos depois de pausar, escolher carta ou acabar, o mapa atrás passa de 30 para 2 quadros por segundo. Nada muda ali.
- **A tela do Android só fica acesa à força com a partida andando** (`TelaPlugin`, `services/awake.ts`). Antes, quem largava o celular na pausa voltava sem bateria.
- **As folhas de desenho recomeçam entre partidas** quando passam de três. Depois de várias partidas eram sete folhas (28 MB) para um jogo que usa três.
- **Partida guardada menor:** trechos iguais do mapa viram "tantas vezes este valor", e a história guarda de quanto em quanto o tempo anda. Formato 8: a guardada na versão anterior é paga em ouro e não abre.
- **Som e música desligados** param o motor de som inteiro.

### Desenho

- **Território:** cor do dono limpa em qualquer chão, e um fio claro por dentro da beira, para ela não parecer rio.
- **Lenhadora, Gladiador e Arqueira** ganharam machado, escudo e arco nas costas: em sombra os três eram iguais.
- **Rei Dragão** tem asa e chifres só dele, e cara brava enquanto está solto.
- **Tela de carregar com o nome do jogo**, em traço (`tools/letreiro.py`), porque a letra ainda não chegou nessa hora.

### Motivo para voltar

- **As missões não acabam.** São 32 temas. A primeira volta continua na ordem que ensina o jogo; depois a ordem é sorteada de novo a cada volta, com semente (`missionAt`), e o mesmo tema volta com outro número. Cada missão salva pode ter `turn`; sem ele é a primeira volta, e quem já jogava não perde nada. Pagam de 30 a 100, sem prazo.
- **Missão só da partida completa** (`full`) diz isso no texto e sai da vaga, se estiver em zero, de quem acabou de jogar a rápida.
- **Fim de partida:** o herói comemora ou fica cabisbaixo, a porcentagem nunca aparece em vermelho, uma frase conta como a casa caiu (`game/fall.ts`) e a barra mostra o próximo personagem.
- **Compartilhar:** a imagem é feita no aparelho (`render/art/poster.ts`), sem nome da pessoa, e só sai dele pelo compartilhar do sistema ou baixando. No aplicativo, a página não tem compartilhar: quem abre a janela do Android é o `EnviarPlugin`, que empresta só essa imagem. Compila e foi conferido no pacote, mas nunca foi tocado num celular de verdade. Onde não funciona, não há botão. A contagem anônima ganhou `result_share` (de que jeito e se venceu), só com consentimento.
- **Na tela de início**, a linha do que está mais perto de ganhar só promete o que é certo (`game/goals.ts`).
- **Ficou de fora:** sequência diária, mapa do dia, patente e o selo "vitória sem ajudas", que precisa da aprovação da pessoa dona.

### Rivais com jeito próprio e três níveis

- **Sete jeitos:** Conquista, Fortaleza, Bichos, Ataque, Emboscada, Vingança e Ilhas (`src/config/bots.ts`, `src/ai/habits.ts`). O jeito aparece na apresentação. Todos se juntam contra quem dispara na frente, seja pessoa ou rival, recuam quando perdem e largam ponto impossível.
- **Três níveis**, escolhidos nas opções. No automático: três partidas fáceis, sobe com 2 vitórias seguidas, desce com 1 derrota no difícil ou 2 no normal (`LADDER`). Jeito e nível só mudam a decisão: nenhum recurso, força, visão ou velocidade a mais, e há teste disso. No fácil ninguém procura briga com a pessoa nos primeiros 150 segundos, a não ser que ela comece.
- **Balão:** até três palavras, só de quem está na tela, no máximo um a cada 20 segundos. É o personagem falando: nada que pareça gente digitando.
- **Vez justa:** todos soltavam poder no mesmo passo e o lugar 0 saía primeiro em 420 de 420 duelos. Quem disputa a mesma coisa no mesmo passo segue a ordem sorteada de `src/sim/turn.ts`, nunca `tick % n`.
- **Rival parado à toa** caiu de 2,10% para 0,04% do tempo. `tools/fiscal.ts` procura quem parou.
- **Medida, 160 partidas, mesmas sementes:** normal de 11:46 para 11:21 (relógio de 4,4% para 1,9%); rápida de 4:59 para 4:27.
- **A rápida voltou a perto de 5 minutos** com a casa 20% mais forte só nela: 4:26 para 4:50 em 160 partidas nas mesmas sementes, 4 acabam pelo relógio (eram 2) e o lugar da pessoa cai antes de 2:30 em 4 (eram 11). Atrasar o cerco deu quase o mesmo tempo, com mais partidas no relógio.

### O relógio da partida em celular lento

O Phaser alisa o tempo entre quadros com a média dos dez últimos. Quando os quadros ficavam longos, a partida andava devagar. Agora vale o tempo de verdade (`smoothStep: false`), e um quadro recupera até 0,2 segundo (`DRAWING.catchUpSec`).

### Tempo de reagir quando a casa é atacada

- O crítico perdeu tudo estando em primeiro, sem ver o motivo. Medido (`tools/cerco.ts`): metade das casas caía em **8 segundos na normal e 4 na Rápida**.
- A casa solta no máximo uma parte da vida por segundo (`throne.holdSec`, `burst`), por maior que seja o bando. Igual para pessoa e rival. Metade agora aguenta pelo menos 11 e 7 segundos, e nenhuma da normal caiu antes de 8.
- **Placa vermelha** com o lado, os passos e a vida que resta, quando ela apanha longe do herói.
- Na Rápida a vida da casa voltou ao valor de antes e o cerco final ficou mais forte, para a duração não crescer. Mesmas sementes, antes e depois: Rápida (120 partidas) 4:49 → 4:55, relógio 2% → 5%; normal (32) 11:00 → 11:49, relógio 3% → 3%.

### Só gasta quem está parado

- Passar andando por cima de um terreno não paga mais nada, dentro e fora da base (`pad.slow`). O círculo aceita os pés um pouco mais longe do centro: 1,15 célula.

### Meta curta e volta da pausa

- Embaixo da porcentagem aparece quem está logo à frente: "4º · passe Nino: 9%". Os 80% ficam longe por muito tempo.
- Continuar conta 3, 2, 1. Tocar na tela começa na hora. A pausa diz lugar, parte do mapa e tempo que falta.
- Quem perde sem a casa cair lê uma frase com o que mais faltou: postos, bando ou derrubar uma casa.

### Peso na luta e na conquista

- Tudo em `src/config/feel.ts` e só no desenho: nenhuma regra, dano ou alcance depende disso, e nada balança a câmera.
- **O placar espera** a porcentagem que voa chegar até ele. **As cartas de relíquia esperam** 2,4 segundos quando a pessoa derruba uma casa, para a queda ser vista.
- **O bando se abre só no desenho**, com teto de 0,8 célula de onde o soldado vale de verdade.

### Som que acompanha a partida

- A música deixou de ser um laço de 20 segundos: estrofes, refrão, pontes e tema do chefe, em camadas, na ordem dada pela semente (`src/audio/music.ts`, melodias em `songs.ts`). Continua sem arquivo de áudio.
- Som com nota entra em `TUNED` e não varia de tom. O que a pessoa faz usa `key: true` e passa na frente do resto.
- As notas são marcadas com 0,3 segundo de folga, e até 1 segundo em aparelho que engasga. Tela de início sem toque por um minuto: a música some e o motor de som para.
- O jogo soa cerca de 4,6 dB mais alto que antes, com os mesmos volumes gerais.

### O jogo se chama Terraboom

Escolha da pessoa dona do jogo em 27/12/2026, depois do estudo em `loja/nomes.md`. Trocado em tudo que uma pessoa lê: tela de carregar, tela de início, nome do aplicativo, imagens e textos da loja, política, e-mail do código e nomes dos servidores, que ainda não foram criados.

- **A marca** é "Terra" sobre "boom", numa explosão azul, a cor de quem joga. Mora em `src/render/art/brand.ts`; o CSS de `.logo` usa as mesmas medidas.
- **Não mudaram de propósito:** as chaves de salvamento (`domina70`, `domina80-...`), que guardam o progresso; a pasta `domina70/`; o endereço do aplicativo de teste (`app.domina80.teste`), para o novo instalar por cima do velho; e o da loja (`app.conquistadeilhas.jogo`), que não leva o nome para sobreviver a outra troca.
- **Falta conferir** o nome no INPI e dentro da Google Play antes de publicar.

## Versão 0.11.0: partida rápida, novidades aos poucos e desenho novo (27/12/2026)

Pedido de quem é dono do jogo: tirar os erros, avaliar com honestidade e melhorar os pontos negativos. Também: loja, chefe e tela de início mais bonitos, herói com braços e analógico preso.

### Os dois pontos fracos que viraram trabalho

- **Partida rápida, em botão menor ao lado de Jogar.** Quem chega de um vídeo quer decidir logo se gostou. Três rivais, mapa menor, tudo mais barato, sem chefe: perto de 5 minutos. A partida completa, de 10 a 20 minutos, continua sendo o botão grande. As regras são as mesmas: só mudam os números de `src/config/modes.ts`, e cada partida leva a sua configuração (`m.cfg`).
- **A rápida paga metade do ouro.** Senão compensaria jogar só ela. É proposta (`match.pay`).
- **Novidades aos poucos** (`NEWS`). Primeira partida: casa, postos, bando, bichos, relíquias, cristais e desastres. Segunda: mercador, itens fortes, armas e roda. Terceira: chefe secreto. Vale igual para os rivais, e o que falta é dito no resultado como motivo para a próxima.
- **Desastre fica desde a primeira partida.** É o que aparece nos vídeos: quem veio por ele precisa ver.
- **Na primeira partida, cada número do placar aparece quando passa a existir.** Começa só com a madeira.

### Missões

- **Três por vez, sem prazo e sem castigo por faltar.** A contagem soma de uma partida para outra e, depois da última, a lista recomeça. Pagam de 30 a 100 de ouro, uma vez cada volta. É proposta.

### Analógico preso

- **Fica embaixo, à esquerda, e só responde ali.** Tocar em outro lugar da tela não anda nem muda a base de lugar. Há 96 pontos de folga em volta, e o canto de baixo também pega, porque o polegar escorrega para lá.

### Desenho

- **Personagem com braço de verdade:** ombro, cotovelo e mão, com pose para parado, ferramenta e remo.
- **Tela de início em peças que se mexem devagar:** o herói acena e pisca, bandeiras, barco, fumaça e lobo. Só desloca e gira, sem redesenhar, e para quando a pessoa pede menos movimento no aparelho.
- **Colosso de Pedra e Titã de Gelo refeitos** em blocos com luz, musgo, flores e cristal.
- **Perto do chefe a câmera sobe um pouco.** O placar e a dica tapavam a cabeça dele bem na hora da luta.
- **Itens e pacotes da loja têm cena própria** (`src/render/art/wares.ts`) no lugar de símbolo.

### Equilíbrio e erros

- **Casa 5% mais firme e Pirata um pouco mais fraco,** para a partida completa voltar perto de 12 minutos e nenhum personagem passar de 22%.
- **Pescadora mais forte.** Vencia 11%, abaixo da meta.
- **Chefe caído não fica no chão para sempre.** Quem parava em cima dele sem comida segurava a contagem. Agora só segura quem está pagando, com teto de 40 segundos.

## Versão 0.10.0: raridade, loja, mochila, chefe secreto e placas (26/12/2026)

Pedido de quem é dono do jogo: loja na tela de início, personagens por raridade, secretos, pacote, consumíveis, itens fortes no mapa, chefe que destrói bases, passe do tsunami e desastre fácil de entender sem abrir o mapa.

### Personagens e raridade

- **17 personagens em três grupos:** 8 normais (comum a épico), 7 heróis (lendários) e 2 secretos. Cada um com cinco poderes próprios e cinco roupas, uma de cada raridade.
- **Raridade maior é melhor, e a loja diz quanto:** +5%, +10%, +15% e +20% de força para o bando todo, de resistência e de rapidez do poder. A primeira versão ia até 12% e só valia para a mão do personagem.
- **Mesmo assim, quem decide a partida é o jeito de jogar.** Em 640 partidas só de bots, comum venceu 16% e lendário 17%. A diferença se sente na luta, não vira vitória garantida, e o personagem de graça continua servindo.
- **Entre pessoas o bônus desliga** (`MatchSetup.ranks`). O que se compra não pode decidir partida contra gente de verdade.
- **Roupa é só aparência.** A diferença de força está no personagem.
- **Secreto não se vende nem se sorteia.** Rei Cogumelo: domar ou derrubar o chefe secreto. Robô Antigo: ganhar 3 partidas, contando as que a pessoa já ganhou.

### Loja e inventário

- **Tudo se compra com ouro ganho jogando.** Dinheiro de verdade depende das contas das lojas, que são da pessoa dona. Não há botão de compra falso.
- **Preços antigos não mudaram.** Os novos são proposta: normais de 40 a 140, roupas de 90 a 380, consumíveis de 20 a 45, pacote com 30% de desconto e só do que falta, passe por 900.
- **Compra desconta uma vez, grava na hora e vale na partida seguinte.** `tests/e2e/loja.spec.ts` compra de verdade, recarrega a página e confere o herói dentro da partida.
- **Inventário é de cada um:** fica no aparelho, e quem entra com a conta leva junto. Juntar dois aparelhos soma o que se ganhou sem devolver o que já se gastou.
- **Três consumíveis por partida, com 12 segundos entre eles.** Ajuda, mas não vira partida paga.

### Chefe secreto

- **Aparece em 6 de cada 10 partidas,** entre 4 minutos e meio e 7 e meio, com 10 segundos de aviso, direção e passos.
- **Vai de base em base:** posto, torre e muralha caem. **Casa nunca cai por causa dele,** só fica machucada: ser eliminado por sorteio seria injusto. É escolha minha, e um número muda isso (`boss.houseFloor`).
- **Perto dele há trégua:** ninguém bate em ninguém, só nele. Quem ajuda divide as moedas pelo dano que causou.
- **Rendido, tem 22 segundos para alguém levar a comida.** Ninguém quis: ele levanta com parte da vida.

### Itens fortes, desastre escolhido e placas

- **Item forte nasce um por vez,** em lugar sorteado, e vale para quem chegar primeiro, pessoa ou rival.
- **Desastre escolhido** vem do totem achado no mapa ou do passe. Avisa os mesmos 12 segundos, para todos, e também quebra o que é de quem jogou.
- **Placa na borda da tela** diz qual desastre, para que lado, a quantos passos e em quanto tempo. No lugar certo, ela pousa em cima. Some quando dá para ver o que ela apontava.
- **A equipe bate no bicho que o herói está batendo,** e no bicho que atacar o império. Antes a regra mandava ignorar animal selvagem: era erro de ideia, não impressão de quem jogou.

## Versão 0.9.0: tamanho, tela de início e segurança (26/12/2026)

- **Tamanho máximo e alarme** em `TAMANHO.md`.
- **O motor gráfico é montado só com as partes usadas.** Peça do Phaser que faltar entra em `src/render/motor/entrada.cjs`, senão o jogo final quebra e o de desenvolvimento não.
- **Tela de início viva,** desenhada com as mesmas peças do jogo, e a apresentação dos rivais antes da partida.
- **A próxima partida é montada atrás do menu.** Tocar em jogar entra quase na hora.
- **O carregamento mostra passos de verdade.** A ilha ganha cor quando cada parte termina; não é barra que anda sozinha.

## Versão 0.8.0: personagens, segurança, água e cama (26/12/2026)

- **Personagens: mesma silhueta, mais acabamento.** Pelo, escama, casco, costura, brilho e olho com cor saem de `art/textures.ts`. O formato que o dono aprovou não mudou.
- **Segurança:** o que foi conferido e o que falta está em `SEGURANCA.md`.
- **Na jangada o herói senta e larga a arma.** O remo entra na água, faz espuma e anéis, e volta por cima. Desenho e som leem o mesmo número (`move.raft.rowSec`), por isso nunca saem do compasso. É só desenho: velocidade e regras da jangada continuam iguais.
- **Anéis na água em lista de tamanho fixo** (`render/wake.ts`): 64 ao mesmo tempo, sem objeto novo por quadro.
- **Cama dentro de toda base,** no mesmo lugar em relação à casa, num canto que não encosta em terreno nenhum nos 8 mapas. Parar em cima por 0,6 segundo dorme; dormindo a cura vale 3 vezes. Andar, usar botão, apanhar ou ter inimigo perto acorda.
- **A cama é igual para os rivais.** Eles dormem quando estão machucados, em casa e sem perigo. Em 320 partidas iguais, com e sem cama, a duração ficou em 11:47 contra 11:51 e todo herói continuou entre 12% e 22% de vitórias.
- **Dormir é escolha, não obrigação.** Não há cansaço nem castigo para quem não dorme.
- **Peça nova vai sozinha para a placa de vídeo.** Antes, cada desenho que aparecia pela primeira vez mandava a folha inteira, 4 MB, e o quadro engasgava. Agora vai só o canto pintado.

## Versão 0.7.0: desastres naturais e roda da sorte (26/12/2026)

Pedido de quem é dono do jogo: desastres em regiões sorteadas, do tipo "tenho que fugir daqui", e uma roleta que chame a atenção sem gastar o dinheiro de ninguém.

### Desastres

- **Quatro, um de cada vez:** tsunami, chuva de meteoros, tornado e nevasca. Lugar e hora saem da semente, e os quatro aparecem antes de um repetir.
- **Doze segundos de aviso, iguais para todos.** Área listrada no chão, nome na tela, contagem de verdade e seta para o lugar seguro. O rival recebe o mesmo aviso e também foge; ninguém tem vantagem escondida.
- **Desastre não ganha nem perde partida.** Posto de madeira vai embora, torre de pedra aguenta e casa nunca cai por ele. Quem perde um posto recebe a madeira de volta. Em 240 partidas iguais, com e sem, a duração e as vitórias por herói ficaram as mesmas.
- **Depois do susto vem a corrida.** A área fica com presentes no chão e, por 40 segundos, posto custa metade para qualquer um.
- **Cada um muda o jogo de um jeito:** o tsunami alaga um lado inteiro do mapa e depois seca; o meteoro marca o chão antes de cair e às vezes deixa presente; o tornado levanta posto e solta em outro terreno, ainda do mesmo dono; a nevasca deixa todos lentos e congela a água, que vira passagem.
- **Nada treme.** A força do desastre vem do desenho e do som, não de sacudir a tela.
- **O mapa volta exatamente como era.** O teste confere célula por célula nos 8 mapas.

### Roda da sorte

- **Só da pessoa e só contra o computador** (`setup.wheel`), como a arma de herói. Fica fora de partida entre pessoas.
- **Aparece quando faz falta:** o herói caiu, um desastre levou um posto, ou a casa está pela metade. Espera no canto sem prazo nenhum.
- **A primeira volta da partida é de graça.** As outras duas pedem anúncio, e anúncio nunca abre sozinho. Três voltas por partida, no máximo, com um minuto entre elas.
- **Toda volta ganha**, e a chance exata de cada prêmio está escrita antes do botão. As fatias têm o tamanho da chance.
- **O que ficou de fora de propósito:** quase ganhar fingido, perder com festa de quem ganhou, girar sozinho, contagem falsa, botão de fechar escondido e dinheiro de qualquer tipo. A regra sorteia, e a roda só gira até o que saiu, parando bem dentro da fatia.
- **Parece roda de feira, não cassino.** A Google Play proíbe jogo de azar simulado para quem não tem licença, e o ECA Digital (Lei 15.211/2025) proíbe caixa de recompensa em jogo que criança pode acessar. A leitura de escritórios de advocacia é que a proibição fala de caixa **paga**, e aqui não há pagamento. **Isto não foi confirmado:** os textos oficiais não abriram daqui. Um advogado confirma antes de publicar, junto com a classificação de idade.
- **Desligar é um número:** `wheel.on` ou `disasters.on` em `src/config/balance.ts`.

### Partida mais comprida

- **O cerco começa aos 8:30 e chega ao máximo aos 15:00; a partida vai até 16:00.** Pedido: "pra durar mais uma partida". Três versões foram medidas em 160 partidas iguais. Esta deu a média mais alta sem fazer o relógio decidir mais partidas.

## Versão 0.6.0: ilhas, poderes, armas e mapa inteiro (26/12/2026)

Pedidos de quem é dono do jogo, em duas mensagens do mesmo dia.

- **Seis ilhas em volta do continente**, uma de cada região e uma pré-histórica, com tricerátopos e um tiranossauro. O continente não mudou de lugar: nenhum terreno, árvore ou casa dos 8 mapas saiu de onde estava. As ilhas contam na porcentagem do mapa.
- **O bando atravessa de jangada junto com o herói.** Antes só o herói boiava, e uma ilha seria um passeio sozinho. Os rivais também navegam: em média cinco dos seis erguem posto em alguma ilha.
- **Cinco poderes por herói, 40 ao todo.** Um vem com o herói; os outros quatro estão em cristais. Cristal dá sempre um poder do próprio herói, sem repetir, já pronto para usar. Quem tem os cinco só recarrega.
- **Lugar sorteado na hora, sem lista de lugares.** Qualquer célula livre serve, no continente e nas ilhas: são perto de 900 lugares por mapa em cada momento. O teste sorteia 300 pontos em 32 mapas e confere que todos caem em terra firme, dentro do mapa, longe de obra e com caminho até lá.
- **Os cinco dividem uma recarga só.** Cinco recargas separadas transformariam o herói numa metralhadora de poderes e o jogo de um dedo num jogo de cinco botões. Ter mais poderes deixa todos 5% mais rápidos por poder achado, até 20%.
- **Poder pequeno pronto sai com um toque.** Recarregando, o toque só leva o poder para o botão grande.
- **Cristal é de graça e vale para todos; anúncio só na arma.** O pedido dava margem para cobrar anúncio nos dois. Um anúncio a cada poder seriam quatro por partida, só para a pessoa, enquanto os rivais pegam de graça. Para mudar, é um caminho só: `WeaponScreen`.
- **Arma de herói:** uma por partida, só para a pessoa e só contra o computador. Parar no ponto congela a partida, no passo exato. "Agora não" tem o mesmo tamanho do outro botão, não insiste e não castiga. Fechar o anúncio antes do fim não dá a arma e não tira nada. Depois do anúncio, dois segundos sem levar dano para a pessoa se achar na tela.
- **O golpe da arma pega quem está em volta.** Só com bônus de força ela não mudava nada (17% de vitórias com ou sem, em 600 partidas). Com o golpe em volta o herói causa 1,7 vez o dano e derruba 2,3 vezes mais inimigos por minuto (32 partidas iguais, com e sem). A chance de vencer a partida nas mãos do robô continuou igual, dentro da margem (19% sem, 16% com, em 480): ela deixa a luta mais forte, não ganha o jogo sozinha.
- **Casa 15% mais resistente.** Com cinco poderes, 27% das partidas acabavam antes dos 9 minutos (na 0.5.0 eram 15%). Com a casa mais firme caiu para 18%, e a média subiu de 10:12 para 10:35.
- **Quando houver partida entre pessoas, a arma fica de fora** (`setup.weapons`), como o bônus de velocidade: vantagem por anúncio não decide partida contra gente.
- **O anúncio continua sendo a demonstração**, com esse nome na tela. Não há conta, rede de anúncio nem SDK.
- **Mapa inteiro com a partida parada.** Mostra de quem é cada terra, a fatia de cada um, quanto cresceu no último minuto e listras na terra tomada nesse minuto. É outro pintor (`render/chart.ts`), mais caprichado que o minimapa, porque pinta uma vez só.
- **O rival guarda o poder de luta para a luta.** Correr, colher, chamar soldado e animar o bando servem quase sempre, então ele espera cinco segundos com o poder pronto antes de gastar a recarga com um desses.

## Conta do jogador (26/12/2026)

- **Google, e-mail com código ou sem conta**, a pedido da pessoa dona do jogo. Sem conta é um toque, com botão do mesmo tamanho. Detalhes e motivos em `CONTA.md`.
- **Código de 6 números no lugar de senha.** O pedido citava senha e, em seguida, confirmar o e-mail; o código faz as duas coisas sem guardar senha.
- **E-mail só embaralhado no servidor.** Vale a regra de colher o mínimo, que continua de pé.
- **Desligada enquanto não houver servidor.** Só a versão de teste mostra a tela, com o aviso "ainda não ligado". Botão que finge funcionar é proibido aqui.

## Heróis, etapa 1: som, bases e desempenho (26/12/2026)

- **O que treme é a construção que apanha, nunca a tela.** O pedido pede "tremor leve"; a pessoa já tinha reclamado de tela tremendo. O balanço dura um instante, é só do prédio e desliga em Opções.
- **Som de bater por material** (`sim/wear.ts` decide: madeira, pedra, torre ou muralha). O golpe da pessoa sempre soa com o da ferramenta; o da tropa sai espaçado e com tom variado, para vinte soldados não virarem chiado.
- **Todo som importante tem um pedaço acima de 400 Hz**, porque alto-falante de celular quase não toca abaixo disso. Um teste cobra os 34.
- **A porta abre para qualquer um que chegue.** O pedido fala no dono; na regra o vão sempre foi livre para todos. Folha fechada na cara de um rival que atravessa seria desenho mentindo.
- **Terreno da base só aparece e só cobra de quem pode pagar tudo, ou de quem já começou.** Antes o herói pagava sem querer ao passear em casa.
- **Bases grandes pedem mapas novos.** Sementes que deixavam cantos sem posto tentam até 16 vezes com 95% da terra alcançada e depois aceitam 92%. Os oito mapas oficiais trocaram de número pelas sementes que acertam de primeira: o desenho é o mesmo em sete deles, e a partida abre mais rápido. O mapa 30 era o único que só saía com 94% e foi trocado pelo 444.
- **Mercador aceita um canto mais justo** quando o mapa não tem lugar folgado. Com as bases maiores, 2 de 69 mapas ficavam sem ele.
- **Partida guardada passou ao formato 3.** O aviso explica que o mapa cresceu e paga em ouro o que ela valia. Ouro, heróis e roupas não são tocados.
- **Imagens em folhas pintadas quando faltam,** no lugar de uma folha única com tudo. A casa neutra com máscara de cor foi avaliada e não entrou: hoje só existem as seis casas em uso, e a máscara ocuparia o mesmo ou mais.
- **Qualidade só muda desenho.** Aviso de poder, jangada, número de dano e moeda aparecem em todas. O automático desce e nunca sobe sozinho; quem quiser escolhe.
- **30 e 60 quadros contados em quadros inteiros da tela.** O limitador do Phaser alterna intervalos curtos e longos, e o jogo parecia tremer.
- **O menu abre antes do mapa que fica atrás dele.** O mapa é montado em fatias curtas, com os botões já respondendo.
- **Capacitor entrou agora, só para o APK de teste** (`android/`), sem conta, loja nem anúncio. O nome `app.domina80.teste` é provisório: o definitivo não muda depois de publicado, então espera o nome do jogo.

## Versão 3, etapa 1 (26/12/2026)

- **Bônus se somam num lugar só** (`sim/mods.ts`), com teto de 35% de velocidade e 60% de dano. Duas consequências: a força da evolução agora soma com a do banquete em vez de multiplicar, e o vento da Ventania continua por fora do teto, porque é poder de herói.
- **A escolha é um comando, não uma tela.** Pessoa e bot escolhem pelo mesmo caminho, e a partida guardada volta com as cartas na mesa.
- **Quem dá relíquia:** 60 segundos, cada nível da casa, cada casa derrubada e o mercador. Teto de 5. A primeira chega para todos ao mesmo tempo, então ninguém sai atrás.
- **Carta que fecha combinação tem o dobro de chance** de aparecer, e a carta avisa. Sem isso, uma pessoa podia jogar dez partidas sem ver um Cometa.
- **A forma diz a família:** estrela é luta, escudo é defesa, círculo é bando, losango é riqueza. A cor só reforça.
- **Fogo no chão mostra o dono pela borda:** lisa e amarela é seu, com pontas e vermelha é de rival.
- **Dano de relíquia não acende outra relíquia**, menos nas cinco combinações. É o que impede uma corrente sem fim.
- **Mercador** passa aos 95 segundos e para em lugares sem dono certo, em volta do meio. Vende por moeda, que sobrava. Cada compra encarece 60% só para quem comprou.
- **Onda final:** a câmera sobe até o mapa caber na tela, o placar some e fica só o número. A tinta fica mais forte nesse momento. O ouro da partida conta a fatia pintada.
- **Cometa e Tempestade ficaram como estavam.** Nos 91 pares pareciam fracas (11% e 14%, com uns 7 pontos de margem). Medidas de novo com 600 vezes cada, deram 16,5% e 16,7% (margem de 3), o justo para seis impérios. A versão reforçada deu 14,8% e 18,2%, dentro da margem, e não entrou.
- **Rival tem apelido no lugar da etiqueta BOT** (pedido de 26/12, troca a regra antiga). Sai da semente: continuar a partida mantém os nomes e a revanche traz os mesmos rivais. A tela inicial diz "Você contra 5 rivais do computador": deixar alguém, ainda mais criança, acreditar que joga com gente quando não joga é risco com as lojas e com a lei. O advogado confirma junto com a privacidade.
- **O fim por relógio não tem onda.** Pintar o mapa ali seria mentir sobre quem dominou.
- **Partida guardada da versão antiga não abre.** O jogo avisa na tela inicial e paga em ouro o que ela já valia. Ouro, heróis e roupas não são tocados.
- **Equilíbrio só se decide com 1.200 partidas ou mais.** Em 330, a mesma Fúria deu 25% e a mesma Colheita deu 9%; em 1.200, 15% e 15%.

## Versão 2, fase A (26/12/2026)

- **Posto cai e a terra fica livre.** Todo posto pode ser derrubado. A terra não muda de dono na hora: fica livre, e quem derrubou tem 12 segundos para erguer o seu pela metade do preço. Trocar direto faria a fronteira piscar; ficar livre dá uma escolha.
- **Casa que cai entrega metade.** A outra metade fica livre, também com preço menor para quem a quebrou, por 40 segundos.
- **Duas formas de vencer, ditas na tela: 80% do mapa ou a última casa de pé.** Com a terra mudando de mãos, chegar a 80% ficou raro entre bots (6 em cada 100). Em vez de esconder isso, a tela inicial diz as duas.
- **Partida de até 15 minutos**, não mais 20. O cerco começa aos 7 e chega ao máximo aos 13.
- **Muralha: a primeira custa moeda, os reforços custam pedra.** Pedra sobrava pouco e moeda sobrava muito.
- **Toda sobra tem destino:** estrada e ponte (madeira), aríete (madeira), banquete e evolução de animal (comida). O terreno só aparece de perto, e cada um se explica uma vez na vida.
- **Cinco movimentos, um botão.** Arrancada andando; parado ao lado de um animal grande, o mesmo botão vira sela. Embalo, jangada e recuo não têm botão. Bônus de velocidade somados param em 35%.
- **Poder que machuca avisa meio segundo antes**, com cor e desenho no chão. Quem cura, corre ou coleta vale na hora.
- **Ferramenta automática é o padrão** e usa a mesma conta dos bots. Quem quiser escolher liga o modo manual, que traz os três botões de volta.
- **Bando em meia-lua atrás do herói**, nunca na frente. O que cobrir o herói (soldado, animal, árvore, construção) fica meio transparente.
- **Sair oferece guardar primeiro.** Desistir paga o ouro proporcional ao tempo jogado, inteiro a partir dos 10 minutos, sem o prêmio da vitória. Começar outra partida encerra a guardada e paga do mesmo jeito.
- **A partida guardada é o estado inteiro, não um resumo.** Continuar dá o mesmo resultado que nunca ter parado, passo por passo. Se uma versão nova desenhar outro mapa com a mesma semente, a partida guardada é descartada em vez de quebrar.
- **O seu herói é desenhado por cima de quem estiver na frente dele.** Só deixar transparente não bastava: um urso branco por cima apagava o herói.
- **Heróis mais próximos uns dos outros.** A Arqueira vencia 31% e passou a alcançar e ferir menos; Novato, Maga e Ventania usam o poder com mais frequência ou efeito. Agora todos vencem entre 12% e 23%, com margem de uns 7 pontos.
- **Aparelho lento perde nitidez, não quadros.** Se a média passa de 24 ms por quadro, a imagem desce um degrau (80%, depois 65%) e o jogo mede de novo. Não melhorou: volta e não insiste. Nunca sobe sozinha, para a imagem não ficar mudando.
- **Som gerado por código.** Zero arquivo para baixar e zero licença para conferir. Música em três camadas no mesmo relógio: calma, tambores na luta, tensão no fim.

## 0.26.1: mapa grande com textura e sombra (31/12/2026)

Pedido da pessoa dona do jogo: o mapa da chegada estava feio, sem textura nem sombra.

- **A pintura saiu de `chart.ts` para `src/render/terrain.ts`** e vale para os dois mapas grandes: a chegada e o "Mapa inteiro". O minimapa e o chão da partida não mudaram.
- **Costa e divisas entortadas só no desenho**, no máximo umas duas células: o contorno reto da grade era o que mais parecia mapa de rascunho. As regras e os lugares de casa não se mexem.
- **Uma textura por região** (capim com flores, dunas, neve soprada, copas de mata, placas de lava, musgo), feita por código e repetida sem emenda.
- **Luz sempre de cima e da esquerda:** morros, barranco, sombra da terra no mar e sombra deitada de cada árvore e serra. Sombras juntas numa camada só, para não escurecer onde se cruzam.
- **Na terra tomada a cor do dono manda**; a textura só clareia e escurece essa cor.
- **Custo:** abrir a tela levou 521 ms contra 395 ms de antes, na mesma máquina. É pintado uma vez.

## 0.26.0: passe de roupas, baús de estrelas e chegada de dragão (30/12/2026)

- **23 peças em três lugares do corpo** (9 chapéus, 7 calças, 7 tênis), que se misturam com qualquer personagem e roupa. São só enfeite. A aparência inteira cabe num número (`src/config/wear.ts`), que vai no lugar da roupa em toda a partida e na rede.
- **O passe é de graça, não vence e não castiga quem falta.** Não há contagem regressiva nem sequência de dias. Missão que muda leva embora só o que estava pela metade.
- **Missões do dia (3), da semana (3) e do mês (2)**, iguais para todos e tiradas do calendário do aparelho, sem servidor. Dois períodos seguidos nunca trazem a mesma. Pagam estrela; as sem prazo continuam pagando ouro.
- **Cada 100 estrelas dão um baú, de 1 a 5 estrelas** (pedido de quem é dono do jogo). As estrelas acendem uma a uma, o baú muda de cor e estoura ao toque.
- **O baú tem sorteio, mas nunca se vende nem vem de anúncio.** As chances aparecem na tela (35, 30, 20, 10 e 5 em cada 100), peça nunca vem repetida, a cada 5 baús há um de três ou mais e a cada 10 um de cinco. Medido em 200 pessoas de mentira: com 60 baús a coleção está sempre completa.
- **O prêmio é guardado antes da animação**, e o sorteio sai da semente da pessoa: fechar o jogo não perde nem dá outra chance.
- **Um de cada três rivais do computador usa alguma peça**, para a pessoa ver o que existe.
- **Chegada de dragão:** depois da apresentação, todos voam sobre o mapa e a pessoa escolhe onde cair entre os lugares de casa. Escolher é trocar com quem ia para lá, se ele ainda está no ar; assim ninguém fica sem casa nem com casa pior que o mapa permite. Nas duplas troca o par inteiro, para continuarem vizinhos.
- **A escolha é feita antes de a partida nascer** (`homes` no plano). As regras não ganharam fase nova, a partida guardada e a revanche repetem o lugar, e quem não escolhe em 14 segundos cai onde o sorteio mandou.
- **Não há voo na primeira partida da vida, na de 2 minutos, no Mapa do Dia** (igual para todos) **nem na revanche.** Também não há **entre pessoas**, por enquanto: escolher junto pede uma combinação entre os aparelhos que o servidor de hoje não faz.
- **A cena da casa e da cama** substitui as cenas antigas nas partidas com voo. Nas outras elas continuam.
- **Tamanho:** quem é dono do jogo liberou até 800 MB. Ver `docs/TAMANHO.md`.

## 0.25.0: dez novidades de uma vez (30/12/2026)

- **Pedido:** voar no dragão, modo dupla, navio pirata, voltar de fantasma, Noite dos Chefes e pelo menos mais cinco ideias novas.
- **Voar.** Montado no dragão, correr em linha reta levanta voo sozinho; o botão da arrancada pousa. Voando passa por cima de água, pedra e muro, solta fogo no que está embaixo e gasta fôlego, que volta no chão. Não ergue posto lá de cima: conquista continua sendo no chão.
- **Fantasma.** Quem cai passeia pelo mapa com o mesmo comando, sem mexer em nada. A Chama da Vida nasce perto e devolve a vida ali mesmo; sem ela, a volta é em casa, como sempre. A roda da sorte de graça **parou de abrir sozinha** na queda: tampava justamente o passeio. Agora só o botão acende.
- **Dupla.** O modo existia desde a 0.21. Ganhou levantar o parceiro caído, força a mais quando os dois lutam juntos, "Vem cá!" num toque e uma chance por partida de devolver a casa dele com uma chama grande.
- **Navio pirata.** Dá a volta no mapa, para em praias e atira onde marcou no chão com aviso. Quem fica perto sobe a bordo, da praia, da jangada ou voando: leva o tesouro e os canhões passam a mirar nos rivais dele por um tempo. Casa principal nunca é alvo.
- **Noite dos Chefes.** Seis minutos, quatro impérios, os cinco chefes em fila, base mais forte no começo. Só contra o computador.
- **As outras cinco:** Mapa do Dia (sete regras que se revezam), álbum de 20 figuras, filhote que segue o herói, portais e Tatu de Ouro.
- **Nada de castigo por faltar.** Perder um dia do Mapa do Dia não tira nada, não há sequência a manter nem relógio na tela. O álbum e o filhote não se compram: vêm de jogar.
- **O filhote é só enfeite** e só a própria pessoa vê: não muda força nem conta como animal.
- **Noite por multiplicação de cor**, não por véu opaco: tudo continua legível, e a luz fica em volta do herói, das casas e do chefe.
- **Consertos:** a manada ainda derrubava posto durante a onda final da vitória; agora a natureza sossega quando alguém vence. Dragão que perdia o dono no ar quebrava um quadro do desenho.
- **O servidor não muda.** "Vem cá!" viaja no lugar de um poder, com um número que nenhum usa. Quem tem versão antiga não cai na mesma mesa de quem tem a nova.
- **Tamanho:** a pessoa dona do jogo liberou até 800 MB (30/12/2026). O jogo segue pequeno por escolha: abre mais rápido. O limite do teste é aviso e pode subir quando uma arte ou um som pedir.
- **Medido só com bots** (24 partidas da normal e da Noite, 30 da rápida, 16 das duplas): normal perto dos 8 minutos; Noite 4:42, com 3 dos 5 chefes vencidos; rápida 3:58; duplas 8:01. Por partida normal: 33 voos, 9 chamas, 1 navio tomado, 1 tatu. Portal quase não é usado pelos rivais (0,3).

## 0.24.0: a capa abre o mundo (29/12/2026)

- **Pedido:** a tela de início ficou melhor; deixar mais expansiva e melhorar mais.
- **O cenário mostra o jogo:** horizonte mais alto, sol no mar e as terras dos rivais, cada uma da sua cor, de ponta a ponta. Antes só havia dois morros atrás do castelo.
- **Lugares por largura da tela** (`LANDS`, `ISLES`, `GROVE` em `vista.ts`), não mais em volta da pessoa: no computador o lado esquerdo era grama vazia e agora tem a vila dela.
- **O castelo nunca é cortado** e fica atrás, à esquerda; a pessoa ficou um pouco menor. Folhagem escura nos cantos dá distância. Um balão passeia devagar; onde não cabe, não aparece.
- **Conserto:** nick de 8 letras ou mais quebrava a linha de cima no celular de 320 pontos e empurrava as abas. Agora o nick comprido encolhe, e o teste das sete telas usa um de 12 letras.
- **Peso** (390 x 844, processador 6x mais lento, antes e depois): pintar 141 para 181 ms, uma vez só; memória dos desenhos 9,3 para 8,8 MB; quadro igual, 17,5 ms.

## 0.23.0: a capa que se entende sem ler (29/12/2026)

- **Pedido:** a tela de início ficou com o mesmo desenho; mudar e deixar clara para criança e adolescente.
- **Figura antes da palavra.** Cada aba e cada partida tem cor e figura próprias. A coluna ganhou o título "Jogar" e, na primeira vez, "Comece aqui" na partida que ensina.
- **O lugar vazio parece uma pessoa que falta:** boneco tracejado com "+" grande. O botão cobre o boneco inteiro. Cada um do grupo fica num pedestal da sua cor.
- **O que está perto de ganhar virou um cartão** com retrato e barra; tocar leva até lá. O ouro saiu da aba e ficou no alto.
- **Cena nova:** fim de tarde roxo e rosa, castelo grande atrás e prado verde no lugar do chão azul. O lobo saiu da capa para dar o lugar ao amigo.
- **Não entrou:** botão gigante de jogar (o pedido é botão pequeno à direita), contagem regressiva, brilho que pisca ou número falso de gente.

## 0.22.0: a capa virou um saguão (28/12/2026)

- **Pedido:** partidas em botões pequenos à direita, loja, heróis, itens e missões em abas no alto, e um lugar para os amigos aparecerem juntos com o nick.
- **O botão largo saiu**, a pedido. O destaque discreto é do online; na primeira partida da vida é da de 10 minutos, que ensina. A partida guardada continua com botão próprio embaixo.
- **"Não vai dar para mudar, só uma vez"** foi lido como: escolhe um nick e tem direito a uma troca.
- **Amigo aceita antes** de aparecer e pode ser bloqueado: sem isso, qualquer um que soubesse o nick chamaria uma criança para jogar. Não há conversa.
- **Quem escolhe é o primeiro do grupo**, e só com todos na tela de início: ninguém é puxado para fora de uma partida ou do resultado.
- **Mora no servidor de partidas**, não no de contas: o de contas pede e-mail e domínio pago, e apelido tem de funcionar sem conta. Nenhum objeto, banco ou serviço novo.

## Tamanhos de partida, terrenos, duplas e liga (0.21.0)

- **10, 5 e 2 minutos contra o computador; 2 minutos no online normal, 3 na ranqueada e 10 nas duplas.** Partida curta faz jogar mais vezes. Acabou o tempo, vence quem tem mais terra. Antes a normal ia a 16 minutos e a rápida a 7.
- **O primeiro mapa encolheu e ganhou cinco jeitos** (vale do rio, lago, serra, dois rios, campo aberto): a mesma receita, mudando por onde a água corre e quanta pedra há. São 15 mapas por tamanho, conferidos um a um.
- **Na curta não há ilha, desastre, chefe, mercador nem roda.** Em dois minutos eles tiram a pessoa da disputa por terra. A base é menor e a primeira briga vem aos 11 segundos.
- **Medido em 64 partidas de cada** (rápida 80, duplas 48), só com bots: relâmpago 1:55 em média e 72% no relógio; ranqueada 2:41 e 44%; rápida 4:01 e 11%; completa 8:16 e 8%; duplas 7:31 e 6%.
- **Duplas: três times de dois, com seis cores parecidas duas a duas.** O parceiro nasce vizinho, não se machuca, e poder de cura, escudo e conserto vale para ele. A terra soma, e por isso a paga é menor que a da completa. Quem perde a casa sai com o resultado, mesmo que o parceiro continue.
- **Código de amigo.** Quatro letras, para cair na mesma mesa. Não vale na ranqueada: seria fácil combinar o resultado.
- **Nada mudou no servidor.** Tamanho e código entram no número da fila, que ele já usava para separar versões. Sala mais curta é menos tempo ligado por partida. O código de amigo pode abrir até seis salas de poucos segundos enquanto o amigo não chega.
- **A liga fica no aparelho**, escrito na tela. Ranking do mundo só com o servidor de contas no ar. Sair ou fechar no meio custa os pontos; ligação que cai, não. Mesa sem outra pessoa vale a metade.

## Regras do jogo

- **Cada casa nasce no centro de uma região** (campo, deserto, neve, selva, vulcão), com fronteira torta. Lago inteiro é água, gelo ou lava, nunca misturado; na regra tudo isso só impede a passagem.
- **Um gigante por região**, longe das casas. Vale muito, também pode ser domado e custa quatro vezes mais comida.
- **O poder do herói é a única ação que não nasce do movimento.** Um toque, um efeito, recarga de 15 a 28 segundos. A versão 2 somou a arrancada.
- **Casa firme no começo.** O dano em casa e torre começa pela metade, chega ao normal aos 7 minutos e quadruplica até os 13. Posto de madeira apanha igual a partida inteira.
- **Primeiras partidas fáceis:** o bot decide devagar e só ataca a pessoa quando está bem mais forte. Não ganha nem perde recurso.
- **Loja vende aparência e variedade.** Ouro vem de jogar. O bônus de velocidade dos anúncios é de 8% e só vale contra bots; quando houver partida entre pessoas, ele fica de fora.
- **Anúncio é demonstração**, escrito na tela. A troca por AdMob acontece atrás de `services/ads.ts`.

- **Tudo nasce do movimento.** Construir, recrutar, caçar e domar são lugares onde o herói fica parado. Assim o jogo inteiro cabe em um dedo, e o comando de cada império é só um vetor.
- **Postos em lugares marcados.** O mapa traz os terrenos prontos, a cerca de 7 células um do outro. A pessoa vê para onde crescer, o bot não precisa inventar posição e o mapa fica legível.
- **Posto novo só toma célula livre.** Para tomar terra alheia é preciso derrubar o posto que a segura. A fronteira só muda quando algo visível acontece.
- **Célula liberada vai para o posto mais próximo que a alcança**, ou fica neutra. Sem isso sobrariam buracos que ninguém consegue tomar.
- **Pedra vira torre.** A torre aguenta mais, atira e também recruta, então serve de base avançada. Muros ficam para a fase 2.
- **Soldado ajuda a coletar** quando não há inimigo perto. O exército acelera a economia e ninguém precisa voltar a cortar árvore sozinho aos 5 minutos.
- **Lobo domado não morre.** Desmaia e volta ao trono. O pedido diz "aliado até o fim da partida", e perder um lobo com nome seria a pior sensação do jogo. O soldado some de vez.
- **Lobo de império eliminado volta a ser selvagem** e pode ser domado de novo.
- **Lobo selvagem só revida.** Ninguém perde a primeira partida para um animal.
- **Metade do território do trono caído**: os postos mais próximos do trono passam para o vencedor até completar exatamente metade das células. O resto fica neutro.

## Técnica

- **Simulação a 30 passos por segundo**, com posições interpoladas na tela. Metade do custo de 60, com o mesmo aspecto.
- **Sem seno, cosseno ou potência nas regras.** O resultado desses varia entre navegadores e quebraria a repetição exata no servidor da fase 5.
- **Território desenhado na placa de vídeo.** Uma textura de 1 pixel por célula guarda dono, dono anterior e avanço da onda. Só as células que mudam são reescritas, e a borda sai lisa em qualquer zoom.
- **Placar em HTML por cima do jogo.** Texto nítido, acessível e fácil de traduzir.
