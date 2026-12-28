import { TICK_RATE } from '../config/balance';
import { dismount } from './move';
import { knockOut } from './combat';
import { NEUTRAL, WATER, type GameMap, type Match, type Shark, type Unit } from './types';
import { heroOf, ticks } from './units';
import { SEA } from './water';

/**
 * Tubarões: guardam o mar aberto da beirada do mapa, longe do continente e das ilhas, para ninguém se esconder lá. Não são
 * unidades: ninguém bate neles e ninguém os doma. Quem rema até ali vê a barbatana, tem uns segundos para voltar e, se ficar,
 * é comido e volta para a base. Vale igual para pessoa e rival.
 */
const SEC = 1 / TICK_RATE;
/** Oito direções prontas, sem seno. */
const AROUND = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]] as const;

/** O mar do fundo: 1 onde a terra mais próxima está a pelo menos `shore` células e a borda do mapa a no máximo `edge`. */
export function deepSea(map: Pick<GameMap, 'w' | 'h' | 'terrain' | 'water'>, shore: number, edge: number): Uint8Array {
  const { w, h, terrain, water } = map;
  const far = new Uint8Array(w * h).fill(255);
  const line: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (terrain[i] === WATER) continue;
    far[i] = 0;
    line.push(i);
  }
  for (let k = 0; k < line.length; k++) {
    const i = line[k];
    if (far[i] >= shore) break;
    const x = i % w;
    const y = (i - x) / w;
    for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
        const n = ny * w + nx;
        if (far[n] <= far[i] + 1) continue;
        far[n] = far[i] + 1;
        line.push(n);
      }
    }
  }
  const deep = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i - x) / w;
    if (far[i] >= shore && water[i] === SEA && Math.min(x, y, w - 1 - x, h - 1 - y) <= edge) deep[i] = 1;
  }
  return deep;
}

export function isDeep(m: Match, x: number, y: number): boolean {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  return cx >= 0 && cy >= 0 && cx < m.map.w && cy < m.map.h && m.deep[cy * m.map.w + cx] === 1;
}

/** Um tubarão por canto do mapa. */
export function newSharks(m: Match): Shark[] {
  return Array.from({ length: m.cfg.shark.count }, (_, id) => {
    const s: Shark = { id, x: 0, y: 0, px: 0, py: 0, tx: 0, ty: 0, vx: 0, vy: 0, turns: 0, prey: -1, since: 0, leapAt: -1, fed: false, restUntil: 0 };
    roam(m, s);
    s.x = s.px = s.tx;
    s.y = s.py = s.ty;
    roam(m, s);
    return s;
  });
}

/** Próximo ponto do passeio, sempre no canto dele. A conta sai do número da volta: não gasta o sorteio da partida. */
function roam(m: Match, s: Shark): void {
  const { w, h } = m.map;
  const x0 = s.id % 2 ? w / 2 : 0;
  const y0 = (s.id >> 1) % 2 ? h / 2 : 0;
  for (let i = 0; i < 40; i++) {
    const n = Math.imul(++s.turns * 7 + s.id * 131 + (m.setup.seed % 997), 2654435761 | 0) >>> 0;
    const x = x0 + 1 + (n % Math.floor(w / 2 - 2)) + 0.5;
    const y = y0 + 1 + ((n >>> 12) % Math.floor(h / 2 - 2)) + 0.5;
    if (!isDeep(m, Math.floor(x), Math.floor(y))) continue;
    s.tx = Math.floor(x) + 0.5;
    s.ty = Math.floor(y) + 0.5;
    return;
  }
}

/** Anda um passo sem sair da água funda. Devolve se andou. */
function swim(m: Match, s: Shark, dx: number, dy: number, speed: number): boolean {
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.01) return false;
  s.vx = (dx / d) * speed;
  s.vy = (dy / d) * speed;
  const x = s.x + s.vx * SEC;
  const y = s.y + s.vy * SEC;
  if (!isDeep(m, x, y)) return false;
  s.x = x;
  s.y = y;
  return true;
}

