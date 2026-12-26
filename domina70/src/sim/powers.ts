import { HEROES } from '../config/heroes';
import { hitWall } from './base';
import { attackable, attackUnit, damageSite, gatherHit, surrender } from './combat';
import type { SpatialGrid } from './grid';
import { cooldownOf, wreckPower } from './mods';
import { NEUTRAL, type Cast, type Match, type Unit } from './types';
import { heroOf, ticks } from './units';

/** O botão do poder. O que machuca marca o chão antes e vale meio segundo depois; o resto é na hora. */
export function usePower(m: Match, grid: SpatialGrid, u: Unit): void {
  const e = m.empires[u.owner];
  const c = HEROES[e.hero];
  if (!c.warns) return release(m, grid, u, null);
  const cast: Cast = { at: m.tick + ticks(m.cfg.aim.sec), x: u.x, y: u.y, radius: c.radius, marks: [] };
  if (e.hero === 'arqueira') {
    const foes: { o: Unit; d: number }[] = [];
    grid.forNear(u.x, u.y, c.radius, (o, d) => {
      if (o.owner !== u.owner && !(o.owner === NEUTRAL && o.mood === 'weak')) foes.push({ o, d });
    });
    // Sem ninguém por perto as flechas não saem e o poder não é gasto.
    if (foes.length === 0) {
      m.events.push({ type: 'noTarget', empire: e.id });
      return;
    }
    foes.sort((a, b) => a.d - b.d || a.o.id - b.o.id);
    cast.radius = m.cfg.aim.markRadius;
    cast.marks = foes.slice(0, 8).map(({ o }) => ({ x: o.x, y: o.y }));
  }
  e.cast = cast;
  e.powerAt = m.tick + ticks(cooldownOf(m, e));
  m.events.push({ type: 'aim', empire: e.id, hero: e.hero, x: cast.x, y: cast.y, radius: cast.radius, marks: cast.marks });
}

/** Poderes mirados que chegaram na hora. */
export function firePowers(m: Match, grid: SpatialGrid): void {
  for (const e of m.empires) {
    const cast = e.cast;
    if (!cast || m.tick < cast.at) continue;
    e.cast = null;
    release(m, grid, heroOf(m, e.id), cast);
    if (m.over) return;
  }
}

function release(m: Match, grid: SpatialGrid, u: Unit, cast: Cast | null): void {
  const e = m.empires[u.owner];
  const c = HEROES[e.hero];
  // O que foi mirado vale onde a marca está, mesmo que o herói tenha andado.
  const at = cast ?? u;
  const r2 = c.radius * c.radius;
  const near = (x: number, y: number) => (x - at.x) * (x - at.x) + (y - at.y) * (y - at.y);

  const foes: { o: Unit; d: number }[] = [];
  grid.forNear(at.x, at.y, c.radius, (o, d) => {
    if (o.owner === u.owner || (o.owner === NEUTRAL && o.mood === 'weak')) return;
    foes.push({ o, d });
  });
  foes.sort((a, b) => a.d - b.d || a.o.id - b.o.id);

  switch (e.hero) {
    case 'novato':
      for (const o of m.units) {
        if (!o.alive || o.owner !== u.owner || near(o.x, o.y) > r2) continue;
        o.hp = Math.min(o.maxHp, o.hp + (o === u ? c.amount : o.maxHp * 0.22));
      }
      break;
    case 'lenhadora':
      for (const n of m.nodes) {
        if (n.left <= 0 || near(n.x, n.y) > r2) continue;
        for (let k = 0; k < c.amount && n.left > 0; k++) gatherHit(m, u, n);
      }
      break;
    case 'gladiador':
      for (const f of foes) attackUnit(m, u, f.o, c.amount);
      break;
    case 'arqueira':
      for (const p of cast!.marks) m.events.push({ type: 'arrow', unit: u.id, x: p.x, y: p.y });
      for (const f of foes) {
        const hit = cast!.marks.some((p) => (p.x - f.o.x) * (p.x - f.o.x) + (p.y - f.o.y) * (p.y - f.o.y) <= cast!.radius * cast!.radius);
        if (hit) attackUnit(m, u, f.o, c.amount);
      }
      break;
    case 'maga':
      for (const f of foes) {
        f.o.frozenUntil = m.tick + ticks(c.durationSec);
        attackUnit(m, u, f.o, c.amount);
      }
      break;
    case 'domador': {
      const wild = foes.find((f) => f.o.owner === NEUTRAL)?.o;
      // Sem animal por perto o poder não é gasto.
      if (!wild) return;
      if (wild.giant && wild.hp > wild.maxHp * (m.cfg.beast.weakAt + c.amount)) attackUnit(m, u, wild, wild.maxHp * c.amount);
      else surrender(m, wild, u);
      break;
    }
    case 'demolidor':
      for (const f of foes) attackUnit(m, u, f.o, 15);
      for (const w of m.walls.slice()) if (w.empire !== u.owner && near(w.x, w.y) <= r2) hitWall(m, w, u.owner, wreckPower(m, u.owner, c.amount));
      for (const s of m.sites) {
        if (m.over) return;
        if (attackable(s, u.owner) && near(s.x, s.y) <= (c.radius + 0.6) * (c.radius + 0.6)) damageSite(m, s, u.owner, wreckPower(m, u.owner, c.amount));
      }
      break;
    case 'ventania':
      e.hasteUntil = m.tick + ticks(c.durationSec);
      break;
  }
  e.stats.powers++;
  if (!cast) e.powerAt = m.tick + ticks(cooldownOf(m, e));
  m.events.push({ type: 'power', empire: e.id, hero: e.hero, x: at.x, y: at.y, radius: Math.max(1.6, c.radius) });
}
