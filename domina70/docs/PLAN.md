# Plano

> Mudou em 26/12/2026: meta de 80% ou última casa de pé, partida de até 15 minutos, base com muralha, cinco regiões, heróis com poder e loja. Ver `DECISIONS.md`.
>
> O trabalho atual segue `V2_PLAN.md`. Este arquivo conta como o projeto começou.

Objetivo: uma fogueira, um herói, uma alcateia e 70% do mapa em até 8 minutos. O que aparece em qualquer vídeo é o que se joga.

## Estado das fases

| Fase | Entrega | Estado |
|---|---|---|
| 0. Base | Pastas, testes, integração contínua, documentos | pronta |
| 1. O miolo divertido | Uma partida completa no navegador do celular | pronta, aguardando seu teste no aparelho |
| 2. O jogo completo | 20 impérios, 4 civilizações, animais, balanceamento, som, tutorial | a fazer |
| 3. Volta e receita | Progresso, missões, mapa do dia, replay em vídeo, anúncios e compras de teste | a fazer |
| 4. Lançamento de teste | App assinado para a Google Play, depois iOS | a fazer |
| Central de comando | Painel privado, em etapas próprias: `ADMIN_PLAN.md` | etapa 1 pronta na máquina |
| 5. Multiplayer | Mesa de 4, seis regiões, computador nas vagas (`ONLINE.md`) | pronto na máquina e no link de teste; servidor público depende da sua conta |

## Fase 1: o que entra e o que fica de fora

Entra: um mapa, Egito, herói, madeira, pedra e comida, postos e torres, território, soldados, lobos com caçar ou domar, 5 bots, vitória por 70%, por tempo ou por queda do trono, tela final com replay acelerado, português e inglês.

Fica para a fase 2, de propósito: som e vibração, muros e casas, javali, urso e animal raro, outras três civilizações, personalidades dos bots, tutorial dedicado e metas de balanceamento.

## Riscos que estamos vigiando

1. **O jogo não ser divertido.** É o único risco que mata o projeto. A fase 1 existe para responder isso com o seu dedo na tela, antes de criar conteúdo.
2. **20 impérios em 8 minutos.** Com 6 impérios o ritmo fecha. Com 20, cada um começa mais perto do fim. Medir logo no início da fase 2.
3. **Desempenho em aparelho real.** O container não tem placa de vídeo, então o quadro por segundo só vale medido no seu celular.
4. **Domar forte demais ou fraco demais.** O lobo domado desmaia e volta, o soldado não. A meta de 40% a 60% será medida na fase 2.

## Ordem da fase 2

1. Rodar 20 impérios e medir ritmo e desempenho, antes de qualquer arte nova.
2. Muros e casas; javali, que dá sentido aos muros; urso; animal raro.
3. Nórdicos, Japão feudal e Maias.
4. Quatro personalidades de bot (a estrutura de pesos já existe em `src/config/bots.ts`).
5. Simulador com CSV documentado e ajuste até as metas da seção 8.
6. Som, vibração, opções de desligar cada efeito.
7. Tutorial jogável de até 30 segundos.
