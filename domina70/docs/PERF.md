# Desempenho

Medido em 26/12/2026 com `node tools/perf.mjs`, no jogo pronto, em 390 x 844 com nitidez 2 e o **processador 6 vezes mais lento** de propósito. A partida é a mesma, passo por passo, em toda versão com as mesmas regras.

**O que isto não é:** um celular de verdade. A placa de vídeo aqui é simulada, então a coluna "pintura" só serve para comparar uma versão com a outra. O teste em aparelho real está em `APK.md`.

## Antes e depois

Meio da partida (minuto 4, cerca de 100 unidades), salvo onde está escrito outra coisa.

| Medida | v0.4.0 | v0.5.0, alta | v0.5.0, baixa | Meta |
|---|---|---|---|---|
| Abrir até o menu | 7,6 s | **1,8 s** | 1,9 s | 4 s |
| Tocar em jogar até andar | 2,2 s | **2,1 s** | 1,5 a 2,1 s | 3 s |
| Quadro, em média | 25,2 ms | **12,3 ms** | 10,3 ms | 33 ms na baixa |
| Quadro, o pior de cada 20 | 45,7 ms | **25,0 ms** | 24,2 ms | 33 ms na baixa |
| Objetos marcados para desenhar | 1.091 | **315** | 279 | |
| Imagens na placa de vídeo | 26,8 MB | **12,7 MB** | 12,7 MB | |
| Memória jogada fora por quadro | 456 KB | **177 KB** | 152 KB | |
| Memória do código | 11,1 MB | 10,5 MB | 10,6 MB | |
| Pintura de um quadro inteiro (simulada) | 129 ms | 156 ms | **51 ms** | |
| Arquivos do jogo | 1,90 MB | 1,92 MB | 1,92 MB | 25 MB |

- **Lotação pedida:** 200 unidades e seis impérios, na baixa: 13,9 ms em média, 27,3 ms no pior de cada 20. Cabe em 30 quadros por segundo.
- **Cinco partidas seguidas:** 10,8 → 10,9 → 11,1 → 11,1 → 11,1 MB. Cresceu 3%, e parou na terceira. A meta era até 10%.
- **Memória do processo da página inteira:** 144 MB, com o navegador junto, neste computador. A meta de 300 MB no aparelho de 2 GB só o celular confirma.

## Versão 0.6.0: o mapa cresceu e o peso não

Mesma medida, com ilhas, cristais, cinco poderes e mapa inteiro.

| Medida | v0.5.0, alta | v0.6.0, alta | v0.6.0, baixa |
|---|---|---|---|
| Abrir até o menu | 1,8 s | 1,7 s | 1,7 s |
| Tocar em jogar até andar | 2,1 s | 1,3 s | 1,3 s |
| Quadro no minuto 4, em média | 12,3 ms | **10,8 ms** | 9,6 ms |
| Quadro, o pior de cada 20 | 25,0 ms | **23,0 ms** | 18,4 ms |
| Objetos marcados para desenhar | 315 | 252 | 240 |
| Imagens na placa de vídeo | 12,7 MB | 12,7 MB | 16,7 MB |
| Memória jogada fora por quadro | 177 KB | 215 KB | 190 KB |
| Arquivos do jogo | 1,92 MB | 2,01 MB | 2,01 MB |

- **200 unidades na baixa:** 14,2 ms em média, 27,0 ms no pior de cada 20.
- **Cinco partidas seguidas:** 11,8 → 12,0 → 11,8 → 12,2 → 12,2 MB.
- Os valores variam até uns 30% de uma rodada para outra: o certo é ler "igual", não "mais rápido".
- A memória jogada fora por quadro subiu no minuto 4 (177 para 215 KB). Cabe na folga, mas é o primeiro lugar para olhar se um celular real engasgar.

## Versão 0.8.0: desastres, personagens com textura, água e cama

