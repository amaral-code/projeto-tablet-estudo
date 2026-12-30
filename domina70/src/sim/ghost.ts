import { TICK_RATE } from '../config/balance';
import { inYard } from './base';
import { Rng } from './rng';
import { allied, mateOf } from './team';
import { claimAround, clearSite, recountPosts } from './territory';
import { NEUTRAL, type Command, type Empire, type Fallen, type Match, type Unit } from './types';
import { heroOf, padOf, ticks } from './units';

/**
 * Fantasma. Quem cai não fica olhando um relógio: passeia pelo mapa com o mesmo comando, passa por cima de tudo e não mexe em
 * nada. A Chama da Vida nasce num lugar perto: encostou, levanta ali mesmo. Sem ela, volta em casa quando o tempo acaba, como
 * sempre. Nas duplas o parceiro levanta o caído ficando ao lado do corpo, e quem perdeu a casa tem uma chance de voltar.
 */

/** O toque de "Vem cá!" viaja no lugar de um poder, com um número que nenhum poder usa: assim o servidor não muda. */
export const CALL = 7;

export const fallenOf = (m: Match, empire: number): Fallen | undefined => m.fallen.find((f) => f.empire === empire);
export const isGhost = (m: Match, empire: number): boolean => !heroOf(m, empire).alive && fallenOf(m, empire) !== undefined;

/** De pé outra vez, zerado do que ficou para trás. `part`: com quanto da vida. */
export function standUp(u: Unit, x: number, y: number, part: number): void {
  u.alive = true;
  u.reviveAt = 0;
  u.hp = u.maxHp * part;
  u.x = u.px = x;
  u.y = u.py = y;
  u.lastHurt = -10000;
  u.raft = 0;
  u.nap = 0;
  u.sail = false;
  u.kx = u.ky = 0;
  u.vx = u.vy = 0;
  u.air = 0;
  u.dashUntil = 0;
  u.straight = 0;
}

/** O herói acabou de cair aqui. */
export function fell(m: Match, u: Unit): void {
  const g = m.cfg.ghost;
  const dry = m.paths.walkable(u.x, u.y) && m.paths.landAt(u.x, u.y) > 0;
  const at = flameSpot(m, u.owner, u.x, u.y, g.flame.far[0], g.flame.far[1]);
  m.fallen = m.fallen.filter((f) => f.empire !== u.owner);
  const born = m.tick + ticks(g.flame.afterSec);
  m.fallen.push({ empire: u.owner, x: at.x, y: at.y, at: born, bodyX: dry ? u.x : -1, bodyY: dry ? u.y : -1, lift: 0, lost: false });
}

/** A casa caiu e o parceiro continua de pé: uma vez por partida, uma chama grande perto da casa dele devolve a sua. */
export function lastChance(m: Match, empire: number): void {
  m.fallen = m.fallen.filter((f) => f.empire !== empire);
  const e = m.empires[empire];
  const mate = mateOf(m, empire);
  if (mate < 0 || e.again || !m.empires[mate].alive) return;
  e.again = true;
  const home = m.sites[m.empires[mate].throneSite];
  const at = flameSpot(m, empire, home.x, home.y, 9, m.cfg.ghost.lost.near);
  m.fallen.push({ empire, x: at.x, y: at.y, at: m.tick + ticks(m.cfg.ghost.lost.afterSec), bodyX: -1, bodyY: -1, lift: 0, lost: true });
}

/** Chão livre a uma distância entre `a` e `b`, fora das bases. O sorteio é à parte. */
function flameSpot(m: Match, empire: number, x: number, y: number, a: number, b: number): { x: number; y: number } {
  const rng = new Rng(m.setup.seed * 61 + m.tick * 7 + empire);
  for (let k = 0; k < 160; k++) {
    // Mapa apertado: depois de muitas tentativas aceita mais perto.
    const min = k < 110 ? a : a * 0.4;
    const nx = Math.floor(x + rng.range(-b, b)) + 0.5;
    const ny = Math.floor(y + rng.range(-b, b)) + 0.5;
    const d = (nx - x) * (nx - x) + (ny - y) * (ny - y);
    if (d < min * min || d > b * b || !m.paths.walkable(nx, ny) || m.paths.landAt(nx, ny) === 0) continue;
    const cell = Math.floor(ny) * m.map.w + Math.floor(nx);
    if (m.nearBlocked[cell] || m.nodeAt[cell] >= 0 || m.paths.building[cell]) continue;
    if (m.map.thrones.some((t) => inYard(m.cfg.wall, m.sites[t], Math.floor(nx), Math.floor(ny), 1))) continue;
    return { x: nx, y: ny };
  }
  const p = padOf(m, m.sites[m.empires[empire].throneSite]);
  return { x: p.x, y: p.y + 0.9 };
}

/** Chama o parceiro para perto. */
export function callMate(m: Match, e: Empire): void {
  const c = m.cfg.duo;
  if (mateOf(m, e.id) < 0 || m.tick < e.callUntil - ticks(c.callSec) + ticks(c.callEverySec)) return;
  e.callUntil = m.tick + ticks(c.callSec);
  const h = heroOf(m, e.id);
  m.events.push({ type: 'call', empire: e.id, x: h.x, y: h.y });
}

