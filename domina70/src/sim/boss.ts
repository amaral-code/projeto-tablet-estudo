import { TICK_RATE } from '../config/balance';
import { BOSS_IDS, isBoss, SPECIES, type BossId } from '../config/species';
import { hitWall, inYard } from './base';
import { fallTower, hurt, surrender } from './combat';
import { anywhere, sweepAway } from './disasters';
import { aloft } from './fly';
import { Rng } from './rng';
import { NEUTRAL, WATER, type Boss, type BossMark, type BossSpot, type Empire, type Match, type Site, type Unit } from './types';
import { spawnUnit, ticks } from './units';
import { SEA } from './water';
import { needHelp } from './wheel';

/**
 * Chefe secreto. Em algumas partidas, no meio do jogo, chega um aviso e dez segundos depois ele levanta do chão. Vai de
 * base em base quebrando o que encontra, sem escolher lado. Perto dele há trégua: o bando de todo mundo bate nele. Quem
 * ajuda recebe moedas pelo dano que deu, e quando ele se rende qualquer um com comida bastante pode ficar com ele.
 */

const SEC = 1 / TICK_RATE;

/** O passo em que o chefe vem, ou -1. Sorteio à parte: ligar ou desligar o chefe não muda o resto da partida. */
export function bossTime(cfg: Match['cfg'], seed: number): { at: number; kind: BossId } {
  const rng = new Rng(seed * 13 + 7);
  const c = cfg.boss;
  const comes = rng.next() < c.chance;
  const at = ticks(rng.range(c.fromSec[0], c.fromSec[1]));
  return { at: comes ? at : -1, kind: BOSS_IDS[rng.int(BOSS_IDS.length)] };
}

/** Noite dos Chefes: a ordem dos cinco nesta partida. */
export function parade(m: Match): BossId[] {
  return new Rng(m.setup.seed * 13 + 7).shuffle([...BOSS_IDS]);
}
/** Acabou a vez deste. Na Noite dos Chefes, marca a do próximo. */
function close(m: Match): void {
  m.boss = null;
  const { paradeSec } = m.cfg.boss;
  if (paradeSec > 0 && m.bossNth < BOSS_IDS.length) m.bossAt = m.tick + ticks(paradeSec);
}

/** O chefe de pé e lutando, se houver. */
export function bossUnit(m: Match): Unit | null {
  const u = m.boss ? m.byId.get(m.boss.unit) : undefined;
  return u && u.alive && u.owner === NEUTRAL ? u : null;
}

/** Perto do chefe ninguém bate em ninguém: é hora de juntar forças. Quando ele se rende, a trégua acaba. */
export function truce(m: Match, x: number, y: number): boolean {
  const u = bossUnit(m);
  if (!u || u.mood === 'weak') return false;
  const r = m.cfg.boss.truce;
  return (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) < r * r;
}

export function stepBoss(m: Match): void {
  const c = m.cfg.boss;
  if (!c.on || m.setup.boss === false) return;
  const b = m.boss;
  if (!b) {
    // Um susto de cada vez: espera o desastre passar.
    if (m.bossAt < 0 || m.tick < m.bossAt || m.wave || m.disaster) return;
    summon(m, c.paradeSec > 0 ? parade(m)[m.bossNth] : bossTime(m.cfg, m.setup.seed).kind);
    return;
  }
  if (m.wave) return leave(m, b);
  if (b.unit < 0) {
    if (m.tick < b.from) return;
    const u = spawnUnit(m, 'beast', NEUTRAL, b.x, b.y, b.kind, true);
    u.hp = u.maxHp = c.hp[b.kind];
    u.mood = 'angry';
    b.unit = u.id;
    m.events.push({ type: 'bossBorn', boss: b.kind, x: u.x, y: u.y });
    return;
  }
  const u = bossUnit(m);
  if (!u) return;
  if (u.mood !== 'weak' && m.tick >= b.until) leave(m, b);
}