| Medida | v0.6.0, alta | v0.8.0, alta | v0.8.0, baixa |
|---|---|---|---|
| Abrir até o menu | 1,7 s | 1,8 s | 1,9 s |
| Tocar em jogar até andar | 1,3 s | 1,3 s | 1,6 s |
| Quadro no minuto 4, em média | 10,8 ms | 13,0 ms | 13,5 ms |
| Quadro, o pior de cada 20 | 23,0 ms | 31,6 ms | 26,4 ms |
| Quadro no minuto 8, com meteoros caindo | | 14,5 ms (pior: 32,2) | 14,4 ms (pior: 30,5) |
| Imagens na placa de vídeo | 12,7 MB | 20,8 MB | 16,8 MB |
| Memória jogada fora por quadro | 215 KB | 238 KB | 223 KB |
| Memória do código | | 11,6 MB | 11,5 MB |
| Arquivos do jogo | 2,01 MB | 2,09 MB | 2,09 MB |

- **Ficou um pouco mais pesada que a 0.6.0** e continua dentro da meta de 33 ms no processador 6 vezes mais lento. No minuto 4 há mais unidades na conta (123, contra cerca de 100).
- **200 unidades na baixa:** 16,0 ms em média, 33,5 ms no pior de cada 20. Está no limite: é o primeiro lugar para olhar em celular real.
- **Três partidas seguidas:** 12,9 → 13,1 → 12,8 MB.
- **O que segurou o peso:** peça nova vai sozinha para a placa de vídeo. Antes ia a folha inteira de 4 MB, e o minuto 4 dava de 14 a 21 ms, com picos de 34 a 62 ms.

## Versão 0.11.0: loja, chefe, cena animada e partida rápida

| Medida | v0.8.0, alta | v0.11.0, alta | v0.11.0, baixa |
|---|---|---|---|
| Abrir até o menu | 1,8 s | 2,3 s | 2,4 s |
| Tocar em jogar até a partida | 1,3 s | 1,9 s | 1,7 s |
| Quadro no minuto 4, em média | 13,0 ms | 12,3 ms | 11,7 ms |
| Quadro, o pior de cada 20 | 31,6 ms | 25,8 ms | 22,8 ms |
| Quadro no minuto 8 | 14,5 ms (pior: 32,2) | 18,8 ms (pior: 29,9) | 23,2 ms (pior: 36,0) |
| Imagens na placa de vídeo | 20,8 MB | **12,8 MB** | 16,8 MB |
| Memória jogada fora por quadro | 238 KB | 200 KB | 199 KB |
| Memória do processo da página | 155 MB | 154 MB | 156 MB |
| Arquivos do jogo | 2,09 MB | **1,05 MB** | 1,05 MB |

- **O menu abre meio segundo mais tarde** que na 0.8.0: há uma cena pintada e uma loja na frente. A meta é 4 s.
- **O minuto 8 está no limite** no processador 6 vezes mais lento: 1 quadro em cada 20 passa de 33 ms. É o primeiro lugar para olhar em celular real.
- **Cinco partidas seguidas:** 11,1 → 11,1 → 11,2 → 11,2 → 11,5 MB.
- **A cena de início** ocupa 8,4 MB de desenho em 390 x 844 e é apagada quando a partida abre. As peças só se deslocam e giram.

## Luta e conquista com peso (27/12/2026)

Tempo de **processador** da linha principal por quadro, contado pelo sistema, no minuto 8 da mesma partida (114 unidades), com e sem esta mudança. O tempo de relógio não servia: a máquina estava com carga de 8 a 16 em 4 núcleos.

| Medida | Antes | Depois |
|---|---|---|
| Alta: processador por quadro | 3,2 ms (de 2,8 a 3,7) | **1,9 ms** (de 1,6 a 2,3) |
| Alta: a conta para um aparelho 6 vezes mais lento | 19 ms | **11 ms** |
| Baixa: processador por quadro | 3,1 ms | **2,0 ms** |
| Baixa: a conta para um aparelho 6 vezes mais lento | 18 ms | **12 ms** |
| Imagens na placa de vídeo | 16,8 MB | 16,8 MB |
| Memória do código | 11,0 MB | 11,1 MB |
| Memória jogada fora por quadro | 181 KB | 188 KB |

