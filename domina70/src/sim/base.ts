import { allied } from './team';
import { grant } from './relics';
import { recountPosts } from './territory';
import { NEUTRAL, type Empire, type Good, type Match, type Site, type Unit, type Wall } from './types';

/**
 * A base: casa com níveis, muralha em volta e duas portas sempre abertas, uma embaixo e outra em cima.
 * Tudo em células relativas à casa. As medidas moram em `BALANCE.wall`.
 */
export interface BasePad {
  kind: 'house' | 'door' | 'wall';
  /** 0 esquerda, 1 meio, 2 direita; -1 quando não se aplica. */
  door: number;
  x: number;
  y: number;
  good: 'coin' | 'stone';
  cost: number;
  /** De 0 a 1. */
  progress: number;
}

export function houseOf(m: Match, empire: number): Site {
  return m.sites[m.empires[empire].throneSite];
}

/** O vão de cima desta muralha está aberto? Partida guardada de antes da segunda porta tem parede ali. */
export function backOpen(m: Match, empire: number): boolean {
  const c = m.cfg.wall;
  const s = houseOf(m, empire);
  return c.backHalf >= 0 && m.empires[empire].wall > 0 && m.wallAt[(s.cy - c.up) * m.map.w + s.cx] < 0;
}

/** Células do contorno da muralha, em volta de (cx, cy). */
export function ring(cfg: Match['cfg']['wall'], cx: number, cy: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let dy = -cfg.up; dy <= cfg.down; dy++) {
    for (let dx = -cfg.side; dx <= cfg.side; dx++) {
      if (dx === -cfg.side || dx === cfg.side || dy === -cfg.up || dy === cfg.down) out.push({ x: cx + dx, y: cy + dy });
    }
  }
  return out;
}

export function inYard(cfg: Match['cfg']['wall'], house: { cx: number; cy: number }, x: number, y: number, pad = 0): boolean {
  const dx = x - house.cx;
  const dy = y - house.cy;
  return dx >= -cfg.side - pad && dx <= cfg.side + pad && dy >= -cfg.up - pad && dy <= cfg.down + pad;
}

/** O que a base oferece agora: subir a casa, escolher a porta da muralha, reforçar ou consertar. */
export function basePads(m: Match, empire: number): BasePad[] {
  const e = m.empires[empire];
  const c = m.cfg;
  const s = houseOf(m, empire);
  const pads: BasePad[] = [];
  if (!e.alive || !s.throne) return pads;
  if (e.house < c.throne.hp.length) {
    pads.push({ kind: 'house', door: -1, x: s.x - c.wall.padSide, y: s.y + 0.3, good: 'coin', cost: c.throne.costCoin[e.house - 1], progress: e.work.house });
  }
  if (e.wall === 0) {
    for (let d = 0; d < 3; d++) {
      pads.push({ kind: 'door', door: d, x: s.x + c.wall.doors[d], y: s.y + c.wall.down, good: 'coin', cost: c.wall.costCoin, progress: e.work.doors[d] });
    }
  } else {
    const gone = missing(m, empire);
    if (e.wall < c.wall.hp.length || gone > 0) {
      // Reforço e conserto saem em pedra.
      const cost = e.wall < c.wall.hp.length ? c.wall.costStone[e.wall - 1] : gone * 2;
      pads.push({ kind: 'wall', door: -1, x: s.x + c.wall.padSide, y: s.y + 0.3, good: 'stone', cost, progress: e.work.wall });
    }
  }
  return pads;
}

/** O que falta pagar de uma obra. */
export function leftOf(cost: number, progress: number): number {
  return Math.max(0, cost - Math.floor(progress * cost + 1e-6));
}
/**
 * Dentro da base só vale, e só aparece, o terreno que dá para pagar agora ou que já foi começado.
 * Assim ninguém gasta sem querer, nem anda no meio de placas que não servem para nada.
 */
export function payable(e: Empire, good: Good, cost: number, progress: number): boolean {
  return progress > 0 || e[good] >= leftOf(cost, progress);
}

function missing(m: Match, empire: number): number {
  const c = m.cfg.wall;
  let have = 0;
  for (const w of m.walls) if (w.empire === empire) have++;
  // Volta inteira, menos os vãos das portas e o que ainda está de pé.
  return (c.side * 2 + 1) * 2 + (c.up + c.down - 1) * 2 - (c.doorHalf * 2 + 1) - (c.backHalf * 2 + 1) - have;
}

/**
 * Põe quem ficou dentro de uma obra na célula livre mais perto. `house` e `inside`: na muralha, de que lado dela tem de sair.
 * `from`: a construção de que é preciso tomar distância. Devolve se achou lugar.
 */
