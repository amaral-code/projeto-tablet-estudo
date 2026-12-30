import { allied } from './team';
import { CIVS } from '../config/civs';
import { INCOME, TICK_RATE } from '../config/balance';
import { isBoss } from '../config/species';
import { SWEEP, weaponOf } from '../config/weapons';
import { bossUnit, truce, woundBoss } from './boss';
import type { SpatialGrid } from './grid';
import { eliminate } from './match';
import { clearSite, recountPosts } from './territory';
import { aloft } from './fly';
import { fell } from './ghost';
import { dismount, land, pushBack } from './move';
import { heroOf, ticks } from './units';
import { afterHit, afterSiteHit, blast, extraPick, secondChance } from './relics';
import { bonus, rankOf } from './mods';
import type { RelicId } from '../config/relics';
import { needHelp } from './wheel';
import { NEUTRAL, type Good, type Match, type ResourceNode, type Site, type Unit } from './types';

export function gatherHit(m: Match, u: Unit, node: ResourceNode): void {
  if (node.left <= 0) return;
  const e = m.empires[u.owner];
  const per = node.kind === 'stone' ? CIVS[e.civ].stonePerHit : 1;
  const amount = Math.min(node.left, per);
  const extra = extraPick(e) + weaponPick(e);
  node.left -= amount;
  e[node.kind] += amount + extra;
  e.stats.gathered[node.kind] += amount + extra;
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
    amount: amount + extra,
    extra,
    depleted: node.left <= 0,
  });
}