- **Pelo relógio, com `tools/perf.mjs` 6 vezes mais lento:** com a máquina carregada, 44 ms antes e 39 ms depois na mesma partida, dentro da variação. Os 14 ms em média (11,0, 18,3 e 13,3) saíram com a máquina mais livre. **Falta repetir com a máquina parada e em celular real.**
- **O que mais pesava era obrigar o navegador a refazer a página no meio do quadro:** o pulinho dos números, o tamanho da tela lido a cada quadro e o Phaser medindo a página duas vezes por segundo.
- **O minimapa** refaz só as linhas em que a terra mudou de dono.
- **Próximo lugar para olhar:** guardar a partida (`keep`, a cada 15 s) leva uns 10 ms de uma vez, ou 60 ms num aparelho 6 vezes mais lento.

## Versão 0.12.0, máquina livre

`node tools/perf.mjs --qualidade low --lotado 200`, processador 6 vezes mais lento: 10,3 ms por quadro aos 8 minutos (pior de 20: 15,1) e **14,9 ms com 200 unidades (pior de 20: 22,1)**; antes eram 18,8 e 23,2. Abrir: 2,7 s. Imagens: 16,8 MB. Memória do código estável em 12 MB depois de cinco partidas. Falta medir em celular de verdade.

## Uma mudança de cada vez

Todas com o processador 6 vezes mais lento. As linhas têm mapas e bases diferentes da primeira, porque as bases cresceram no meio do caminho.

| Passo | Abrir | Quadro no início | Objetos visíveis | Imagens | Lixo por quadro, no minuto 4 |
|---|---|---|---|---|---|
| Antes (v0.4.0) | 7,6 s | 15,2 ms | 984 | 26,8 MB | 471 KB |
| Mapa em blocos de 6 células | 7,7 s | 11,2 ms | 212 | 26,8 MB | 462 KB |
| Folhas de 1024, pintadas sob demanda | 5,6 s | 8,3 ms | 212 | 16,6 MB | 394 KB |
| Bonecos só na tela, minimapa e nomes sem lixo, menu antes do mapa | 1,8 s | 6,6 ms | 160 | 12,7 MB | 177 KB |

## O que foi feito, na ordem do pedido

1. **Medir.** `tools/perf.mjs`.
2. **Só o que aparece.** `render/scenery.ts`: o mapa parado (árvore, pedra, montanha, enfeite, estrada, ponte) vive em blocos de 6 células. Bloco longe da câmera não tem imagem nenhuma.
3. **Imagens sob demanda.** Cada peça é pintada na primeira vez que aparece. Só os seis heróis da partida são desenhados. Na loja, o retrato é pintado quando a moldura entra na tela e todos são soltos ao fechar.
4. **Folhas.** Saiu a folha única de 2048 x 3328, com erro acima de 4096. Entraram folhas de 1024 x 1020, criadas quando faltam: uma partida usa três ou quatro. O limite de altura deixou de existir.
5. **Sem lixo por quadro.** Partículas, números e coisas voando são reaproveitados. O minimapa calcula água, montanha e chão uma vez só. Os nomes das peças não são montados de novo a cada quadro.
6. **Animação econômica.** Unidade a mais de 3 células da tela não tem boneco, sombra nem ferramenta. A regra dela continua igual.
7. **Três qualidades** (`config/quality.ts`), em Opções e na pausa. O automático começa pelo que o aparelho conta de memória e núcleos, mede, e desce se precisar. Nunca sobe sozinho, para a imagem não ficar mudando.
8. **Bateria.** Menu, pausa e resultado em 30 quadros. Loja aberta: o jogo por trás para. Em segundo plano para tudo, inclusive o som.

## O que não ficou como o pedido

