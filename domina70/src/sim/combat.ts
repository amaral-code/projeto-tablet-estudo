import { CIVS } from '../config/civs';
import { TICK_RATE } from '../config/balance';
import type { SpatialGrid } from './grid';
import { eliminate } from './match';
import { razeSite } from './territory';
import { ticks } from './units';
import { NEUTRAL, type Match, type ResourceNode, type Site, type Unit } from './types';

export function gatherHit(m: Match, u: Unit, node: ResourceNode): void {
  if (node.left <= 0) return;
  const e = m.empires[u.owner];
  const per = node.kind === 'stone' ? CIVS[e.civ].stonePerHit : 1;
  const amount = Math.min(node.left, per);
  node.left -= amount;
  e[node.kind] += amount;
  e.stats.gathered[node.kind] += amount;
  if (node.left <= 0) {
    node.regrowAt = m.tick + ticks(m.cfg.nodes.regrowSec);
    m.nodeAt[node.cy * m.map.w + node.cx] = -1;
  }
  m.events.push({
    type: 'gather',
    empire: u.owner,
    unit: u.id,
    node: node.id,
    kind: node.kind,
    amount,
    depleted: node.left <= 0,
  });
}

export function regrow(m: Match): void {
  if (m.tick % 10 !== 0) return;
  for (const n of m.nodes) {
    if (n.left > 0 || m.tick < n.regrowAt) continue;
    // Não brota embaixo de ninguém.
    if (m.units.some((u) => u.alive && (u.x - n.x) * (u.x - n.x) + (u.y - n.y) * (u.y - n.y) < 1)) continue;
    n.left = n.max;
    m.nodeAt[n.cy * m.map.w + n.cx] = n.id;
    m.events.push({ type: 'regrow', node: n.id });
  }
}

export function attackUnit(m: Match, by: Unit, target: Unit, damage: number): void {
  if (!target.alive) return;
  if (target.owner === NEUTRAL) {
    if (target.mood === 'weak') return;
    target.hp -= damage;
    target.lastHurt = m.tick;
    m.events.push({ type: 'hit', unit: target.id, by: by.id, x: by.x, y: by.y, damage });
    if (target.hp <= target.maxHp * m.cfg.wolf.weakAt) surrender(m, target, by);
    else {
      target.mood = 'angry';
      target.foe = by.id;
      target.moodUntil = m.tick + ticks(m.cfg.wolf.angrySec);
    }
    return;
  }
  hurt(m, target, by.owner, damage, by.id, by.x, by.y);
}

function hurt(m: Match, target: Unit, byEmpire: number, damage: number, byUnit: number, x: number, y: number): void {
  target.hp -= damage;
  target.lastHurt = m.tick;
  m.events.push({ type: 'hit', unit: target.id, by: byUnit, x, y, damage });
  if (target.hp <= 0) knockOut(m, target, byEmpire);
}

export function knockOut(m: Match, u: Unit, by: number): void {
  u.alive = false;
  u.hp = 0;
  u.path = null;
  u.target = -1;
  u.targetSite = -1;
  const e = m.empires[u.owner];
  let returns = false;
  if (u.kind === 'hero') {
    u.reviveAt = m.tick + ticks(m.cfg.hero.respawnSec);
    e.stats.heroDeaths++;
    returns = true;
  } else if (u.kind === 'wolf') {
    u.reviveAt = m.tick + ticks(m.cfg.wolf.reviveSec);
    returns = true;
  } else {
    e.soldiers--;
  }
  m.events.push({ type: 'down', unit: u.id, kind: u.kind, empire: u.owner, by, x: u.x, y: u.y, returns });
}

