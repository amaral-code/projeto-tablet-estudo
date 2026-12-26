import { TICK_RATE } from '../config/balance';
import { HEROES, SPEED_PERK } from '../config/heroes';
import { commonMods, MOD_CAP, type Mod, type Stat, type When, type Who } from '../config/mods';
import { relicMods, RELICS } from '../config/relics';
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
    case 'home':
      return u && ownerAt(m, u.x, u.y) === u.owner ? 1 : 0;
    case 'wounded':
      return u && u.hp < u.maxHp * RELICS.furia.below ? 1 : 0;
  }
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
  for (let i = -1; i < e.relics.length; i++) {
    for (const k of i < 0 ? base(m) : relicMods(e.relics[i])) {
      if (k.stat !== stat || !fits(k.who, kind) || (k.site && !site)) continue;
      sum += k.when ? k.add * amount(m, e, u, k.when) : k.add;
    }
  }
  const cap = MOD_CAP[stat];
  return cap === undefined ? sum : Math.min(cap, sum);
}

/** Dano de um golpe desta unidade, com tudo somado. */
export function hitPower(m: Match, u: Unit, damage: number, site = false): number {
  return damage * (1 + bonus(m, 'damage', m.empires[u.owner], u.kind, u, site));
}

/** Quanto mais rápido anda: soma dos bônus e, por fora, o vento da Ventania. */
export function pace(m: Match, u: Unit, speed: number): number {
  return speed * hasteOf(m, u.owner) * (1 + bonus(m, 'speed', m.empires[u.owner], u.kind, u));
}
export function hasteOf(m: Match, empire: number): number {
  return m.tick < m.empires[empire].hasteUntil ? HEROES.ventania.amount : 1;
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
  return HEROES[e.hero].cooldownSec * (1 + bonus(m, 'cooldown', e, 'hero', null));
}
