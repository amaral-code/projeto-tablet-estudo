# Versão 3: o sal do jogo

Cada partida precisa ser diferente da anterior. Só uma etapa por vez; a próxima começa quando a pessoa dona do jogo pedir. Depois da etapa 3, para e testa com gente de verdade.

| Etapa | Conteúdo | Situação |
|---|---|---|
| **1** | relíquias, combinações, onda final, mercador | **pronta** em 26/12/2026; números em `BASELINE.md` |
| 2 | ajustes nos heróis, seis novos, poder que evolui | não começou |
| 3 | mapa vivo: terra que prospera, lugares, guardiões, acontecimentos | não começou |
| 4 | personagens animados | não começou |
| 5 | rivais com cara, jeito de lutar e memória (a ponte ganha uso aqui) | não começou |

A fase A do documento anterior está pronta. As fases B a G dele foram trocadas por estas etapas.

## Etapa 1

Um commit por passo:

1. Medição de 400 partidas (`BASELINE.md`).
2. Sistema único de bônus em `config/mods.ts` e `sim/mods.ts`. Dano, velocidade, recarga, cura e preço só se somam ali. Teste: a mesma partida dá a mesma impressão digital antes e depois.
3. Relíquias e combinações nas regras: `config/relics.ts` (números) e `sim/relics.ts` (efeitos). A escolha entra pelo comando do império, igual para pessoa e bot.
4. Mercador e onda final.
5. Equilíbrio: uma relíquia por império, depois todos os 91 pares, depois a partida de verdade.
6. Telas: três cartas, ícones, efeitos no mapa, sons, português e inglês.
7. Eventos do painel, conferência em pé e deitado, vídeo e entrega.

### Regras fechadas

- Quem dá relíquia: 60 segundos de partida, cada nível da casa, cada casa derrubada e o mercador. Teto de 5 por partida.
- Bônus somados param em 35% de velocidade e 60% de dano. O vento da Ventania é poder de herói e multiplica por fora, como antes.
- Dano de relíquia não ativa outra relíquia. As exceções são as cinco combinações.
- No máximo 40 fogos no mapa. O mais antigo sai primeiro.
- Contra bots a partida para durante a escolha. O modo de 8 segundos sem pausa já existe na regra (`choiceSec`) e fica desligado.

### Pronta quando, em 400 partidas

- toda relíquia fica entre 12% e 22% de vitórias;
- nenhum par passa de 30%;
- a duração média continua entre 9 e 13 minutos;
- uma pessoa nova entende a escolha em menos de 5 segundos (só gente de verdade confirma; o jogo mede o tempo de cada escolha).

## Riscos

| Risco | Como tratar |
|---|---|
| Quem está na frente ganha mais relíquias e dispara | medir a fatia do líder e as viradas; o teto de 5 e a primeira para todos seguram |
| Margem do acaso esconde relíquia forte ou fraca | ajustar com 1.200 partidas ou mais e só depois conferir com 400 |
| Escolha interrompe o ritmo | no máximo 5 paradas por partida, um toque resolve |
| Tela cheia de efeito | efeito curto, limite de peças, nada treme |
