/** Partida entre pessoas. O servidor não joga: junta os comandos de cada décimo de segundo e devolve a mesma lista para todos. */
export const NET = {
  /** Passos da regra em cada rodada de comandos: 3 passos de 1/30 s. */
  turnTicks: 3,
  turnMs: 100,
  /** Lugares por mesa. É a partida rápida, para a sala encher. */
  seats: 4,
  /** Quanto a mesa espera por gente antes de completar com o computador. */
  waitMs: 12000,
  /** Da mesa pronta ao primeiro passo: é o tempo da apresentação. */
  readyMs: 4500,
  /** Sem notícia de alguém por este tempo, o computador joga no lugar até a pessoa voltar. */
  quietMs: 15000,
  /** O aparelho dá sinal de vida mesmo parado. */
  pulseMs: 4000,
  /** Mesa sem ninguém fecha; e nenhuma passa deste tempo. */
  emptyMs: 40000,
  maxMs: 15 * 60000,
  /** De quantas em quantas rodadas os aparelhos comparam a conta. */
  checkEvery: 50,
  /** Escolher carta sem parar a partida, em segundos. */
  choiceSec: 12,
  /**
   * Folga contra a ligação que oscila (`net/beat.ts`), em ms. `least`/`most`: a menor e a maior; `spare`: sobra acima do pior atraso
   * visto na janela; `slow`/`fast`: quanto a partida pode andar mais devagar ou mais depressa para se ajeitar.
   */
  beat: { least: 50, most: 480, spare: 24, start: 130, span: 24000, buckets: 8, slow: 0.12, fast: 0.12, ease: { up: 2.5, down: 0.12, pull: 0.12 } },
  /** Tentar voltar por este tempo antes de seguir só com o computador. */
  returnMs: 30000,
} as const;

/** As filas, por região. O código é o lugar que o servidor pede para a mesa nascer. */
export const REGIONS = ['sam', 'enam', 'weur', 'apac', 'oc', 'afr'] as const;
export type RegionId = (typeof REGIONS)[number];
