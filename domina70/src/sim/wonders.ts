import { TICK_RATE } from '../config/balance';
import { aloft } from './fly';
import { freeSpot } from './orbs';
import { Rng } from './rng';
import { inTurn } from './turn';
import { NEUTRAL, type Match, type Tatu } from './types';
import { heroOf, ticks } from './units';

/** Surpresas do mapa: o par de portais e o Tatu de Ouro. Valem igual para pessoa e rival, e não gastam o sorteio da partida. */

export function firstTime([a, b]: readonly number[], seed: number): number {
  return ticks(new Rng(seed).range(a, b));
}

// ------------------------------------------------------------ portais

/** Quem fica um instante em cima de um portal sai no outro, com o bando que estiver junto. */
export function stepPortals(m: Match): void {
  const c = m.cfg.portal;
  if (!c.on || m.setup.portals === false) return;
  const p = m.portals;
  if (!p) {
    if (m.tick >= m.portalAt && !m.wave) open(m);
    return;
  }
  if (m.tick >= p.until || m.wave) {
    const [a, b] = p.ends;
    m.portals = null;
    m.portalAt = m.tick + firstTime(c.againSec, m.setup.seed * 59 + m.tick);
    m.events.push({ type: 'portals', open: false, ax: a.x, ay: a.y, bx: b.x, by: b.y });
    return;
  }
  for (let i = 0; i < m.empires.length; i++) {
    const e = inTurn(m, i);
    const h = heroOf(m, e.id);
    const on = e.alive && h.alive && !h.raft && !aloft(h) ? p.ends.findIndex((q) => (h.x - q.x) * (h.x - q.x) + (h.y - q.y) * (h.y - q.y) < c.reach * c.reach) : -1;
    if (on < 0) {
      e.gate = 0;
      continue;
    }
    // Acabou de sair por aqui: só volta depois de pisar fora.
    if (e.gate < 0 || ++e.gate < ticks(c.sec)) continue;
    const from = p.ends[on];
    const to = p.ends[1 - on];
    for (const u of m.units) {
      if (!u.alive || u.owner !== e.id || u.raft) continue;
      const dx = u.x - h.x;
      const dy = u.y - h.y;
      if (u !== h && u.rider !== h.id && dx * dx + dy * dy > c.band * c.band) continue;
      const near = u !== h && u.rider !== h.id && m.paths.clear(to.x, to.y, to.x + dx * 0.5, to.y + dy * 0.5);
      if (u !== h) place(u, to.x + (near ? dx * 0.5 : 0), to.y + (near ? dy * 0.5 : 0));
    }
    place(h, to.x, to.y);
    e.gate = -1;
    e.stats.portals++;
    m.events.push({ type: 'gate', empire: e.id, x: from.x, y: from.y, toX: to.x, toY: to.y });
  }
}

function place(u: { x: number; y: number; px: number; py: number; path: number[] | null; repathAt: number; target: number; targetSite: number }, x: number, y: number): void {
  u.x = u.px = x;
  u.y = u.py = y;
  u.path = null;
  u.repathAt = 0;
  u.target = u.targetSite = -1;
}

/** Dois pontos livres, longe um do outro. */
export function open(m: Match): boolean {
  const c = m.cfg.portal;
  const rng = new Rng(m.setup.seed * 67 + m.tick);
  const { w } = m.map;
  const spot = () => {
    const cell = freeSpot(m, rng);
    return cell < 0 ? null : { x: (cell % w) + 0.5, y: Math.floor(cell / w) + 0.5 };
  };
  const far = m.map.main.w * c.far;
  for (let k = 0; k < 24; k++) {
    const a = spot();
    const b = spot();
    if (!a || !b || (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < far * far) continue;
    m.portals = { at: m.tick, until: m.tick + ticks(c.staySec), ends: [a, b] };
    m.events.push({ type: 'portals', open: true, ax: a.x, ay: a.y, bx: b.x, by: b.y });
    return true;
  }
  m.portalAt = m.tick + ticks(20);
  return false;
}

// ------------------------------------------------------------ Tatu de Ouro

const AROUND = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]] as const;

