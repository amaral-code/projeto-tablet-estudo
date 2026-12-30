import type { Balance } from '../config/balance';
import { BIOMES } from '../config/biomes';
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../config/species';
import { inYard } from './base';
import { drawRare, takeRare } from './items';
import { freeSpot } from './orbs';
import { Rng } from './rng';
import { aloft } from './fly';
import { inTurn } from './turn';
import { NEUTRAL, RESOURCES, type Match, type Unit } from './types';
import { heroOf, spawnUnit, ticks } from './units';

/**
 * Tesouro guardado: um baú que aparece no meio do mapa com uma guarda de bichos em volta. A guarda ataca quem chega
 * perto, seja pessoa ou rival. Com ela vencida (rendida, domada ou caçada), o baú é do primeiro herói que encostar.
 */
export function stepHoard(m: Match): void {
  const c = m.cfg.hoard;
  if (!c.on || m.setup.hoard === false || m.wave) return;
  const k = m.hoard;
  if (!k) {
    if (m.tick < m.hoardAt) return;
    // Um acontecimento grande de cada vez.
    if (m.boss || m.disaster) m.hoardAt = m.tick + ticks(12);
    else bury(m);
    return;
  }
  if (m.tick % 5 !== 0) return;
  const left = guards(m);
  if (m.tick >= k.until && left.length > 0 && left.every((u) => u.mood === 'calm')) {
    // Ninguém veio: o baú afunda e a guarda vai embora com ele.
    for (const u of left) u.alive = false;
    m.events.push({ type: 'hoardGone', x: k.x, y: k.y });
    close(m);
    return;
  }
  if (left.length > 0) {
    watch(m, left);
    return;
  }
  if (!k.free) {
    k.free = true;
    m.events.push({ type: 'hoardFree', x: k.x, y: k.y });
  }
  for (let i = 0; i < m.empires.length; i++) {
    const e = inTurn(m, i);
    const h = heroOf(m, e.id);
    if (!e.alive || !h.alive || h.raft || aloft(h) || (h.x - k.x) * (h.x - k.x) + (h.y - k.y) * (h.y - k.y) > c.reach * c.reach) continue;
    e.coin += c.coin;
    e.stats.coins += c.coin;
    for (const g of RESOURCES) e[g] += c.goods;
    m.events.push({ type: 'hoardOpen', empire: e.id, x: k.x, y: k.y, coin: c.coin, goods: c.goods });
    takeRare(m, e, { id: -1, kind: 'rare', item: drawRare(m), x: k.x, y: k.y, at: m.tick });
    close(m);
    return;
  }
}

/** O sorteio da hora é à parte: não mexe no resto da partida. */
export function hoardTime(cfg: Balance, seed: number): number {
  const [a, b] = cfg.hoard.firstSec;
  return ticks(new Rng(seed * 23 + 77).range(a, b));
}

/** Quem ainda guarda o baú: de pé, sem dono e sem ter se rendido. */
export function guards(m: Match): Unit[] {
  const out: Unit[] = [];
  for (const id of m.hoard?.guards ?? []) {
    const u = m.byId.get(id);
    if (u?.alive && u.owner === NEUTRAL && u.mood !== 'weak') out.push(u);
  }
  return out;
}

function close(m: Match): void {
  m.hoard = null;
  const [a, b] = m.cfg.hoard.againSec;
  m.hoardAt = m.tick + ticks(m.rng.range(a, b));
}

function bury(m: Match): void {
  const c = m.cfg.hoard;
  const { w } = m.map;
  for (let k = 0; k < 40; k++) {
    const cell = freeSpot(m);
    if (cell < 0) break;
    const cx = cell % w;
    const cy = Math.floor(cell / w);
    // No continente, longe das bases, para todos terem de sair de casa.
    if (m.map.land[cell] !== 1 || m.map.thrones.some((t) => inYard(m.cfg.wall, m.sites[t], cx, cy, c.clear))) continue;
    const x = cx + 0.5;
    const y = cy + 0.5;
    const ids: number[] = [];
    const kinds = guild(m, cell);
    for (let i = 0; i < kinds.length; i++) {
      const [dx, dy] = POSTS[i];
      const gx = x + dx * c.ring;
      const gy = y + dy * c.ring;
      const at = m.paths.walkable(gx, gy) && m.paths.clear(x, y, gx, gy) ? { x: gx, y: gy } : { x, y: y + 0.6 };
      ids.push(spawnUnit(m, 'beast', NEUTRAL, at.x, at.y, kinds[i]).id);
    }
    m.hoard = { x, y, at: m.tick, until: m.tick + ticks(c.staySec), guards: ids, free: false };
    m.events.push({ type: 'hoard', x, y });
    return;
  }
  m.hoardAt = m.tick + ticks(15);
}

/** Lugar de cada guarda em volta do baú. */
const POSTS = [[0, 1], [-0.9, -0.3], [0.9, -0.3], [0, -1]] as const;

/** Onde mora uma fera, ela é a chefe da guarda. No resto do mapa são quatro bichos da região. */
function guild(m: Match, cell: number): SpeciesId[] {
  const biome = BIOMES[m.map.biome[cell]];
  const small = SPECIES_IDS.find((s) => SPECIES[s].biome === biome && !SPECIES[s].onlyGiant && !SPECIES[s].fera) ?? 'lobo';
  const fera = SPECIES_IDS.find((s) => SPECIES[s].biome === biome && SPECIES[s].fera);
  return fera ? [fera, small, small] : [small, small, small, small];
}

/** Chegou perto do baú, a guarda inteira vai para cima. */
function watch(m: Match, left: readonly Unit[]): void {
  const k = m.hoard!;
  const c = m.cfg.hoard;
  let foe: Unit | null = null;
  let best = c.watch * c.watch;
  for (const o of m.units) {
    if (!o.alive || o.owner === NEUTRAL || o.rider >= 0) continue;
    const d = (o.x - k.x) * (o.x - k.x) + (o.y - k.y) * (o.y - k.y);
    if (d < best) {
      best = d;
      foe = o;
    }
  }
  if (!foe) return;
  for (const u of left) {
    if (u.mood !== 'calm') continue;
    u.mood = 'angry';
    u.foe = foe.id;
    u.moodUntil = m.tick + ticks(m.cfg.beast.angrySec);
  }
}