/** A arma da Lenhadora rende um recurso a mais a cada tantos golpes. */
function weaponPick(e: Match['empires'][number]): number {
  const every = e.armed ? weaponOf(e.hero).gatherEvery : undefined;
  return every && ++e.picks % every === 0 ? 1 : 0;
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

/** De onde vem o golpe. `near`: corpo a corpo. `relic`: não ativa mais nada. */
export interface Blow {
  near?: boolean;
  relic?: RelicId;
  /** Sobra do golpe da arma de herói em quem está em volta: machuca, mas não empurra nem acende relíquia. */
  sweep?: boolean;
}

export function attackUnit(m: Match, by: Unit, target: Unit, damage: number, { near = false, relic, sweep }: Blow = {}): void {
  // Quem já mirava o animal antes de alguém montar acerta quem está em cima.
  if (target.rider >= 0) target = m.byId.get(target.rider) ?? target;
  if (!target.alive) return;
  if (target.owner === NEUTRAL) {
    if (target.mood === 'weak') return;
    const boss = isBoss(target);
    if (boss) woundBoss(m, target, by.owner, damage);
    else target.hp -= damage;
    target.lastHurt = m.tick;
    m.events.push({ type: 'hit', unit: target.id, by: by.id, x: by.x, y: by.y, damage, relic });
    if (!relic && !sweep) {
      pushBack(m, by, target, damage);
      afterHit(m, by, target, damage, near);
    }
    if (boss) return;
    if (target.hp <= target.maxHp * m.cfg.beast.weakAt) surrender(m, target, by);
    else {
      target.mood = 'angry';
      target.foe = by.id;
      target.moodUntil = m.tick + ticks(m.cfg.beast.angrySec);
    }
    return;
  }
  const landed = hurt(m, target, by.owner, damage, by.id, by.x, by.y, relic);
  if (relic || sweep) return;
  pushBack(m, by, target, damage);
  if (landed) afterHit(m, by, target, damage, near);
}

/** Arma de herói: parte do golpe em quem está em volta do alvo. Animal manso ninguém provoca sem querer. */
export function sweepHit(m: Match, grid: SpatialGrid, u: Unit, foe: Unit, damage: number): void {
  const near: { o: Unit; d: number }[] = [];
  const peace = truce(m, u.x, u.y);
  grid.forNear(foe.x, foe.y, SWEEP.radius, (o, d) => {
    if (o !== foe && !allied(m, o.owner, u.owner) && (o.owner !== NEUTRAL ? !peace : o.mood === 'angry')) near.push({ o, d });
  });
  if (near.length === 0) return;
  near.sort((a, b) => a.d - b.d || a.o.id - b.o.id);
  for (const { o } of near.slice(0, SWEEP.foes)) attackUnit(m, u, o, damage * SWEEP.part, { sweep: true });
  m.events.push({ type: 'sweep', empire: u.owner, x: foe.x, y: foe.y });
}

/** Devolve se o golpe entrou. */
/** Parte do dano que não entra agora: vale o melhor escudo, eles não se somam. */
export function guard(m: Match, u: Unit): number {
  const ward = m.tick < u.wardUntil ? u.ward : 0;
  return u.owner !== NEUTRAL && m.tick < m.empires[u.owner].heartUntil ? Math.max(ward, m.cfg.rares.shield) : ward;
}

export function hurt(m: Match, target: Unit, byEmpire: number, damage: number, byUnit: number, x: number, y: number, relic?: RelicId): boolean {
  // No começo da arrancada nada acerta o herói.
  if (m.tick < target.safeUntil) return false;
  if (target.raft) damage *= m.cfg.move.raft.hurt;
  damage *= 1 - guard(m, target);
  if (target.kind === 'hero') damage *= 1 - rankOf(m, m.empires[target.owner]);
  target.hp -= damage;
  target.lastHurt = m.tick;
  target.straight = 0;
  m.events.push({ type: 'hit', unit: target.id, by: byUnit, x, y, damage, relic });
  if (target.mount >= 0 && ++target.mountHits >= (aloft(target) ? m.cfg.fly.hits : m.cfg.move.mount.hits)) dismount(m, target, true);
  if (target.hp <= 0 && !secondChance(m, target)) {
    knockOut(m, target, byEmpire, byUnit);
    // Só golpe comum acende a explosão: uma não puxa a outra sem fim.
    if (target.kind === 'soldier' && !relic) blast(m, target);
  }
  return true;
}

/** `foe`: quem deu o golpe final, quando foi uma criatura. `help`: se a queda oferece a roda da sorte. */
export function knockOut(m: Match, u: Unit, by: number, foe = -1, help = true): void {
  u.alive = false;
  u.hp = 0;
  u.path = null;
  u.target = -1;
  u.targetSite = -1;
  // O escudo acaba aqui, e não na volta: o que a roda dá a quem está caído ainda vale quando levanta.
  u.wardUntil = -1;
  const e = m.empires[u.owner];
  let returns = false;
  if (u.kind === 'hero') {
    dismount(m, u, true);
    land(m, u);
    e.cast = null;
    u.reviveAt = m.tick + ticks(m.cfg.hero.respawnSec);
    e.stats.heroDeaths++;
    returns = true;
    fell(m, u);
    if (help) needHelp(m, e, 'fallen');
  } else if (u.kind === 'beast' && isBoss(u)) {
    // Chefe domado que cai não volta.
    e.pets--;
  } else if (u.kind === 'beast') {
    u.reviveAt = m.tick + ticks(m.cfg.beast.reviveSec);
    returns = true;
  } else {
    e.soldiers--;
  }
  m.events.push({ type: 'down', unit: u.id, kind: u.kind, empire: u.owner, by, foe, x: u.x, y: u.y, returns });
}

/** O animal se rende. Os dois terrenos de escolha surgem de lado, à mesma distância do herói. */
export function surrender(m: Match, wolf: Unit, by: Unit): void {
  const c = m.cfg.beast;
  // Se foi o bando que o venceu, os terrenos saem virados para o herói: é ele quem escolhe.
  if (by.kind !== 'hero' && by.owner !== NEUTRAL && heroOf(m, by.owner).alive) by = heroOf(m, by.owner);
  wolf.hp = Math.max(1, wolf.hp);
  wolf.mood = 'weak';
  wolf.moodUntil = m.tick + ticks(c.weakSec);
  wolf.captor = by.owner;
  wolf.hunt = 0;
  wolf.tame = 0;
  placeChoice(m, wolf, by);
  m.events.push({ type: 'weak', unit: wolf.id, empire: by.owner });
}

/** Dezesseis direções prontas: as regras não calculam seno, que muda de aparelho para aparelho. */
const AROUND: readonly (readonly [number, number])[] = [
  [-1, 0], [1, 0], [0, 1], [0, -1], [-0.707, 0.707], [0.707, 0.707], [-0.707, -0.707], [0.707, -0.707],
  [-0.924, 0.383], [0.924, 0.383], [-0.924, -0.383], [0.924, -0.383], [-0.383, 0.924], [0.383, 0.924], [-0.383, -0.924], [0.383, -0.924],
];
const apart = (ax: number, ay: number, bx: number, by: number): number => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

/** O herói cabe parado aqui, na mesma terra, sem pedra, árvore nem construção no lugar? */
function room(m: Match, land: number, x: number, y: number): boolean {
  if (!m.paths.walkable(x, y) || (land > 0 && m.paths.landAt(x, y) !== land)) return false;
  const { w } = m.map;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const r = m.cfg.hero.radius;
  for (let ny = cy - 1; ny <= cy + 1; ny++) {
    for (let nx = cx - 1; nx <= cx + 1; nx++) {
      const k = ny * w + nx;
      if (m.paths.blocked[k] && apart(x, y, Math.min(nx + 1, Math.max(nx, x)), Math.min(ny + 1, Math.max(ny, y))) < r * r) return false;
      const node = m.nodeAt[k];
      if (node >= 0 && m.nodes[node].left > 0 && apart(x, y, m.nodes[node].x, m.nodes[node].y) < (r + m.cfg.nodes.radius) * (r + m.cfg.nodes.radius)) return false;
    }
  }
  const wide = m.cfg.building.solidRadius + r;
  return !m.sites.some((s) => s.owner !== NEUTRAL && apart(x, y, s.x, s.y) < wide * wide);
}

/** Onde ficam os terrenos de caçar e de domar em volta do animal rendido. */
function placeChoice(m: Match, wolf: Unit, by: Unit): void {
  const c = m.cfg.beast;
  // Do lado do animal, mesmo que o golpe tenha vindo do outro lado da água.
  const land = m.paths.landAt(wolf.x, wolf.y) || m.paths.landAt(by.x, by.y);
  const gap = 4.1 * c.choiceRadius * c.choiceRadius;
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
  const o = c.choiceOffset * (isBoss(wolf) ? 1.7 : wolf.giant ? 1.35 : 1);
  for (const [x, y] of tries) {
    // Espelha o segundo terreno em relação à linha herói-lobo.
    const along = x * dx + y * dy;
    const mx = -(x - along * dx) + along * dx;
    const my = -(y - along * dy) + along * dy;
    wolf.huntX = wolf.x + x * o;
    wolf.huntY = wolf.y + y * o;
    wolf.tameX = wolf.x + mx * o;
    wolf.tameY = wolf.y + my * o;
    if (apart(wolf.huntX, wolf.huntY, wolf.tameX, wolf.tameY) >= gap && room(m, land, wolf.huntX, wolf.huntY) && room(m, land, wolf.tameX, wolf.tameY)) return;
  }
  // Apertado entre pedra, água e árvore: procura em volta o par de lugares em que se consegue pisar, bem separados.
  const spots: [number, number][] = [];
  for (const k of [1, 1.4, 1.9]) for (const [x, y] of AROUND) if (room(m, land, wolf.x + x * o * k, wolf.y + y * o * k)) spots.push([wolf.x + x * o * k, wolf.y + y * o * k]);
  let best = 0;
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const [a, b] = [spots[i], spots[j]];
      // Longe um do outro até a conta do lado a lado; daí em diante vale o que vier primeiro, que é o mais perto do animal.
      const far = Math.min(4 * o * o, apart(a[0], a[1], b[0], b[1]));
      if (far <= best) continue;
      best = far;
      const [hunt, tame] = a[0] <= b[0] ? [a, b] : [b, a];
      [wolf.huntX, wolf.huntY] = hunt;
      [wolf.tameX, wolf.tameY] = tame;
    }
  }
}

