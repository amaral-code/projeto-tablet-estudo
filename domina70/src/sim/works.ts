import { allied } from './team';
import { backOpen } from './base';
import { wreckPower } from './mods';
import type { Empire, Good, Match, Site, Unit } from './types';
import { heroOf, ticks } from './units';

/** Obras que dão destino ao que sobra: estrada, ponte, aríete, banquete e evolução de animal. */
export type WorkKind = 'road' | 'bridge' | 'ram' | 'feast' | 'evolve' | 'elite';
/** Terrenos do pátio: só aparecem, e só contam, quando dá para pagar. */
export const HOME_WORKS: ReadonlySet<WorkKind> = new Set(['feast', 'evolve', 'elite']);
export interface Work {
  kind: WorkKind;
  /** Guarda o que já foi pago em `Empire.works`. */
  key: string;
  /** Posto, ponte ou império rival, conforme o tipo. */
  id: number;
  x: number;
  y: number;
  good: Good;
  cost: number;
  sec: number;
}

/** O animal que a evolução escolhe: o mais forte que ainda pode subir. */
export function evolvable(m: Match, empire: number): Unit | null {
  let best: Unit | null = null;
  for (const u of m.units) {
    if (u.owner !== empire || u.kind !== 'beast' || !u.alive || u.evolved >= m.cfg.works.evolve.food.length) continue;
    if (!best || u.maxHp > best.maxHp || (u.maxHp === best.maxHp && u.id < best.id)) best = u;
  }
  return best;
}

