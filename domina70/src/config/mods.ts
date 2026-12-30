import type { Balance } from './balance';

/**
 * Tudo que deixa alguém mais forte, mais rápido ou mais barato é um `Mod`: relíquia, banquete, montaria,
 * evolução, estrada, embalo e bônus da loja. Quem soma é `sim/mods.ts`, e só ele.
 */
export type Stat = 'damage' | 'speed' | 'cooldown' | 'heal' | 'cost';
/** Em quem vale. `band` é o bando (soldados e animais) e `all` soma o herói. */
export type Who = 'hero' | 'soldier' | 'beast' | 'band' | 'all' | 'tower';
/** Quando vale. Sem isto, sempre. */
export type When = 'run' | 'perk' | 'road' | 'mounted' | 'feast' | 'evolved' | 'elite' | 'home' | 'wounded' | 'learned' | 'rank' | 'might' | 'pair';

export interface Mod {
  stat: Stat;
  who: Who;
  /** Fração somada: 0,25 é 25% a mais. */
  add: number;
  when?: When;
  /** Dano que só vale contra construção. */
  site?: boolean;
}

/** Tetos da soma. O poder da Ventania é poder de herói, não bônus: multiplica por fora. */
export const MOD_CAP: Partial<Record<Stat, number>> = { speed: 0.35, damage: 0.6 };
/** O poder nunca volta em menos da metade do tempo. */
export const MOD_FLOOR: Partial<Record<Stat, number>> = { cooldown: -0.5 };

/** O que vale para todo mundo, com ou sem relíquia. Os números continuam em `balance.ts`. */
export function commonMods(c: Balance, perk: number): Mod[] {
  return [
    { stat: 'speed', who: 'hero', add: c.move.run.bonus, when: 'run' },
    { stat: 'speed', who: 'hero', add: perk, when: 'perk' },
    { stat: 'speed', who: 'all', add: c.move.road, when: 'road' },
    { stat: 'speed', who: 'hero', add: c.move.mount.bonus, when: 'mounted' },
    { stat: 'damage', who: 'beast', add: c.works.evolve.damage, when: 'evolved' },
    { stat: 'damage', who: 'soldier', add: c.works.elite.damage, when: 'elite' },
    { stat: 'damage', who: 'band', add: c.works.feast.bonus, when: 'feast' },
    { stat: 'cooldown', who: 'hero', add: -c.orbs.faster, when: 'learned' },
    { stat: 'damage', who: 'all', add: 1, when: 'rank' },
    { stat: 'cooldown', who: 'hero', add: -1, when: 'rank' },
    { stat: 'damage', who: 'all', add: c.rares.might, when: 'might' },
    { stat: 'damage', who: 'all', add: c.duo.bonus, when: 'pair' },
  ];
}