/** Toda construção alheia pode cair: posto, torre e casa. */
export function attackable(m: Match, s: Site, by: number): boolean {
  return s.owner !== NEUTRAL && s.level > 0 && !allied(m, s.owner, by);
}

export function attackSite(m: Match, by: Unit, site: Site, damage: number, near = true): void {
  if (by.kind === 'hero' && site.throne) steal(m, site.owner, by.owner, m.cfg.throne.lootPerHit, site);
  // Quem devolve é o dono de antes do golpe: a torre pode cair agora.
  const was = { owner: site.owner, level: site.level, throne: site.throne, x: site.x, y: site.y };
  damageSite(m, site, by.owner, damage, by.kind === 'hero');
  afterSiteHit(m, by, damage, was, near);
}

/** Dinheiro do cofre que muda de mão. */
function steal(m: Match, from: number, to: number, part: number, at: { x: number; y: number }): void {
  const amount = Math.min(m.empires[from].coin, Math.ceil(m.empires[from].coin * part));
  if (amount <= 0) return;
  m.empires[from].coin -= amount;
  m.empires[to].coin += amount;
  m.empires[to].stats.looted += amount;
  m.events.push({ type: 'loot', empire: to, from, x: at.x, y: at.y, coin: amount });
}

/** Força do dano em construção: `siegeStart` no começo, 1 na hora do cerco, `siegeMax` no fim. */
export function siege(m: Match): number {
  const c = m.cfg.match;
  const sec = m.tick / TICK_RATE;
  if (sec < c.siegeFromSec) return c.siegeStart + (1 - c.siegeStart) * (sec / c.siegeFromSec);
  const k = (sec - c.siegeFromSec) / (c.siegeFullSec - c.siegeFromSec);
  return 1 + Math.min(1, Math.max(0, k)) * (c.siegeMax - 1);
}

