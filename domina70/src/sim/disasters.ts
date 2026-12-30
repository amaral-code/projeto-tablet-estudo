import { aloft } from './fly';
import { TICK_RATE } from '../config/balance';
import { DISASTER_IDS, type DisasterId } from '../config/disasters';
import { isBoss } from '../config/species';
import { inYard } from './base';
import { hurt } from './combat';
import { fits } from './orbs';
import { dismount } from './move';
import { valueNoise } from './rng';
import { claimAround, clearSite, recountPosts } from './territory';
import { LAND, NEUTRAL, type Disaster, type Match, type Site, type Unit } from './types';
import { settle, ticks } from './units';
import { needHelp } from './wheel';

/**
 * Desastres naturais: um por vez, em região sorteada, sempre com aviso. A regra que vale para todos: posto de
 * madeira pode ir embora, torre de pedra aguenta, casa nunca cai. Quem perde posto recebe a madeira de volta, e a
 * terra que sobra fica barata para todos por um tempo.
 */

const SEC = 1 / TICK_RATE;
/** Dezesseis direções prontas, sem seno. */
const RAYS = [
  [0, 1], [0, -1], [1, 0], [-1, 0], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071],
  [0.3827, 0.9239], [-0.3827, 0.9239], [0.3827, -0.9239], [-0.3827, -0.9239], [0.9239, 0.3827], [-0.9239, 0.3827], [0.9239, -0.3827], [-0.9239, -0.3827],
] as const;

/** Esta partida tem desastre? Vale para o sorteado e para o chamado. */
export function stormy(m: Match): boolean {
  return m.cfg.disasters.on && m.setup.disasters !== false;
}

export function stepDisaster(m: Match): void {
  const c = m.cfg.disasters;
  if (!stormy(m)) return;
  const d = m.disaster;
  if (!d) {
    // Um susto de cada vez: com o chefe secreto no mapa, a natureza espera.
    if (m.boss) m.storm.at = Math.max(m.storm.at, m.tick + ticks(c.gapSec[0] / 2));
    else if (!m.wave && m.tick >= m.storm.at) announce(m);
    return;
  }
  if (m.wave) {
    // Alguém já venceu: a natureza sossega, para nada cair durante a festa da cor.
    d.marks.length = 0;
    for (let i = d.flying.length - 1; i >= 0; i--) landPost(m, d, i);
    return finish(m, d);
  }
  if (m.tick === d.from) m.events.push({ type: 'strike', disaster: d.kind, x: d.x, y: d.y });
  if (m.tick >= d.from) {
    if (d.kind === 'tsunami') tide(m, d, 1);
    else if (d.kind === 'nevasca') blizzard(m, d);
    else if (d.kind === 'meteoros') meteors(m, d);
    else if (d.kind === 'manada') stampede(m, d);
    else tornado(m, d);
  }
  if (m.tick >= d.until && d.marks.length === 0 && d.flying.length === 0) finish(m, d);
}

// ------------------------------------------------------------ começo e fim

/** Sorteia o próximo do baralho: todos aparecem antes de algum se repetir. */
function announce(m: Match): void {
  const s = m.storm;
  if (s.deck.length === 0) {
    s.deck = m.rng.shuffle([...DISASTER_IDS]);
    // Nem na virada do baralho o mesmo vem duas vezes seguidas.
    if (s.deck[s.deck.length - 1] === s.last) s.deck.reverse();
  }
  start(m, s.deck.pop()!);
}

/**
 * Põe um desastre no mapa, a partir do aviso. `call`: alguém escolheu o lugar. A regra é a mesma, com o mesmo aviso para
 * todos. Os testes e as gravações chamam direto.
 */
