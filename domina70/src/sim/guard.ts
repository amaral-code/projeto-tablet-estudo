import { inYard } from './base';
import type { Balance } from '../config/balance';
import type { Empire, Match } from './types';
import { heroOf, ticks } from './units';

/**
 * Com o dono parado dentro da base, a tropa vai para posições de guarda junto da muralha.
 * O miolo fica livre: o herói anda entre os terrenos sem ninguém na frente.
 */
export function stepGuard(m: Match, e: Empire): void {
  const hero = heroOf(m, e.id);
  const home = m.sites[e.throneSite];
  if (!e.alive || !hero.alive || !inYard(m.cfg.wall, home, Math.floor(hero.x), Math.floor(hero.y), -1)) {
    e.guard = 0;
    return;
  }
  const need = ticks(m.cfg.guard.afterSec);
  // Uma vez de guarda, só sai quando o herói sai: andar dentro da base não chama o bando de volta.
  if (e.guard >= need) return;
  e.guard = hero.vx * hero.vx + hero.vy * hero.vy < 1 ? e.guard + 1 : 0;
}

export function onGuard(m: Match, e: Empire): boolean {
  return e.guard >= ticks(m.cfg.guard.afterSec);
}

const known = new WeakMap<Balance, { x: number; y: number }[][]>();
/** Posições em volta da casa, da mais importante para a menos: ao lado da porta da frente, no resto dela, dos lados e atrás. */
export function guardSpots(cfg: Balance, door: number): readonly { x: number; y: number }[] {
  let all = known.get(cfg);
  if (!all) {
    all = cfg.wall.doors.map((at) => layOut(cfg, at));
    known.set(cfg, all);
  }
  return all[door] ?? all[1];
}

function layOut(cfg: Balance, door: number): { x: number; y: number }[] {
  const w = cfg.wall;
  const g = cfg.guard;
  const right = w.side - g.inset;
  const top = -(w.up - g.inset);
  const bottom = w.down - g.inset;
  const clear = (x: number, y: number) => w.corners.every(([cx, cy]) => (cx - x) * (cx - x) + (cy - y) * (cy - y) > g.clear * g.clear);
  const front: { x: number; y: number }[] = [];
  const back: { x: number; y: number }[] = [];
  const n = Math.floor((right * 2) / g.step);
  for (let i = 0; i <= n; i++) {
    const x = -right + (i * right * 2) / n;
    // O vão da porta fica livre.
    if (Math.abs(x - door) > w.doorHalf + 0.7) front.push({ x, y: bottom });
    if (clear(x, top) && (w.backHalf < 0 || Math.abs(x) > w.backHalf + 0.7)) back.push({ x, y: top });
  }
  front.sort((a, b) => Math.abs(a.x - door) - Math.abs(b.x - door) || a.x - b.x);
  back.sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || a.x - b.x);
  const sides: { x: number; y: number }[] = [];
  for (let y = bottom - g.step; y > top + 0.5; y -= g.step) for (const x of [-right, right]) if (clear(x, y)) sides.push({ x, y });
  return [...front, ...sides, ...back];
}
