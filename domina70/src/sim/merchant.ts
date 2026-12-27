import { TICK_RATE } from '../config/balance';
import { inYard } from './base';
import { inside } from './disasters';
import { canGrow, grant } from './relics';
import { RESOURCES, WARES, type Empire, type Match, type Merchant, type ResourceKind, type Ware } from './types';
import { heroOf, ticks } from './units';

/** O mercador anda de parada em parada. Parado, abre três terrenos: relíquia, cura do bando e recurso por moeda. */
export interface ShopPad {
  ware: Ware;
  x: number;
  y: number;
  cost: number;
  sec: number;
  /** O recurso que a troca entrega. */
  kind: ResourceKind;
}

/** Preço de agora: cada compra encarece a próxima da mesma coisa, só para quem comprou. */
export function priceOf(m: Match, e: Empire, ware: Ware): number {
  const c = m.cfg.merchant;
  return Math.round(c[ware].coin * (1 + c.rise * e.bought[ware]));
}

/** O recurso que está mais em falta. */
function lacking(e: Empire): ResourceKind {
  return RESOURCES.reduce((a, b) => (e[b] < e[a] ? b : a));
}

/** O que este império pode comprar agora. */
export function shopPads(m: Match, empire: number): ShopPad[] {
  const e = m.empires[empire];
  const t = m.merchant;
  if (!t || t.until === 0 || !e.alive || m.wave) return [];
  const c = m.cfg.merchant;
  return WARES.filter((w) => w !== 'relic' || (canGrow(e) && m.setup.choices !== false)).map((ware) => {
    const [dx, dy] = c.pads[WARES.indexOf(ware)];
    return { ware, x: t.x + dx, y: t.y + dy, cost: priceOf(m, e, ware), sec: c[ware].sec, kind: lacking(e) };
  });
}

/** Pago até o fim: entrega. */
export function sell(m: Match, e: Empire, pad: ShopPad): void {
  const c = m.cfg.merchant;
  e.bought[pad.ware]++;
  delete e.works[`shop-${pad.ware}`];
  let amount = 0;
  if (pad.ware === 'relic') grant(m, e.id);
  else if (pad.ware === 'trade') {
    amount = c.trade.amount;
    e[pad.kind] += amount;
  } else {
    const h = heroOf(m, e.id);
    for (const u of m.units) {
      if (!u.alive || u.owner !== e.id) continue;
      if ((u.x - h.x) * (u.x - h.x) + (u.y - h.y) * (u.y - h.y) <= c.heal.radius * c.heal.radius) u.hp = u.maxHp;
    }
  }
  m.events.push({ type: 'trade', empire: e.id, ware: pad.ware, x: pad.x, y: pad.y, kind: pad.kind, amount });
}

export function stepMerchant(m: Match): void {
  const c = m.cfg.merchant;
  if (m.wave || m.setup.merchant === false) return;
  if (!m.merchant) {
    if (m.tick !== ticks(c.firstSec)) return;
    const from = findStop(m, null);
    if (from < 0) return;
    const x = (from % m.map.w) + 0.5;
    const y = Math.floor(from / m.map.w) + 0.5;
    m.merchant = { x, y, px: x, py: y, vx: 0, vy: 0, face: 1, path: [], at: 0, until: m.tick + ticks(c.staySec) };
    m.events.push({ type: 'merchant', x, y, open: true });
    return;
  }
  const t = m.merchant;
  t.px = t.x;
  t.py = t.y;
  if (t.until > 0) {
    t.vx = t.vy = 0;
    // Aviso de desastre em cima da barraca: arruma tudo e vai embora.
    const flee = m.disaster !== null && m.disaster.kind !== 'nevasca' && inside(m, m.disaster, t.x, t.y);
    if (m.tick < t.until && !flee) return;
    // Ninguém perde a compra no meio: com alguém em cima do terreno, ele espera.
    if (!flee && busy(m, t)) return;
    const to = findStop(m, t);
    const path = to < 0 ? null : m.paths.find(t.x, t.y, (to % m.map.w) + 0.5, Math.floor(to / m.map.w) + 0.5);
    if (!path || path.length === 0) {
      t.until = m.tick + ticks(c.staySec);
      return;
    }
    t.until = 0;
    t.path = path;
    t.at = 0;
    m.events.push({ type: 'merchant', x: t.x, y: t.y, open: false });
    return;
  }
  walk(m, t);
}