export function stepAside(m: Match, u: Unit, house: Site | null, inside: boolean, from?: { x: number; y: number; r: number }): boolean {
  let best = Infinity;
  let bx = u.x;
  let by = u.y;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const x = Math.floor(u.x) + dx;
      const y = Math.floor(u.y) + dy;
      if (!m.paths.walkable(x + 0.5, y + 0.5) || (house && inYard(m.cfg.wall, house, x, y) !== inside)) continue;
      if (from && (x + 0.5 - from.x) * (x + 0.5 - from.x) + (y + 0.5 - from.y) * (y + 0.5 - from.y) < from.r * from.r) continue;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        bx = x + 0.5;
        by = y + 0.5;
      }
    }
  }
  if (best === Infinity) return false;
  u.x = u.px = bx;
  u.y = u.py = by;
  return true;
}

/** Ergue, reforça ou conserta a muralha inteira. */
export function raiseWall(m: Match, empire: number, level: number, door: number): void {
  const e = m.empires[empire];
  const c = m.cfg.wall;
  const s = houseOf(m, empire);
  e.wall = level;
  e.door = door;
  const max = c.hp[level - 1];
  for (const p of ring(c, s.cx, s.cy)) {
    const open = (p.y === s.cy + c.down && Math.abs(p.x - s.cx - c.doors[door]) <= c.doorHalf) || (p.y === s.cy - c.up && Math.abs(p.x - s.cx) <= c.backHalf);
    if (open) continue;
    const cell = p.y * m.map.w + p.x;
    const old = m.wallAt[cell];
    if (old >= 0) {
      const w = m.walls.find((k) => k.id === old)!;
      w.hp = w.maxHp = max;
      continue;
    }
    const w: Wall = { id: m.nextUnitId++, empire, cell, x: p.x + 0.5, y: p.y + 0.5, hp: max, maxHp: max, lastHit: -10000 };
    m.walls.push(w);
    m.wallAt[cell] = w.id;
    m.paths.blocked[cell] = 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) m.nearBlocked[cell + dy * m.map.w + dx] = 1;
  }
  // Quem estava em cima da obra sai para o lado: dono para dentro, visita para fora.
  for (const u of m.units) {
    if (!u.alive || !m.paths.blocked[Math.floor(u.y) * m.map.w + Math.floor(u.x)]) continue;
    stepAside(m, u, s, allied(m, u.owner, empire));
  }
  m.events.push({ type: 'wall', empire, level, door, x: s.x, y: s.y });
}

function openCell(m: Match, w: Wall): void {
  m.wallAt[w.cell] = -1;
  m.paths.blocked[w.cell] = 0;
}

export function hitWall(m: Match, w: Wall, by: number, damage: number, hero = false): void {
  w.hp -= damage;
  w.lastHit = m.tick;
  m.events.push({ type: 'hitWall', wall: w.id, by, damage, hero });
  if (w.hp > 0) return;
  openCell(m, w);
  m.walls = m.walls.filter((k) => k !== w);
  m.events.push({ type: 'wallDown', empire: w.empire, by, x: w.x, y: w.y });
}

/** A base caiu: muralha e torres de canto somem com ela. */
export function dropBase(m: Match, empire: number): void {
  for (const w of m.walls) if (w.empire === empire) openCell(m, w);
  m.walls = m.walls.filter((w) => w.empire !== empire);
  m.empires[empire].wall = 0;
  const house = m.empires[empire].throneSite;
  for (const s of m.sites) {
    if (s.kind !== 'corner' || s.base !== house) continue;
    s.owner = NEUTRAL;
    s.level = 0;
    s.hp = 0;
  }
}

/** Muralha inimiga ao alcance do golpe do herói. */
export function wallInReach(m: Match, x: number, y: number, empire: number, reach: number): Wall | null {
  if (m.walls.length === 0) return null;
  let best: Wall | null = null;
  let bestD = (reach + 0.45) * (reach + 0.45);
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let yy = Math.max(0, cy - 2); yy <= Math.min(m.map.h - 1, cy + 2); yy++) {
    for (let xx = Math.max(0, cx - 2); xx <= Math.min(m.map.w - 1, cx + 2); xx++) {
      const id = m.wallAt[yy * m.map.w + xx];
      if (id < 0) continue;
      const d = (xx + 0.5 - x) * (xx + 0.5 - x) + (yy + 0.5 - y) * (yy + 0.5 - y);
      if (d >= bestD) continue;
      const w = m.walls.find((k) => k.id === id)!;
      if (allied(m, w.empire, empire)) continue;
      bestD = d;
      best = w;
    }
  }
  return best;
}

/** Sobe a casa de nível: mais vida, mais dano, mais soldados e mais moedas. */
export function raiseHouse(m: Match, empire: number): void {
  const e = m.empires[empire];
  const s = houseOf(m, empire);
  e.house++;
  const max = m.cfg.throne.hp[e.house - 1];
  s.hp += max - s.maxHp;
  s.maxHp = max;
  recountPosts(m);
  m.events.push({ type: 'house', empire, level: e.house, x: s.x, y: s.y });
  grant(m, empire);
}

