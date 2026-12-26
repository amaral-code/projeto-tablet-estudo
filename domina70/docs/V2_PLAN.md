# Versão 2

A fase A está pronta. As outras foram trocadas pelas etapas de `V3_PLAN.md`; esta tabela fica como registro.

| Fase | Conteúdo | Situação |
|---|---|---|
| **A** | terra que muda de mãos, recursos, movimento, dois botões, som, salvar | **pronta, esperando teste em celular de verdade** |
| B | personagens e animais animados | não começou |
| C | bots com personalidade | não começou |
| D | modos, mapas, acontecimentos | não começou |
| E | elenco de heróis | não começou |
| F | motivos para voltar | não começou |
| G | escala | não começou |

## Fase A

A ordem, um commit por passo, com a mesma lista de sementes antes e depois:

1. Régua e base medida (`BASELINE.md`).
2. Posto que cai e terra livre (A2).
3. Movimento (A4) e recursos (A3). Vão juntos porque a estrada é das duas.
4. Equilíbrio com 160 partidas.
5. Sair, salvar e continuar; tela esticada; celular deitado (A1).
6. Dois botões e herói sempre à vista (A5, A6).
7. Som e vibração (A7).

**Pronta quando,** em 160 partidas: menos de 10% dos minutos parados, média entre 9 e 12 minutos, 75% ou mais acabam antes do relógio, o herói cai no máximo uma vez a cada 2 minutos, e a partida fechada à força volta de onde parou.

### Resultado

160 partidas só de bots, sementes 1 a 160, 20 em cada um dos 8 mapas, iguais às da base.

| Medida | Meta | Antes | Depois |
|---|---|---|---|
| Minutos parados depois do minuto 4 | menos de 10% | 75% | **0%** |
| Duração média | 9 a 12 min | 15:35 | **11:36** |
| Acabam antes do relógio | 75% ou mais | 72% | **92%** |
| Quedas de cada herói por minuto | até 0,5 | 1,55 | **0,37** |
| Partida fechada à força volta | sim | não | **sim** |
| Maior sequência parada | | 5,0 min | 0,0 min |
| Sobra de madeira, comida e moeda | | 2.154, 1.229, 1.402 | 90, 108, 625 |
| Postos derrubados por partida | | 0 | 151 |
| Vitórias por herói (o justo é 17%) | | 9% a 30% | 12% a 23% |
| Cálculo de cada passo | | 0,22 ms | 0,11 ms |

**O que ainda não está bom**

- Só 8 em cada 100 partidas entre bots acabam por 80% do mapa. As outras acabam com a última casa de pé (85) ou pelo relógio (8).
- Ponte quase nunca é construída: a jangada é de graça e resolve. É a primeira candidata a sair.
- Ainda sobra moeda no fim.
- Som medido, não ouvido. Celular de verdade não testado.

## Riscos

| Risco | Como tratar |
|---|---|
| Terra que troca toda hora vira caça ao rato: derruba aqui, perde ali | medir postos derrubados por partida e a parte que acaba por 80% |
| Muitos terrenos de obra na tela confundem | cada um só aparece quando serve para algo, e a dica mostra um por vez |
| Salvar no meio muda a partida | teste: partida salva e retomada termina com a mesma impressão digital |
| Som não pode ser ouvido por quem programa | medir volume e corte no arquivo gerado; ouvido humano confere |
| Celular de verdade não testado | medir desenho aqui e pedir teste em aparelho antes da fase B |
