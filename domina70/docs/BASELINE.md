# Medições de base

## Versão 0.11.0, com partida rápida

Bots contra bots. Normal: 640 partidas, sementes 1 a 640, 80 por mapa. Rápida: 320 partidas, 40 por mapa.

| Medida | 0.10.0, normal | 0.11.0, normal | 0.11.0, rápida |
|---|---|---|---|
| Duração média | 11:02 | **11:55** | **4:48** |
| A mais curta e a mais longa | | 6:35 e 16:01 | 3:10 e 7:00 |
| Acabam pelo relógio | 2% | 5% | 4% |
| Primeira luta entre impérios | | 1:07 | 0:46 |
| Primeira casa cai | 5:50 | 6:28 | 3:12 |
| Fatia do líder no minuto 10 | 41% | 38% | |
| Cálculo de cada passo | 0,17 ms | 0,15 ms | 0,09 ms |

**Vitórias por personagem na normal** (o justo é 17%, a meta é de 12% a 22%, margem de uns 5 pontos): Novato 18%, Padeiro 12%, Pescadora 13%, Carteiro 23%, Ferreira 20%, Pirata 16%, Alquimista 14%, Cavaleira 14%, Lenhadora 16%, Gladiador 15%, Arqueira 17%, Maga 19%, Domador 17%, Demolidor 19%, Ventania 16%, Rei Cogumelo 17%, Robô Antigo 19%.

- **Pescadora:** 11% antes, 13% depois do reforço nos três poderes, nas mesmas sementes. O Carteiro ficou em 23%, um ponto acima da meta. Ele não mudou, e na rodada anterior, com as mesmas sementes, deu 17%: é a margem do acaso.
- **Na rápida o justo é 25%** e cada um aparece perto de 75 vezes, com margem de uns 10 pontos: vai de 17% (Pirata) a 33% (Novato e Arqueira). Ainda não dá para dizer que alguém é forte demais nela.
- **Conserto do chefe caído:** não mudou o equilíbrio (11:52 antes, 11:53 depois).

## Versão 0.10.0, com raridade, chefe secreto e itens fortes

640 partidas só de bots, sementes 1 a 640, 80 por mapa. "Antes" é a 0.8.0 nas 160 primeiras das mesmas sementes: as regras da 0.9.0 são as mesmas dela.

| Medida | 0.8.0 (160) | 0.10.0 (640) |
|---|---|---|
| Duração média (pedido: 10 a 20 min) | 11:50 | **11:02** |
| Acabam pelo relógio | 4% | 2% |
| Primeira casa cai | 6:48 | 5:50 |
| Minutos parados depois do minuto 4 | 0% | 0% |
| Fatia do líder no minuto 10 | 37% | 41% |
| Chefe secreto, por partida | 0 | 0,6 (sorteado em 6 de cada 10) |
| Itens fortes pegos, por partida | 0 | 2 a 3 |
| Cálculo de cada passo | 0,14 ms | 0,17 ms |

A partida encurtou perto de 50 segundos: o chefe quebra base e a coroa acelera o ataque. Continua dentro do pedido.

| Raridade | Bônus | Personagens | Vitórias |
|---|---|---|---|
| Comum | 0 | Novato 16%, Padeiro 16% | 16% |
| Incomum | 5% | Pescadora 15%, Carteiro 14% | 15% |
| Raro | 10% | Ferreira 15%, Pirata 21% | 18% |
| Épico | 15% | Alquimista 15%, Cavaleira 17% | 16% |
| Lendário | 20% | Ventania 22%, Robô 22%, Maga 19%, Gladiador 18%, Domador 18%, Lenhadora 17%, Demolidor 14%, Cogumelo 14%, Arqueira 10% | 17% |

Cada personagem apareceu perto de 226 vezes, então a margem é de uns 5 pontos: diferença menor que isso é acaso. **Resultado ruim, sem esconder:** entre bots a raridade quase não muda quem vence. A Cavaleira ficou em 11% em duas medições seguidas e ganhou poderes melhores. A Arqueira caiu para 10% na última, depois de 14% e 16% nas outras: fica para olhar com gente jogando.

## Versões 0.7.0 e 0.8.0, com desastres, partida mais longa e cama

1.200 partidas só de bots dos dois lados, sementes 1 a 1200, 150 por mapa. A cama (0.8.0) foi medida à parte, nas 320 primeiras das mesmas sementes.

