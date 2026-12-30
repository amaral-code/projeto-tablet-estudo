import { drag } from './disasters';
import { TICK_RATE } from '../config/balance';
import { commonMods, MOD_CAP, MOD_FLOOR, type Mod, type Stat, type When, type Who } from '../config/mods';
import { powerOf } from '../config/powers';
import { relicMods, RELICS } from '../config/relics';
import { HEROES, RARITY, SPEED_PERK } from '../config/heroes';
import { weaponOf } from '../config/weapons';
import type { Empire, Match, Unit } from './types';
import { onRoad, ownerAt } from './units';

/** O único lugar que soma bônus. Dano, velocidade, recarga, cura e preço passam por aqui. */

const common = new WeakMap<Match['cfg'], Mod[]>();
function base(m: Match): Mod[] {
  let list = common.get(m.cfg);
  if (!list) common.set(m.cfg, (list = commonMods(m.cfg, SPEED_PERK - 1)));
  return list;
}

/** Quanto da condição vale agora: 0 nada, 1 inteiro. O embalo cresce aos poucos e a evolução conta por nível. */
function amount(m: Match, e: Empire, u: Unit | null, when: When): number {
  switch (when) {
    case 'feast':
      return m.tick < e.feastUntil ? 1 : 0;
    case 'perk':
      return e.fast ? 1 : 0;
    case 'run':
      return u ? runPart(m, u) : 0;
    case 'road':
      return u && onRoad(m, u) ? 1 : 0;
    case 'mounted':
      return u && u.mount >= 0 ? 1 : 0;
    case 'evolved':
      return u ? u.evolved : 0;
    case 'elite':
      return e.elite;
    case 'learned':
      return e.powers.length - 1;
    case 'home':
      return u && ownerAt(m, u.x, u.y) === u.owner ? 1 : 0;
    case 'rank':
      return rankOf(m, e);
    case 'might':
      return m.tick < e.mightUntil ? 1 : 0;
    case 'pair':
      return e.close ? 1 : 0;
    case 'wounded':
      return u && u.hp < u.maxHp * RELICS.furia.below ? 1 : 0;
  }
}

/** O que a raridade do personagem dá. Entre pessoas, nada. */
export function rankOf(m: Match, e: Empire): number {
  return m.setup.ranks === false ? 0 : RARITY[HEROES[e.hero].rarity].bonus;
}

/** Embalo: de 0 a 1, conforme o tempo correndo para o mesmo lado. */
export function runPart(m: Match, u: Unit): number {
  const c = m.cfg.move.run;
  return Math.min(1, Math.max(0, (u.straight - Math.max(1, Math.round(c.afterSec * TICK_RATE))) / Math.max(1, Math.round(c.growSec * TICK_RATE))));
}

function fits(who: Who, kind: Who): boolean {
  if (who === kind) return true;
  if (kind === 'tower') return false;
  return who === 'all' || (who === 'band' && kind !== 'hero');
}

/** Soma dos bônus de um assunto, já no teto. `u` nulo é construção ou conta do império. */
export function bonus(m: Match, stat: Stat, e: Empire, kind: Who, u: Unit | null, site = false): number {
  // Sem funções dentro: isto roda para cada unidade em cada passo, e o que se cria aqui vira lixo.
  let sum = 0;
  // Lista -1: o que vale para todos. Depois as relíquias, e por último a arma de herói.
  const last = e.relics.length + (e.armed ? 1 : 0);
  for (let i = -1; i < last; i++) {
    for (const k of i < 0 ? base(m) : i < e.relics.length ? relicMods(e.relics[i]) : weaponOf(e.hero).mods) {
      if (k.stat !== stat || !fits(k.who, kind) || (k.site && !site)) continue;
      sum += k.when ? k.add * amount(m, e, u, k.when) : k.add;
    }
  }
  const cap = MOD_CAP[stat];
  if (cap !== undefined && sum > cap) {
    // A raridade soma por fora do teto: sem isto a arma de um herói lendário entregaria menos do que a carta diz.
    const rank = stat === 'damage' && kind !== 'tower' ? amount(m, e, u, 'rank') : 0;
    return Math.min(sum, cap + rank);
  }
  const floor = MOD_FLOOR[stat];
  return floor !== undefined && sum < floor ? floor : sum;
}

/** Dano de um golpe desta unidade, com tudo somado. */
export function hitPower(m: Match, u: Unit, damage: number, site = false): number {
  return damage * (1 + bonus(m, 'damage', m.empires[u.owner], u.kind, u, site));
}

/** Quanto mais rápido anda: soma dos bônus e, por fora, o poder de correr. */
export function pace(m: Match, u: Unit, speed: number): number {
  return speed * drag(m, u) * hasteOf(m, u.owner) * (1 + bonus(m, 'speed', m.empires[u.owner], u.kind, u));
}
export function hasteOf(m: Match, empire: number): number {
  const e = m.empires[empire];
  const by = m.tick < e.hasteUntil ? e.hasteBy : 1;
  return m.tick < e.wingsUntil ? Math.max(by, m.cfg.rares.haste) : by;
}

/** Dano em construção que não sai de um golpe: bomba e aríete. */
export function wreckPower(m: Match, empire: number, damage: number): number {
  return damage * (1 + bonus(m, 'damage', m.empires[empire], 'hero', null, true));
}

/** Comida por soldado. */
export function soldierCost(m: Match, empire: number): number {
  return Math.max(1, Math.round(m.cfg.soldier.costFood * (1 + bonus(m, 'cost', m.empires[empire], 'soldier', null))));
}

/** Recarga do poder em segundos. */
export function cooldownOf(m: Match, e: Empire): number {
  return powerOf(e.power).cooldownSec * (1 + bonus(m, 'cooldown', e, 'hero', null));
}
