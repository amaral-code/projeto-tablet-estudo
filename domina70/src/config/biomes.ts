/** Regiões do mapa. O número é o que fica gravado em cada célula. */
export const BIOMES = ['campo', 'deserto', 'neve', 'selva', 'vulcao', 'prehistoria'] as const;
export type BiomeId = (typeof BIOMES)[number];
export const FIELD = 0;
export const DESERT = 1;
export const SNOW = 2;
export const JUNGLE = 3;
export const LAVA = 4;
/** Só existe na ilha dela. */
export const ANCIENT = 5;
