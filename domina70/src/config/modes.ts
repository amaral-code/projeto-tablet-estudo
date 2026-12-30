import { BALANCE, type Balance } from './balance';
import { PHASE1 } from './empires';
import { LAND_IDS } from './lands';
import { BOSS_IDS } from './species';

/**
 * Os tamanhos de partida. As regras são as mesmas: o que muda são os números deste arquivo. O relógio é de verdade: acabou, vence
 * quem tem mais terra.
 *   normal 10 min · rapida 5 min · relampago 2 min · ranqueada 3 min (só entre pessoas) · duplas 10 min, dois contra dois contra dois
 *   noite 6 min: os cinco chefes, um depois do outro (só contra o computador)
 */
export type ModeId = 'normal' | 'rapida' | 'relampago' | 'ranqueada' | 'duplas' | 'noite';
export const MODE_IDS: readonly ModeId[] = ['normal', 'rapida', 'relampago', 'ranqueada', 'duplas', 'noite'];

export interface Mode {
  empires: number;
  maps: readonly number[];
  cfg: Balance;
  /** Joga em dupla: `sim/team.ts` diz quem é parceiro de quem. */
  duos?: boolean;
  /** O mapa escurece. */
  night?: boolean;
}

const copy = (from: Balance): Balance => JSON.parse(JSON.stringify(from)) as Balance;

/** Dez minutos: o primeiro mapa, menor, com tudo chegando mais cedo. */
function ten(): Balance {
  const c = copy(BALANCE);
  c.match.durationSec = 600;
  c.match.siegeStart = 0.6;
  c.match.siegeFromSec = 300;
  c.match.siegeFullSec = 520;
  c.match.siegeMax = 5;
  c.match.pay = 0.85;
  c.map.cellsPerEmpire = 760;
  c.map.homeLand = 0.75;
  c.map.lands = LAND_IDS;
  c.post.costWoodStep = 0.9;
  c.post.costWoodMax = 16;
  c.post.incomeEverySec = 10;
  c.throne.hp = [900, 1350, 1900, 2550, 3300];
  c.throne.holdSec = 8;
  c.merchant.firstSec = 70;
  c.rares.firstSec = 80;
  c.rares.againSec = 60;
  c.hoard.firstSec = [110, 150];
  c.hoard.againSec = [100, 150];
  c.disasters.firstSec = 110;
  c.disasters.gapSec = [40, 60];
  c.boss.fromSec = [180, 290];
  c.boss.staySec = 140;
  // Tempo para o fantasma ver o mapa. Achou a chama, volta antes.
  c.hero.respawnSec = 8;
  c.ship.firstSec = [130, 200];
  return c;
}

/** Duplas: o mapa grande, dois contra dois contra dois, também em dez minutos. */
function duos(): Balance {
  const c = ten();
  // A terra dos dois conta para cada um: com a mesma paga da completa, a dupla renderia mais sem jogar melhor.
  c.match.pay = 0.75;
  c.map.cellsPerEmpire = 980;
  return c;
}

/** Cinco minutos: mapa menor, três rivais e tudo mais barato. A pessoa já começa com madeira para o primeiro posto. */
function five(): Balance {
  const c = copy(BALANCE);
  c.match.durationSec = 300;
  c.match.siegeStart = 0.8;
  c.match.siegeFromSec = 120;
  c.match.siegeFullSec = 250;
  c.match.siegeMax = 5;
  c.match.pay = 0.5;
  c.map.cellsPerEmpire = 600;
  c.map.homeLand = 0.6;
  c.map.cover = 0.94;
  c.map.lands = LAND_IDS;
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
  c.merchant.firstSec = 45;
  c.merchant.relic.coin = 45;
  c.orbs.firstSec = 8;
  c.orbs.weapon.firstSec = 45;
  c.rares.firstSec = 55;
  c.rares.againSec = 45;
  c.hoard.firstSec = [70, 100];
  c.hoard.againSec = [90, 130];
  c.hoard.coin = 22;
  c.hoard.goods = 6;
  c.disasters.firstSec = 70;
  c.disasters.gapSec = [35, 50];
  c.wheel.perMatch = 1;
  // Tudo custa metade: cesta e prêmio da roda também valem metade, senão um item pagava dois postos.
  c.items.goods = 9;
  c.wheel.goods = 12;
  c.wheel.coin = 30;
  // O chefe precisa de tempo para ser a história da partida: fica só na normal.
  c.boss.on = false;
  c.ship.firstSec = [85, 130];
  c.ship.stops = 2;
  c.ship.coin = 30;
  c.ship.goods = 5;
  c.portal.firstSec = [45, 70];
  c.tatu.firstSec = [35, 60];
  c.tatu.coin = 18;
  c.tatu.food = 4;
  return c;
}