- **Casa neutra com máscara de cor: não foi feita, de propósito.** A repetição existia mesmo: 30 casas (5 níveis em 6 cores). Agora só existe na memória a casa que cada império tem naquele momento, no máximo 6, e ao subir de nível ela devolve o lugar da anterior. Com máscara seriam duas peças por nível em uso, ou seja, o mesmo tanto ou mais.
- **O mapa por trás do menu aparece depois dos botões,** aos 5,7 s nesta medida. O menu já responde antes disso, e tocar em jogar não espera por ele.
- **Médias variam de uma rodada para outra** em até uns 30%, porque o computador também faz outras coisas. As diferenças da tabela são maiores que isso, menos a de "tocar em jogar".
- **A pintura na alta não melhorou** (129 para 156 ms na placa simulada, dentro da variação). Quem alivia a placa é a qualidade: 89 ms na média e 51 ms na baixa.

## Versão 0.14.1

Qualidade alta, uma partida: abre em 2,7 s, começa a jogar em 2,3 s; no minuto 4, com 124 unidades, 10,4 ms por quadro (o pior de cada 20, 16,5 ms); 16,8 MB de imagens; 0,43 MB para baixar.

## Versão 0.15.0

Mesmo modo de medir, uma partida: abre em 2,7 s, começa a jogar em 2,3 s; no minuto 4, com 119 unidades, 12,0 ms por quadro (o pior de cada 20, 20,2 ms); 20,8 MB de imagens (o remo nas mãos e o tubarão somam quadros novos); 0,43 MB para baixar.

## Versão 0.18.0

Mesmo modo de medir, uma partida de cada, contra a 0.17.0 na mesma máquina. Qualidade alta, minuto 4: 10,8 ms por quadro (antes 11,7; o pior de cada 20, 18,6 contra 18,8). Imagens iguais, 20,8 MB. Abre em 2,7 s (antes 2,5). Baixa 0,47 MB (antes 0,45).

A pintura na placa simulada subiu de 135 para 170 ms na alta: é a beirada das manchas do chão, que lê mais duas vezes a textura de sorteio. Na média e na baixa o chão é o de antes. Em aparelho que não dá conta, o ajuste automático desce para a média sozinho. Falta medir num celular de verdade.

## Versão 0.19.0

Contra a 0.18.0 na mesma máquina e na mesma hora, qualidade alta. Minuto 4: 12,3 a 14,6 ms por quadro em três medidas (a anterior, 11,3 e 12,1). Minuto 8: 9,5 a 13,5 ms (a anterior, 9,9 nas duas). As medidas altas foram com a máquina ainda ocupada; na comparação seguida, 12,5 contra 11,7 no minuto 4 e 9,9 contra 9,9 no minuto 8. Imagens iguais, 20,8 MB: as poses novas só entram na memória quando o chefe aparece. Baixa 0,48 MB (antes 0,47). Falta medir num celular de verdade, com o chefe na tela.

## Versão 0.21.0

Mesma máquina, qualidade alta. Na mesma partida da 0.19.0 (mapa e números antigos no código novo): 9,5 ms por quadro no minuto 4 e 8,6 no minuto 8, contra 9,3 e 9,6 da 0.19.0. O código não ficou mais lento.

A partida normal nova, porém, põe mais coisa na tela no mesmo minuto, porque chefe e desastre vêm mais cedo: 13,6 a 15,0 ms no minuto 4 e 14,6 a 16,0 no minuto 8 (o pior de cada 20, até 39,5), com 24,7 MB de imagens. Uma passada de regra custa menos que antes, porque o mapa é menor. Baixa 0,49 MB. Falta medir num celular de verdade.

## Versão 0.26.0

Uma partida, processador 6 vezes mais lento: 15,6 ms por quadro aos 4 minutos e 7,4 ms perto dos 7. Imagens 20,7 MB, processo da página 176 MB, abrir 2,9 s, baixa 0,54 MB. A cena da chegada roda a 60 quadros por segundo sem o processador freado.

## Versão 0.25.0

Contra a 0.24.0 na mesma máquina e na mesma hora, qualidade alta, uma partida de cada. Minuto 4: 20,7 ms por quadro (a anterior, 17,8), com mais coisa perto da tela (247 imagens contra 145). Perto dos 7 minutos: 12,2 ms (a anterior, 18,5 aos 8 minutos). Imagens 20,7 MB. Baixa 0,52 MB (antes 0,50). As partidas são diferentes, então a diferença não separa o código do que estava na tela.