/** O que passa deste golpe: a casa solta uma parte da vida por segundo, e o que vier acima disso não machuca. */
function endure(m: Match, site: Site, damage: number): number {
  const c = m.cfg.throne;
  site.strain = Math.max(0, site.strain - (site.maxHp * (m.tick - site.lastHit)) / ticks(c.holdSec));
  const pass = Math.min(damage, Math.max(0, site.maxHp * c.burst - site.strain));
  site.strain += pass;
  return pass;
}

export function damageSite(m: Match, site: Site, by: number, damage: number, hero = false): void {
  if (!attackable(m, site, by)) return;
  // A força do cerco vale para casa e torre. Posto é de madeira: apanha igual a partida inteira.
  if (site.level === 2) damage *= siege(m);
  else if (m.tick < site.exposedUntil) damage *= m.cfg.post.exposedFactor;
  if (site.throne) damage = endure(m, site, damage);
  site.hp -= damage;
  site.lastHit = m.tick;
  site.lastHitBy = by;
  m.events.push({ type: 'hitSite', site: site.id, by, damage, hero });
  if (site.throne && site.hp > 0 && site.hp < site.maxHp * 0.5) needHelp(m, m.empires[site.owner], 'house');
  if (site.hp > 0) return;
  if (site.throne) {
    m.empires[by].stats.thronesTaken++;
    steal(m, site.owner, by, 1, site);
    eliminate(m, site.owner, by, site);
    return;
  }
  const w = m.empires[by];
  if (site.level === 1) {
    // Posto derrubado: a terra fica livre, e quem o derrubou tem a vez para erguer o seu.
    const { owner } = site;
    w.stats.postsTaken++;
    clearSite(m, site);
    site.spoilBy = by;
    site.spoilUntil = m.tick + ticks(m.cfg.post.spoilSec);
    m.events.push({ type: 'postDown', empire: owner, by, site: site.id });
    recountPosts(m);
    return;
  }
  w.stats.towersTaken++;
  w.coin += m.cfg.tower.lootCoin;
  w.stats.looted += m.cfg.tower.lootCoin;
  m.events.push({ type: 'loot', empire: by, from: site.owner, x: site.x, y: site.y, coin: m.cfg.tower.lootCoin });
  fallTower(m, site, by);
}