| Medida | 0.6.0 | 0.7.0, com desastres | 0.8.0, com cama (320) |
|---|---|---|---|
| Duração média (pedido: 10 a 20 min) | 10:37 | **11:51** | 11:47 |
| A mais curta e a mais longa | 6:42 e 15:03 | 7:38 e 16:01 | 8:11 e 16:00 |
| Partidas com 10 minutos ou mais | 59% | **86%** | 83% |
| Partidas abaixo de 9 min | 16% | **3%** | 2% |
| Acabam pelo relógio (meta: até 15%) | 3% | 4% | 3% |
| Primeira casa cai | 6:11 | 6:41 | |
| Trocas de líder | 16,0 | 16,9 | |
| Fatia do líder no minuto 10 | 47% | 38% | |
| Desastres por partida | 0 | 6,1 | |
| Postos que o desastre levou, somando todos | 0 | 25 | |
| Cálculo de cada passo | 0,12 ms | 0,12 ms | |

| Herói | Vitórias na 0.6.0 | Vitórias na 0.7.0 | Margem | Com cama (margem 4,7) |
|---|---|---|---|---|
| Demolidor | 17,1% | 18,9% | 2,4 | 19,2% |
| Arqueira | 17,4% | 18,7% | 2,4 | 19,2% |
| Lenhadora | 17,9% | 17,1% | 2,4 | 14,2% |
| Gladiador | 17,0% | 17,0% | 2,4 | 16,7% |
| Ventania | 14,8% | 16,5% | 2,4 | 15,4% |
| Novato | 17,0% | 15,9% | 2,4 | 15,8% |
| Maga | 15,6% | 15,2% | 2,4 | 17,9% |
| Domador | 16,6% | 14,0% | 2,4 | 15,0% |

Todos dentro da meta de 12% a 22%.

- **Mais empate no meio do jogo:** o líder do minuto 10 tem 38% do mapa, contra 47% antes. O desastre abre espaço para quem está atrás.
- **A roda não entra nesta conta:** é só da pessoa, e os bots não giram. O efeito dela em quem joga só partida de verdade mostra.

## Versão 0.6.0, com ilhas, cinco poderes por herói e casa 15% mais resistente

1.200 partidas só de bots dos dois lados, sementes 1 a 1200, 150 por mapa. O continente é o mesmo; as ilhas são novas.

| Medida | Antes (0.5.0) | Depois (0.6.0) |
|---|---|---|
| Duração média (meta: 9 a 13 min) | 10:47 | **10:37** |
| A mais curta e a mais longa | 6:25 e 15:01 | 6:42 e 15:03 |
| Partidas entre 9 e 13 min | 71% | **73%** |
| Partidas abaixo de 9 min | 15% | 16% |
| Acabam pelo relógio (meta: até 15%) | 4% | **3%** |
| Acabam por 80% do mapa | 5% | 3% |
| Primeira casa cai | 6:12 | 6:12 |
| Média do mapa mais rápido e do mais lento | 10:18 e 11:24 | 10:18 e 11:00 |
| Cálculo de cada passo | 0,08 ms | 0,12 ms |

| Herói | Aparições | Vitórias | Margem | Antes (0.5.0) |
|---|---|---|---|---|
| Lenhadora | 900 | 17,9% | 2,5 | 17,0% |
| Arqueira | 900 | 17,4% | 2,5 | 18,6% |
| Demolidor | 901 | 17,1% | 2,5 | 17,1% |
| Gladiador | 900 | 17,0% | 2,5 | 14,1% |
| Novato | 900 | 17,0% | 2,5 | 17,3% |
| Domador | 899 | 16,6% | 2,4 | 14,6% |
| Maga | 899 | 15,6% | 2,4 | 16,4% |
| Ventania | 901 | 14,8% | 2,3 | 18,3% |

Todos dentro da meta de 12% a 22%, e mais juntos do que antes.

- **Poderes:** cada império termina com 4,3 dos cinco; 56% acham todos; o primeiro cristal vem aos 62 segundos, em média.
- **Ilhas:** 51%, 69% e 60% da terra delas tem dono nos minutos 3, 6 e 9. Cinco dos seis impérios erguem posto em alguma.
- **Arma de herói** (só a pessoa): o herói causa 1,7 vez o dano e derruba 2,3 vezes mais inimigos por minuto, em 32 partidas iguais. A chance de vencer nas mãos do robô não mudou além da margem (19% sem, 16% com, em 480 partidas).
- **O que os bots quase não usam:** os poderes de fogo (Fogo frio, Armadilha, Pólvora) saem 0,1 a 0,2 vez por partida. Eles escolhem o que ajuda na hora; na mão de uma pessoa podem render mais.

### Muitas partidas ao mesmo tempo