export function stepGhosts(m: Match, commands: readonly (Command | undefined)[]): void {
  if (m.tick % 15 === 0) pairUp(m);
  if (m.fallen.length === 0) return;
  const g = m.cfg.ghost;
  // Voltou em casa pelo relógio, ou a dupla inteira se foi: acabou o passeio.
  m.fallen = m.fallen.filter((f) => {
    if (heroOf(m, f.empire).alive) return false;
    if (!f.lost) return m.empires[f.empire].alive;
    const mate = mateOf(m, f.empire);
    return mate >= 0 && m.empires[mate].alive && !m.wave;
  });
  for (const f of m.fallen.slice()) {
    const u = heroOf(m, f.empire);
    drift(m, u, commands[f.empire]);
    const mate = mateOf(m, f.empire);
    const pal = mate >= 0 ? heroOf(m, mate) : null;
    if (m.tick === f.at) m.events.push({ type: 'flame', empire: f.empire, x: f.x, y: f.y, lost: f.lost });
    if (m.tick >= f.at) {
      const r = g.flame.reach * g.flame.reach;
      const own = (u.x - f.x) * (u.x - f.x) + (u.y - f.y) * (u.y - f.y) < r;
      if (own || (pal?.alive && !pal.air && (pal.x - f.x) * (pal.x - f.x) + (pal.y - f.y) * (pal.y - f.y) < r)) {
        if (f.lost) rebuild(m, f, own ? f.empire : mate);
        else rise(m, f, own ? f.empire : mate, 'flame', f.x, f.y, g.flame.hp);
        continue;
      }
    }
    if (f.lost || f.bodyX < 0 || !pal) continue;
    const by = pal.alive && !pal.air && !pal.raft && (pal.x - f.bodyX) * (pal.x - f.bodyX) + (pal.y - f.bodyY) * (pal.y - f.bodyY) < g.lift.reach * g.lift.reach;
    f.lift = by ? f.lift + 1 / ticks(g.lift.sec) : Math.max(0, f.lift - 0.5 / TICK_RATE);
    if (f.lift >= 1) rise(m, f, mate, 'mate', f.bodyX, f.bodyY, g.lift.hp);
  }
}

/** O fantasma anda por cima de tudo, dentro do mapa. */
function drift(m: Match, u: Unit, cmd: Command | undefined): void {
  let dx = cmd?.dx ?? 0;
  let dy = cmd?.dy ?? 0;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (!(len > 0.05)) dx = dy = 0;
  else if (len > 1) {
    dx /= len;
    dy /= len;
  }
  u.vx = dx * m.cfg.ghost.speed;
  u.vy = dy * m.cfg.ghost.speed;
  if (u.vx > 0.3) u.face = 1;
  else if (u.vx < -0.3) u.face = -1;
  u.x = Math.min(m.map.w - 1, Math.max(1, u.x + u.vx / TICK_RATE));
  u.y = Math.min(m.map.h - 1, Math.max(1, u.y + u.vy / TICK_RATE));
}

function rise(m: Match, f: Fallen, by: number, how: 'flame' | 'mate', x: number, y: number, part: number): void {
  const u = heroOf(m, f.empire);
  standUp(u, x, y, part);
  u.safeUntil = Math.max(u.safeUntil, m.tick + ticks(m.cfg.ghost.safeSec));
  if (how === 'flame') m.empires[f.empire].stats.flames++;
  m.fallen = m.fallen.filter((o) => o !== f);
  m.events.push({ type: 'rise', empire: f.empire, by, how, x, y });
  m.events.push({ type: 'back', unit: u.id, empire: f.empire });
}

/** A casa volta a ficar de pé no lugar de sempre, no primeiro nível e machucada. O posto que estava ali sai. */
function rebuild(m: Match, f: Fallen, by: number): void {
  const c = m.cfg.ghost.lost;
  const e = m.empires[f.empire];
  const s = m.sites[e.throneSite];
  if (s.owner !== NEUTRAL) clearSite(m, s);
  e.alive = true;
  e.place = 0;
  e.house = 1;
  e.wall = 0;
  e.wood += c.wood;
  e.food += c.food;
  s.owner = e.id;
  s.level = 2;
  s.throne = true;
  s.kind = 'house';
  s.maxHp = m.cfg.throne.hp[0];
  s.hp = s.maxHp * c.house;
  s.strain = 0;
  s.progress = 0;
  s.payer = NEUTRAL;
  s.lastHit = -10000;
  s.spoilBy = NEUTRAL;
  claimAround(m, s);
  recountPosts(m);
  const u = heroOf(m, e.id);
  const p = padOf(m, s);
  standUp(u, p.x, p.y + 0.9, 1);
  u.safeUntil = m.tick + ticks(m.cfg.ghost.safeSec * 2);
  e.stats.flames++;
  m.fallen = m.fallen.filter((o) => o !== f);
  m.events.push({ type: 'rise', empire: e.id, by, how: 'house', x: s.x, y: s.y });
  m.events.push({ type: 'back', unit: u.id, empire: e.id });
}

/** Lado a lado: os dois de pé e perto um do outro. */
function pairUp(m: Match): void {
  const r = m.cfg.duo.near;
  for (const e of m.empires) {
    const mate = mateOf(m, e.id);
    if (mate < 0) continue;
    const a = heroOf(m, e.id);
    const b = heroOf(m, mate);
    e.close = a.alive && b.alive && allied(m, e.id, mate) && (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < r * r;
  }
}