/** Torre derrubada volta a ser posto, exposto por um tempo; a de canto some. */
export function fallTower(m: Match, site: Site, by: number): void {
  m.events.push({ type: 'towerDown', empire: site.owner, by, site: site.id });
  if (site.kind === 'corner') {
    site.owner = NEUTRAL;
    site.level = 0;
    site.hp = 0;
  } else {
    site.level = 1;
    site.maxHp = m.cfg.post.hp;
    site.hp = site.maxHp;
    site.exposedUntil = m.tick + ticks(m.cfg.post.exposedSec);
  }
  site.progress = 0;
  site.payer = NEUTRAL;
  recountPosts(m);
}

/** Torres e tronos atiram no inimigo mais próximo e se consertam quando ninguém bate. */
export function stepSites(m: Match, grid: SpatialGrid): void {
  const calm = ticks(m.cfg.building.regenDelaySec);
  const income = ticks(m.cfg.post.incomeEverySec);
  for (const s of m.sites) {
    if (s.owner === NEUTRAL) continue;
    // Cada posto rende num momento diferente, para não pingar tudo junto.
    const beat = m.tick + s.id * 17;
    if (s.kind === 'post' && beat % income === 0) earn(m, s, INCOME[(beat / income) % INCOME.length]);
    if (s.throne && beat % ticks(m.cfg.throne.coinEverySec / m.empires[s.owner].house) === 0) earn(m, s, 'coin');
    if (s.hp < s.maxHp && m.tick - s.lastHit > calm && m.tick >= s.exposedUntil) s.hp = Math.min(s.maxHp, s.hp + m.cfg.post.regenPerSec / TICK_RATE);
    if (s.level < 2 || m.tick < s.readyAt) continue;
    const c = s.throne ? m.cfg.throne : m.cfg.tower;
    let best: Unit | null = null;
    let bestD = Infinity;
    // Com o chefe ao alcance, torre e casa atiram nele e dão trégua a quem veio ajudar.
    const beast = bossUnit(m);
    if (beast && beast.mood !== 'weak' && (beast.x - s.x) * (beast.x - s.x) + (beast.y - s.y) * (beast.y - s.y) <= c.range * c.range) best = beast;
    else {
      grid.forNear(s.x, s.y, c.range, (u, d2) => {
        if (u.owner === NEUTRAL || allied(m, u.owner, s.owner) || d2 >= bestD) return;
        best = u;
        bestD = d2;
      });
      if (best && truce(m, (best as Unit).x, (best as Unit).y)) best = null;
    }
    const target = best as Unit | null;
    if (!target) {
      // Reavalia algumas vezes por segundo, não a cada passo.
      s.readyAt = m.tick + 4;
      continue;
    }
    s.readyAt = m.tick + ticks(c.attackEverySec);
    m.events.push({ type: 'shot', site: s.id, x: target.x, y: target.y });
    const owner = m.empires[s.owner];
    const damage = s.throne ? m.cfg.throne.damage[owner.house - 1] : m.cfg.tower.damage * (1 + bonus(m, 'damage', owner, 'tower', null));
    if (target.owner === NEUTRAL) {
      woundBoss(m, target, s.owner, damage);
      m.events.push({ type: 'hit', unit: target.id, by: -1, x: s.x, y: s.y, damage });
    } else hurt(m, target, s.owner, damage, -1, s.x, s.y);
  }
  if (m.tick % 30 === 0) {
    for (const w of m.walls) if (w.hp < w.maxHp && m.tick - w.lastHit > calm) w.hp = Math.min(w.maxHp, w.hp + m.cfg.wall.regenPerSec);
  }
}

function earn(m: Match, s: Site, kind: Good): void {
  const e = m.empires[s.owner];
  e[kind]++;
  if (kind === 'coin') e.stats.coins++;
  m.events.push({ type: 'income', empire: s.owner, site: s.id, kind });
}