Hoje cada partida roda no aparelho de quem joga, então uma não pesa na outra. `tools/carga.ts` responde a outra pergunta: se um dia houver servidor, quanto cabe nele. Só a conta das regras e dos rivais, sem internet, num computador de 4 núcleos, no meio do jogo:

| Partidas ao mesmo tempo | Lugares | Processador em uso | Passos atrasados |
|---|---|---|---|
| 100 | 600 | 20% | 0% |
| 240 | 1.440 | 45% | 0,2% (o pior levou 39 ms; o limite é 33) |

Memória: menos de 1 MB por partida.

## Versão 0.5.0, depois da etapa 1 dos heróis (bases maiores)

1.200 partidas só de bots, sementes 1 a 1200, 150 por mapa. "Antes" são as 400 partidas da 0.4.0. Os mapas mudaram junto com as bases, então não é a mesma partida dos dois lados: é a mesma medida.

| Medida | Antes (0.4.0) | Depois (0.5.0) |
|---|---|---|
| Duração média (meta: 9 a 13 min) | 11:23 | **10:47** |
| A mais curta e a mais longa | 6:50 e 15:01 | 6:25 e 15:01 |
| Partidas entre 9 e 13 min | 77% | 71% |
| Partidas abaixo de 9 min | 6% | 15% |
| Acabam pelo relógio (meta: até 15%) | 7% | **4%** |
| Acabam por 80% do mapa | 10% | 5% |
| Primeira casa cai | 6:36 | 6:12 |
| Média do mapa mais rápido e do mais lento | 10:38 e 12:05 | 10:18 e 11:24 |
| Minutos parados | 0% | 0% |

O ritmo ficou um pouco mais rápido: a base maior abre caminho para a tropa que ataca. Continua dentro da meta nos oito mapas.

### Vitórias por herói (meta: 12% a 22%, com 600 aparições ou mais)

| Herói | Aparições | Vitórias | Margem | Antes, em 300 aparições |
|---|---|---|---|---|
| Arqueira | 900 | 18,6% | 2,5 | 21,7% |
| Ventania | 901 | 18,3% | 2,5 | 19,6% |
| Novato | 900 | 17,3% | 2,5 | 13,0% |
| Demolidor | 901 | 17,1% | 2,5 | 16,3% |
| Lenhadora | 900 | 17,0% | 2,5 | 17,4% |
| Maga | 899 | 16,4% | 2,4 | 17,3% |
| Domador | 899 | 14,6% | 2,3 | 12,0% |
| Gladiador | 900 | 14,1% | 2,3 | 16,0% |

Nenhum número de herói foi mexido. A medida de 4% para a Ventania, citada no pedido, não se repetiu: em 300 e em 900 aparições ela fica acima do justo (16,7%). São bots jogando; na mão de uma pessoa pode ser diferente.

### Volume no alto-falante do celular

Pico do som depois de cortar tudo abaixo de 400 Hz, que é o que um alto-falante pequeno quase não toca. De 0 a 1; o mínimo cobrado em teste é 0,20.

| Som | Antes | Depois |
|---|---|---|
| Golpe na muralha | 0,14 | **0,51** |
| Golpe em casa ou posto de madeira | 0,14 (o mesmo som para tudo) | **0,62** |
| Golpe em casa de pedra | 0,14 | **0,51** |
| Golpe em torre | 0,14 | **0,53** |
| Rachadura em 75%, 50% e 25% da vida | não existia | 0,39, 0,50 e **0,77** |
| Muralha ou torre cai | 0,37 | 0,39 |
| Casa cai | 0,50 | **0,78** |
| Comemoração | não existia | 0,39 |
| Alarme da sua base (não mudou) | 0,39 | 0,39 |
| Terreno pago | 0,11 | 0,29 |
| Soldado novo | 0,21 | 0,33 |
| Montar no animal | 0,14 | 0,31 |
| Não dá para pagar | 0,13 | 0,35 |
| Animal fica mais forte | 0,19 | 0,26 |
| Machadada na árvore | 0,35 | 0,33 |
| Picareta na pedra | 0,27 | 0,26 |

A lista inteira, com 34 sons, está em `tests/e2e/som.spec.ts`.

## Versão 0.4.0, depois da etapa 1 da versão 3

Mesmas 400 sementes da tabela de baixo, 50 por mapa, com relíquias, mercador e onda final.