export function start(m: Match, kind: DisasterId, call?: { x: number; y: number; by: number }): Disaster {
  const c = m.cfg.disasters;
  const { w, h } = m.map;
  const from = m.tick + ticks(c.warnSec);
  const d: Disaster = {
    kind, by: call ? call.by : NEUTRAL, seed: m.rng.int(1 << 30), warnAt: m.tick, from, until: from, x: 0, y: 0, radius: 0, side: 0,
    box: [0, 0, w, h], vx: 0, vy: 0, path: [], marks: [], flying: [], left: 0, nextAt: from, touched: [], swept: 0,
  };
  if (kind === 'tsunami') {
    if (call) Object.assign(d, waveAt(m, call));
    else crossWave(m, d);
    d.x = (d.box[0] + d.box[2]) / 2;
    d.y = (d.box[1] + d.box[3]) / 2;
    d.until = from + ticks(c.tsunami.riseSec) + ticks(c.tsunami.holdSec) + ticks(c.tsunami.fallSec);
  } else if (kind === 'nevasca') {
    d.radius = c.nevasca.radius;
    d.until = from + ticks(c.nevasca.sec);
    // Prefere lugar com água por perto: é o gelo que deixa atravessar a pé.
    for (let k = 0; k < 10; k++) {
      place(m, d, call ? cellAt(m, call) : anywhere(m, 0));
      if (call) break;
      if (waterIn(m, d) >= c.nevasca.water) break;
    }
  } else if (kind === 'meteoros') {
    d.radius = c.meteoros.radius;
    d.left = c.meteoros.count;
    d.until = from + ticks(c.meteoros.count * c.meteoros.everySec);
    place(m, d, call ? cellAt(m, call) : anywhere(m, 0));
  } else if (kind === 'manada') {
    d.radius = c.manada.half;
    d.until = from + ticks(c.manada.runs * c.manada.everySec);
    d.box = lane(m, call ?? null);
    d.x = (d.box[0] + d.box[2]) / 2;
    d.y = (d.box[1] + d.box[3]) / 2;
  } else {
    const t = c.tornado;
    d.radius = t.pull;
    d.until = from + ticks(t.sec);
    place(m, d, call ? cellAt(m, call) : anywhere(m, t.clear));
    let at = { x: d.x, y: d.y };
    for (let k = 0; k < 6; k++) {
      let to = at;
      for (let n = 0; n < 24; n++) {
        const cell = anywhere(m, t.clear);
        to = { x: (cell % w) + 0.5, y: Math.floor(cell / w) + 0.5 };
        const far = (to.x - at.x) * (to.x - at.x) + (to.y - at.y) * (to.y - at.y);
        if (far > 49 && far < 324) break;
      }
      d.path.push(to);
      at = to;
    }
  }
  m.disaster = d;
  m.storm.last = kind;
  m.events.push({ type: 'warn', disaster: kind, x: d.x, y: d.y, sec: c.warnSec, by: d.by });
  return d;
}

/** Área de um desastre chamado ali, para a tela mostrar antes de soltar. Não muda nada na partida. */
export function aimArea(m: Match, kind: DisasterId, at: { x: number; y: number }): { side: number; box: [number, number, number, number]; radius: number } {
  const c = m.cfg.disasters;
  if (kind === 'tsunami') return { ...waveAt(m, at), radius: 0 };
  if (kind === 'manada') {
    const [x0, y0, x1, y1] = lane(m, at);
    const r = c.manada.half;
    return { side: 0, box: [Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r], radius: 0 };
  }
  return { side: 0, box: [0, 0, 0, 0], radius: kind === 'tornado' ? c.tornado.pull : c[kind].radius };
}

function finish(m: Match, d: Disaster): void {
  const c = m.cfg.disasters;
  if (d.kind === 'tsunami' || d.kind === 'nevasca') {
    settleTide(m);
    // O que a água e a neve trouxeram fica no chão.
    drop(m, c.gift.count, (x, y) => inside(m, d, x, y));
  }
  // A manada derruba pelo caminho o que vinha carregando.
  if (d.kind === 'manada') drop(m, c.gift.count, (x, y) => inside(m, d, x, y));
  for (const s of m.sites) {
    if (s.kind === 'post' && (d.touched.includes(s.id) || (d.kind === 'tsunami' && inside(m, d, s.x, s.y)))) s.richUntil = m.tick + ticks(c.richSec);
  }
  m.disaster = null;
  m.storm.at = m.tick + ticks(m.rng.range(c.gapSec[0], c.gapSec[1]));
  m.events.push({ type: 'calm', disaster: d.kind, x: d.x, y: d.y });
}

/** A onda que vem sozinha: um lado sorteado, nunca o mesmo duas vezes seguidas. */
function crossWave(m: Match, d: Disaster): void {
  const { w, h, main } = m.map;
  const t = m.cfg.disasters.tsunami;
  d.side = m.rng.int(4);
  if (d.side === m.storm.side) d.side = (d.side + 1 + m.rng.int(3)) % 4;
  m.storm.side = d.side;
  if (d.side < 2) {
    const depth = Math.round((d.side === 0 ? main.y : h - main.y - main.h) + main.h * t.area);
    d.box = d.side === 0 ? [0, 0, w, depth] : [0, h - depth, w, h];
    return;
  }
  // De lado, a mesma quantidade de terra: mais fundo e só num trecho da costa.
  const depth = Math.round((d.side === 2 ? main.x : w - main.x - main.w) + main.w * t.sideDepth);
  const tall = Math.round((main.h * t.area) / t.sideDepth);
  const top = main.y + m.rng.int(main.h - tall + 1);
  d.box = d.side === 2 ? [0, top, depth, top + tall] : [w - depth, top, w, top + tall];
}

