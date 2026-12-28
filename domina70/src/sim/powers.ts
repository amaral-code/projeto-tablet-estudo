import { allied } from './team';
import { powerOf, type PowerSpec } from '../config/powers';
import { RELIC_RULES, RELICS } from '../config/relics';
import { hitWall } from './base';
import { isBoss } from '../config/species';
import { truce } from './boss';
import { attackable, attackUnit, damageSite, gatherHit, surrender } from './combat';
import type { SpatialGrid } from './grid';
import { cooldownOf, wreckPower } from './mods';
import { soldierCap } from './pads';
import { NEUTRAL, type Cast, type Match, type Unit } from './types';
import { inTurn } from './turn';
import { heroOf, shield, spawnUnit, ticks } from './units';

/** Oito direções prontas: nada de seno aqui, para todo aparelho chegar à mesma conta. */
const AROUND = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]] as const;

/** O botão do poder. O que machuca marca o chão antes e vale meio segundo depois; o resto é na hora. */
export function usePower(m: Match, grid: SpatialGrid, u: Unit): void {
  const e = m.empires[u.owner];
  const c = powerOf(e.power);
  if (!c.warns) {
    if (useful(m, u, c)) return release(m, grid, u, null);
    m.events.push({ type: 'noTarget', empire: e.id });
    return;
  }
  const cast: Cast = { power: e.power, at: m.tick + ticks(m.cfg.aim.sec), x: u.x, y: u.y, radius: c.radius, marks: [] };
  if (c.marks) {
    const foes = around(m, grid, u.owner, u.x, u.y, c.radius);
    // Sem ninguém por perto as flechas não saem e o poder não é gasto.
    if (foes.length === 0) {
      m.events.push({ type: 'noTarget', empire: e.id });
      return;
    }
    cast.radius = c.spot ?? m.cfg.aim.markRadius;
    cast.marks = foes.slice(0, c.marks).map((o) => ({ x: o.x, y: o.y }));
  }
  e.cast = cast;
  e.powerAt = m.tick + ticks(cooldownOf(m, e));
  m.events.push({ type: 'aim', empire: e.id, power: e.power, x: cast.x, y: cast.y, radius: cast.radius, marks: cast.marks });
}

/** Faria alguma coisa agora? Curar quem está inteiro, cortar onde não há nada ou chamar gente sem vaga não gasta o poder. */
function useful(m: Match, u: Unit, c: PowerSpec): boolean {
  const near = (p: { x: number; y: number }) => (p.x - u.x) * (p.x - u.x) + (p.y - u.y) * (p.y - u.y) <= c.radius * c.radius;
  const hurt = () => m.units.some((o) => o.alive && allied(m, o.owner, u.owner) && o.hp < o.maxHp && near(o));
  switch (c.kind) {
    case 'heal':
      return hurt();
    case 'chop':
      return m.nodes.some((n) => n.left > 0 && near(n));
    case 'call':
      return m.empires[u.owner].soldiers < soldierCap(m, u.owner) || hurt();
    case 'mend':
      return hurt() || m.sites.some((s) => allied(m, s.owner, u.owner) && s.level > 0 && s.hp < s.maxHp && near(s)) || m.walls.some((w) => allied(m, w.empire, u.owner) && w.hp < w.maxHp && near(w));
    default:
      return true;
  }
}

/** Poderes mirados que chegaram na hora. */
export function firePowers(m: Match, grid: SpatialGrid): void {
  for (let k = 0; k < m.empires.length; k++) {
    const e = inTurn(m, k);
    const cast = e.cast;
    if (!cast || m.tick < cast.at) continue;
    e.cast = null;
    release(m, grid, heroOf(m, e.id), cast);
    if (m.over) return;
  }
}

/** Quem apanha de um poder, do mais perto para o mais longe. */
function around(m: Match, grid: SpatialGrid, owner: number, x: number, y: number, r: number): Unit[] {
  const foes: { o: Unit; d: number }[] = [];
  const peace = truce(m, x, y);
  grid.forNear(x, y, r, (o, d) => {
    if (!allied(m, o.owner, owner) && (o.owner === NEUTRAL ? o.mood !== 'weak' : !peace)) foes.push({ o, d });
  });
  return foes.sort((a, b) => a.d - b.d || a.o.id - b.o.id).map((f) => f.o);
}

