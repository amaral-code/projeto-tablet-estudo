import { SPECIES, GIANT } from '../config/species';
import { NEUTRAL, type Match, type Unit } from './types';
import { heroOf, ticks } from './units';

/** Arrancada, embalo, montaria, jangada e empurrão. Pessoa e bot passam pelas mesmas contas. */

export function weightOf(m: Match, u: Unit): number {
  if (u.kind === 'hero') return u.mount >= 0 ? m.cfg.weight.mounted : m.cfg.weight.hero;
  if (u.kind === 'soldier') return m.cfg.weight.soldier;
  return SPECIES[u.species].weight * (u.giant ? GIANT.weight : 1);
}

export function rideable(u: Unit): boolean {
  return u.kind === 'beast' && (u.giant || SPECIES[u.species].ride);
}

/** Animal grande do próprio bando ao alcance, o mais perto primeiro. */
export function mountNear(m: Match, hero: Unit): Unit | null {
  let best: Unit | null = null;
  let bestD = m.cfg.move.mount.reach * m.cfg.move.mount.reach;
  for (const u of m.units) {
    if (!u.alive || u.owner !== hero.owner || u.rider >= 0 || !rideable(u)) continue;
    const d = (u.x - hero.x) * (u.x - hero.x) + (u.y - hero.y) * (u.y - hero.y);
    if (d < bestD) {
      best = u;
      bestD = d;
    }
  }
  return best;
}

export function climb(m: Match, hero: Unit, beast: Unit): void {
  hero.mount = beast.id;
  hero.mountHits = 0;
  beast.rider = hero.id;
  beast.target = -1;
  beast.targetSite = -1;
  beast.path = null;
  hero.x = beast.x;
  hero.y = beast.y;
  hero.dashAt = Math.max(hero.dashAt, m.tick + 6);
  m.empires[hero.owner].stats.rides++;
  m.events.push({ type: 'mount', empire: hero.owner, unit: beast.id, on: true, thrown: false });
}

export function dismount(m: Match, hero: Unit, thrown = false): void {
  if (hero.mount < 0) return;
  const beast = m.byId.get(hero.mount);
  hero.mount = -1;
  hero.dashAt = Math.max(hero.dashAt, m.tick + ticks(m.cfg.move.mount.againSec));
  if (beast) beast.rider = -1;
  m.events.push({ type: 'mount', empire: hero.owner, unit: beast?.id ?? -1, on: false, thrown });
}

/** O botão da arrancada: parado monta ou desce, andando dispara. Devolve se fez algo. */
export function useDash(m: Match, u: Unit, dx: number, dy: number): void {
  const c = m.cfg.move;
  if (m.tick < u.dashAt || u.raft) return;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.05) {
    if (u.mount >= 0) return dismount(m, u);
    const beast = mountNear(m, u);
    if (beast) return climb(m, u, beast);
  }
  u.dashX = len < 0.05 ? u.face : dx / len;
  u.dashY = len < 0.05 ? 0 : dy / len;
  u.dashUntil = m.tick + ticks(c.dash.sec);
  u.dashAt = m.tick + ticks(c.dash.coolSec);
  u.safeUntil = m.tick + ticks(c.dash.safeSec);
  m.empires[u.owner].stats.dashes++;
  m.events.push({ type: 'dash', empire: u.owner, x: u.x, y: u.y, dx: u.dashX, dy: u.dashY });
}

/** Conta quanto tempo faz que o herói corre para o mesmo lado e devolve o bônus de agora. */
export function runBonus(m: Match, u: Unit, dx: number, dy: number): number {
  const c = m.cfg.move.run;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.6) {
    u.straight = 0;
    return 0;
  }
  const nx = dx / len;
  const ny = dy / len;
  const old = Math.sqrt(u.dirX * u.dirX + u.dirY * u.dirY);
  if (old < 1e-6 || (nx * u.dirX + ny * u.dirY) / old < c.turn) {
    u.straight = 0;
    u.dirX = nx;
    u.dirY = ny;
    return 0;
  }
  // A direção de referência acompanha devagar: curva aberta mantém o embalo, curva fechada zera.
  u.dirX += (nx - u.dirX) * 0.12;
  u.dirY += (ny - u.dirY) * 0.12;
  u.straight++;
  const k = (u.straight - ticks(c.afterSec)) / ticks(c.growSec);
  return Math.min(1, Math.max(0, k)) * c.bonus;
}

/** Empurrar a margem por um instante põe a jangada na água. Pisar em terra de novo guarda a jangada. */
export function stepRaft(m: Match, u: Unit, dx: number, dy: number): void {
  const { w } = m.map;
  const { float } = m.paths;
  const here = float[Math.floor(u.y) * w + Math.floor(u.x)] === 1;
  const len = Math.sqrt(dx * dx + dy * dy);
  let ahead = false;
  if (len > 0.4) {
    const x = Math.floor(u.x + (dx / len) * (u.radius + 0.3));
    const y = Math.floor(u.y + (dy / len) * (u.radius + 0.3));
    ahead = x >= 0 && y >= 0 && x < w && y < m.map.h && float[y * w + x] === 1;
  }
  if (u.raft === 0) {
    u.shove = ahead && !here ? u.shove + 1 : 0;
    if (u.shove < ticks(m.cfg.move.raft.boardSec)) return;
    u.shove = 0;
    dismount(m, u);
    u.raft = 1;
    m.empires[u.owner].stats.rafts++;
    m.events.push({ type: 'raft', empire: u.owner, on: true, x: u.x, y: u.y });
  } else if (u.raft === 1) {
    if (here) u.raft = 2;
    // Desistiu antes de entrar na água.
    else if (!ahead) land(m, u);
  } else if (!here) land(m, u);
}

export function land(m: Match, u: Unit): void {
  if (u.raft === 0) return;
  u.raft = 0;
  m.events.push({ type: 'raft', empire: u.owner, on: false, x: u.x, y: u.y });
}

/** Golpe forte empurra na direção de quem bateu para quem apanhou. */
export function pushBack(m: Match, by: Unit, target: Unit, damage: number): void {
  const c = m.cfg.move.push;
  if (damage < c.minDamage || !target.alive || m.tick < target.pushAt) return;
  const ratio = Math.min(1, weightOf(m, by) / weightOf(m, target));
  if (ratio < 0.3) return;
  const dx = target.x - by.x;
  const dy = target.y - by.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.01) return;
  target.pushAt = m.tick + ticks(c.everySec);
  // A sobra cai 40% por passo: a soma dá `cells`.
  const v = c.cells * ratio * 30 * 0.4;
  target.kx = (dx / d) * v;
  target.ky = (dy / d) * v;
}

/** O animal montado anda junto com o herói. */
export function carry(m: Match, beast: Unit): void {
  const hero = beast.owner === NEUTRAL ? null : heroOf(m, beast.owner);
  if (!hero || !hero.alive || hero.mount !== beast.id) {
    beast.rider = -1;
    return;
  }
  beast.x = hero.x;
  beast.y = hero.y;
  beast.vx = hero.vx;
  beast.vy = hero.vy;
  beast.face = hero.face;
}