/**
 * A onda chamada vem da costa mais perto do ponto e entra até passar dele. A quantidade de terra é a mesma de sempre:
 * quanto mais fundo, mais estreita.
 */
function waveAt(m: Match, at: { x: number; y: number }): { side: number; box: [number, number, number, number] } {
  const { w, h, main } = m.map;
  const t = m.cfg.disasters.tsunami;
  const gap = [at.y - main.y, main.y + main.h - at.y, at.x - main.x, main.x + main.w - at.x];
  const side = gap.indexOf(Math.min(...gap));
  const area = main.w * main.h * t.area;
  const deep = Math.max(gap[side] + 4, side < 2 ? main.h * t.area : main.w * t.sideDepth * 0.7);
  const across = Math.round(area / deep);
  const tall = side < 2;
  const line = tall ? w : h;
  const from = Math.round(Math.min(line - across, Math.max(0, (tall ? at.x : at.y) - across / 2)));
  const depth = Math.round((side === 0 ? main.y : side === 1 ? h - main.y - main.h : side === 2 ? main.x : w - main.x - main.w) + deep);
  const box: [number, number, number, number] =
    side === 0 ? [from, 0, from + across, depth] : side === 1 ? [from, h - depth, from + across, h] : side === 2 ? [0, from, depth, from + across] : [w - depth, from, w, from + across];
  return { side, box };
}

function cellAt(m: Match, p: { x: number; y: number }): number {
  return Math.floor(p.y) * m.map.w + Math.floor(p.x);
}

function place(m: Match, d: Disaster, cell: number): void {
  d.x = (cell % m.map.w) + 0.5;
  d.y = Math.floor(cell / m.map.w) + 0.5;
}

/** Uma célula de terra qualquer, a pelo menos `clear` das casas de pé. */
export function anywhere(m: Match, clear: number, inland = false): number {
  const { w, h, land } = m.map;
  let c = 0;
  for (let k = 0; k < 400; k++) {
    c = m.rng.int(w * h);
    // `inland`: só no continente.
    if (inland ? land[c] !== 1 : land[c] === 0) continue;
    const x = c % w;
    const y = Math.floor(c / w);
    if (clear > 0 && m.sites.some((s) => s.throne && (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) < clear * clear)) continue;
    return c;
  }
  return c;
}

function waterIn(m: Match, d: Disaster): number {
  const { w, h } = m.map;
  let n = 0;
  for (let y = Math.max(0, Math.floor(d.y - d.radius)); y < Math.min(h, d.y + d.radius); y++) {
    for (let x = Math.max(0, Math.floor(d.x - d.radius)); x < Math.min(w, d.x + d.radius); x++) {
      if (m.paths.float[y * w + x] && (x - d.x) * (x - d.x) + (y - d.y) * (y - d.y) < d.radius * d.radius) n++;
    }
  }
  return n;
}

// ------------------------------------------------------------ onde é perigoso

const fronts = new WeakMap<Disaster, Float32Array>();
/**
 * Quando a água (ou o gelo) chega a cada célula: 0 é a primeira, 1 a última, e acima de 1 nunca chega. Sai da semente
 * do desastre, então não precisa ser guardado com a partida.
 */
export function frontOf(m: Match, d: Disaster): Float32Array {
  let f = fronts.get(d);
  if (f) return f;
  const { w, h } = m.map;
  f = new Float32Array(w * h).fill(9);
  const [x0, y0, x1, y1] = d.kind === 'tsunami' ? d.box : [d.x - d.radius - 1, d.y - d.radius - 1, d.x + d.radius + 1, d.y + d.radius + 1];
  // As casas do começo, mesmo as que já caíram: quem reabre a partida refaz esta conta e tem de dar igual.
  const houses = m.map.thrones.map((i) => m.map.sites[i]);
  for (let y = Math.max(0, Math.floor(y0) - 2); y < Math.min(h, y1 + 2); y++) {
    for (let x = Math.max(0, Math.floor(x0) - 2); x < Math.min(w, x1 + 2); x++) {
      const rough = (valueNoise(d.seed, x * 0.24, y * 0.24) - 0.5) * 0.16;
      let v: number;
      if (d.kind === 'tsunami') {
        const deep = d.side === 0 ? y / y1 : d.side === 1 ? (h - 1 - y) / (h - y0) : d.side === 2 ? x / x1 : (w - 1 - x) / (w - x0);
        // De ponta a ponta ela não tem lados; a que entra só por um trecho, sim.
        const full = d.side < 2 && x1 - x0 >= w;
        const off = full ? 0 : d.side < 2 ? Math.abs(x + 0.5 - d.x) / ((x1 - x0) / 2) : Math.abs(y + 0.5 - d.y) / ((y1 - y0) / 2);
        v = off > 1 + rough ? 9 : deep + rough;
        // A casa fica num morro: a base inteira vira uma ilha.
        if (v < 1 && houses.some((s) => inYard(m.cfg.wall, s, x, y, 1))) v = 9;
      } else {
        const dx = x + 0.5 - d.x;
        const dy = y + 0.5 - d.y;
        v = Math.sqrt(dx * dx + dy * dy) / d.radius + rough;
      }
      f[y * w + x] = v < 1 ? Math.max(0, v) : 9;
    }
  }
  fronts.set(d, f);
  return f;
}

