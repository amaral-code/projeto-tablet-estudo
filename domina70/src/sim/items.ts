import { RARE_IDS, type ItemId, type RareId, type StormCall } from '../config/items';
import { BIOMES } from '../config/biomes';
import { TICK_RATE } from '../config/balance';
import { giantOf, isBoss } from '../config/species';
import { surrender } from './combat';
import { start, stormy } from './disasters';
import { NEUTRAL, type Command, type Disaster, type Empire, type Match, type Orb, type Unit } from './types';
import { inTurn } from './turn';
import { heroOf, spawnUnit, ticks } from './units';

/**
 * O que se gasta de uma vez: consumível comprado na loja, item forte achado no mapa e desastre guardado. O inventário
 * mora fora da partida; aqui a regra só diz se dá para usar agora e quantos ainda cabem.
 */
export function stepItems(m: Match, commands: readonly (Command | undefined)[]): void {
  for (let k = 0; k < m.empires.length; k++) {
    const e = inTurn(m, k);
    const cmd = commands[e.id];
    if (!e.alive || !cmd) continue;
    if (cmd.item) useItem(m, e, cmd.item);
    if (cmd.storm) callStorm(m, e, cmd.storm);
  }
}

/** Dá para usar um consumível agora? */
export function canUse(m: Match, e: Empire): boolean {
  return e.alive && heroOf(m, e.id).alive && !m.wave && e.items.used < m.cfg.items.perMatch && m.tick >= e.items.readyAt;
}

function pack(m: Match, e: Empire, hero: Unit, r: number): Unit[] {
  return m.units.filter((u) => u.alive && u.owner === e.id && (u.x - hero.x) * (u.x - hero.x) + (u.y - hero.y) * (u.y - hero.y) <= r * r);
}

function useItem(m: Match, e: Empire, item: ItemId): void {
  if (!canUse(m, e)) return;
  const c = m.cfg.items;
  const hero = heroOf(m, e.id);
  if (item === 'isca') {
    const wild = nearestWild(m, hero, c.baitRadius);
    // Sem animal por perto a isca não é gasta.
    if (!wild) {
      m.events.push({ type: 'noTarget', empire: e.id });
      return;
    }
    surrender(m, wild, hero);
  } else if (item === 'pocao') for (const u of pack(m, e, hero, c.radius)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * c.heal);
  else if (item === 'bolha') ward(m, pack(m, e, hero, c.radius), c.shield, c.shieldSec);
  else if (item === 'tonico') e.feastUntil = Math.max(e.feastUntil, m.tick + ticks(c.rallySec));
  else if (item === 'cesta') {
    e.wood += c.goods;
    e.stone += c.goods;
    e.food += c.goods;
  } else for (let k = 0; k < c.soldiers; k++) join(m, e, hero, (k - 1) * 0.35);
  e.items.used++;
  e.items.readyAt = m.tick + ticks(c.againSec);
  m.events.push({ type: 'item', empire: e.id, item, x: hero.x, y: hero.y });
}

function join(m: Match, e: Empire, hero: Unit, side: number): void {
  const s = spawnUnit(m, 'soldier', e.id, hero.x + side, hero.y + 0.3);
  s.raft = hero.raft;
  s.sail = hero.raft > 0;
  e.soldiers++;
  e.stats.recruited++;
  m.events.push({ type: 'recruit', empire: e.id, unit: s.id });
}

function ward(m: Match, units: Unit[], part: number, sec: number): void {
  for (const u of units) {
    u.wardUntil = m.tick + ticks(sec);
    u.ward = part;
  }
}

/** O animal que a isca pega: nunca um chefe. */
export function nearestWild(m: Match, hero: Unit, r: number): Unit | null {
  let best: Unit | null = null;
  let bestD = r * r;
  for (const u of m.units) {
    if (!u.alive || u.owner !== NEUTRAL || u.mood === 'weak' || isBoss(u)) continue;
    const d = (u.x - hero.x) * (u.x - hero.x) + (u.y - hero.y) * (u.y - hero.y);
    if (d < bestD) {
      bestD = d;
      best = u;
    }
  }
  return best;
}

// ------------------------------------------------------------ itens fortes do mapa

/** Qual item nasce agora, pelo peso de cada um. */
export function drawRare(m: Match): RareId {
  // Partida sem desastre não dá o totem: ele não serviria para nada.
  const chance = stormy(m) ? m.cfg.rares.chance : { ...m.cfg.rares.chance, totem: 0 };
  let r = m.rng.next() * RARE_IDS.reduce((a, id) => a + chance[id], 0);
  for (const id of RARE_IDS) {
    if (r < chance[id]) return id;
    r -= chance[id];
  }
  return RARE_IDS[0];
}

export function takeRare(m: Match, e: Empire, o: Orb): void {
  const c = m.cfg.rares;
  const hero = heroOf(m, e.id);
  const item = o.item!;
  if (item === 'coroa') e.mightUntil = m.tick + ticks(c.mightSec);
  else if (item === 'asas') e.wingsUntil = m.tick + ticks(c.hasteSec);
  else if (item === 'coracao') {
    for (const u of m.units) if (u.alive && u.owner === e.id) u.hp = u.maxHp;
    e.heartUntil = m.tick + ticks(c.shieldSec);
  } else if (item === 'totem') e.storms = Math.min(c.storms, e.storms + 1);
  else {
    // O gigante que nasce é o da região onde o ovo estava.
    const biome = BIOMES[m.map.biome[Math.floor(o.y) * m.map.w + Math.floor(o.x)]];
    const u = spawnUnit(m, 'beast', e.id, hero.x + 0.6, hero.y + 0.4, giantOf(biome), true);
    u.raft = hero.raft;
    u.sail = hero.raft > 0;
    e.pets++;
    e.tamed++;
    m.events.push({ type: 'tame', unit: u.id, empire: e.id, x: u.x, y: u.y });
  }
  e.stats.rares++;
  m.events.push({ type: 'rare', empire: e.id, item, x: o.x, y: o.y });
}

// ------------------------------------------------------------ desastre chamado

/** Um por vez no mapa: com outro acontecendo, o guardado espera. */
export function canStorm(m: Match, e: Empire): boolean {
  return e.alive && e.storms > 0 && m.disaster === null && !m.wave && stormy(m);
}

function callStorm(m: Match, e: Empire, call: StormCall): Disaster | null {
  if (!canStorm(m, e)) return null;
  const x = Math.min(m.map.w - 2, Math.max(1, call.x));
  const y = Math.min(m.map.h - 2, Math.max(1, call.y));
  if (!(x > 0 && y > 0)) return null;
  e.storms--;
  e.stats.storms++;
  return start(m, call.kind, { x, y, by: e.id });
}

/** Quanto falta de cada efeito forte, em segundos, para a tela mostrar. */
export function glow(m: Match, e: Empire): { item: RareId; sec: number }[] {
  const out: { item: RareId; sec: number }[] = [];
  const add = (item: RareId, until: number) => {
    if (until > m.tick) out.push({ item, sec: (until - m.tick) / TICK_RATE });
  };
  add('coroa', e.mightUntil);
  add('asas', e.wingsUntil);
  add('coracao', e.heartUntil);
  return out;
}
