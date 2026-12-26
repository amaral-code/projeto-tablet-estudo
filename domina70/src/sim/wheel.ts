import { PRIZE_IDS, type PrizeId } from '../config/disasters';
import { missing } from './orbs';
import type { Command, Empire, Match } from './types';
import { heroOf, spawnUnit, ticks } from './units';

/**
 * Roda da sorte: só da pessoa e só contra o computador. Abre quando ela precisa (o herói caiu, um desastre levou um
 * posto, a casa está pela metade) e espera sem prazo. Toda volta ganha. Quem sorteia é a regra, com a mesma conta de
 * chances que a tela mostra; a roda só gira até o que já saiu.
 */

export interface Slice {
  prize: PrizeId;
  /** De 0 a 1. A soma é 1. */
  chance: number;
}

export type Need = 'fallen' | 'storm' | 'house';

/** As fatias da roda. A tela desenha exatamente estas. */
export function slices(m: Match): Slice[] {
  const { chance } = m.cfg.wheel;
  const total = PRIZE_IDS.reduce((a, p) => a + chance[p], 0);
  return PRIZE_IDS.map((prize) => ({ prize, chance: chance[prize] / total }));
}

/** Um momento de aperto: oferece uma volta, se ainda houver. */
export function needHelp(m: Match, e: Empire, why: Need): void {
  const c = m.cfg.wheel;
  if (m.setup.wheel !== true || !c.on || e.bot || !e.alive || m.wave) return;
  if (e.spin.open || e.spin.used >= c.perMatch || m.tick < e.spin.readyAt) return;
  e.spin.open = true;
  m.events.push({ type: 'spinOpen', empire: e.id, why });
}

/** A próxima volta é de graça? */
export function freeSpin(m: Match, e: Empire): boolean {
  return e.spin.used < m.cfg.wheel.free;
}

export function stepWheel(m: Match, commands: readonly (Command | undefined)[]): void {
  if (m.setup.wheel !== true) return;
  for (const e of m.empires) if (e.spin.open && e.alive && commands[e.id]?.spin) turn(m, e);
}

function turn(m: Match, e: Empire): void {
  const c = m.cfg.wheel;
  e.spin.open = false;
  e.spin.used++;
  e.spin.readyAt = m.tick + ticks(c.againSec);
  const all = slices(m);
  let r = m.rng.next();
  let prize = all[all.length - 1].prize;
  for (const s of all) {
    if (r < s.chance) {
      prize = s.prize;
      break;
    }
    r -= s.chance;
  }
  const hero = heroOf(m, e.id);
  // Caído, a volta também traz o herói de volta na hora.
  if (!hero.alive) hero.reviveAt = m.tick + 1;
  hero.safeUntil = Math.max(hero.safeUntil, m.tick + ticks(c.safeSec));
  give(m, e, prize);
  m.events.push({ type: 'spin', empire: e.id, prize, x: hero.x, y: hero.y });
}

function give(m: Match, e: Empire, prize: PrizeId): void {
  const c = m.cfg.wheel;
  const hero = heroOf(m, e.id);
  const home = m.sites[e.throneSite];
  // Com o herói caído, o reforço espera na porta de casa.
  const at = hero.alive ? hero : { x: home.x, y: home.y + m.cfg.pad.offset };
  switch (prize) {
    case 'tropa':
      for (let k = 0; k < c.soldiers; k++) {
        const s = spawnUnit(m, 'soldier', e.id, at.x + (k - 2) * 0.3, at.y + 0.3);
        if (hero.alive) {
          s.raft = hero.raft;
          s.sail = hero.raft > 0;
        }
        e.soldiers++;
        e.stats.recruited++;
        m.events.push({ type: 'recruit', empire: e.id, unit: s.id });
      }
      break;
    case 'carga':
      e.wood += c.goods;
      e.stone += c.goods;
      e.food += c.goods;
      break;
    case 'moedas':
      e.coin += c.coin;
      e.stats.coins += c.coin;
      break;
    case 'cura':
      for (const u of m.units) if (u.alive && u.owner === e.id) u.hp = u.maxHp;
      for (const s of m.sites) if (s.owner === e.id && s.level > 0) s.hp = s.maxHp;
      for (const w of m.walls) if (w.empire === e.id) w.hp = w.maxHp;
      break;
    case 'escudo':
      for (const u of m.units) {
        if (u.owner !== e.id || (!u.alive && u !== hero)) continue;
        u.wardUntil = m.tick + ticks(c.shieldSec);
        u.ward = c.shield;
      }
      break;
    case 'poder': {
      const left = missing(e);
      if (left.length > 0) {
        const p = left[m.rng.int(left.length)];
        e.powers.push(p);
        e.power = p;
      }
      e.powerAt = m.tick;
      break;
    }
    case 'postos':
      e.freePosts += c.posts;
      break;
    case 'gigante': {
      const u = spawnUnit(m, 'beast', e.id, at.x + 0.6, at.y + 0.4, c.giant, true);
      if (hero.alive) {
        u.raft = hero.raft;
        u.sail = hero.raft > 0;
      }
      e.pets++;
      e.tamed++;
      m.events.push({ type: 'tame', unit: u.id, empire: e.id, x: u.x, y: u.y });
    }
  }
}