/** Este ponto está na região do desastre, avisado ou acontecendo? */
export function inside(m: Match, d: Disaster, x: number, y: number): boolean {
  if (d.kind === 'tsunami' || d.kind === 'nevasca') return frontOf(m, d)[Math.floor(y) * m.map.w + Math.floor(x)] < 1;
  return depthIn(m, d, x, y) > 0;
}

/** Quanto este ponto está para dentro da região redonda ou da faixa da manada, em células. Negativo: fora. */
export function depthIn(m: Match, d: Disaster, x: number, y: number): number {
  let px = d.x;
  let py = d.y;
  if (d.kind === 'manada') {
    const [x0, y0, x1, y1] = d.box;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const k = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
    px = x0 + dx * k;
    py = y0 + dy * k;
  }
  return dangerReach(m, d) - Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
}

/** Raio perigoso de meteoros, tornado e manada (metade da faixa). O tornado avisa uma área maior do que a que ele puxa. */
export function dangerReach(m: Match, d: Disaster): number {
  return d.kind === 'meteoros' ? d.radius + 1 : d.kind === 'manada' ? d.radius + 0.6 : m.tick < d.from ? m.cfg.disasters.tornado.area : d.radius + 1.5;
}

/** Quanto falta para este ponto ficar perigoso, em segundos. Infinito fora da região; 0 quando já está. */
export function timeLeft(m: Match, x: number, y: number): number {
  const d = m.disaster;
  if (!d || !inside(m, d, x, y)) return Infinity;
  const c = m.cfg.disasters;
  const wait = d.kind === 'tsunami' ? frontOf(m, d)[Math.floor(y) * m.map.w + Math.floor(x)] * c.tsunami.riseSec : 0;
  return Math.max(0, (d.from - m.tick) / TICK_RATE + wait);
}

/** Chão seguro mais perto: primeiro na mesma terra, depois em qualquer uma. -1 se não houver. */
export function refuge(m: Match, x: number, y: number): number {
  const d = m.disaster;
  if (!d) return -1;
  const { w, h } = m.map;
  const home = m.paths.landAt(x, y);
  for (const same of [true, false]) {
    for (let r = 1; r < 60; r += r < 12 ? 1 : 2) {
      for (const [rx, ry] of RAYS) {
        // Sempre o meio da célula: a beira da região corta células ao meio.
        const px = Math.floor(x + rx * r) + 0.5;
        const py = Math.floor(y + ry * r) + 0.5;
        if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1 || inside(m, d, px, py)) continue;
        const land = m.paths.landAt(px, py);
        if (land === 0 || (same && land !== home) || !m.paths.walkable(px, py)) continue;
        return Math.floor(py) * w + Math.floor(px);
      }
    }
  }
  return -1;
}

// ------------------------------------------------------------ tsunami e nevasca

/** Quanto da região a frente já tomou: sobe, fica e desce. `ahead`: fração do próximo passo, para o desenho. */
export function levelOf(m: Match, d: Disaster, ahead = 0): number {
  const c = m.cfg.disasters;
  const [rise, fall] = d.kind === 'tsunami' ? [c.tsunami.riseSec, c.tsunami.fallSec] : [c.nevasca.spreadSec, c.nevasca.spreadSec];
  const up = (m.tick + ahead - d.from) / ticks(rise);
  const down = (d.until - m.tick - ahead) / ticks(fall);
  return Math.max(0, Math.min(1, up, down));
}