| Medida | Antes (0.3.0) | Depois (0.4.0) |
|---|---|---|
| Duração média (meta: 9 a 13 min) | 11:39 | **11:23** |
| Partidas entre 9 e 13 min | 68% | 77% |
| Minutos parados | 0% | 0% |
| Acabam pelo relógio | 8% | 7% |
| Acabam por 80% do mapa | 9% | 10% |
| Fatia do vencedor no fim | 62% | **89%** |
| Primeira casa cai | 6:42 | 6:36 |
| Relíquias por império | | 3,4 |
| Vitórias do Novato (o justo é 17%) | 16% | 13% |

A fatia do vencedor sobe por causa da onda final: a terra dos vencidos vira do vencedor. Nos oito mapas, a média ficou entre 10:38 e 12:05.

### Cada relíquia sozinha (meta: 12% a 22%)

1.200 partidas em que cada império recebe uma relíquia sorteada e nada mais, sementes 1001 a 2200. O justo é 17%; a margem é de uns 3 pontos. A segunda coluna é a partida de verdade (400), já descontado que quem vai ganhando junta mais relíquias.

| Relíquia | Sozinha | Na partida de verdade |
|---|---|---|
| Torre dobrada | 21% | 19% |
| Estouro | 19% | 17% |
| Pressa | 19% | 17% |
| Marreta | 18% | 18% |
| Alcateia | 18% | 16% |
| Enxame | 17% | 16% |
| Terra viva | 17% | 18% |
| Espinhos | 17% | 18% |
| Vampiro | 16% | 16% |
| Corrente | 15% | 16% |
| Rastro de fogo | 14% | 17% |
| Colheita | 14% | 14% |
| Fúria | 13% | 16% |
| Segunda chance | 13% | 14% |

### Os 91 pares (meta: nenhum acima de 30%)

3.500 partidas com um par por império. Os extremos e as combinações:

| Par | Vitórias | Margem |
|---|---|---|
| Estouro + Marreta | 22% | 3 |
| Colheita + Torre dobrada | 21% | 6 |
| Estouro + Pressa | 20% | 6 |
| Colheita + Terra viva | 20% | 3 |
| Pressa + Terra viva | 20% | 6 |
| … | | |
| Espinhos + Rastro de fogo | 11% | 4 |
| Fúria + Pressa | 11% | 4 |
| Segunda chance + Colheita | 10% | 4 |

| Combinação | Par | Vitórias | Margem |
|---|---|---|---|
| Fogos de artifício | Enxame + Estouro | 19% | 6 |
| Tempestade | Corrente + Fúria | 16% | 3 |
| Cometa | Pressa + Rastro de fogo | 16% | 3 |
| Fortaleza viva | Espinhos + Torre dobrada | 17% | 3 |
| Matilha faminta | Alcateia + Vampiro | 17% | 5 |

A tabela inteira (a estrela marca combinação; a margem passa de 5 pontos na maioria dos pares):

| | Corrente | Rastro de fogo | Estouro | Espinhos | Segunda chance | Vampiro | Fúria | Pressa | Alcateia | Enxame | Torre dobrada | Marreta | Colheita | Terra viva |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Corrente** | · | 14 | 16 | 15 | 16 | 20 | 16* | 16 | 19 | 15 | 17 | 19 | 13 | 15 |
| **Rastro de fogo** | 14 | · | 13 | 11 | 15 | 14 | 20 | 16* | 18 | 16 | 19 | 18 | 16 | 18 |
| **Estouro** | 16 | 13 | · | 18 | 17 | 18 | 17 | 20 | 17 | 19* | 19 | 22 | 18 | 19 |
| **Espinhos** | 15 | 11 | 18 | · | 16 | 15 | 15 | 17 | 16 | 15 | 17* | 16 | 19 | 13 |
| **Segunda chance** | 16 | 15 | 17 | 16 | · | 13 | 13 | 16 | 15 | 18 | 14 | 17 | 10 | 13 |
| **Vampiro** | 20 | 14 | 18 | 15 | 13 | · | 14 | 15 | 17* | 15 | 16 | 19 | 15 | 19 |
| **Fúria** | 16* | 20 | 17 | 15 | 13 | 14 | · | 11 | 19 | 16 | 18 | 18 | 13 | 18 |
| **Pressa** | 16 | 16* | 20 | 17 | 16 | 15 | 11 | · | 13 | 16 | 13 | 20 | 19 | 20 |
| **Alcateia** | 19 | 18 | 17 | 16 | 15 | 17* | 19 | 13 | · | 15 | 12 | 12 | 16 | 17 |
| **Enxame** | 15 | 16 | 19* | 15 | 18 | 15 | 16 | 16 | 15 | · | 19 | 20 | 17 | 18 |
| **Torre dobrada** | 17 | 19 | 19 | 17* | 14 | 16 | 18 | 13 | 12 | 19 | · | 18 | 21 | 17 |
| **Marreta** | 19 | 18 | 22 | 16 | 17 | 19 | 18 | 20 | 12 | 20 | 18 | · | 18 | 17 |
| **Colheita** | 13 | 16 | 18 | 19 | 10 | 15 | 13 | 19 | 16 | 17 | 21 | 18 | · | 20 |
| **Terra viva** | 15 | 18 | 19 | 13 | 13 | 19 | 18 | 20 | 17 | 18 | 17 | 17 | 20 | · |