function release(m: Match, grid: SpatialGrid, u: Unit, cast: Cast | null): void {
  const e = m.empires[u.owner];
  // Trocar de poder com um já mirado não muda o que está no chão.
  const id = cast?.power ?? e.power;
  const c = powerOf(id);
  // O que foi mirado vale onde a marca está, mesmo que o herói tenha andado.
  const at = cast ?? u;
  const near = (p: { x: number; y: number }, r = c.radius) => (p.x - at.x) * (p.x - at.x) + (p.y - at.y) * (p.y - at.y) <= r * r;
  const pack = () => m.units.filter((o) => o.alive && allied(m, o.owner, u.owner) && near(o));

  switch (c.kind) {
    case 'heal':
      for (const o of pack()) o.hp = Math.min(o.maxHp, o.hp + (o === u ? c.amount : (o.maxHp * c.amount) / 250));
      break;
    case 'chop':
      for (const n of m.nodes) {
        if (n.left <= 0 || !near(n)) continue;
        for (let k = 0; k < c.amount && n.left > 0; k++) gatherHit(m, u, n);
      }
      break;
    case 'blow':
      blow(m, grid, u, at, c);
      if (m.over) return;
      break;
    case 'rain':
      for (const p of cast!.marks) m.events.push({ type: 'arrow', unit: u.id, x: p.x, y: p.y, power: id });
      // Uma marca em cima da outra não conta duas vezes na mesma pessoa.
      for (const o of around(m, grid, u.owner, at.x, at.y, c.radius + cast!.radius)) {
        if (cast!.marks.some((p) => (p.x - o.x) * (p.x - o.x) + (p.y - o.y) * (p.y - o.y) <= cast!.radius * cast!.radius)) attackUnit(m, u, o, c.amount);
      }
      break;
    case 'befriend': {
      const wild = around(m, grid, u.owner, at.x, at.y, c.radius).find((o) => o.owner === NEUTRAL && !isBoss(o));
      // Sem animal por perto o poder não é gasto.
      if (!wild) {
        m.events.push({ type: 'noTarget', empire: e.id });
        return;
      }
      if (wild.giant && wild.hp > wild.maxHp * (m.cfg.beast.weakAt + c.amount)) attackUnit(m, u, wild, wild.maxHp * c.amount);
      else surrender(m, wild, u);
      break;
    }
    case 'haste':
      e.hasteUntil = m.tick + ticks(c.durationSec);
      e.hasteBy = c.amount;
      break;
    case 'shield':
      for (const o of pack()) shield(m, o, c.amount, c.durationSec);
      break;
    case 'call':
      for (let k = 0; k < c.amount && e.soldiers < soldierCap(m, e.id); k++) {
        const s = spawnUnit(m, 'soldier', e.id, u.x, u.y);
        s.raft = u.raft;
        s.sail = u.sail;
        e.soldiers++;
        e.stats.recruited++;
        m.events.push({ type: 'recruit', empire: e.id, unit: s.id });
      }
      for (const o of pack()) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.2);
      break;
    case 'rally':
      e.feastUntil = Math.max(e.feastUntil, m.tick + ticks(c.durationSec));
      break;
    case 'fire':
      if (cast!.marks.length) for (const p of cast!.marks) for (let k = 0; k < c.amount; k++) burn(m, u, p.x + (k - (c.amount - 1) / 2) * 0.7, p.y);
      else for (const [x, y] of AROUND) burn(m, u, at.x + x * c.radius * 0.7, at.y + y * c.radius * 0.7);
      break;
    case 'mend':
      for (const s of m.sites) if (allied(m, s.owner, u.owner) && s.level > 0 && near(s)) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * c.amount * 0.6);
      for (const w of m.walls) if (allied(m, w.empire, u.owner) && near(w)) w.hp = Math.min(w.maxHp, w.hp + w.maxHp * c.amount);
      for (const o of pack()) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * c.amount * 0.6);
      break;
  }
  e.stats.powers++;
  if (!cast) e.powerAt = m.tick + ticks(cooldownOf(m, e));
  m.events.push({ type: 'power', empire: e.id, hero: e.hero, power: id, x: at.x, y: at.y, radius: Math.max(1.6, c.radius) });
}

/** Pancada em volta: dano, gelo, empurrão e, em alguns, construção também. */
function blow(m: Match, grid: SpatialGrid, u: Unit, at: { x: number; y: number }, c: PowerSpec): void {
  for (const o of around(m, grid, u.owner, at.x, at.y, c.radius)) {
    const boss = isBoss(o);
    if (c.durationSec > 0) o.frozenUntil = m.tick + ticks(c.durationSec * (boss ? m.cfg.boss.freeze : 1));
    attackUnit(m, u, o, c.amount);
    if (c.push && o.alive && !boss) fling(m, o, at, c.push);
  }
  if (!c.wreck) return;
  const r2 = c.radius * c.radius;
  for (const w of m.walls.slice()) {
    if (!allied(m, w.empire, u.owner) && (w.x - at.x) * (w.x - at.x) + (w.y - at.y) * (w.y - at.y) <= r2) hitWall(m, w, u.owner, wreckPower(m, u.owner, c.wreck));
  }
  const far = (c.radius + 0.6) * (c.radius + 0.6);
  for (const s of m.sites) {
    if (m.over) return;
    if (attackable(m, s, u.owner) && (s.x - at.x) * (s.x - at.x) + (s.y - at.y) * (s.y - at.y) <= far) damageSite(m, s, u.owner, wreckPower(m, u.owner, c.wreck));
  }
}

/** Joga para longe (ou puxa, se for negativo). Bicho gigante mexe pouco, e ninguém passa do ponto de onde veio o puxão. */
function fling(m: Match, o: Unit, at: { x: number; y: number }, cells: number): void {
  const dx = o.x - at.x;
  const dy = o.y - at.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.05) return;
  const go = (cells < 0 ? Math.max(cells, 0.8 - d) : cells) * (o.giant ? 0.3 : 1);
  if (cells < 0 && go > 0) return;
  // A sobra cai 40% por passo: a soma dá a distância pedida.
  o.kx = (dx / d) * go * 12;
  o.ky = (dy / d) * go * 12;
  o.pushAt = m.tick + ticks(m.cfg.move.push.everySec);
}

/** Fogo só pega em chão firme. */
function burn(m: Match, u: Unit, x: number, y: number): void {
  if (!m.paths.walkable(x, y)) return;
  m.fires.push({ empire: u.owner, x, y, until: m.tick + ticks(RELICS.rastro.sec) });
  if (m.fires.length > RELIC_RULES.firesMax) m.fires.shift();
}
