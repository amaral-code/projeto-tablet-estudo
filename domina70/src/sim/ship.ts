import { TICK_RATE } from '../config/balance';
import { sweepAway } from './disasters';
import { aloft } from './fly';
import { fallTower, hurt } from './combat';
import { Rng } from './rng';
import { allied } from './team';
import { inTurn } from './turn';
import { NEUTRAL, RESOURCES, type Match, type Ship, type Site } from './types';
import { heroOf, ticks } from './units';
import { SEA } from './water';

/**
 * Navio pirata. Dá uma volta pelo mar, para em algumas praias e atira onde marcou no chão. Ninguém o afunda: quem fica perto,
 * na praia, na jangada ou voando, sobe nele. O primeiro a subir leva o tesouro, e por um tempo os canhões só miram nos rivais dele.
 */
const SEC = 1 / TICK_RATE;

export function stepShip(m: Match): void {
  const c = m.cfg.ship;
  if (!c.on || m.setup.ship === false) return;
  const s = m.ship;
  if (!s) {
    if (m.tick < m.shipAt || m.wave) return;
    // Um susto de cada vez.
    if (m.boss || m.disaster) m.shipAt = m.tick + ticks(12);
    else sail(m);
    return;
  }
  s.px = s.x;
  s.py = s.y;
  if (m.wave) return leave(m, s);
  if (s.owner !== NEUTRAL && (m.tick >= s.ownUntil || !m.empires[s.owner].alive)) return leave(m, s);
  board(m, s);
  fire(m, s);
  if (m.tick < s.restUntil) return;
  cruise(m, s);
}

/** Navega para a próxima célula da volta; na parada, joga a âncora. */
function cruise(m: Match, s: Ship): void {
  const c = m.cfg.ship;
  if (s.at >= s.path.length) {
    // Fim da volta. Com dono, fica ali até o tempo dele acabar.
    if (s.owner === NEUTRAL) leave(m, s);
    return;
  }
  const { w } = m.map;
  // Mira algumas células à frente: faz curva aberta, sem zigue-zague.
  const to = s.path[Math.min(s.path.length - 1, s.at + 2)];
  const dx = (to % w) + 0.5 - s.x;
  const dy = Math.floor(to / w) + 0.5 - s.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > 0.01) {
    const v = Math.min(c.speed * SEC, d);
    s.x += (dx / d) * v;
    s.y += (dy / d) * v;
    if (Math.abs(dx) > 0.4) s.face = dx > 0 ? 1 : -1;
  }
  const here = s.path[s.at];
  const hx = (here % w) + 0.5 - s.x;
  const hy = Math.floor(here / w) + 0.5 - s.y;
  if (hx * hx + hy * hy > 5 && s.at < s.path.length - 1) return;
  if (s.at === s.path.length - 1 && d > 0.2) return;
  if (s.stops.includes(s.at)) s.restUntil = m.tick + ticks(c.stopSec);
  s.at++;
}

function board(m: Match, s: Ship): void {
  const c = m.cfg.ship;
  for (let i = 0; i < m.empires.length; i++) {
    const e = inTurn(m, i);
    const h = heroOf(m, e.id);
    const near = e.alive && h.alive && !(s.owner !== NEUTRAL && allied(m, s.owner, e.id)) && (h.x - s.x) * (h.x - s.x) + (h.y - s.y) * (h.y - s.y) < c.boardReach * c.boardReach;
    s.board[e.id] = near ? s.board[e.id] + 1 / ticks(c.boardSec) : Math.max(0, s.board[e.id] - 0.5 * SEC);
    if (s.board[e.id] < 1) continue;
    s.board.fill(0);
    const rich = s.owner === NEUTRAL;
    const coin = rich ? c.coin : 0;
    const goods = rich ? c.goods : 0;
    e.coin += coin;
    e.stats.coins += coin;
    for (const g of RESOURCES) e[g] += goods;
    e.stats.ships++;
    s.owner = e.id;
    s.ownUntil = m.tick + ticks(c.ownSec);
    s.mark = null;
    m.events.push({ type: 'shipTaken', empire: e.id, x: s.x, y: s.y, coin, goods });
    return;
  }
}

function fire(m: Match, s: Ship): void {
  const c = m.cfg.ship.cannon;
  if (s.mark) {
    if (m.tick < s.mark.at) return;
    const { spots } = s.mark;
    s.mark = null;
    for (const p of spots) land(m, s, p.x, p.y);
    return;
  }
  if (m.tick < s.nextAt) return;
  s.nextAt = m.tick + ticks(c.everySec);
  // Sem dono, só atira ancorado: em viagem ele passa em paz.
  if (s.owner === NEUTRAL && m.tick >= s.restUntil) return;
  const spots: { x: number; y: number }[] = [];
  for (const p of targets(m, s)) {
    if (spots.length >= c.shots) break;
    if (spots.every((k) => (k.x - p.x) * (k.x - p.x) + (k.y - p.y) * (k.y - p.y) > 6)) spots.push(p);
  }
  if (spots.length === 0) return;
  s.mark = { from: m.tick, at: m.tick + ticks(c.aimSec), spots };
  m.events.push({ type: 'shipAim', x: s.x, y: s.y, owner: s.owner, spots, sec: c.aimSec });
}

