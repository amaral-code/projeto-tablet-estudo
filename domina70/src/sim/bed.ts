import { houseOf } from './base';
import type { SpatialGrid } from './grid';
import type { Command, Match, Unit } from './types';
import { nearestFoe, ticks } from './units';

/** A cama fica dentro da base, ao lado da casa, num canto sem terreno nenhum. */
export function bedOf(m: Match, empire: number): { x: number; y: number } {
  const s = houseOf(m, empire);
  return { x: s.x + m.cfg.bed.x, y: s.y + m.cfg.bed.y };
}

export function asleep(m: Match, u: Unit): boolean {
  return u.nap >= ticks(m.cfg.bed.lieSec);
}

/**
 * Parar em cima da própria cama deita o herói; dormindo ele cura mais rápido e não luta. Andar, usar um botão, apanhar
 * ou ter inimigo por perto acorda na hora. Vale igual para os rivais. Devolve se está dormindo.
 */
export function stepNap(m: Match, grid: SpatialGrid, u: Unit, cmd: Command, still: boolean): boolean {
  const c = m.cfg.bed;
  const b = bedOf(m, u.owner);
  const near = (u.x - b.x) * (u.x - b.x) + (u.y - b.y) * (u.y - b.y) <= c.radius * c.radius;
  const was = asleep(m, u);
  const calm = still && near && !cmd.dash && !cmd.power && u.mount < 0 && u.raft === 0 && !m.empires[u.owner].cast && m.tick >= u.frozenUntil
    && m.tick - u.lastHurt >= ticks(m.cfg.calmBeforeHealSec) && m.tide[Math.floor(u.y) * m.map.w + Math.floor(u.x)] !== 1 && !nearestFoe(m, grid, u, c.alert, false);
  u.nap = calm ? u.nap + 1 : 0;
  const now = asleep(m, u);
  if (now !== was) m.events.push({ type: 'nap', empire: u.owner, on: now, x: b.x, y: b.y });
  if (now) {
    // Deitado bem no meio da cama.
    u.x = b.x;
    u.y = b.y;
    u.vx = u.vy = 0;
    u.straight = 0;
  }
  return now;
}
