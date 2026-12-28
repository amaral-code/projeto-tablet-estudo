import { BALANCE, type Balance } from './balance';
import { MAPS, PHASE1 } from './empires';

/** Os dois tamanhos de partida. As regras são as mesmas: o que muda são os números deste arquivo. */
export type ModeId = 'normal' | 'rapida';

export interface Mode {
  empires: number;
  maps: readonly number[];
  cfg: Balance;
}

/**
 * Partida rápida: mapa menor, três rivais e tudo mais barato. A pessoa já começa com madeira para o primeiro posto, a
 * hora do cerco chega perto do terceiro minuto e o relógio para aos sete.
 */
function quick(): Balance {
  const c = JSON.parse(JSON.stringify(BALANCE)) as Balance;
  c.match.durationSec = 420;
  c.match.siegeStart = 0.8;
  c.match.siegeFromSec = 170;
  c.match.siegeFullSec = 330;
  c.match.siegeMax = 5;
  c.match.pay = 0.5;
  c.map.cellsPerEmpire = 620;
  c.start = { wood: 12, stone: 0, food: 10, coin: 0 };
  c.soldier.costFood = 3;
  c.soldier.capBase = 4;
  c.soldier.capPerPost = 0.8;
  c.post.costWood = 7;
  c.post.costWoodStep = 0.4;
  c.post.costWoodMax = 11;
  c.post.incomeEverySec = 8;
  c.post.hp = 520;
  c.tower.costStone = 8;
  c.throne.hp = [800, 1150, 1560, 2050, 2650];
  c.throne.holdSec = 7;
  c.throne.costCoin = [15, 35, 70, 120];
  c.throne.coinEverySec = 5;
  c.works.elite.coin = [25, 50, 85, 130, 180];
  c.merchant.firstSec = 50;
  c.merchant.relic.coin = 45;
  c.orbs.firstSec = 8;
  c.orbs.weapon.firstSec = 45;
  c.rares.firstSec = 55;
  c.rares.againSec = 45;
  c.hoard.firstSec = [80, 120];
  c.hoard.againSec = [90, 130];
  c.hoard.coin = 22;
  c.hoard.goods = 6;
  c.disasters.firstSec = 75;
  c.disasters.gapSec = [35, 50];
  c.wheel.perMatch = 1;
  // Tudo custa metade: cesta e prêmio da roda também valem metade, senão um item pagava dois postos.
  c.items.goods = 9;
  c.wheel.goods = 12;
  c.wheel.coin = 30;
  // O chefe precisa de tempo para ser a história da partida: fica só na normal.
  c.boss.on = false;
  return c;
}

/** Mapas conferidos para quatro impérios, com os mesmos critérios dos oficiais. */
export const QUICK_MAPS = [24, 27, 53, 61, 62, 65, 66, 73];

/**
 * O que ainda não aparece nas primeiras partidas, para ninguém aprender tudo de uma vez: `from` é quantas partidas a
 * pessoa já jogou quando a novidade entra. Os rivais seguem a mesma regra: o que está fora, está fora para todos.
 */
export const NEWS = { merchant: 1, wheel: 1, hoard: 1, rares: 2, weapons: 2, boss: 2 } as const;

/**
 * A primeira partida da vida começa sempre no mesmo lugar, escolhido entre todos os começos dos mapas oficiais: campo aberto,
 * terreno livre dos lados, um lobo por perto e rival longe. Seguindo só as dicas, em 50 segundos dá para ter cinco terrenos,
 * um soldado e um lobo amigo. A regra e os rivais são os de sempre.
 */
export const FIRST: Record<ModeId, { map: number; seed: number }> = {
  normal: { map: 7952, seed: 9 },
  rapida: { map: 65, seed: 7 },
};

export const MODES: Record<ModeId, Mode> = {
  normal: { empires: PHASE1.empires, maps: MAPS, cfg: BALANCE },
  rapida: { empires: 4, maps: QUICK_MAPS, cfg: quick() },
};
