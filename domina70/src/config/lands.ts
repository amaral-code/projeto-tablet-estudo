/**
 * Jeitos do mapa. É sempre a mesma receita de terreno: muda por onde a água corre e quanta pedra há. Cada semente tem o seu, e
 * por isso duas partidas seguidas não caem no mesmo lugar.
 */
export const LAND_IDS = ['rio', 'lago', 'serra', 'rios', 'campo'] as const;
export type LandId = (typeof LAND_IDS)[number];

export interface Land {
  /** O que corta o mapa de cima a baixo, sempre com passagens a pé. `serra`: em vez de água, pedra. */
  river: 'um' | 'dois' | 'serra' | 'nenhum';
  /** Somado a `map.mountainLevel`: negativo é mais montanha. */
  rock: number;
}
export const LANDS: Record<LandId, Land> = {
  rio: { river: 'um', rock: 0 },
  lago: { river: 'nenhum', rock: 0 },
  serra: { river: 'serra', rock: -0.03 },
  rios: { river: 'dois', rock: 0.04 },
  campo: { river: 'nenhum', rock: 0.03 },
};