/** Postos primeiro, depois gente. Casa principal fica de fora. */
function targets(m: Match, s: Ship): { x: number; y: number }[] {
  const { reach } = m.cfg.ship.cannon;
  const out: { x: number; y: number; d: number; id: number }[] = [];
  const add = (x: number, y: number, id: number, more: number) => {
    const d = (x - s.x) * (x - s.x) + (y - s.y) * (y - s.y);
    if (d <= reach * reach) out.push({ x, y, d: d + more, id });
  };
  for (const k of m.sites) if (!k.throne && k.level > 0 && enemy(m, s, k.owner)) add(k.x, k.y, k.id, 0);
  for (const u of m.units) if (u.alive && u.rider < 0 && !aloft(u) && enemy(m, s, u.owner)) add(u.x, u.y, 10000 + u.id, 60);
  return out.sort((a, b) => a.d - b.d || a.id - b.id);
}

const enemy = (m: Match, s: Ship, owner: number): boolean => owner !== NEUTRAL && !(s.owner !== NEUTRAL && allied(m, s.owner, owner));

function land(m: Match, s: Ship, x: number, y: number): void {
  const c = m.cfg.ship.cannon;
  m.events.push({ type: 'shipHit', x, y, radius: c.radius });
  for (const u of m.units.slice()) {
    if (!u.alive || u.rider >= 0 || aloft(u) || !enemy(m, s, u.owner)) continue;
    if ((u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) <= c.radius * c.radius) hurt(m, u, s.owner, c.damage, -1, x, y);
  }
  const r = c.radius + 0.5;
  for (const k of m.sites) {
    if (k.throne || k.level === 0 || !enemy(m, s, k.owner) || (k.x - x) * (k.x - x) + (k.y - y) * (k.y - y) > r * r) continue;
    crack(m, k, c.site);
  }
}

/** Posto vai embora com a madeira de volta para o dono; torre desce a posto. */
function crack(m: Match, k: Site, damage: number): void {
  k.hp -= damage;
  k.lastHit = m.tick;
  if (k.hp > 0) return;
  if (k.level === 2) fallTower(m, k, NEUTRAL);
  else sweepAway(m, null, k);
}

function leave(m: Match, s: Ship): void {
  m.ship = null;
  const [a, b] = m.cfg.ship.againSec;
  m.shipAt = m.tick + ticks(new Rng(m.setup.seed * 53 + m.tick).range(a, b));
  m.events.push({ type: 'shipGone', x: s.x, y: s.y });
}

/** Desenha a volta: sai do mar aberto e passa por praias seguidas, sempre com água em volta. */
export function sail(m: Match): boolean {
  const c = m.cfg.ship;
  const rng = new Rng(m.setup.seed * 47 + m.tick);
  const { main } = m.map;
  const cx = main.x + main.w / 2;
  const cy = main.y + main.h / 2;
  const rx = main.w / 2 + 2.5;
  const ry = main.h / 2 + 2.5;
  const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;
  const wet = waters(m);
  const from = rng.int(8);
  const turn = rng.chance(0.5) ? 1 : 7;
  const path: number[] = [];
  const stops: number[] = [];
  let last = -1;
  for (let k = 0; k <= c.stops; k++) {
    const [dx, dy] = ring[(from + turn * k) % 8];
    const to = snap(m, wet, cx + dx * rx, cy + dy * ry);
    if (to < 0) continue;
    if (last < 0) {
      last = to;
      continue;
    }
    const leg = route(m, wet, last, to);
    if (!leg || leg.length < 3) continue;
    path.push(...leg);
    stops.push(path.length - 1);
    last = to;
  }
  if (stops.length === 0) {
    m.shipAt = m.tick + ticks(30);
    return false;
  }
  const { w } = m.map;
  const x = (path[0] % w) + 0.5;
  const y = Math.floor(path[0] / w) + 0.5;
  m.ship = { x, y, px: x, py: y, face: 1, path, at: 0, stops, restUntil: 0, mark: null, nextAt: 0, board: m.empires.map(() => 0), owner: NEUTRAL, ownUntil: 0 };
  m.events.push({ type: 'ship', x, y });
  return true;
}

/** Mar com um palmo de água em volta: o casco não raspa na areia. */
function waters(m: Match): Uint8Array {
  const { w, h, water, land } = m.map;
  const ok = new Uint8Array(w * h);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (water[i] !== SEA || land[i] !== 0 || !m.paths.float[i]) continue;
      ok[i] = [i - 1, i + 1, i - w, i + w].every((n) => land[n] === 0 && m.paths.float[n]) ? 1 : 0;
    }
  }
  return ok;
}

function snap(m: Match, wet: Uint8Array, x: number, y: number): number {
  const { w, h } = m.map;
  let best = -1;
  let bestD = 14 * 14;
  for (let cy = 0; cy < h; cy++) {
    for (let cx = 0; cx < w; cx++) {
      if (!wet[cy * w + cx]) continue;
      const d = (cx + 0.5 - x) * (cx + 0.5 - x) + (cy + 0.5 - y) * (cy + 0.5 - y);
      if (d < bestD) {
        bestD = d;
        best = cy * w + cx;
      }
    }
  }
  return best;
}

/** Caminho só por água funda o bastante. Busca em largura: a volta tem poucas pernas e isto roda uma vez por navio. */
function route(m: Match, wet: Uint8Array, a: number, b: number): number[] | null {
  const { w } = m.map;
  const from = new Int32Array(wet.length).fill(-1);
  const line = [a];
  from[a] = a;
  for (let k = 0; k < line.length; k++) {
    const c = line[k];
    if (c === b) break;
    for (const n of [c - 1, c + 1, c - w, c + w, c - w - 1, c - w + 1, c + w - 1, c + w + 1]) {
      if (!wet[n] || from[n] >= 0) continue;
      from[n] = c;
      line.push(n);
    }
  }
  if (from[b] < 0) return null;
  const out: number[] = [];
  for (let c = b; c !== a; c = from[c]) out.push(c);
  return out.reverse();
}