/** Para onde vai a estrada que sai deste posto: a construção própria mais perto. */
export function roadTarget(m: Match, site: Site): Site | null {
  const r = m.cfg.works.road.reach;
  let best: Site | null = null;
  let bestD = r * r;
  for (const s of m.sites) {
    if (s === site || s.owner !== site.owner || s.kind === 'corner' || m.paths.landAt(s.x, s.y) !== m.paths.landAt(site.x, site.y)) continue;
    const d = (s.x - site.x) * (s.x - site.x) + (s.y - site.y) * (s.y - site.y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** Os pontos de fora da muralha onde cabe um aríete: dos lados, e em cima quando ali não há porta. */
export function ramSpots(m: Match, foe: number): { x: number; y: number; dx: number; dy: number }[] {
  const e = m.empires[foe];
  if (!e.alive || e.wall === 0) return [];
  const s = m.sites[e.throneSite];
  const c = m.cfg.wall;
  const g = m.cfg.works.ram.gap;
  const mid = (c.down - c.up) / 2;
  const spots = [
    { x: s.x - c.side - g, y: s.y + mid, dx: 1, dy: 0 },
    { x: s.x + c.side + g, y: s.y + mid, dx: -1, dy: 0 },
    { x: s.x, y: s.y - c.up - g, dx: 0, dy: 1 },
  ];
  return backOpen(m, foe) ? spots.slice(0, 2) : spots;
}

/** Obras que este império pode fazer agora a até `r` células de um ponto. */
export function worksNear(m: Match, empire: number, x: number, y: number, r: number): Work[] {
  const e = m.empires[empire];
  const c = m.cfg.works;
  const out: Work[] = [];
  if (!e.alive) return out;
  const near = (px: number, py: number) => Math.abs(px - x) <= r && Math.abs(py - y) <= r;

  const home = m.sites[e.throneSite];
  const { padSide: side, padUp: up } = m.cfg.wall;
  if (near(home.x, home.y - up) || near(home.x - side, home.y - up) || near(home.x + side, home.y - up)) {
    if (e.soldiers + e.pets >= c.feast.minBand && m.tick >= e.feastUntil) {
      out.push({ kind: 'feast', key: 'feast', id: empire, x: home.x - side, y: home.y - up, good: 'food', cost: c.feast.food, sec: c.feast.sec });
    }
    const pet = e.pets > 0 ? evolvable(m, empire) : null;
    if (pet) out.push({ kind: 'evolve', key: 'evolve', id: pet.id, x: home.x + side, y: home.y - up, good: 'food', cost: c.evolve.food[pet.evolved], sec: c.evolve.sec });
  }
  const t = c.elite;
  if (e.house >= t.fromHouse && e.elite < t.coin.length && near(home.x + t.x, home.y + t.y)) {
    // O número é o nível: terminado um, o terreno espera de novo antes de cobrar o próximo.
    out.push({ kind: 'elite', key: 'elite', id: e.elite, x: home.x + t.x, y: home.y + t.y, good: 'coin', cost: t.coin[e.elite], sec: t.sec });
  }
  // Estrada é para quem já tem o que ligar: antes disso só gastava a madeira do próximo posto de quem parou para olhar.
  for (const s of m.sites) {
    if (e.stats.postsBuilt < c.road.fromPosts) break;
    if (s.owner !== empire || s.road || !s.side || s.kind !== 'post' || !near(s.side.x, s.side.y)) continue;
    if (roadTarget(m, s)) out.push({ kind: 'road', key: `road${s.id}`, id: s.id, x: s.side.x, y: s.side.y, good: 'wood', cost: c.road.wood, sec: c.road.sec });
  }
  m.map.bridges.forEach((b, i) => {
    if (m.bridges[i]) return;
    b.pads.forEach((p, k) => {
      if (near(p.x, p.y)) out.push({ kind: 'bridge', key: `bridge${i}`, id: i * 2 + k, x: p.x, y: p.y, good: 'wood', cost: c.bridge.wood, sec: c.bridge.sec });
    });
  });
  for (const o of m.empires) {
    if (allied(m, o.id, empire) || !o.alive || o.wall === 0) continue;
    const t = m.sites[o.throneSite];
    if (Math.abs(t.x - x) > r + 10 || Math.abs(t.y - y) > r + 11) continue;
    ramSpots(m, o.id).forEach((p, k) => {
      if (!near(p.x, p.y) || !m.paths.walkable(p.x, p.y) || m.rams.some((q) => q.foe === o.id && q.dx === p.dx && q.dy === p.dy)) return;
      if (!wallAhead(m, o.id, p.x, p.y, p.dx, p.dy)) return;
      out.push({ kind: 'ram', key: `ram${o.id}-${k}`, id: o.id * 3 + k, x: p.x, y: p.y, good: 'wood', cost: c.ram.wood, sec: c.ram.sec });
    });
  }
  return out;
}

function wallAhead(m: Match, foe: number, x: number, y: number, dx: number, dy: number): boolean {
  return ramWalls(m, foe, x, y, dx, dy).length > 0;
}

/** As três peças de muralha na frente do aríete. */
function ramWalls(m: Match, foe: number, x: number, y: number, dx: number, dy: number) {
  const g = m.cfg.works.ram.gap;
  const wx = x + dx * g;
  const wy = y + dy * g;
  return m.walls.filter((w) => w.empire === foe && Math.abs(w.x - wx) <= (dx ? 0.6 : 1.1) && Math.abs(w.y - wy) <= (dy ? 0.6 : 1.1));
}

/** A obra foi paga: faz acontecer. */
export function finishWork(m: Match, e: Empire, w: Work): void {
  const c = m.cfg.works;
  delete e.works[w.key];
  switch (w.kind) {
    case 'road': {
      const s = m.sites[w.id];
      const to = roadTarget(m, s);
      if (!to) return;
      s.road = true;
      e.stats.roads++;
      const cells = (m.paths.find(s.x, s.y + 1.2, to.x, to.y + 1.2) ?? []).filter((k) => !m.road[k]);
      for (const k of cells) m.road[k] = 1;
      // Outra estrada já fazia este caminho todo: ninguém paga por nada.
      if (cells.length === 0) e.wood += c.road.wood;
      m.events.push({ type: 'road', empire: e.id, site: s.id, cells });
      return;
    }
    case 'bridge': {
      const i = w.id >> 1;
      m.bridges[i] = true;
      for (const k of m.map.bridges[i].cells) {
        m.paths.blocked[k] = 0;
        m.paths.float[k] = 0;
        // Se estava congelada, agora é ponte: não derrete com o resto.
        m.tide[k] = 0;
      }
      e.stats.bridges++;
      m.events.push({ type: 'bridge', empire: e.id, bridge: i });
      return;
    }
    case 'ram': {
      const foe = Math.floor(w.id / 3);
      const p = ramSpots(m, foe)[w.id % 3];
      if (!p) return;
      m.rams.push({ empire: e.id, foe, ...p, hits: c.ram.hits, nextAt: m.tick + ticks(c.ram.everySec) });
      e.stats.rams++;
      m.events.push({ type: 'ram', empire: e.id, foe, x: p.x, y: p.y });
      return;
    }
    case 'feast': {
      e.feastUntil = m.tick + ticks(c.feast.lastSec);
      e.stats.feasts++;
      const h = heroOf(m, e.id);
      m.events.push({ type: 'feast', empire: e.id, x: h.x, y: h.y });
      return;
    }
    case 'elite': {
      e.elite++;
      e.stats.drills++;
      for (const u of m.units) {
        if (u.owner !== e.id || u.kind !== 'soldier' || !u.alive) continue;
        u.maxHp += m.cfg.soldier.hp * c.elite.hp;
        u.hp += m.cfg.soldier.hp * c.elite.hp;
      }
      m.events.push({ type: 'elite', empire: e.id, level: e.elite, x: w.x, y: w.y });
      return;
    }
    case 'evolve': {
      const u = m.byId.get(w.id);
      if (!u || !u.alive) return;
      evolve(m, u);
      e.stats.evolved++;
      m.events.push({ type: 'evolve', empire: e.id, unit: u.id, level: u.evolved, x: u.x, y: u.y });
    }
  }
}

function evolve(m: Match, u: Unit): void {
  u.evolved++;
  const gain = (u.maxHp / (1 + m.cfg.works.evolve.hp * (u.evolved - 1))) * m.cfg.works.evolve.hp;
  u.maxHp += gain;
  u.hp = u.maxHp;
}

/** Aríetes batem sozinhos até acabar a muralha da frente ou as pancadas. */
export function stepRams(m: Match, hit: (wall: Match['walls'][number], by: number, damage: number) => void): void {
  if (m.rams.length === 0) return;
  const c = m.cfg.works.ram;
  for (const r of m.rams) {
    if (m.tick < r.nextAt) continue;
    r.nextAt = m.tick + ticks(c.everySec);
    r.hits--;
    const walls = ramWalls(m, r.foe, r.x, r.y, r.dx, r.dy);
    if (walls.length === 0) {
      r.hits = 0;
      continue;
    }
    m.events.push({ type: 'ramHit', empire: r.empire, x: r.x + r.dx * c.gap, y: r.y + r.dy * c.gap });
    for (const w of walls) hit(w, r.empire, wreckPower(m, r.empire, c.damage));
  }
  m.rams = m.rams.filter((r) => r.hits > 0 && m.empires[r.foe].alive);
}

/** Escolhe ao lado de cada posto um chão livre para o terreno da estrada. */
export function placeSides(m: Match): void {
  const spots = [
    [-2, 0.5],
    [2, 0.5],
    [-2, 1.5],
    [2, 1.5],
    [-1.8, -0.8],
    [1.8, -0.8],
  ];
  for (const s of m.sites) {
    if (s.kind !== 'post') continue;
    for (const [dx, dy] of spots) {
      const x = s.x + dx;
      const y = s.y + dy;
      const open = [-0.7, 0.7].every((a) => [-0.7, 0.7].every((b) => m.paths.walkable(x + a, y + b)));
      if (!open || m.nodes.some((n) => (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y) < 1.3)) continue;
      s.side = { x, y };
      break;
    }
  }
}
