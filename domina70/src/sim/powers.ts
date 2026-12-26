import { HEROES } from '../config/heroes';
import { hitWall } from './base';
import { attackable, attackUnit, damageSite, gatherHit, surrender } from './combat';
import type { SpatialGrid } from './grid';
import { NEUTRAL, type Match, type Unit } from './types';
import { ticks } from './units';

/** O poder de cada herói. Um botão, uma recarga, um efeito que se vê na hora. */
export function usePower(m: Match, grid: SpatialGrid, u: Unit): void {
  const e = m.empires[u.owner];
  const c = HEROES[e.hero];
  const r2 = c.radius * c.radius;
  const near = (x: number, y: number) => (x - u.x) * (x - u.x) + (y - u.y) * (y - u.y);

  const foes: { o: Unit; d: number }[] = [];
  grid.forNear(u.x, u.y, c.radius, (o, d) => {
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
      for (const f of foes.slice(0, 8)) {
        m.events.push({ type: 'arrow', unit: u.id, x: f.o.x, y: f.o.y });
        attackUnit(m, u, f.o, c.amount);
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
      for (const w of m.walls.slice()) if (w.empire !== u.owner && near(w.x, w.y) <= r2) hitWall(m, w, u.owner, c.amount);
      for (const s of m.sites) {
        if (m.over) return;
        if (attackable(s, u.owner) && near(s.x, s.y) <= (c.radius + 0.6) * (c.radius + 0.6)) damageSite(m, s, u.owner, c.amount);
      }
      break;
    case 'ventania':
      e.hasteUntil = m.tick + ticks(c.durationSec);
      break;
  }
  e.stats.powers++;
  e.powerAt = m.tick + ticks(c.cooldownSec);
  m.events.push({ type: 'power', empire: e.id, hero: e.hero, x: u.x, y: u.y, radius: Math.max(1.6, c.radius) });
}