export function stepTatu(m: Match): void {
  const c = m.cfg.tatu;
  if (!c.on || m.setup.tatu === false) return;
  const t = m.tatu;
  if (!t) {
    if (m.tick >= m.tatuAt && !m.wave) dig(m);
    return;
  }
  t.px = t.x;
  t.py = t.y;
  if (m.tick >= t.until || m.wave) return gone(m, t, NEUTRAL, 0);
  let foe: { x: number; y: number } | null = null;
  let best = c.sight * c.sight;
  for (let i = 0; i < m.empires.length; i++) {
    const e = inTurn(m, i);
    const h = heroOf(m, e.id);
    if (!e.alive || !h.alive || h.raft || aloft(h)) continue;
    const d = (h.x - t.x) * (h.x - t.x) + (h.y - t.y) * (h.y - t.y);
    if (d < c.reach * c.reach) {
      e.coin += c.coin;
      e.food += c.food;
      e.stats.coins += c.coin;
      e.stats.tatus++;
      return gone(m, t, e.id, c.coin);
    }
    if (d < best) {
      best = d;
      foe = h;
    }
  }
  if (foe && m.tick >= t.tiredUntil && m.tick >= t.runUntil) {
    // Descansou e ainda tem gente perto: corre de novo.
    t.runUntil = m.tick + ticks(c.runSec);
    t.tiredUntil = t.runUntil + ticks(c.tiredSec);
  }
  const running = m.tick < t.runUntil;
  const v = running ? c.speed : m.tick < t.tiredUntil ? c.tired : c.calm;
  if (foe && m.tick % 6 === 0) steer(m, t, foe);
  else if (!foe && m.tick % 45 === 0) {
    const [x, y] = AROUND[(m.tick / 45 + (m.setup.seed & 7)) % 8];
    t.vx = x;
    t.vy = y;
  }
  walk(m, t, t.vx * v, t.vy * v);
}

/** O lado que mais afasta de quem o persegue, entre os que têm chão pela frente. */
function steer(m: Match, t: Tatu, foe: { x: number; y: number }): void {
  let best = -Infinity;
  for (const [x, y] of AROUND) {
    let room = 0;
    while (room < 4 && clear(m, t.x + x * (room + 1), t.y + y * (room + 1))) room++;
    const fx = t.x + x * room - foe.x;
    const fy = t.y + y * room - foe.y;
    const v = Math.sqrt(fx * fx + fy * fy) + room * 0.8 + (x * t.vx + y * t.vy) * 0.6;
    if (v <= best) continue;
    best = v;
    t.vx = x;
    t.vy = y;
  }
}

function clear(m: Match, x: number, y: number): boolean {
  if (!m.paths.walkable(x, y)) return false;
  const cell = Math.floor(y) * m.map.w + Math.floor(x);
  return m.paths.landAt(x, y) > 0 && m.nodeAt[cell] < 0 && m.paths.building[cell] === 0;
}

function walk(m: Match, t: Tatu, vx: number, vy: number): void {
  if (vx > 0.3) t.face = 1;
  else if (vx < -0.3) t.face = -1;
  const x = t.x + vx / TICK_RATE;
  const y = t.y + vy / TICK_RATE;
  if (clear(m, x, y)) {
    t.x = x;
    t.y = y;
  } else if (clear(m, x, t.y)) t.x = x;
  else if (clear(m, t.x, y)) t.y = y;
  else {
    // Encurralado num canto: fica à mercê de quem vem.
    t.vx = -t.vx;
    t.vy = -t.vy;
  }
}

function gone(m: Match, t: Tatu, empire: number, coin: number): void {
  m.tatu = null;
  m.tatuAt = m.tick + firstTime(m.cfg.tatu.againSec, m.setup.seed * 71 + m.tick);
  m.events.push({ type: 'tatuGone', empire, x: t.x, y: t.y, coin });
}

export function dig(m: Match, at?: { x: number; y: number }): void {
  const cell = at ? 0 : freeSpot(m, new Rng(m.setup.seed * 73 + m.tick));
  if (cell < 0) {
    m.tatuAt = m.tick + ticks(15);
    return;
  }
  const x = at ? at.x : (cell % m.map.w) + 0.5;
  const y = at ? at.y : Math.floor(cell / m.map.w) + 0.5;
  m.tatu = { x, y, px: x, py: y, vx: 1, vy: 0, face: 1, until: m.tick + ticks(m.cfg.tatu.staySec), runUntil: 0, tiredUntil: 0 };
  m.events.push({ type: 'tatu', x, y });
}
