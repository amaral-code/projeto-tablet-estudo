import type { BiomeId } from './biomes';

/** Todo animal do jogo pode ser enfraquecido e domado, inclusive os gigantes. */
export type SpeciesId = 'lobo' | 'escorpiao' | 'urso' | 'aranha' | 'dragao' | 'tricera' | 'rex' | FeraId | BossId;
/** As feras: uma em cada região dura. Bem mais fortes que o bicho comum, menores que o gigante. */
export type FeraId = 'mamute' | 'gorila' | 'naja';
/** Os chefes secretos. Não moram no mapa: um deles aparece no meio de algumas partidas (`sim/boss.ts`). */
export type BossId = 'colosso' | 'geleira' | 'brasa' | 'kraken' | 'verme';
export const BOSS_IDS: readonly BossId[] = ['colosso', 'geleira', 'brasa', 'kraken', 'verme'];
export const SPECIES_IDS: readonly SpeciesId[] = ['lobo', 'escorpiao', 'urso', 'aranha', 'dragao', 'tricera', 'rex', 'mamute', 'gorila', 'naja'];

export interface Species {
  biome: BiomeId;
  hp: number;
  damage: number;
  attackEverySec: number;
  /** Velocidade domado, seguindo o herói, e solto, com raiva. */
  speed: number;
  wildSpeed: number;
  wildDamage: number;
  radius: number;
  reach: number;
  tameCost: number;
  huntFood: number;
  huntCoin: number;
  /** Pesado empurra leve. */
  weight: number;
  /** Dá para montar mesmo sem ser gigante. */
  ride: boolean;
  /** Voa com o herói em cima. */
  flies?: true;
  /** Só nasce gigante. */
  onlyGiant?: true;
  /** Fera: mora em um lugar só da região dela, e é desenhada maior. */
  fera?: true;
  /** Chefe secreto. Os números daqui são dele já domado; solto, valem os de `BALANCE.boss`. */
  boss?: true;
}

