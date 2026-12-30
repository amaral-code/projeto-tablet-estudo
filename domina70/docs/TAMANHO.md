# Tamanho do jogo

Pergunta de quem é dono do jogo (26/12/2026): deixar o menor possível e dizer qual é o máximo que devemos aceitar.

## O teto de quem é dono do jogo (30/12/2026)

**Até 800 MB.** Tamanho não é mais motivo para recusar uma ideia boa. O que continua valendo é o que a pessoa sente: abrir rápido, não travar e não encher a memória do celular simples. A tabela abaixo passa a ser o alvo de conforto, e o alarme continua apertado para ninguém engordar o jogo sem perceber: ele pode subir quando o motivo for bom, escrito aqui. Acima de 200 MB o Google pede que o resto seja baixado à parte.

## O máximo que sugiro

| O quê | Ideal | Nunca passar de | Por quê |
|---|---|---|---|
| Aplicativo baixado da loja | até 10 MB | **15 MB** | baixa em segundos no 4G e cabe em celular cheio |
| Primeira abertura pelo link | até 1 MB | **2 MB** | abre em poucos segundos no celular fraco |
| Memória com a partida lotada | até 200 MB | **250 MB** | celular de 2 GB não fecha o jogo sozinho |
| Desenhos na placa de vídeo | até 20 MB | **32 MB** | celular fraco engasga acima disso |

O Google mediu na Play, em 2017, que abaixo de 100 MB cada **6 MB a mais** tiram perto de **1%** das instalações, e que no Brasil e na Índia **10 MB a menos** rendem cerca de **2,5%** a mais de gente que instala depois de ver a página. É um dado antigo, e um estúdio que repetiu a conta não viu ganho. Serve como direção, não como promessa.

- Medição do Google: <https://medium.com/googleplaydev/shrinking-apks-growing-installs-5d3fcba23ce2>
- Guia do Android para jogos: <https://developer.android.com/games/optimize/apk-size>
- O estúdio que não viu diferença: <https://medium.com/@martinmazanec/shrinked-app-size-by-42mb-was-it-worth-it-ac34f76b14c7>

**Reserva para o futuro:** anúncio de verdade e compra pela loja somam de 1 a 3 MB cada um. Por isso o limite é 15 MB, e não 5.

## Como está

| O quê | 0.8.0 | 0.11.0 | Máximo sugerido |
|---|---|---|---|
| Jogo inteiro, comprimido | 683 KB | **359 KB** | 2 MB |
| Motor gráfico | 1,5 MB (sem comprimir) | 396 KB (108 KB comprimido) | |
| Letras | 114 KB | 30 KB | |
| Aplicativo de teste | 5,0 MB | **1,2 MB** | 15 MB |
| Memória da página na partida | 155 MB | 154 MB | 250 MB |
| Desenhos na placa de vídeo | 20,8 MB | 12,8 MB | 32 MB |

O jogo ganhou 9 personagens, chefes, loja, missões e uma segunda partida e mesmo assim ficou perto da metade do tamanho. O aplicativo da 0.8.0 ainda levava as peças de depuração.

## O que encolheu, sem tirar nada da tela

- **Motor gráfico só com as partes que o jogo usa** (`src/render/motor/entrada.cjs`, `tools/motor.ts`): caiu para perto de um quarto.
- **Letras só com os caracteres usados** em português e inglês.
- **Aplicativo de loja:** código do Android enxugado, sem mapas de depuração e sem imagens repetidas.
- Personagem, chefe, item, som e música são código, não arquivo. Por isso os 9 personagens e 3 chefes novos quase não pesam.

## O alarme

`npm run tamanho`, ou `node tools/tamanho.mjs`, mede o jogo pronto e **dá erro se passar**. O limite do alarme é mais apertado que o máximo acima (1 MB no link e 10 MB no aplicativo), para avisar antes de virar problema. Mudar o limite é decisão, não ajuste: escreva o motivo aqui.