/** O lobo se rende. Os dois terrenos de escolha surgem de lado, à mesma distância do herói. */
function surrender(m: Match, wolf: Unit, by: Unit): void {
  const c = m.cfg.wolf;
  wolf.hp = Math.max(1, wolf.hp);
  wolf.mood = 'weak';
  wolf.moodUntil = m.tick + ticks(c.weakSec);
  wolf.captor = by.owner;
  wolf.hunt = 0;
  wolf.tame = 0;
  let dx = wolf.x - by.x;
  let dy = wolf.y - by.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.01) {
    dx = 0;
    dy = -1;
  } else {
    dx /= d;
    dy /= d;
  }
  // Perpendicular à linha herói-lobo; caçar fica à esquerda sempre que houver esquerda.
  let sx = -dy;
  let sy = dx;
  if (sx > 0.05 || (Math.abs(sx) <= 0.05 && sy < 0)) {
    sx = -sx;
    sy = -sy;
  }
  const tries = [
    [sx, sy],
    [sx * 0.8 + dx * 0.6, sy * 0.8 + dy * 0.6],
    [-1, 0],
    [0, 1],
  ];
  const o = c.choiceOffset;
  for (const [x, y] of tries) {
    // Espelha o segundo terreno em relação à linha herói-lobo.
    const along = x * dx + y * dy;
    const mx = -(x - along * dx) + along * dx;
    const my = -(y - along * dy) + along * dy;
    const ok = m.paths.walkable(wolf.x + x * o, wolf.y + y * o) && m.paths.walkable(wolf.x + mx * o, wolf.y + my * o);
    wolf.huntX = wolf.x + x * o;
    wolf.huntY = wolf.y + y * o;
    wolf.tameX = wolf.x + mx * o;
    wolf.tameY = wolf.y + my * o;
    if (ok) break;
  }
  m.events.push({ type: 'weak', unit: wolf.id, empire: by.owner });
}

export function attackSite(m: Match, by: Unit, site: Site, damage: number): void {
  damageSite(m, site, by.owner, damage);
}

export function damageSite(m: Match, site: Site, by: number, damage: number): void {
  if (site.owner === NEUTRAL || site.owner === by) return;
  site.hp -= damage;
  site.lastHit = m.tick;
  site.lastHitBy = by;
  m.events.push({ type: 'hitSite', site: site.id, by, damage });
  if (site.hp > 0) return;
  if (site.throne) {
    m.empires[by].stats.thronesTaken++;
    eliminate(m, site.owner, by, site);
  } else {
    const w = m.empires[by];
    w.stats.postsTaken++;
    w.wood += m.cfg.post.lootWood;
    m.events.push({ type: 'loot', empire: by, x: site.x, y: site.y, wood: m.cfg.post.lootWood });
    razeSite(m, site, by);
  }
}

/** Torres e tronos atiram no inimigo mais próximo e se consertam quando ninguém bate. */
export function stepSites(m: Match, grid: SpatialGrid): void {
  const calm = ticks(m.cfg.building.regenDelaySec);
  const income = ticks(m.cfg.post.incomeEverySec);
  for (const s of m.sites) {
    if (s.owner === NEUTRAL) continue;
    // Cada posto rende num momento diferente, para não pingar tudo junto.
    const beat = m.tick + s.id * 17;
    if (!s.throne && beat % income === 0) {
      const kind = (beat / income) % 2 === 0 ? 'wood' : 'food';
      m.empires[s.owner][kind]++;
      m.events.push({ type: 'income', empire: s.owner, site: s.id, kind });
    }
    if (s.hp < s.maxHp && m.tick - s.lastHit > calm) s.hp = Math.min(s.maxHp, s.hp + m.cfg.post.regenPerSec / TICK_RATE);
    if (s.level < 2 || m.tick < s.readyAt) continue;
    const c = s.throne ? m.cfg.throne : m.cfg.tower;
    let best: Unit | null = null;
    let bestD = Infinity;
    grid.forNear(s.x, s.y, c.range, (u, d2) => {
      if (u.owner === s.owner || u.owner === NEUTRAL || d2 >= bestD) return;
      best = u;
      bestD = d2;
    });
    const target = best as Unit | null;
    if (!target) {
      // Reavalia algumas vezes por segundo, não a cada passo.
      s.readyAt = m.tick + 4;
      continue;
    }
    s.readyAt = m.tick + ticks(c.attackEverySec);
    m.events.push({ type: 'shot', site: s.id, x: target.x, y: target.y });
    hurt(m, target, s.owner, c.damage, -1, s.x, s.y);
  }
}
