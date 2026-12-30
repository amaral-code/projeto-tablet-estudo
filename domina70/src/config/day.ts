import type { Balance } from './balance';
import { MODES } from './modes';

/**
 * Mapa do Dia: no mesmo dia, o mesmo mapa e os mesmos rivais para todo mundo, com uma regra diferente. A regra troca só números
 * que já existem, e vale igual para todos na partida. Perder um dia não tira nada de ninguém.
 */
export const TWIST_IDS = ['dragao', 'pirata', 'tatu', 'portal', 'tropa', 'tesouro', 'ligeiro'] as const;
export type TwistId = (typeof TWIST_IDS)[number];

export const DAY = {
  mode: 'rapida',
  /** Ouro da primeira partida terminada em cada dia, ganhando ou perdendo. */
  gold: 30,
} as const;

/** Muda os números da partida. `dragao` não passa por aqui: cada um só começa com o bicho. */
export function twist(from: Balance, id: TwistId): Balance {
  const c = JSON.parse(JSON.stringify(from)) as Balance;
  if (id === 'pirata') {
    c.ship.firstSec = [25, 35];
    c.ship.againSec = [15, 25];
    c.ship.coin = 40;
  } else if (id === 'tatu') {
    c.tatu.firstSec = [12, 18];
    c.tatu.againSec = [8, 14];
  } else if (id === 'portal') {
    c.portal.firstSec = [8, 12];
    c.portal.againSec = [4, 8];
  } else if (id === 'tropa') {
    c.start.food = 30;
    c.soldier.costFood = 2;
    c.soldier.capBase = 8;
  } else if (id === 'tesouro') {
    c.hoard.firstSec = [20, 30];
    c.hoard.againSec = [20, 30];
  } else if (id === 'ligeiro') {
    c.move.dash.coolSec *= 0.45;
  }
  return c;
}

export interface DayMap {
  day: number;
  seed: number;
  map: number;
  twist: TwistId;
}
export function dayMap(day: number): DayMap {
  const { maps } = MODES[DAY.mode];
  return { day, seed: (day * 7919 + 13) >>> 0, map: maps[(day * 5 + 2) % maps.length], twist: TWIST_IDS[day % TWIST_IDS.length] };
}