/** Molha a terra (1) ou congela a água (2) até onde a frente chegou, e desfaz na volta. */
function tide(m: Match, d: Disaster, state: 1 | 2): void {
  if (m.tick % 3 !== 0 && m.tick < d.until) return;
  const level = levelOf(m, d);
  const f = frontOf(m, d);
  const { terrain } = m.map;
  const { blocked, float } = m.paths;
  const on: number[] = [];
  const off: number[] = [];
  for (let i = 0; i < f.length; i++) {
    const want = f[i] < level;
    if (want === m.tide[i] > 0) continue;
    if (want) {
      // Montanha e lava ficam de fora; ponte, muralha e base também.
      if (state === 1 ? terrain[i] !== LAND || blocked[i] : !float[i]) continue;
      m.tide[i] = state;
      on.push(i);
    } else {
      m.tide[i] = 0;
      off.push(i);
    }
    const wet = state === 1 ? want : !want;
    blocked[i] = float[i] = wet ? 1 : 0;
  }
  if (on.length + off.length === 0) return;
  near(m, on);
  near(m, off);
  if (on.length) m.events.push({ type: 'tide', state, cells: on });
  if (off.length) m.events.push({ type: 'tide', state: 0, cells: off });
  adrift(m);
  if (state === 1) for (const s of m.sites) if (s.level === 1 && s.owner !== NEUTRAL && m.tide[s.cy * m.map.w + s.cx] === 1) sweepAway(m, d, s);
}

/** Refaz o atalho de vizinho bloqueado em volta das células que mudaram. */
function near(m: Match, cells: readonly number[]): void {
  const { w, h } = m.map;
  for (const c of cells) {
    const cx = c % w;
    const cy = Math.floor(c / w);
    for (let y = Math.max(0, cy - 1); y <= Math.min(h - 1, cy + 1); y++) {
      for (let x = Math.max(0, cx - 1); x <= Math.min(w - 1, cx + 1); x++) {
        let b = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0;
        for (let dy = -1; dy <= 1 && !b; dy++) for (let dx = -1; dx <= 1; dx++) b |= m.paths.blocked[(y + dy) * w + x + dx];
        m.nearBlocked[y * w + x] = b;
      }
    }
  }
}

/** A última água sai e o último gelo derrete: nada do desastre fica no mapa. */
function settleTide(m: Match): void {
  const cells: number[] = [];
  for (let i = 0; i < m.tide.length; i++) {
    if (m.tide[i] === 0) continue;
    m.paths.blocked[i] = m.paths.float[i] = m.tide[i] === 1 ? 0 : 1;
    m.tide[i] = 0;
    cells.push(i);
  }
  if (cells.length === 0) return;
  near(m, cells);
  m.events.push({ type: 'tide', state: 0, cells });
  adrift(m);
}

/** Quem a água pegou no chão sobe numa jangada. Ninguém se afoga. */
function adrift(m: Match): void {
  const { float } = m.paths;
  const { w } = m.map;
  for (const u of m.units) {
    if (!u.alive || u.raft === 2 || aloft(u) || (u.owner === NEUTRAL && isBoss(u)) || !float[Math.floor(u.y) * w + Math.floor(u.x)]) continue;
    if (u.kind === 'hero') {
      dismount(m, u);
      m.events.push({ type: 'raft', empire: u.owner, on: true, x: u.x, y: u.y });
    } else u.sail = true;
    u.raft = 2;
    u.path = null;
  }
}

/** Bando dentro ou na beira da enchente anda na água e na terra: ninguém fica preso num morro. */
export function floodedArea(m: Match, x: number, y: number): boolean {
  const d = m.disaster;
  if (!d || d.kind !== 'tsunami' || m.tick < d.from) return false;
  const [x0, y0, x1, y1] = d.box;
  return x >= x0 - 3 && y >= y0 - 3 && x < x1 + 3 && y < y1 + 3;
}

function blizzard(m: Match, d: Disaster): void {
  tide(m, d, 2);
  const c = m.cfg.disasters.nevasca;
  if (m.tick % TICK_RATE !== 0) return;
  for (const u of m.units) {
    if (!u.alive || u.owner === NEUTRAL || !chilled(m, u)) continue;
    // O frio enfraquece, mas sozinho não derruba ninguém.
    const floor = u.maxHp * c.floor;
    if (u.hp > floor) u.hp = Math.max(floor, u.hp - u.maxHp * c.bite);
  }
}

/** Na nevasca e fora da própria base. */
export function chilled(m: Match, u: Unit): boolean {
  const d = m.disaster;
  if (!d || d.kind !== 'nevasca' || m.tick < d.from || u.owner === NEUTRAL) return false;
  if (frontOf(m, d)[Math.floor(u.y) * m.map.w + Math.floor(u.x)] >= levelOf(m, d)) return false;
  const e = m.empires[u.owner];
  return !(e.alive && inYard(m.cfg.wall, m.sites[e.throneSite], Math.floor(u.x), Math.floor(u.y)));
}

/** Parte da velocidade que sobra para esta unidade. */
export function drag(m: Match, u: Unit): number {
  return m.disaster !== null && chilled(m, u) ? m.cfg.disasters.nevasca.slow : 1;
}

// ------------------------------------------------------------ meteoros

