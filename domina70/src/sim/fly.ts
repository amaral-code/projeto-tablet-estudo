import { TICK_RATE } from '../config/balance';
import { isBoss, SPECIES } from '../config/species';
import { attackSite, attackUnit } from './combat';
import type { SpatialGrid } from './grid';
import { hitPower } from './mods';
import { allied } from './team';
import { NEUTRAL, type Match, type Site, type Unit } from './types';
import { enemySiteInReach, move, nearestLanding, ticks } from './units';
import { truce } from './boss';

/**
 * Voar no dragão. Quem monta um dragão domado e anda levanta voo sozinho: passa por cima de água, montanha e muralha, e o
 * dragão cospe fogo no que estiver embaixo. O fôlego acaba e ele pousa. Parou sobre chão livre, pousa também. No ar não se
 * coleta nem se constrói, e só flecha, torre, poder e outro voador alcançam.
 */
export const aloft = (u: Unit): boolean => u.kind === 'hero' && u.air > 0;
export const flies = (u: Unit): boolean => u.kind === 'beast' && SPECIES[u.species].flies === true;

/** Fôlego inteiro deste bicho, em passos. */
export const lungs = (m: Match, beast: Unit): number => ticks(m.cfg.fly.breathSec[isBoss(beast) ? 'boss' : beast.giant ? 'giant' : 'small']);

/** Quanto ele ainda voa agora, em passos: no chão, o fôlego volta aos poucos. */
export function breathOf(m: Match, beast: Unit): number {
  const all = lungs(m, beast);
  const rider = beast.rider >= 0 ? m.byId.get(beast.rider) : undefined;
  if (rider && aloft(rider)) return Math.max(0, rider.air - m.tick);
  if (beast.air === 0) return all;
  return Math.min(all, beast.wind + ((m.tick - beast.air) * all) / ticks(m.cfg.fly.restSec));
}

/** Passos correndo em cima do dragão para ele abrir as asas, e a parte do fôlego que isso pede. */
const RUNUP = 9;
const ENOUGH = 0.4;

export function takeOff(m: Match, u: Unit, len: number): void {
  if (u.air > 0 || u.mount < 0 || u.raft || len < 0.5 || u.straight < RUNUP) return;
  const beast = m.byId.get(u.mount);
  if (!beast || !flies(beast)) return;
  const left = breathOf(m, beast);
  if (left < lungs(m, beast) * ENOUGH) return;
  u.air = m.tick + Math.round(left);
  u.mountHits = 0;
  m.empires[u.owner].stats.flights++;
  m.events.push({ type: 'fly', empire: u.owner, on: true, x: u.x, y: u.y });
}

const free = (m: Match, x: number, y: number): boolean => m.paths.walkable(x, y) && m.paths.landAt(x, y) > 0 && m.paths.building[Math.floor(y) * m.map.w + Math.floor(x)] !== 2;

/** Acaba o voo aqui mesmo. Quem é derrubado em cima da água ou da pedra cai no chão firme mais perto. */
export function touchDown(m: Match, u: Unit, beast: Unit): void {
  if (u.air === 0) return;
  beast.wind = Math.max(0, u.air - m.tick);
  beast.air = m.tick;
  u.air = 0;
  u.straight = 0;
  if (!free(m, u.x, u.y)) {
    const to = nearestLanding(m, u.x, u.y);
    u.x = u.px = to.x;
    u.y = u.py = to.y;
  }
  m.events.push({ type: 'fly', empire: u.owner, on: false, x: u.x, y: u.y });
}

/** Pousa se der, no lugar em que está. Devolve se o botão já foi gasto: sobre a água, nada acontece. */
export function comeDown(m: Match, u: Unit): boolean {
  if (!free(m, u.x, u.y)) return true;
  const beast = m.byId.get(u.mount);
  if (beast) touchDown(m, u, beast);
  return false;
}

/** Anda no ar. Sem fôlego, vai sozinho até o chão livre mais perto e pousa. */
export function glide(m: Match, u: Unit, vx: number, vy: number, speed: number): void {
  const beast = m.byId.get(u.mount);
  if (!beast) {
    u.air = 0;
    return;
  }
  const spent = m.tick >= u.air;
  const still = vx === 0 && vy === 0;
  if (free(m, u.x, u.y) && (spent || (still && !busy(m, u)))) {
    move(m, u, 0, 0);
    touchDown(m, u, beast);
    return;
  }
  if (spent) {
    const to = nearestLanding(m, u.x, u.y);
    const d = Math.sqrt((to.x - u.x) * (to.x - u.x) + (to.y - u.y) * (to.y - u.y));
    if (d > 0.01) {
      const v = Math.min(speed, d * TICK_RATE);
      vx = ((to.x - u.x) / d) * v;
      vy = ((to.y - u.y) / d) * v;
    }
  }
  move(m, u, vx, vy);
}

/** Alguém embaixo para queimar? Então fica no ar, mesmo parado. */
function busy(m: Match, u: Unit): boolean {
  const r = m.cfg.fly.fire.reach + 1;
  return site(m, u) !== null || m.units.some((o) => o.alive && o.rider < 0 && prey(m, u, o) && (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y) < r * r);
}

function prey(m: Match, u: Unit, o: Unit): boolean {
  if (o === u || allied(m, o.owner, u.owner) || o.mood === 'weak') return false;
  return o.owner !== NEUTRAL || o.mood === 'angry' || isBoss(o);
}

const site = (m: Match, u: Unit): Site | null => enemySiteInReach(m, u, m.cfg.fly.fire.reach - m.cfg.building.solidRadius);

/** A baforada: quem está perto do alvo se queima junto. */
export function breathe(m: Match, grid: SpatialGrid, u: Unit): void {
  if (m.tick < u.readyAt || m.tick >= u.air) return;
  const c = m.cfg.fly.fire;
  const peace = truce(m, u.x, u.y);
  let foe: Unit | null = null;
  let best = Infinity;
  grid.forNear(u.x, u.y, c.reach, (o, d2) => {
    if (d2 < best && prey(m, u, o) && (o.owner === NEUTRAL || !peace)) {
      best = d2;
      foe = o;
    }
  });
  const to: { x: number; y: number } | null = foe ?? site(m, u);
  if (!to) return;
  u.readyAt = m.tick + ticks(c.everySec);
  if (Math.abs(to.x - u.x) > 0.2) u.face = to.x > u.x ? 1 : -1;
  const { x, y } = to;
  m.events.push({ type: 'breath', empire: u.owner, x, y, fromX: u.x, fromY: u.y });
  if (!foe) {
    attackSite(m, u, to as Site, hitPower(m, u, c.site, true), false);
    return;
  }
  const near: Unit[] = [];
  grid.forNear(x, y, c.radius, (o) => {
    if (prey(m, u, o) && (o.owner === NEUTRAL || !peace)) near.push(o);
  });
  for (const o of near.sort((a, b) => a.id - b.id).slice(0, 6)) attackUnit(m, u, o, hitPower(m, u, c.damage), { sweep: o !== foe });
}