function edible(m: Match, u: Unit | undefined): boolean {
  return !!u && u.alive && u.raft === 2 && isDeep(m, u.x, u.y);
}

/** Aparece a uns passos da presa, do lado do mar aberto, onde quer que estivesse: por baixo da água ninguém o viu chegar. */
function surface(m: Match, s: Shark, hero: Unit): void {
  const { rise } = m.cfg.shark;
  for (const r of [rise, rise * 0.65, rise * 0.4]) {
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = AROUND[(k + hero.id + s.turns) % 8];
      const x = hero.x + dx * r;
      const y = hero.y + dy * r;
      if (!isDeep(m, x, y)) continue;
      s.x = s.px = x;
      s.y = s.py = y;
      return;
    }
  }
}

function leave(m: Match, s: Shark, restSec: number): void {
  s.prey = -1;
  s.leapAt = -1;
  s.fed = false;
  s.restUntil = m.tick + ticks(restSec);
  roam(m, s);
}

export function stepSharks(m: Match): void {
  const c = m.cfg.shark;
  if (m.sharks.length === 0) return;
  for (const s of m.sharks) {
    s.px = s.x;
    s.py = s.y;
    s.vx = s.vy = 0;
    if (s.prey >= 0) hunt(m, s);
    else if (!swim(m, s, s.tx - s.x, s.ty - s.y, c.cruise) || (s.x - s.tx) * (s.x - s.tx) + (s.y - s.ty) * (s.y - s.ty) < 0.2) roam(m, s);
  }
  for (const e of m.empires) {
    if (!e.alive) continue;
    const hero = heroOf(m, e.id);
    if (!edible(m, hero) || m.sharks.some((s) => s.prey === hero.id)) continue;
    let best: Shark | null = null;
    let bestD = Infinity;
    for (const s of m.sharks) {
      const d = (s.x - hero.x) * (s.x - hero.x) + (s.y - hero.y) * (s.y - hero.y);
      if (s.prey < 0 && m.tick >= s.restUntil && d < bestD) {
        best = s;
        bestD = d;
      }
    }
    if (!best) continue;
    best.prey = hero.id;
    best.since = m.tick;
    if (bestD > c.rise * c.rise) surface(m, best, hero);
    m.events.push({ type: 'shark', stage: 'near', empire: e.id, x: best.x, y: best.y });
  }
}

function hunt(m: Match, s: Shark): void {
  const c = m.cfg.shark;
  const hero = m.byId.get(s.prey);
  if (s.leapAt >= 0) {
    const t = m.tick - s.leapAt;
    // No meio do pulo ele fecha a boca. Só escapa quem já pisou em terra.
    if (t === ticks(c.leapSec) && hero?.alive && hero.raft) {
      s.fed = true;
      s.x = s.px = hero.x;
      s.y = s.py = hero.y;
      m.events.push({ type: 'shark', stage: 'eat', empire: hero.owner, x: hero.x, y: hero.y });
      dismount(m, hero);
      // Sem roda da sorte: ser comido não pode render prêmio.
      knockOut(m, hero, NEUTRAL, -1, false);
    }
    if (t >= ticks(c.leapSec) * 2) leave(m, s, c.restSec);
    return;
  }
  // Voltou para perto da terra: ele desiste.
  if (!hero || !edible(m, hero)) return leave(m, s, 0.5);
  const dx = hero.x - s.x;
  const dy = hero.y - s.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (m.tick - s.since < ticks(c.biteSec)) {
    // Primeiro ele cerca, cada vez mais perto: é o tempo de voltar.
    const pull = d - c.ring;
    const side = s.id % 2 ? 1 : -1;
    if (!swim(m, s, dx * pull * 0.6 - dy * side, dy * pull * 0.6 + dx * side, c.hunt)) swim(m, s, dx, dy, c.hunt);
    return;
  }
  if (d <= c.reach || !swim(m, s, dx, dy, c.hunt)) {
    s.leapAt = m.tick;
    m.events.push({ type: 'shark', stage: 'leap', empire: hero.owner, x: hero.x, y: hero.y });
  }
}