function meteors(m: Match, d: Disaster): void {
  const c = m.cfg.disasters.meteoros;
  if (d.left > 0 && m.tick >= d.nextAt) {
    d.left--;
    d.nextAt = m.tick + ticks(c.everySec);
    let x = d.x;
    let y = d.y;
    const there = m.rng.chance(c.hunt) ? m.units.filter((u) => u.alive && u.owner !== NEUTRAL && inside(m, d, u.x, u.y)) : [];
    if (there.length > 0) {
      const u = there[m.rng.int(there.length)];
      x = u.x;
      y = u.y;
    } else {
      for (let k = 0; k < 12; k++) {
        const dx = m.rng.range(-1, 1);
        const dy = m.rng.range(-1, 1);
        x = Math.min(m.map.w - 1, Math.max(1, d.x + dx * d.radius));
        y = Math.min(m.map.h - 1, Math.max(1, d.y + dy * d.radius));
        if (dx * dx + dy * dy < 1 && m.paths.landAt(x, y) > 0) break;
      }
    }
    d.marks.push({ x, y, at: m.tick + ticks(c.aimSec) });
    m.events.push({ type: 'meteor', x, y, radius: c.hit, sec: c.aimSec });
  }
  for (let i = d.marks.length - 1; i >= 0; i--) {
    if (m.tick < d.marks[i].at) continue;
    const { x, y } = d.marks[i];
    d.marks.splice(i, 1);
    impact(m, d, x, y);
  }
}

function impact(m: Match, d: Disaster, x: number, y: number): void {
  const c = m.cfg.disasters.meteoros;
  const near2 = (p: { x: number; y: number }) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
  m.events.push({ type: 'impact', x, y, radius: c.hit });
  for (const u of m.units.slice()) if (u.alive && u.rider < 0 && near2(u) <= c.hit * c.hit) strike(m, u, c.unit, x, y);
  for (const s of m.sites) if (near2(s) <= (c.hit + 0.6) * (c.hit + 0.6)) batter(m, d, s, c.site);
  // Um em cada tantos deixa a pedra da estrela no buraco.
  if (d.left % c.giftEvery === 0) giftAt(m, Math.floor(y) * m.map.w + Math.floor(x));
}

/** Golpe da natureza. Animal selvagem se machuca, mas não se rende para ninguém. */
function strike(m: Match, u: Unit, damage: number, x: number, y: number): void {
  if (u.owner !== NEUTRAL) hurt(m, u, NEUTRAL, damage, -1, x, y);
  else if (u.mood !== 'weak') u.hp = Math.max(Math.min(u.hp, u.maxHp * 0.4), u.hp - damage);
}

/** Construção atingida: posto cai, torre aguenta com o resto que tiver, casa perde pouco e nunca cai. */
function batter(m: Match, d: Disaster, s: Site, damage: number): void {
  if (s.owner === NEUTRAL || s.level === 0) return;
  const c = m.cfg.disasters;
  if (s.level === 1) {
    s.hp -= damage;
    if (s.hp <= 0) sweepAway(m, d, s);
    return;
  }
  const floor = s.maxHp * (s.throne ? c.houseFloor : c.towerFloor);
  if (s.hp > floor) s.hp = Math.max(floor, s.hp - (s.throne ? s.maxHp * c.house : damage));
}

/** O posto foi embora: terra livre, madeira de volta para o dono. */
export function sweepAway(m: Match, d: Disaster | null, s: Site): void {
  const e = m.empires[s.owner];
  const wood = Math.round(m.cfg.post.costWood * m.cfg.disasters.refund);
  clearSite(m, s);
  recountPosts(m);
  e.wood += wood;
  e.stats.swept++;
  if (d) {
    d.swept++;
    d.touched.push(s.id);
  }
  s.richUntil = Math.max(s.richUntil, m.tick + ticks(m.cfg.disasters.richSec));
  m.events.push({ type: 'swept', disaster: d ? d.kind : null, empire: e.id, site: s.id, x: s.x, y: s.y, wood });
  needHelp(m, e, 'storm');
}

// ------------------------------------------------------------ tornado

