/**
 * Os degraus do império da pessoa, em fração do mapa. É só placar: nenhum degrau dá força, preço ou ouro.
 * No começo são curtos, porque é ali que a porcentagem anda devagar e parece parada.
 */
export const LAND_RANKS: readonly number[] = [0, 0.08, 0.11, 0.14, 0.17, 0.21, 0.26, 0.32, 0.4, 0.5, 0.65];

/** Em qual degrau está quem tem esta fração do mapa. */
export function landRank(part: number): number {
  let n = 0;
  while (n + 1 < LAND_RANKS.length && part >= LAND_RANKS[n + 1]!) n++;
  return n;
}

/** Quanto falta para o degrau seguinte, de 0 a 1. No último, conta até a meta da partida. */
export function rankPart(part: number, rank: number, goal: number): number {
  const from = LAND_RANKS[rank]!;
  const to = LAND_RANKS[rank + 1] ?? goal;
  return Math.max(0, Math.min(1, (part - from) / Math.max(0.01, to - from)));
}