export const SPECIES: Record<SpeciesId, Species> = {
  lobo: { biome: 'campo', hp: 55, damage: 7, attackEverySec: 0.55, speed: 7, wildSpeed: 3.4, wildDamage: 4, radius: 0.34, reach: 0.95, tameCost: 6, huntFood: 8, huntCoin: 6, weight: 1, ride: false },
  escorpiao: { biome: 'deserto', hp: 85, damage: 11, attackEverySec: 0.8, speed: 6, wildSpeed: 3, wildDamage: 6, radius: 0.4, reach: 1.05, tameCost: 9, huntFood: 6, huntCoin: 11, weight: 1.6, ride: false },
  urso: { biome: 'neve', hp: 140, damage: 15, attackEverySec: 0.95, speed: 5.9, wildSpeed: 3.1, wildDamage: 8, radius: 0.46, reach: 1.05, tameCost: 13, huntFood: 16, huntCoin: 10, weight: 2.8, ride: true },
  aranha: { biome: 'selva', hp: 60, damage: 8, attackEverySec: 0.55, speed: 6.8, wildSpeed: 3.7, wildDamage: 4, radius: 0.38, reach: 1, tameCost: 8, huntFood: 6, huntCoin: 9, weight: 1.1, ride: false },
  dragao: { biome: 'vulcao', hp: 110, damage: 14, attackEverySec: 0.8, speed: 6.5, wildSpeed: 3.3, wildDamage: 7, radius: 0.42, reach: 1.15, tameCost: 14, huntFood: 9, huntCoin: 16, weight: 1.8, ride: true, flies: true },
  tricera: { biome: 'prehistoria', hp: 150, damage: 14, attackEverySec: 0.95, speed: 5.9, wildSpeed: 3.1, wildDamage: 8, radius: 0.48, reach: 1.1, tameCost: 14, huntFood: 18, huntCoin: 12, weight: 3, ride: true },
  rex: { biome: 'prehistoria', hp: 135, damage: 16, attackEverySec: 0.85, speed: 6.2, wildSpeed: 3.5, wildDamage: 9, radius: 0.48, reach: 1.15, tameCost: 14, huntFood: 14, huntCoin: 14, weight: 2.8, ride: true, onlyGiant: true },
  mamute: { biome: 'neve', hp: 330, damage: 24, attackEverySec: 1.1, speed: 5.7, wildSpeed: 2.9, wildDamage: 14, radius: 0.6, reach: 1.3, tameCost: 28, huntFood: 34, huntCoin: 26, weight: 5, ride: true, fera: true },
  gorila: { biome: 'selva', hp: 260, damage: 23, attackEverySec: 0.85, speed: 6.4, wildSpeed: 3.6, wildDamage: 13, radius: 0.54, reach: 1.2, tameCost: 26, huntFood: 24, huntCoin: 28, weight: 4, ride: true, fera: true },
  naja: { biome: 'deserto', hp: 210, damage: 26, attackEverySec: 0.95, speed: 6.2, wildSpeed: 3.2, wildDamage: 14, radius: 0.5, reach: 1.6, tameCost: 25, huntFood: 18, huntCoin: 34, weight: 3, ride: false, fera: true },
  colosso: { biome: 'campo', hp: 950, damage: 44, attackEverySec: 1.25, speed: 5.2, wildSpeed: 1.7, wildDamage: 26, radius: 0.95, reach: 1.9, tameCost: 90, huntFood: 40, huntCoin: 60, weight: 16, ride: true, boss: true },
  geleira: { biome: 'neve', hp: 850, damage: 38, attackEverySec: 1.15, speed: 5.4, wildSpeed: 1.8, wildDamage: 22, radius: 0.95, reach: 1.9, tameCost: 90, huntFood: 40, huntCoin: 60, weight: 16, ride: true, boss: true },
  brasa: { biome: 'vulcao', hp: 780, damage: 40, attackEverySec: 1, speed: 6, wildSpeed: 2.1, wildDamage: 24, radius: 0.85, reach: 1.9, tameCost: 90, huntFood: 40, huntCoin: 60, weight: 12, ride: true, flies: true, boss: true },
  kraken: { biome: 'selva', hp: 1000, damage: 42, attackEverySec: 1.1, speed: 5.2, wildSpeed: 1.8, wildDamage: 24, radius: 1.05, reach: 2.2, tameCost: 95, huntFood: 60, huntCoin: 70, weight: 16, ride: true, boss: true },
  verme: { biome: 'deserto', hp: 820, damage: 46, attackEverySec: 1.2, speed: 5.8, wildSpeed: 2.4, wildDamage: 27, radius: 0.9, reach: 2, tameCost: 90, huntFood: 40, huntCoin: 65, weight: 14, ride: true, boss: true },
};

/** O gigante de cada região: difícil de vencer, caro de domar e muito mais forte. */
export const giantOf = (biome: BiomeId): SpeciesId => SPECIES_IDS.find((id) => SPECIES[id].biome === biome && SPECIES[id].onlyGiant) ?? SPECIES_IDS.find((id) => SPECIES[id].biome === biome)!;
/** De quanto a fera é desenhada maior que o bicho comum. */
export const FERA_SIZE = 1.35;
export const GIANT = { size: 1.75, hp: 5, damage: 2.3, reach: 1.45, tameCost: 4, huntFood: 3, huntCoin: 6, weight: 4, respawnSec: 150 };
const PLAIN = { ...GIANT, size: 1, hp: 1, damage: 1, reach: 1, tameCost: 1, huntFood: 1, huntCoin: 1, weight: 1 };
export const isBoss = (u: { species: SpeciesId }): boolean => SPECIES[u.species].boss === true;
/** Por quanto multiplicar os números da espécie. O chefe já traz os dele. */
export const growthOf = (u: { species: SpeciesId; giant: boolean }): typeof GIANT => (u.giant && !isBoss(u) ? GIANT : PLAIN);