function tornado(m: Match, d: Disaster): void {
  const c = m.cfg.disasters.tornado;
  for (let i = d.flying.length - 1; i >= 0; i--) if (m.tick >= d.flying[i].at) landPost(m, d, i);
  if (m.tick >= d.until) return;
  const to = d.path[0];
  if (to) {
    const dx = to.x - d.x;
    const dy = to.y - d.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1.2) d.path.shift();
    else {
      // Faz curva aberta: dá para ver para onde ele vai.
      d.vx += ((dx / len) * c.speed - d.vx) * 0.04;
      d.vy += ((dy / len) * c.speed - d.vy) * 0.04;
    }
  }
  d.x = Math.min(m.map.w - 2, Math.max(2, d.x + d.vx * SEC));
  d.y = Math.min(m.map.h - 2, Math.max(2, d.y + d.vy * SEC));
  if (m.tick >= d.nextAt) {
    // Vai deixando pelo caminho o que levantou.
    if (m.tick > d.from) giftAt(m, Math.floor(d.y) * m.map.w + Math.floor(d.x));
    d.nextAt = m.tick + ticks(c.giftSec);
  }

  for (const u of m.units.slice()) {
    if (!u.alive || u.rider >= 0 || (u.owner === NEUTRAL && isBoss(u))) continue;
    const dx = d.x - u.x;
    const dy = d.y - u.y;
    const r2 = dx * dx + dy * dy;
    if (r2 >= c.pull * c.pull || sheltered(m, u)) continue;
    const r = Math.sqrt(r2);
    const heavy = u.giant ? 0.3 : 1;
    if (r > c.core) {
      const v = c.pullSpeed * (1 - r / c.pull) * heavy * SEC;
      // Puxa para o meio e um pouco de lado, para rodar em volta.
      u.x += ((dx - dy * 0.6) / r) * v;
      u.y += ((dy + dx * 0.6) / r) * v;
      settle(m, u);
    } else if (m.tick >= u.pushAt) {
      const k = r < 0.05 ? [1, 0] : [-dx / r, -dy / r];
      u.kx = (k[0] - k[1] * 0.7) * c.fling * heavy * 12;
      u.ky = (k[1] + k[0] * 0.7) * c.fling * heavy * 12;
      u.pushAt = m.tick + ticks(1.4);
      m.events.push({ type: 'tossed', unit: u.id, x: u.x, y: u.y });
      strike(m, u, c.damage, d.x, d.y);
    }
  }
  for (const s of m.sites) {
    if (s.owner === NEUTRAL || s.level === 0 || s.throne || d.touched.includes(s.id)) continue;
    if ((s.x - d.x) * (s.x - d.x) + (s.y - d.y) * (s.y - d.y) > c.lift * c.lift) continue;
    d.touched.push(s.id);
    if (s.level === 1) liftPost(m, d, s);
    else batter(m, d, s, s.maxHp * c.tower);
  }
}

/** Dentro da muralha o vento não puxa. */
function sheltered(m: Match, u: Unit): boolean {
  if (u.owner === NEUTRAL) return false;
  const e = m.empires[u.owner];
  return e.alive && e.wall > 0 && inYard(m.cfg.wall, m.sites[e.throneSite], Math.floor(u.x), Math.floor(u.y));
}

/** O posto sai voando com o dono e tudo, e cai num terreno vazio sorteado. Sem lugar, é como os outros: vai embora. */
function liftPost(m: Match, d: Disaster, s: Site): void {
  const c = m.cfg.disasters.tornado;
  const land = m.paths.landAt(s.x, s.y);
  const free = m.sites.filter((o) => {
    if (o === s || o.owner !== NEUTRAL || o.kind !== 'post' || m.paths.landAt(o.x, o.y) !== land || d.flying.some((k) => k.to === o.id)) return false;
    const r = Math.sqrt((o.x - s.x) * (o.x - s.x) + (o.y - s.y) * (o.y - s.y));
    return r >= c.hop[0] && r <= c.hop[1];
  });
  if (free.length === 0) return sweepAway(m, d, s);
  const to = free[m.rng.int(free.length)];
  const empire = s.owner;
  clearSite(m, s);
  recountPosts(m);
  s.richUntil = m.tick + ticks(m.cfg.disasters.richSec);
  d.flying.push({ empire, from: s.id, to: to.id, at: m.tick + ticks(c.flySec) });
  m.events.push({ type: 'flew', empire, from: s.id, to: to.id, sec: c.flySec });
}

function landPost(m: Match, d: Disaster, i: number): void {
  const f = d.flying[i];
  d.flying.splice(i, 1);
  const e = m.empires[f.empire];
  if (!e.alive || m.wave) return;
  const s = m.sites[f.to];
  if (s.owner !== NEUTRAL) {
    // Alguém ergueu o seu ali enquanto ele voava: o dono fica com a madeira.
    e.wood += m.cfg.post.costWood;
    return;
  }
  s.owner = e.id;
  s.level = 1;
  s.maxHp = m.cfg.post.hp;
  s.hp = s.maxHp * 0.5;
  s.progress = 0;
  s.payer = NEUTRAL;
  s.exposedUntil = 0;
  s.spoilUntil = 0;
  recountPosts(m);
  m.events.push({ type: 'built', empire: e.id, site: s.id, level: 1, flown: true });
  claimAround(m, s);
}