function walk(m: Match, t: Merchant): void {
  const { w } = m.map;
  let cell = t.path[t.at];
  // Ergueram muralha no caminho: para onde está, se couber, ou dá a volta.
  // Pela enchente ele passa boiando.
  if (cell !== undefined && m.paths.blocked[cell] && m.tide[cell] !== 1) {
    const last = t.path[t.path.length - 1];
    const again = m.paths.blocked[last] ? null : m.paths.find(t.x, t.y, (last % w) + 0.5, Math.floor(last / w) + 0.5);
    if (again && again.length > 0) {
      t.path = again;
      t.at = 0;
      cell = again[0];
    } else cell = -1;
  }
  if (cell === undefined || cell < 0) {
    t.vx = t.vy = 0;
    t.until = m.tick + ticks(m.cfg.merchant.staySec);
    m.events.push({ type: 'merchant', x: t.x, y: t.y, open: true });
    return;
  }
  const dx = (cell % w) + 0.5 - t.x;
  const dy = Math.floor(cell / w) + 0.5 - t.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const go = m.cfg.merchant.speed / TICK_RATE;
  if (d <= go) {
    t.x += dx;
    t.y += dy;
    t.at++;
    return;
  }
  t.vx = (dx / d) * m.cfg.merchant.speed;
  t.vy = (dy / d) * m.cfg.merchant.speed;
  if (t.vx > 0.3) t.face = 1;
  else if (t.vx < -0.3) t.face = -1;
  t.x += (dx / d) * go;
  t.y += (dy / d) * go;
}

function busy(m: Match, t: Merchant): boolean {
  if (m.tick > t.until + ticks(6)) return false;
  return m.empires.some((e) => {
    if (!e.alive || e.offer) return false;
    const h = heroOf(m, e.id);
    return h.alive && shopPads(m, e.id).some((p) => e.coin > 0 && (h.x - p.x) * (h.x - p.x) + (h.y - p.y) * (h.y - p.y) < 1);
  });
}

/** Um lugar livre do mapa: o primeiro é perto do meio, justo para todos; os outros, a uma distância razoável de onde ele está. */
function findStop(m: Match, from: Merchant | null, clear = m.cfg.merchant.clear): number {
  const { w, h } = m.map;
  const [near, far] = m.cfg.merchant.hop;
  const spots: number[] = [];
  /** Lugares sem árvore nem pedra tampando a barraca: têm preferência. */
  const clean: number[] = [];
  let best = -1;
  let bestD = Infinity;
  for (let y = 3; y < h - 4; y++) {
    for (let x = 3; x < w - 4; x++) {
      // Ele anda a pé: fica no continente.
      if (m.map.land[y * w + x] !== 1 || !open(m, x, y, clear) || (m.disaster && inside(m, m.disaster, x + 0.5, y + 0.5))) continue;
      const dx = x - (from ? from.x : w / 2);
      const dy = y - (from ? from.y : h / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (from && d < near) continue;
      const c = y * w + x;
      if (from && d <= far) {
        spots.push(c);
        if (airy(m, x, y)) clean.push(c);
      }
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
  }
  // Mapa apertado, sem nenhum lugar folgado: melhor um canto justo do que uma partida sem mercador.
  if (best < 0 && clear > m.cfg.merchant.clearTight) return findStop(m, from, m.cfg.merchant.clearTight);
  const list = clean.length > 0 ? clean : spots;
  return list.length > 0 ? list[m.rng.int(list.length)] : best;
}

function airy(m: Match, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (m.nodeAt[(y + dy) * m.map.w + x + dx] >= 0) return false;
  return true;
}

/** Cabem ele e os três terrenos, sem encostar em posto, base ou obra. */
function open(m: Match, x: number, y: number, c: number): boolean {
  const { w } = m.map;
  for (let dy = -1; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) if (m.paths.blocked[(y + dy) * w + x + dx]) return false;
  }
  if (m.map.thrones.some((t) => inYard(m.cfg.wall, m.sites[t], x, y, 2))) return false;
  for (const [ox, oy] of [[0, 0], ...m.cfg.merchant.pads]) {
    const px = x + 0.5 + ox;
    const py = y + 0.5 + oy;
    if (m.nodeAt[Math.floor(py) * w + Math.floor(px)] >= 0) return false;
    for (const s of m.sites) {
      if (s.kind === 'corner') continue;
      if (Math.abs(px - s.x) < c && Math.abs(py - s.y) < c) return false;
      if ((px - s.x) * (px - s.x) + (py - s.y - m.cfg.pad.offset) * (py - s.y - m.cfg.pad.offset) < c * c) return false;
      if (s.side && (px - s.side.x) * (px - s.side.x) + (py - s.side.y) * (py - s.side.y) < c * c) return false;
    }
  }
  return true;
}