/**
 * Noite dos Chefes: os mapas de cinco minutos com os cinco chefes em fila. Cada um tem menos vida e fica menos tempo, e todos
 * começam armados para a briga. Vence quem tiver mais terra, como sempre: chefe domado e moeda são o caminho.
 */
function night(): Balance {
  const c = five();
  c.match.durationSec = 360;
  c.match.siegeFromSec = 150;
  c.match.siegeFullSec = 310;
  c.match.pay = 0.7;
  c.start = { wood: 24, stone: 6, food: 30, coin: 20 };
  c.gentle.start = { wood: 24, food: 30 };
  c.soldier.capBase = 6;
  c.boss.on = true;
  c.boss.chance = 1;
  c.boss.fromSec = [20, 20];
  c.boss.warnSec = 7;
  c.boss.staySec = 58;
  c.boss.extraSec = 10;
  c.boss.weakSec = 14;
  c.boss.baseSec = 12;
  c.boss.paradeSec = 3;
  c.boss.coin = 110;
  c.boss.tameSec = 2;
  for (const id of BOSS_IDS) {
    c.boss.hp[id] = Math.round(c.boss.hp[id] * 0.42);
  }
  // Um susto de cada vez: aqui os chefes são a história.
  c.disasters.on = false;
  c.hoard.on = false;
  c.ship.on = false;
  c.portal.firstSec = [40, 60];
  return c;
}

/**
 * Partida curta: um continente só, sem ilhas em volta, e quase tudo pronto para brigar desde o primeiro passo. Sem mercador, tesouro,
 * desastre nem roda: em dois minutos eles só atrapalhariam. `sec` diz a duração, e o resto acompanha.
 */
function short(sec: number, cells: number): Balance {
  const c = five();
  c.match.durationSec = sec;
  c.match.siegeStart = 1;
  c.match.siegeFromSec = sec * 0.25;
  c.match.siegeFullSec = sec * 0.8;
  c.match.siegeMax = 6;
  c.match.pay = sec / 600;
  c.map.cellsPerEmpire = cells;
  c.isles.on = false;
  c.isles.side = 10;
  c.isles.top = 9;
  c.shark.count = 2;
  // Base menor, sem as torres de canto: quatro casas cabem num mapa que se atravessa em poucos segundos.
  c.wall.side = 5;
  c.wall.up = 5;
  c.wall.down = 6;
  c.wall.doors = [-2, 0, 2];
  c.wall.corners = [];
  c.map.homeLane = 2;
  // Mais terrenos, cada um menor: sempre há um posto a poucos passos.
  c.map.siteSpacing = 5.5;
  c.post.claimRadius = 4.7;
  c.map.homeLand = 0.5;
  c.map.cover = 0.91;
  c.map.coverSpare = 0.89;
  c.map.riverHalfWidth = 0.9;
  c.map.treesNearHome = 6;
  c.throne.claimRadius = 7.6;
  c.start = { wood: 18, stone: 0, food: 16, coin: 0 };
  c.gentle.start = { wood: 18, food: 16 };
  c.gentle.giantFar = 18;
  c.hero.respawnSec = 3;
  c.soldier.costFood = 2;
  c.soldier.capBase = 5;
  c.soldier.capPerPost = 1;
  c.post.costWood = 5;
  c.post.costWoodStep = 0.2;
  c.post.costWoodMax = 7;
  c.post.buildSec = 0.6;
  c.post.incomeEverySec = 4;
  c.post.hp = 360;
  c.tower.costStone = 6;
  c.tower.hp = 700;
  c.throne.hp = [820, 1150, 1500, 1900, 2350];
  c.throne.holdSec = 5;
  c.throne.costCoin = [12, 25, 45, 80];
  c.throne.coinEverySec = 3;
  c.nodes.regrowSec = 16;
  c.orbs.firstSec = 5;
  c.orbs.weapon.on = false;
  c.rares.firstSec = 30;
  c.rares.againSec = 30;
  c.wheel.on = false;
  c.disasters.on = false;
  c.hoard.on = false;
  c.merchant.firstSec = sec * 2;
  c.ship.on = false;
  c.portal.on = false;
  c.tatu.on = false;
  c.ghost.flame.far = [7, 10];
  return c;
}