// ------------------------------------------------------------ manada

/**
 * A reta por onde ela passa. Sozinha, numa direção qualquer pelo meio de um ponto sorteado; chamada, deitada e centrada
 * no ponto escolhido. Nunca sai do continente mais do que o necessário.
 */
function lane(m: Match, at: { x: number; y: number } | null): [number, number, number, number] {
  const { w, h, main } = m.map;
  const half = m.cfg.disasters.manada.long / 2;
  if (at) {
    const x = Math.min(w - 2 - half, Math.max(2 + half, at.x));
    // Corre do lado mais perto da borda para dentro.
    const go = at.x < w / 2 ? 1 : -1;
    return [x - half * go, at.y, x + half * go, at.y];
  }
  const cell = anywhere(m, 0, true);
  const [rx, ry] = RAYS[m.rng.int(RAYS.length)];
  const fit = (v: number, from: number, size: number, reach: number) => {
    const low = from + reach;
    const high = from + size - reach;
    return low > high ? from + size / 2 : Math.min(high, Math.max(low, v));
  };
  const x = fit((cell % w) + 0.5, main.x, main.w, Math.abs(rx) * half);
  const y = fit(Math.floor(cell / w) + 0.5, main.y, main.h, Math.abs(ry) * half);
  const inX = (v: number) => Math.min(w - 2, Math.max(2, v));
  const inY = (v: number) => Math.min(h - 2, Math.max(2, v));
  return [inX(x - rx * half), inY(y - ry * half), inX(x + rx * half), inY(y + ry * half)];
}

/** Onde está a frente do bando, em células desde o começo da faixa. Passa do fim até o último bicho sair. */
export function herdAt(m: Match, d: Disaster, ahead = 0): number {
  const c = m.cfg.disasters.manada;
  if (m.tick < d.from) return -1;
  const every = ticks(c.everySec);
  return (((m.tick + ahead - d.from) % every) / TICK_RATE) * c.speed;
}

function stampede(m: Match, d: Disaster): void {
  if (m.tick >= d.until) return;
  const c = m.cfg.disasters.manada;
  const [x0, y0, x1, y1] = d.box;
  const long = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
  const ux = (x1 - x0) / long;
  const uy = (y1 - y0) / long;
  const front = herdAt(m, d);
  if (front - c.tail > long) return;
  const was = front - c.speed * SEC;
  for (const u of m.units.slice()) {
    if (!u.alive || u.rider >= 0 || m.tick < u.pushAt || (u.owner === NEUTRAL && (isBoss(u) || u.mood === 'weak'))) continue;
    const along = (u.x - x0) * ux + (u.y - y0) * uy;
    if (along < 0 || along > long || along > front || along < front - c.tail) continue;
    const off = (u.y - y0) * ux - (u.x - x0) * uy;
    if (Math.abs(off) > c.half || sheltered(m, u)) continue;
    // Joga para o lado mais perto da saída: quem apanha uma vez já fica quase fora da faixa.
    const side = off < 0 ? -1 : 1;
    const k = c.fling * (u.giant ? 0.3 : 1) * 12;
    u.kx = (-uy * side * 0.9 + ux * 0.4) * k;
    u.ky = (ux * side * 0.9 + uy * 0.4) * k;
    u.pushAt = m.tick + ticks(c.hitSec);
    strike(m, u, c.unit, u.x - ux, u.y - uy);
  }
  for (const s of m.sites) {
    if (s.owner === NEUTRAL || s.level === 0) continue;
    const along = (s.x - x0) * ux + (s.y - y0) * uy;
    // Cada construção apanha uma vez por passada, quando a frente chega nela.
    if (along < 0 || along > long || along > front || along <= was) continue;
    const off = (s.y - y0) * ux - (s.x - x0) * uy;
    if (Math.abs(off) > c.half + 0.4) continue;
    batter(m, d, s, c.site);
  }
}

// ------------------------------------------------------------ o que sobra

function giftAt(m: Match, cell: number): boolean {
  if (cell < 0 || !fits(m, cell, 0.3)) return false;
  const x = (cell % m.map.w) + 0.5;
  const y = Math.floor(cell / m.map.w) + 0.5;
  m.orbs.push({ id: m.orbNext.id++, kind: 'gift', x, y, at: m.tick });
  m.events.push({ type: 'orbBorn', kind: 'gift', x, y });
  return true;
}

function drop(m: Match, count: number, ok: (x: number, y: number) => boolean): void {
  const { w, h } = m.map;
  for (let k = 0; k < 500 && count > 0; k++) {
    const c = m.rng.int(w * h);
    if (ok((c % w) + 0.5, Math.floor(c / w) + 0.5) && giftAt(m, c)) count--;
  }
}