/** Avisa o lugar e marca a hora. Os testes e as gravações chamam direto. */
export function summon(m: Match, kind: BossId, at?: { x: number; y: number }): Boss {
  const c = m.cfg.boss;
  const cell = at ? -1 : kind === 'kraken' ? shallows(m) : anywhere(m, c.clear, true);
  const x = at ? at.x : (cell % m.map.w) + 0.5;
  const y = at ? at.y : Math.floor(cell / m.map.w) + 0.5;
  const from = m.tick + ticks(c.warnSec);
  const b: Boss = {
    kind, unit: -1, x, y, warnAt: m.tick, from, until: from + ticks(c.staySec),
    to: -1, seen: [], leaveAt: 0, mark: null, nextAt: from + ticks(2), blows: 0, chain: 0, fury: false, hurt: m.empires.map(() => 0), tame: m.empires.map(() => 0),
  };
  m.boss = b;
  m.bossAt = -1;
  m.bossNth++;
  m.events.push({ type: 'bossWarn', boss: kind, x, y, sec: c.warnSec });
  return b;
}

/** O Kraken nasce no mar, perto da praia do continente, onde dá para ver da terra. */
function shallows(m: Match): number {
  const { w, h, terrain, water, land } = m.map;
  const ok: number[] = [];
  for (let y = 4; y < h - 4; y++) {
    for (let x = 4; x < w - 4; x++) {
      const i = y * w + x;
      if (terrain[i] !== WATER || water[i] !== SEA) continue;
      // Água em volta e continente a quatro passos.
      if ([i - 2, i + 2, i - 2 * w, i + 2 * w].some((n) => terrain[n] !== WATER)) continue;
      if ([i - 4, i + 4, i - 4 * w, i + 4 * w].some((n) => land[n] === 1)) ok.push(i);
    }
  }
  return ok.length > 0 ? ok[m.rng.int(ok.length)] : anywhere(m, m.cfg.boss.clear, true);
}

/** O tempo acabou: ele volta para debaixo da terra. */
function leave(m: Match, b: Boss): void {
  const u = m.byId.get(b.unit);
  if (u) u.alive = false;
  close(m);
  m.events.push({ type: 'bossOver', boss: b.kind, how: 'gone', empire: NEUTRAL, x: u?.x ?? b.x, y: u?.y ?? b.y });
}

/** O Verme acabou de sair do chão e fica exposto: é a hora de bater nele. */
export function wormUp(m: Match): boolean {
  const b = m.boss;
  const c = m.cfg.boss;
  return b?.kind === 'verme' && !b.mark && b.chain === 0 && m.tick < b.nextAt - ticks((c.dive.restSec - c.dive.upSec) * (b.fury ? c.fury.pace : 1));
}

/** Um passo dele: anda por cima de tudo até a próxima base e pisa no que estiver perto. */
export function stepBossUnit(m: Match, u: Unit): void {
  const b = m.boss;
  const c = m.cfg.boss;
  if (!b) return;
  u.vx = u.vy = 0;
  u.kx = u.ky = 0;
  u.raft = 0;
  u.sail = false;
  if (u.mood === 'weak') {
    if (m.tick < u.moodUntil) return;
    // Ninguém o levou: levanta de novo, com menos força.
    u.mood = 'angry';
    u.hp = u.maxHp * c.wakeAt;
    b.tame.fill(0);
    // Ganha mais um tempo de pé, mas nunca passa do teto: cair e levantar não pode prendê-lo no mapa a partida toda.
    b.until = Math.min(b.from + ticks(c.staySec + c.extraSec), Math.max(b.until, m.tick + ticks(30)));
    m.events.push({ type: 'recovered', unit: u.id });
    return;
  }
  if (b.mark) {
    // Parado enquanto o pé está no alto: é a hora de sair de baixo.
    crash(m, u, b, b.mark);
    return;
  }
  if (m.tick >= b.nextAt && near(m, u)) {
    b.nextAt = m.tick + ticks(c.stomp.everySec * (b.fury ? c.fury.pace : 1));
    raise(m, u, b);
    return;
  }
  if (wormUp(m)) return;
  const home = b.to >= 0 && m.sites[b.to].throne ? m.sites[b.to] : nextBase(m, u, b);
  if (!home) return;
  if (b.leaveAt > 0 && m.tick >= b.leaveAt) {
    b.seen.push(b.to);
    b.to = -1;
    b.leaveAt = 0;
    return;
  }
  // Chegou à base: enquanto houver posto ou torre de pé em volta, é para lá que ele vai.
  const s = b.leaveAt > 0 ? (standing(m, u, home) ?? home) : home;
  const dx = s.x - u.x;
  const dy = s.y - u.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= (s.throne ? 2.9 : 1.5)) {
    if (b.leaveAt === 0) b.leaveAt = m.tick + ticks(c.baseSec);
    return;
  }
  const wet = b.kind === 'kraken' && m.map.terrain[Math.floor(u.y) * m.map.w + Math.floor(u.x)] === WATER;
  const v = SPECIES[u.species].wildSpeed * (wet ? c.arms.swim : 1);
  u.vx = (dx / d) * v;
  u.vy = (dy / d) * v;
  u.x += u.vx * SEC;
  u.y += u.vy * SEC;
  if (Math.abs(dx) > 0.3) u.face = dx > 0 ? 1 : -1;
}