/** Mapas conferidos (`tools/mapas.ts`): saem na primeira tentativa, com todos os jeitos de terreno em rodízio. */
export const NORMAL_MAPS = [1930, 631, 1042, 1263, 244, 830, 1711, 1332, 1688, 939, 1530, 1841, 2512, 2358, 3139];
export const QUICK_MAPS = [2495, 411, 132, 3213, 4204, 2855, 2376, 2977, 3143, 2179, 3315, 3411, 602, 43, 139];
export const FLASH_MAPS = [3475, 3696, 2387, 5748, 339, 180, 4696, 342, 368, 2854, 210, 5371, 582, 1308, 3194];
export const RANKED_MAPS = [5565, 1921, 1917, 5328, 2249, 905, 51, 687, 5808, 3889, 3485, 1126, 5967, 178, 3649];
export const DUO_MAPS = [1300, 261, 292, 588, 664, 95, 901, 1082, 1058, 259, 970, 211, 937, 723, 209];

/**
 * O que ainda não aparece nas primeiras partidas, para ninguém aprender tudo de uma vez: `from` é quantas partidas a
 * pessoa já jogou quando a novidade entra. Os rivais seguem a mesma regra: o que está fora, está fora para todos.
 */
export const NEWS = { merchant: 1, wheel: 1, hoard: 1, rares: 2, weapons: 2, boss: 2, tatu: 2, portals: 3, ship: 3 } as const;

/**
 * A primeira partida da vida começa sempre no mesmo lugar, escolhido entre todos os começos dos mapas oficiais
 * (`tools/comeco.ts`). Seguindo só as dicas, em um minuto dá para ter cinco terrenos,
 * um soldado e um lobo amigo. A regra e os rivais são os de sempre.
 */
export const FIRST: Record<ModeId, { map: number; seed: number }> = {
  normal: { map: 1332, seed: 20 },
  rapida: { map: 2376, seed: 24 },
  relampago: { map: 2854, seed: 11 },
  // Só entre pessoas: a semente vem da mesa.
  ranqueada: { map: 5565, seed: 1 },
  duplas: { map: 95, seed: 7 },
  noite: { map: 2376, seed: 16 },
};

export const MODES: Record<ModeId, Mode> = {
  normal: { empires: PHASE1.empires, maps: NORMAL_MAPS, cfg: ten() },
  rapida: { empires: 4, maps: QUICK_MAPS, cfg: five() },
  relampago: { empires: 4, maps: FLASH_MAPS, cfg: short(120, 370) },
  ranqueada: { empires: 4, maps: RANKED_MAPS, cfg: short(180, 430) },
  duplas: { empires: 6, maps: DUO_MAPS, cfg: duos(), duos: true },
  noite: { empires: 4, maps: QUICK_MAPS, cfg: night(), night: true },
};