**O que esses números não dizem:** quem escolhe e joga são os bots. Eles não sabem planejar uma combinação como uma pessoa sabe. Só gente jogando confirma o equilíbrio e os "menos de 5 segundos" para entender a escolha; o jogo já mede esse tempo para quem aceitar a contagem.

**Fica para a etapa 2:** com 400 partidas a Arqueira vence 22%, o Novato 13% e o Domador 12% (margem de 4). Nas partidas de uma relíquia só, com três vezes mais amostra, os oito heróis ficam juntos.

## Versão 0.3.0, antes da versão 3

Feita em 26/12/2026 no commit `c9acb25`: 400 partidas só de bots, 6 impérios, sementes 1 a 400, 50 em cada um dos 8 mapas. É a régua da versão 3.

| Medida | Documento (160) | Medido aqui (400) |
|---|---|---|
| Minutos parados | 0% | **0%** |
| Duração média | 11,7 min | **11:39** (de 7:28 a 15:00) |
| Acabam pelo relógio | 8% | 8% |
| Acabam por 80% do mapa | 13 de 160 | 9% |
| Fatia do vencedor no fim | | 62% |
| Primeira casa cai | | 6:42 |
| Quedas de cada herói por minuto | 0,3 | 0,37 |
| Sobra de quem chega ao fim: madeira, pedra, comida, moeda | moeda 573 | 91, 54, 111, 620 |
| Vitórias do Novato (o justo é 17%) | 13% | 16% |
| Vitórias dos outros sete | | Lenhadora 14%, Gladiador 18%, Arqueira 17%, Maga 22%, Domador 20%, Demolidor 15%, Ventania 12% |
| Por partida: aríete, ponte, estrada, banquete, evolução | 0,8, 0,2, 3 | 1, 0, 3, 3, 3 |
| Cálculo de cada passo | | 0,08 ms |

Cada herói jogou 300 vezes: a margem é de uns 4 pontos para cima ou para baixo.

## Versão 1

Feita em 26/12/2026 no commit `6417b6a`, antes de mexer em qualquer regra: 160 partidas só de bots, 6 impérios, sementes 1 a 160, 20 em cada um dos 8 mapas. Serve para comparar regras, não para prever pessoas.

| Medida | Documento | Medido aqui |
|---|---|---|
| Minutos em que menos de 1% do mapa troca de dono (após o minuto 4) | 77% | **75%** |
| Maior sequência parada | 5,4 min | 5,0 min |
| Mapa sem terreno livre | minuto 4 | 3:49 |
| Primeira luta entre impérios | 2,2 min | 1:07 |
| Duração média | 16 min | 15:35 (de 6:59 a 20:00) |
| Acabam pelo relógio | 30% | 28% |
| Trocas de líder | 3,4 | 10,0 |
| Fatia do líder no minuto 10 | 45% | 47% |
| Sobra de quem chega ao fim: madeira, pedra, comida, moeda | 1.640, 68, 814, 543 | 2.154, 82, 1.229, 1.402 |
| Quedas de cada herói por minuto | mais de 1 | 1,55 |
| Vitórias do Novato (o justo é 17%) | 31% | 30% |
| Vitórias dos outros sete | Gladiador 15%, Arqueira 13% | de 9% (Gladiador) a 22% (Arqueira) |

O diagnóstico do documento se confirma. As diferenças vêm da régua, e por isso cada comparação daqui para a frente usa só a nossa:

- **Primeira luta** aqui é o primeiro golpe entre dois impérios, mesmo que ninguém caia.
- **Trocas de líder** são vistas a cada 5 segundos, então uma disputa apertada conta várias vezes.
- **Vitória por herói** divide vitórias por partidas em que ele jogou. Cada herói jogou 120 vezes, e nessa conta a margem é de uns 7 pontos para cima ou para baixo.

## Como repetir

```bash
npm run simulate -- --matches 160 --json out/depois.json
npm run simulate -- --matches 160 --vs out/antes.json
```