/** A base mais perto entre as que ele ainda não visitou. Visitou todas, começa de novo. */
function nextBase(m: Match, u: Unit, b: Boss): Site | null {
  for (let turn = 0; turn < 2; turn++) {
    let best: Site | null = null;
    let bestD = Infinity;
    for (const e of m.empires) {
      if (!e.alive || b.seen.includes(e.throneSite)) continue;
      const s = m.sites[e.throneSite];
      const d = (s.x - u.x) * (s.x - u.x) + (s.y - u.y) * (s.y - u.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) {
      b.to = best.id;
      return best;
    }
    b.seen = [];
  }
  return null;
}

/** O posto ou a torre mais perto dele, entre os que cercam a casa. */
function standing(m: Match, u: Unit, home: Site): Site | null {
  const r = m.cfg.boss.yard;
  let best: Site | null = null;
  let bestD = Infinity;
  for (const s of m.sites) {
    if (s.throne || s.level === 0 || s.owner === NEUTRAL || (s.x - home.x) * (s.x - home.x) + (s.y - home.y) * (s.y - home.y) > r * r) continue;
    const d = (s.x - u.x) * (s.x - u.x) + (s.y - u.y) * (s.y - u.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** Há em quem ou no que pisar? */
function near(m: Match, u: Unit): boolean {
  const c = m.cfg.boss;
  const r = m.boss?.kind === 'kraken' ? c.arms.reach * 0.7 : m.boss?.kind === 'verme' ? c.dive.reach : c.stomp.reach;
  const close = (p: { x: number; y: number }, k: number) => (p.x - u.x) * (p.x - u.x) + (p.y - u.y) * (p.y - u.y) < k * k;
  return m.units.some((o) => o.alive && o.owner !== NEUTRAL && close(o, r)) || m.sites.some((s) => s.owner !== NEUTRAL && s.level > 0 && close(s, r + 0.5)) || m.walls.some((w) => close(w, r));
}

/** Levanta o pé e marca onde vai cair: na direção de quem está mais perto. De tempos em tempos vem o golpe só dele. */
function raise(m: Match, u: Unit, b: Boss): void {
  const c = m.cfg.boss;
  const sp = c.special;
  const from = m.tick;
  if (b.chain > 0) b.chain--;
  else {
    b.blows++;
    if (b.blows % (b.fury ? sp.furyEvery : sp.every) === 0) {
      const foe = nearest(m, u, sp.sight);
      const at = m.tick + ticks(sp.aimSec);
      const spots = b.kind === 'verme' ? [] : foe ? special(m, u, b.kind, foe, at) : [];
      if (spots.length > 0) {
        if (foe && Math.abs(foe.x - u.x) > 0.3) u.face = foe.x > u.x ? 1 : -1;
        b.mark = { from, at, special: true, spots };
        m.events.push({ type: 'stomp', boss: b.kind, spots, special: true, sec: sp.aimSec });
        return;
      }
      if (b.kind === 'verme') b.chain = sp.verme.dives;
    }
  }
  const at = m.tick + ticks(c.stomp.aimSec);
  const small = c.stomp.radius * 0.55;
  const spots: BossSpot[] = [{ x: u.x, y: u.y + 0.2, r: c.stomp.radius, at }];
  if (b.kind === 'verme') {
    // Mergulha e sai embaixo do posto ou de quem estiver mais perto.
    const to = prey(m, u, c.dive.reach)[0];
    if (to) {
      spots[0].x = to.x;
      spots[0].y = to.y;
    }
  } else if (b.kind === 'kraken') {
    // Cada tentáculo procura um lugar diferente.
    for (const p of prey(m, u, c.arms.reach)) {
      if (spots.length > c.arms.count) break;
      if (spots.every((k) => (k.x - p.x) * (k.x - p.x) + (k.y - p.y) * (k.y - p.y) > 5)) spots.push({ x: p.x, y: p.y, r: small, at });
    }
  }
  if (b.kind === 'brasa') {
    // A Brasa cospe também em quem está mais longe.
    const far = m.units
      .filter((o) => o.alive && o.owner !== NEUTRAL && o.rider < 0 && (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y) < 64 && (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y) > c.stomp.radius * c.stomp.radius)
      .slice(0, 12);
    for (let k = 0; k < c.flames && far.length > 0; k++) {
      const [o] = far.splice(m.rng.int(far.length), 1);
      spots.push({ x: o.x, y: o.y, r: small, at });
    }
  }
  b.mark = { from, at, special: false, spots };
  m.events.push({ type: 'stomp', boss: b.kind, spots, special: false, sec: c.stomp.aimSec });
}

/** A pessoa, o soldado ou o bicho de alguém mais perto dele. */
function nearest(m: Match, u: Unit, reach: number): Unit | null {
  let best: Unit | null = null;
  let bestD = reach * reach;
  for (const o of m.units) {
    if (!o.alive || o.owner === NEUTRAL || o.rider >= 0) continue;
    const d = (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

const DIAGONAL = 0.7071;
/** Oito direções, na ordem da roda. */
const WHEEL: readonly (readonly [number, number])[] = [[1, 0], [DIAGONAL, DIAGONAL], [0, 1], [-DIAGONAL, DIAGONAL], [-1, 0], [-DIAGONAL, -DIAGONAL], [0, -1], [DIAGONAL, -DIAGONAL]];
/** Seis direções, na ordem da roda. */
const SIX: readonly (readonly [number, number])[] = [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]];

/** Atraso em passos; zero é zero, e `ticks` devolve ao menos um. */
const late = (sec: number): number => (sec > 0 ? ticks(sec) : 0);

/** As manchas do golpe especial de cada um, com a hora de cada uma. */
function special(m: Match, u: Unit, kind: Exclude<BossId, 'verme'>, foe: Unit, at: number): BossSpot[] {
  const sp = m.cfg.boss.special;
  let dx = foe.x - u.x;
  let dy = foe.y - u.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.05) {
    dx = u.face;
    dy = 0;
  } else {
    dx /= d;
    dy /= d;
  }
  const spots: BossSpot[] = [];
  if (kind === 'colosso') {
    const c = sp.colosso;
    for (let k = 0; k < c.count; k++) spots.push({ x: u.x + dx * c.step * (k + 0.9), y: u.y + dy * c.step * (k + 0.9), r: c.radius, at: at + late(c.gapSec * k) });
  } else if (kind === 'geleira') {
    for (const [x, y] of WHEEL) spots.push({ x: u.x + x * sp.geleira.ring, y: u.y + y * sp.geleira.ring, r: sp.geleira.radius, at });
  } else if (kind === 'brasa') {
    const c = sp.brasa;
    for (let row = 0; row < c.rows; row++) {
      const far = c.from + c.step * row;
      for (let k = 0; k <= row; k++) {
        const side = (k - row / 2) * c.wide;
        spots.push({ x: u.x + dx * far - dy * side, y: u.y + dy * far + dx * side, r: c.radius, at: at + late(c.gapSec * row) });
      }
    }
  } else {
    // A saída fica do lado de fora: foge quem correr para longe dele.
    const c = sp.kraken;
    let out = 0;
    SIX.forEach(([x, y], i) => {
      if (x * dx + y * dy > SIX[out][0] * dx + SIX[out][1] * dy) out = i;
    });
    for (let k = 1; k < SIX.length; k++) {
      const [x, y] = SIX[(out + k) % SIX.length];
      spots.push({ x: foe.x + x * c.ring, y: foe.y + y * c.ring, r: c.radius, at: at + late(c.gapSec * (k - 1)) });
    }
    spots.push({ x: foe.x, y: foe.y, r: c.radius, at: at + ticks(c.gapSec * (SIX.length - 2) + c.lastSec) });
  }
  return spots;
}

/** Construção e gente ao alcance, do mais perto ao mais longe. Casa fica de fora: ela já apanha do corpo dele. */
function prey(m: Match, u: Unit, reach: number): { x: number; y: number }[] {
  const out: { x: number; y: number; d: number; id: number }[] = [];
  const add = (x: number, y: number, id: number) => {
    const d = (x - u.x) * (x - u.x) + (y - u.y) * (y - u.y);
    if (d <= reach * reach) out.push({ x, y, d, id });
  };
  for (const s of m.sites) if (!s.throne && s.owner !== NEUTRAL && s.level > 0) add(s.x, s.y, s.id);
  for (const o of m.units) if (o.alive && o.owner !== NEUTRAL && o.rider < 0) add(o.x, o.y, 10000 + o.id);
  return out.sort((a, b) => a.d - b.d || a.id - b.id);
}

/** Caem as manchas cuja hora chegou. A última solta o chefe para andar de novo. */
function crash(m: Match, u: Unit, b: Boss, mark: BossMark): void {
  if (m.tick < mark.at) return;
  const c = m.cfg.boss;
  const now = mark.spots.filter((p) => m.tick >= p.at);
  if (now.length === 0) return;
  const damage = SPECIES[u.species].wildDamage;
  if (b.kind === 'verme') {
    // Saiu onde a marca estava.
    u.x = u.px = now[0].x;
    u.y = u.py = now[0].y;
    b.nextAt = m.tick + ticks(b.chain > 0 ? c.special.verme.restSec : c.dive.restSec * (b.fury ? c.fury.pace : 1));
  }
  const cold = mark.special ? c.special.geleira.freeze : c.chill;
  for (const p of now) {
    const at = (o: { x: number; y: number }, k: number) => (o.x - p.x) * (o.x - p.x) + (o.y - p.y) * (o.y - p.y) <= k * k;
    m.events.push({ type: 'crash', boss: b.kind, x: p.x, y: p.y, radius: p.r, special: mark.special });
    for (const o of m.units.slice()) {
      if (!o.alive || o.owner === NEUTRAL || o.rider >= 0 || (aloft(o) && b.kind !== 'brasa') || !at(o, p.r)) continue;
      const landed = hurt(m, o, NEUTRAL, damage, u.id, p.x, p.y);
      if (landed && o.alive && b.kind === 'geleira') o.frozenUntil = Math.max(o.frozenUntil, m.tick + ticks(cold));
    }
    // O especial e as cuspidas do Rei Dragão só pegam gente; os tentáculos do Kraken no golpe comum quebram também.
    if (mark.special || (p !== mark.spots[0] && b.kind !== 'kraken')) continue;
    for (const w of m.walls.slice()) if (at(w, p.r)) hitWall(m, w, NEUTRAL, c.stomp.wall);
    for (const s of m.sites) if (s.owner !== NEUTRAL && s.level > 0 && at(s, p.r + 0.6)) wreck(m, s);
  }
  mark.spots = mark.spots.filter((p) => m.tick < p.at);
  if (mark.spots.length === 0 && b.mark === mark) b.mark = null;
}

/** Posto vai embora, torre desce a posto, casa perde um pedaço e segura no fim. */
function wreck(m: Match, s: Site): void {
  const c = m.cfg.boss;
  s.lastHit = m.tick;
  if (s.throne) {
    const floor = s.maxHp * c.houseFloor;
    if (s.hp > floor) s.hp = Math.max(floor, s.hp - s.maxHp * c.stomp.house);
    if (s.hp < s.maxHp * 0.5) needHelp(m, m.empires[s.owner], 'house');
    return;
  }
  s.hp -= s.level === 2 ? c.stomp.tower : c.stomp.site;
  if (s.hp > 0) return;
  if (s.level === 2) fallTower(m, s, NEUTRAL);
  else sweepAway(m, null, s);
}

/** Um golpe nele. Guarda quem bateu quanto; no fim da vida ele se rende, no chão firme mais perto. */
export function woundBoss(m: Match, u: Unit, empire: number, damage: number): void {
  const b = m.boss;
  u.hp -= damage;
  u.lastHurt = m.tick;
  if (!b) return;
  b.hurt[empire] += damage;
  if (!b.fury && u.hp <= u.maxHp * m.cfg.boss.fury.at && u.hp > u.maxHp * m.cfg.boss.weakAt) {
    b.fury = true;
    m.events.push({ type: 'bossFury', boss: b.kind, x: u.x, y: u.y });
  }
  if (u.hp > u.maxHp * m.cfg.boss.weakAt) return;
  b.mark = null;
  dryLand(m, u);
  let by: Unit = u;
  let bestD = Infinity;
  for (const e of m.empires) {
    const h = m.byId.get(e.heroId)!;
    const d = (h.x - u.x) * (h.x - u.x) + (h.y - u.y) * (h.y - u.y);
    if (h.alive && d < bestD) {
      bestD = d;
      by = h;
    }
  }
  surrender(m, u, by);
  // Rendido, é de quem chegar com comida.
  u.captor = NEUTRAL;
  u.moodUntil = m.tick + ticks(m.cfg.boss.weakSec);
  share(m, b);
  m.events.push({ type: 'bossWeak', boss: b.kind, x: u.x, y: u.y });
}

/** As moedas de quem ajudou, conforme o dano de cada um. */
function share(m: Match, b: Boss): void {
  const total = b.hurt.reduce((a, v) => a + v, 0);
  if (total <= 0) return;
  for (const e of m.empires) {
    const coin = Math.round((m.cfg.boss.coin * b.hurt[e.id]) / total);
    b.hurt[e.id] = 0;
    if (!e.alive || coin <= 0) continue;
    e.coin += coin;
    e.stats.coins += coin;
    m.events.push({ type: 'bossShare', empire: e.id, coin });
  }
}

/** Ele anda por cima de água e montanha, mas só se rende onde dá para chegar a pé. */
function dryLand(m: Match, u: Unit): void {
  const ok = (x: number, y: number) => m.paths.landAt(x, y) > 0 && m.paths.walkable(x, y) && !m.empires.some((e) => e.alive && inYard(m.cfg.wall, m.sites[e.throneSite], Math.floor(x), Math.floor(y), 1));
  if (ok(u.x, u.y)) return;
  const cx = Math.floor(u.x);
  const cy = Math.floor(u.y);
  for (let r = 1; r < 30; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 1 || y < 1 || x >= m.map.w - 1 || y >= m.map.h - 1 || !ok(x + 0.5, y + 0.5)) continue;
        u.x = x + 0.5;
        u.y = y + 0.5;
        return;
      }
    }
  }
}

/** Domado ou caçado: a história dele nesta partida acabou. */
export function bossDone(m: Match, u: Unit, e: Empire, how: 'tame' | 'hunt'): void {
  if (!m.boss || !isBoss(u)) return;
  if (how === 'tame') {
    // No bando ele é forte, não invencível.
    u.maxHp = SPECIES[u.species].hp;
    u.hp = u.maxHp;
  }
  e.stats.bosses++;
  m.events.push({ type: 'bossOver', boss: m.boss.kind, how, empire: e.id, x: u.x, y: u.y });
  close(m);
}
