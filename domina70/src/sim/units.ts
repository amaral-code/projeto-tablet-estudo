import { allied } from './team';
import { TICK_RATE } from '../config/balance';
import { CIVS } from '../config/civs';
import { growthOf, isBoss, SPECIES, type SpeciesId } from '../config/species';
import type { SpatialGrid } from './grid';
import { hitWall, stepAside, wallInReach } from './base';
import { asleep, stepNap } from './bed';
import { guardSpots, onGuard } from './guard';
import { bossUnit, truce } from './boss';
import { attackable, attackSite, attackUnit, gatherHit, sweepHit } from './combat';
import { bonus, hasteOf, hitPower, pace } from './mods';
import { aloft, breathe, comeDown, glide, takeOff } from './fly';
import { carry, countRun, stepRaft, useDash } from './move';
import { openSea } from './isles';
import { floodedArea } from './disasters';
import { usePower } from './powers';
import { dropFire, heroStruck } from './relics';
import { NEUTRAL, type Command, type Match, type Site, type Unit, type UnitKind } from './types';

const DT = 1 / TICK_RATE;
export const ticks = (sec: number): number => Math.max(1, Math.round(sec * TICK_RATE));

/** Números de quem luta. O animal soma a espécie com o tamanho. */
export interface Fighter {
  hp: number;
  damage: number;
  attackEverySec: number;
  speed: number;
  reach: number;
  radius: number;
}
const beasts = new Map<string, Fighter>();
export function fighterOf(m: Match, u: { kind: UnitKind; species: SpeciesId; giant: boolean }): Fighter {
  if (u.kind !== 'beast') return m.cfg.soldier;
  const key = `${u.species}${u.giant ? '+' : ''}`;
  let f = beasts.get(key);
  if (!f) {
    const s = SPECIES[u.species];
    const k = growthOf(u);
    f = k.size > 1 ? { hp: s.hp * k.hp, damage: s.damage * k.damage, attackEverySec: s.attackEverySec, speed: s.speed, reach: s.reach * k.reach, radius: 0.62 } : s;
    beasts.set(key, f);
  }
  return f;
}

export function spawnUnit(m: Match, kind: UnitKind, owner: number, x: number, y: number, species: SpeciesId = 'lobo', giant = false): Unit {
  const c = kind === 'hero' ? m.cfg.hero : fighterOf(m, { kind, species, giant });
  const hp = kind === 'soldier' && owner >= 0 ? c.hp * (1 + (m.empires[owner]?.elite ?? 0) * m.cfg.works.elite.hp) : c.hp;
  // Quem se alista nasce ao lado do posto ou do herói. Se ali é água, pedra ou muro, nasce onde o herói está.
  if (kind !== 'hero' && owner >= 0 && m.paths?.blocked[Math.floor(y) * m.map.w + Math.floor(x)]) {
    const hero = heroOf(m, owner);
    if (hero.alive && !hero.raft) ({ x, y } = hero);
  }
  const u: Unit = {
    id: m.nextUnitId++,
    kind,
    owner,
    x,
    y,
    px: x,
    py: y,
    vx: 0,
    vy: 0,
    face: 1,
    hp,
    maxHp: hp,
    radius: c.radius,
    alive: true,
    reviveAt: 0,
    readyAt: 0,
    lastHurt: -10000,
    species,
    giant,
    frozenUntil: -1,
    tool: 'axe',
    dashUntil: 0,
    dashX: 0,
    dashY: 0,
    dashAt: 0,
    safeUntil: 0,
    wardUntil: -1,
    ward: 0,
    headX: 0,
    headY: 1,
    slot: 0,
    straight: 0,
    dirX: 0,
    dirY: 0,
    kx: 0,
    ky: 0,
    pushAt: 0,
    raft: 0,
    nap: 0,
    sail: false,
    shove: 0,
    mount: -1,
    rider: -1,
    mountHits: 0,
    air: 0,
    wind: 0,
    evolved: 0,
    target: -1,
    targetSite: -1,
    path: null,
    pathAt: 0,
    repathAt: 0,
    mood: 'calm',
    moodUntil: 0,
    foe: -1,
    captor: NEUTRAL,
    huntX: 0,
    huntY: 0,
    tameX: 0,
    tameY: 0,
    hunt: 0,
    tame: 0,
    homeX: x,
    homeY: y,
    goX: x,
    goY: y,
  };
  m.units.push(u);
  m.byId.set(u.id, u);
  return u;
}

export function heroOf(m: Match, empire: number): Unit {
  return m.byId.get(m.empires[empire].heroId)!;
}

/** Frente do trono: onde o herói nasce, o exército se reúne e se recruta. */
export function padOf(m: Match, s: Site): { x: number; y: number } {
  return { x: s.x, y: s.y + m.cfg.pad.offset };
}

/** O chão livre mais perto de um ponto, em qualquer terra. */
export function nearestLanding(m: Match, x: number, y: number): { x: number; y: number } {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const { w, h } = m.map;
  for (let r = 0; r < Math.max(w, h); r++) {
    let best = -1;
    let bestD = Infinity;
    for (let ny = Math.max(1, cy - r); ny <= Math.min(h - 2, cy + r); ny++) {
      for (let nx = Math.max(1, cx - r); nx <= Math.min(w - 2, cx + r); nx++) {
        if (Math.max(Math.abs(nx - cx), Math.abs(ny - cy)) !== r) continue;
        const i = ny * w + nx;
        if (m.paths.blocked[i] || m.map.land[i] === 0 || m.paths.building[i] === 2 || m.nodeAt[i] >= 0) continue;
        const d = (nx + 0.5 - x) * (nx + 0.5 - x) + (ny + 0.5 - y) * (ny + 0.5 - y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    if (best >= 0) return { x: (best % w) + 0.5, y: Math.floor(best / w) + 0.5 };
  }
  return { x, y };
}

export function ownerAt(m: Match, x: number, y: number): number {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= m.map.w || cy >= m.map.h) return NEUTRAL;
  return m.owner[cy * m.map.w + cx];
}

/** Anda e resolve água, montanha, construções e, para o herói, recursos sólidos. */
export function move(m: Match, u: Unit, vx: number, vy: number): void {
  u.vx = vx;
  u.vy = vy;
  if (vx > 0.3) u.face = 1;
  else if (vx < -0.3) u.face = -1;
  if (vx !== 0 || vy !== 0) {
    u.x += vx * DT;
    u.y += vy * DT;
  }
  if (u.kx !== 0 || u.ky !== 0) {
    u.x += u.kx * DT;
    u.y += u.ky * DT;
    u.kx = u.kx * u.kx < 0.05 ? 0 : u.kx * 0.6;
    u.ky = u.ky * u.ky < 0.05 ? 0 : u.ky * 0.6;
  }
  settle(m, u);
}

export function settle(m: Match, u: Unit): void {
  collide(m, u);
  if (u.sail) u.raft = m.paths.float[Math.floor(u.y) * m.map.w + Math.floor(u.x)] ? 2 : 0;
}

/** Empurrado pela construção para o muro e pelo muro de volta para ela, ninguém sairia mais: a torre de canto sobe com gente em cima. */
const WEDGED = 0.75;

function collide(m: Match, u: Unit): void {
  walls(m, u);
  if (aloft(u)) return;
  const near = m.siteNear[Math.floor(u.y) * m.map.w + Math.floor(u.x)];
  if (near < 0 || m.sites[near].owner === NEUTRAL) return;
  const s = m.sites[near];
  const r = m.cfg.building.solidRadius + u.radius;
  if ((u.x - s.x) * (u.x - s.x) + (u.y - s.y) * (u.y - s.y) >= r * r * WEDGED * WEDGED) return;
  stepAside(m, u, s.kind === 'corner' ? m.sites[s.base] : null, allied(m, u.owner, s.owner), { x: s.x, y: s.y, r });
}

/** Põe `u` para fora de água, muro, casa e recurso. O desenho usa com uma cópia do herói, que não é da partida. */
export function walls(m: Match, u: Unit): void {
  const { w, h } = m.map;
  const { blocked, float } = m.paths;
  u.x = Math.min(w - 0.5, Math.max(0.5, u.x));
  u.y = Math.min(h - 0.5, Math.max(0.5, u.y));
  if (aloft(u)) return;
  const cx = Math.floor(u.x);
  const cy = Math.floor(u.y);
  const cell = cy * w + cx;

  const near = m.siteNear[cell];
  if (near >= 0 && m.sites[near].owner !== NEUTRAL) {
    pushOut(u, m.sites[near].x, m.sites[near].y, m.cfg.building.solidRadius + u.radius);
  }
  if (u.kind === 'hero') {
    for (let y = Math.max(0, cy - 1); y <= Math.min(h - 1, cy + 1); y++) {
      for (let x = Math.max(0, cx - 1); x <= Math.min(w - 1, cx + 1); x++) {
        const n = m.nodeAt[y * w + x];
        if (n >= 0 && m.nodes[n].left > 0) pushOut(u, m.nodes[n].x, m.nodes[n].y, m.cfg.nodes.radius + u.radius);
      }
    }
  }
  if (!m.nearBlocked[cell]) return;
  for (let y = Math.max(0, cy - 1); y <= Math.min(h - 1, cy + 1); y++) {
    for (let x = Math.max(0, cx - 1); x <= Math.min(w - 1, cx + 1); x++) {
      if (!blocked[y * w + x] || ((u.raft || u.sail) && float[y * w + x])) continue;
      const qx = Math.min(x + 1, Math.max(x, u.x));
      const qy = Math.min(y + 1, Math.max(y, u.y));
      const dx = u.x - qx;
      const dy = u.y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= u.radius * u.radius) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const k = (u.radius - d) / d;
        u.x += dx * k;
        u.y += dy * k;
      } else {
        // Centro dentro da água ou do muro: volta para a última posição boa.
        u.x = u.px;
        u.y = u.py;
      }
    }
  }
}

function pushOut(u: Unit, x: number, y: number, r: number): void {
  const dx = u.x - x;
  const dy = u.y - y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  if (d2 < 1e-6) {
    u.y = y + r;
    return;
  }
  const k = r / Math.sqrt(d2);
  u.x = x + dx * k;
  u.y = y + dy * k;
}

/** A que velocidade o herói anda aqui e agora. O desenho usa a mesma conta para responder ao comando na hora. */
export function heroPace(m: Match, u: Unit): number {
  const c = m.cfg.hero;
  const e = m.empires[u.owner];
  let speed = u.raft ? c.speed * hasteOf(m, u.owner) * m.cfg.move.raft.speed : pace(m, u, c.speed);
  if (aloft(u)) speed *= m.cfg.fly.speed;
  if (e.cast) speed *= m.cfg.aim.slow;
  if (ownerAt(m, u.x, u.y) === u.owner) speed *= CIVS[e.civ].homeSpeedFactor;
  return speed;
}

export function stepHero(m: Match, grid: SpatialGrid, u: Unit, cmd: Command): void {
  const c = m.cfg.hero;
  let { dx, dy } = cmd;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (!(len > 0.05)) {
    dx = 0;
    dy = 0;
  } else if (len > 1) {
    dx /= len;
    dy /= len;
  }
  if (len > 0.3) {
    u.headX += (dx - u.headX) * 0.1;
    u.headY += (dy - u.headY) * 0.1;
  }
  const e = m.empires[u.owner];
  if (stepNap(m, grid, u, cmd, dx === 0 && dy === 0)) return;
  takeOff(m, u, len);
  if (cmd.dash && !(aloft(u) && len <= 0.05 && comeDown(m, u))) useDash(m, u, dx, dy);
  if (m.tick < u.dashUntil) {
    const v = (m.cfg.move.dash.cells * TICK_RATE) / ticks(m.cfg.move.dash.sec);
    move(m, u, u.dashX * v, u.dashY * v);
    dropFire(m, u);
    return;
  }
  if (aloft(u)) {
    const speed = heroPace(m, u);
    glide(m, u, dx * speed, dy * speed, speed);
    if (cmd.power && m.tick >= e.powerAt && !e.cast) usePower(m, grid, u);
    if (aloft(u)) breathe(m, grid, u);
    return;
  }
  stepRaft(m, u, dx, dy);
  countRun(m, u, dx, dy);
  const speed = heroPace(m, u);
  move(m, u, dx * speed, dy * speed);
  // Na jangada não se luta nem se coleta.
  if (u.raft) return;
  if (cmd.power && m.tick >= e.powerAt && !e.cast) usePower(m, grid, u);

  if (cmd.tool && cmd.tool !== u.tool) {
    u.tool = cmd.tool;
    // Trocar de ferramenta custa um instante: não dá para somar dois golpes no mesmo segundo.
    u.readyAt = Math.max(u.readyAt, m.tick + 6);
  }
  if (m.tick < u.readyAt) return;
  const t = m.cfg.tools[u.tool];
  const strike = (x: number) => {
    u.readyAt = m.tick + ticks(t.everySec);
    face(u, x);
  };
  const far = Math.max(c.reach + 0.35, t.range);
  const foe = nearestFoe(m, grid, u, far, true);
  if (foe) {
    if (foe.owner === NEUTRAL) {
      // O bando ajuda a bater no animal que o herói escolheu.
      u.foe = foe.id;
      u.moodUntil = m.tick + ticks(m.cfg.beast.angrySec);
    }
    strike(foe.x);
    if (t.range > 0) m.events.push({ type: 'arrow', unit: u.id, x: foe.x, y: foe.y });
    const power = hitPower(m, u, t.damage);
    attackUnit(m, u, foe, power, { near: t.range === 0 });
    if (e.armed) sweepHit(m, grid, u, foe, power);
    heroStruck(m, u, foe.x, foe.y, foe);
    return;
  }
  const site = enemySiteInReach(m, u, Math.max(c.reach, t.range - 1));
  if (site) {
    strike(site.x);
    if (t.range > 0) m.events.push({ type: 'arrow', unit: u.id, x: site.x, y: site.y - 0.4 });
    attackSite(m, u, site, hitPower(m, u, t.site, true), t.range === 0);
    heroStruck(m, u, site.x, site.y, null);
    return;
  }
  const wall = t.range > 0 ? null : wallInReach(m, u.x, u.y, u.owner, c.reach);
  if (wall) {
    strike(wall.x);
    hitWall(m, wall, u.owner, hitPower(m, u, t.site, true), true);
    return;
  }
  // Montado não coleta.
  const node = u.mount >= 0 ? -1 : nodeInReach(m, u, c.reach);
  if (node < 0) return;
  const n = m.nodes[node];
  if (n.kind !== 'food' && u.tool !== 'axe') {
    // Árvore e pedra só com o machado na mão. O aviso não repete a cada golpe.
    u.readyAt = m.tick + ticks(0.8);
    m.events.push({ type: 'wrongTool', empire: u.owner, node, kind: n.kind });
    return;
  }
  strike(n.x);
  gatherHit(m, u, n);
}

/** Estrada acelera só o dono da terra onde ela passa. */
export function onRoad(m: Match, u: Unit): boolean {
  const cell = Math.floor(u.y) * m.map.w + Math.floor(u.x);
  return m.road[cell] === 1 && allied(m, m.owner[cell], u.owner);
}

function face(u: Unit, x: number): void {
  if (x > u.x + 0.05) u.face = 1;
  else if (x < u.x - 0.05) u.face = -1;
}

/**
 * Quem está ao alcance desta unidade. O herói bate em qualquer animal; o bando, só no que o herói está batendo e no que
 * veio para cima de alguém do império. Perto do chefe secreto só ele é alvo.
 */
export function nearestFoe(m: Match, grid: SpatialGrid, u: Unit, r: number, animals: boolean): Unit | null {
  let best: Unit | null = null;
  let bestD = Infinity;
  const peace = truce(m, u.x, u.y);
  const hero = animals ? u : heroOf(m, u.owner);
  const prey = m.tick < hero.moodUntil ? hero.foe : -1;
  const boss = bossUnit(m);
  if (boss && boss.mood !== 'weak') {
    // Ele é grande: conta-se da beira dele, não do meio.
    const reach = r + boss.radius;
    const d2 = (boss.x - u.x) * (boss.x - u.x) + (boss.y - u.y) * (boss.y - u.y);
    if (d2 <= reach * reach) return boss;
  }
  grid.forNear(u.x, u.y, r, (o, d2) => {
    if (allied(m, o.owner, u.owner)) return;
    // Quem voa só apanha de flecha, de torre, de poder e de outro que voe.
    if (aloft(o) && !(u.kind === 'hero' && (u.tool === 'bow' || aloft(u)))) return;
    if (o.owner === NEUTRAL) {
      if (o.mood === 'weak') return;
      if (!animals && o.id !== prey && !(o.mood === 'angry' && m.byId.get(o.foe)?.owner === u.owner)) return;
    } else if (peace) return;
    // Animal calmo fica por último: flecha perdida não compra briga com o urso que só passava.
    const d = o.owner === NEUTRAL && o.mood === 'calm' ? d2 + 1000 : d2;
    if (d >= bestD) return;
    best = o;
    bestD = d;
  });
  return best;
}

export function enemySiteInReach(m: Match, u: Unit, reach: number): Site | null {
  const id = m.siteNear[Math.floor(u.y) * m.map.w + Math.floor(u.x)];
  if (id < 0) return null;
  const s = m.sites[id];
  if (!attackable(m, s, u.owner)) return null;
  const r = reach + m.cfg.building.solidRadius;
  return (s.x - u.x) * (s.x - u.x) + (s.y - u.y) * (s.y - u.y) <= r * r ? s : null;
}

export function nodeInReach(m: Match, u: Unit, reach: number): number {
  const { w, h } = m.map;
  const r = Math.ceil(reach);
  const cx = Math.floor(u.x);
  const cy = Math.floor(u.y);
  let best = -1;
  let bestD = reach * reach;
  for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) {
      const n = m.nodeAt[y * w + x];
      if (n < 0 || m.nodes[n].left <= 0) continue;
      const d2 = (m.nodes[n].x - u.x) * (m.nodes[n].x - u.x) + (m.nodes[n].y - u.y) * (m.nodes[n].y - u.y);
      if (d2 < bestD) {
        bestD = d2;
        best = n;
      }
    }
  }
  return best;
}

/** Soldado e lobo domado: brigam perto do herói, ajudam a coletar e seguem o bando. */
export function stepAlly(m: Match, grid: SpatialGrid, u: Unit): void {
  if (u.rider >= 0) {
    carry(m, u);
    if (u.rider >= 0) return;
  }
  const e = m.empires[u.owner];
  const hero = heroOf(m, u.owner);
  const c = fighterOf(m, u);
  const zone = m.cfg[u.kind as 'soldier' | 'beast'];
  const guard = onGuard(m, e);
  // De guarda, quem manda é a casa: a tropa cobre a base inteira, e não só a volta do herói.
  const rally = guard ? m.sites[e.throneSite] : hero.alive ? hero : padOf(m, m.sites[e.throneSite]);
  const fromHero2 = (u.x - rally.x) * (u.x - rally.x) + (u.y - rally.y) * (u.y - rally.y);

  setSail(m, u, hero, rally);
  // Na água anda no passo da jangada do herói, com um pouco mais para alcançar.
  const speed = u.raft ? m.cfg.hero.speed * hasteOf(m, u.owner) * m.cfg.move.raft.speed * 1.08 : pace(m, u, c.speed);

  if (u.raft) u.target = u.targetSite = -1;
  else if ((m.tick + u.id) % 6 === 0) pickTarget(m, grid, u, zone.sight, zone.leash, fromHero2, rally);

  const foe = u.target >= 0 ? m.byId.get(u.target) : undefined;
  if (foe && foe.alive && !aloft(foe) && !allied(m, foe.owner, u.owner) && foe.mood !== 'weak') {
    chase(m, u, foe.x, foe.y, c.reach + foe.radius * 0.5, speed, () => attackUnit(m, u, foe, hitPower(m, u, c.damage), { near: true }), c.attackEverySec);
    return;
  }
  u.target = -1;
  if (u.targetSite >= 0) {
    const s = m.sites[u.targetSite];
    if (attackable(m, s, u.owner)) {
      const reach = m.cfg.building.solidRadius + c.reach * 0.8;
      chase(m, u, s.x, s.y, reach, speed, () => attackSite(m, u, s, hitPower(m, u, c.damage, true)), c.attackEverySec);
      return;
    }
    u.targetSite = -1;
  }

  if (guard) {
    const spot = guardSpots(m.cfg, e.door)[u.slot];
    if (spot) {
      standGuard(m, u, rally.x + spot.x, rally.y + spot.y, speed);
      return;
    }
  }

  if (u.kind === 'soldier' && !u.raft && hero.alive && m.tick >= u.readyAt && fromHero2 < 16) {
    const n = nodeInReach(m, u, m.cfg.soldier.gatherRange);
    const handy = n >= 0 && (m.nodes[n].kind === 'food' || hero.tool === 'axe');
    // Só ajuda no que o herói está perto de fazer, para o bando não se espalhar.
    if (handy) {
      const node = m.nodes[n];
      const heroNear = (node.x - hero.x) * (node.x - hero.x) + (node.y - hero.y) * (node.y - hero.y) < 4;
      if (heroNear) {
        chase(m, u, node.x, node.y, 1, speed, () => gatherHit(m, u, node), m.cfg.soldier.gatherEverySec);
        return;
      }
    }
  }

  // Seguir: cada um tem o seu lugar na meia-lua. Com parede ou água no lugar, junta em volta do herói.
  if (hero.alive) {
    if ((m.tick + u.id) % 6 === 0) placeInBand(m, hero, u);
    if (u.goX !== 0 || u.goY !== 0) {
      const tx = hero.x + u.goX;
      const ty = hero.y + u.goY;
      const off2 = (tx - u.x) * (tx - u.x) + (ty - u.y) * (ty - u.y);
      const calm = hero.vx * hero.vx + hero.vy * hero.vy < 0.2;
      if (off2 < m.cfg.formation.still * m.cfg.formation.still || (calm && off2 < 0.3 && u.vx === 0 && u.vy === 0)) {
        move(m, u, calm ? 0 : hero.vx, calm ? 0 : hero.vy);
        return;
      }
      walkTo(m, u, tx, ty, speed * (off2 > 4 ? 1.3 : 1.1));
      return;
    }
  }
  const crowd = 1.1 + 0.28 * Math.sqrt(e.soldiers + e.pets);
  const stop = crowd + (u.kind === 'beast' ? 0.5 : 0);
  // Com o herói já em terra, ninguém fica boiando na beirada.
  if (fromHero2 <= stop * stop && (!u.raft || hero.raft)) {
    u.path = null;
    move(m, u, 0, 0);
    return;
  }
  const hurry = fromHero2 > 36 ? 1.3 : 1;
  walkTo(m, u, rally.x, rally.y, speed * hurry);
}

/**
 * O bando atravessa o mar junto com o herói: cada ajudante tem a sua jangada quando o herói está em mar aberto ou
 * em outra terra. No rio do continente nada muda, ele dá a volta: é para isso que serve a ponte.
 */
function setSail(m: Match, u: Unit, hero: Unit, rally: { x: number; y: number }): void {
  const wet = m.paths.float[Math.floor(u.y) * m.map.w + Math.floor(u.x)] === 1;
  const away = m.paths.landAt(rally.x, rally.y);
  const sail = wet || (m.disaster !== null && (floodedArea(m, u.x, u.y) || floodedArea(m, rally.x, rally.y))) || (away === 0 ? hero.raft === 2 && openSea(m.map, hero.x, hero.y) : away !== m.paths.landAt(u.x, u.y));
  if (sail !== u.sail) {
    u.sail = sail;
    // Parou de navegar já em terra: guarda a jangada, senão ficaria em cima dela para sempre.
    if (!sail) u.raft = 0;
    u.path = null;
    u.repathAt = 0;
  }
}

/** Vai até o seu lugar na guarda e fica olhando para fora. */
function standGuard(m: Match, u: Unit, x: number, y: number, speed: number): void {
  const off2 = (x - u.x) * (x - u.x) + (y - u.y) * (y - u.y);
  const still = m.cfg.formation.still;
  if (off2 < still * still || (off2 < 0.3 && u.vx === 0 && u.vy === 0)) {
    u.path = null;
    move(m, u, 0, 0);
    face(u, x < m.sites[m.empires[u.owner].throneSite].x ? u.x - 1 : u.x + 1);
    return;
  }
  walkTo(m, u, x, y, speed);
}

/** Distribui o bando pelos anéis: soldados perto do herói, animais por fora. */
export function formUp(m: Match): void {
  const next = m.empires.map(() => 0);
  const beasts = m.empires.map((e) => e.soldiers);
  for (const u of m.units) {
    if (!u.alive || u.owner === NEUTRAL || u.kind === 'hero' || u.rider >= 0) continue;
    u.slot = u.kind === 'soldier' ? next[u.owner]++ : beasts[u.owner]++;
  }
}

/** Escreve em `goX, goY` o lugar do ajudante em relação ao herói, ou zero se ali não dá para ficar. */
function placeInBand(m: Match, hero: Unit, u: Unit): void {
  const c = m.cfg.formation;
  let ring = 0;
  let left = u.slot;
  let r = c.first;
  let room = 0;
  for (; ring < 12; ring++) {
    r = c.first + ring * c.ring;
    room = Math.floor((3.1416 * r) / c.gap) + 1;
    if (left < room) break;
    left -= room;
  }
  const d = Math.sqrt(hero.headX * hero.headX + hero.headY * hero.headY);
  const bx = d < 0.05 ? 0 : -hero.headX / d;
  const by = d < 0.05 ? -1 : -hero.headY / d;
  // Do meio para as pontas: 0, 1, -1, 2, -2... `t` de -1 a 1 percorre meia volta sem usar seno.
  const step = left % 2 === 1 ? (left + 1) / 2 : -left / 2;
  const t = room > 1 ? (step * 2) / (room - (room % 2 === 0 ? 0 : 1)) : 0;
  const back = (1 - t * t) / (1 + t * t);
  const side = (2 * t) / (1 + t * t);
  u.goX = (bx * back - by * side) * r;
  u.goY = (by * back + bx * side) * r;
  if (!m.paths.clear(hero.x, hero.y, hero.x + u.goX, hero.y + u.goY, u.sail && hero.raft === 2)) u.goX = u.goY = 0;
}

function pickTarget(
  m: Match,
  grid: SpatialGrid,
  u: Unit,
  sight: number,
  leash: number,
  fromHero2: number,
  rally: { x: number; y: number },
): void {
  u.target = -1;
  u.targetSite = -1;
  if (fromHero2 > leash * leash) return;
  const foe = nearestFoe(m, grid, u, sight, false);
  const land = m.paths.landAt(u.x, u.y);
  // Quem está na água ou em outra terra não se alcança a pé.
  if (foe && m.paths.landAt(foe.x, foe.y) === land) {
    const d2 = (foe.x - rally.x) * (foe.x - rally.x) + (foe.y - rally.y) * (foe.y - rally.y);
    if (d2 <= leash * leash) {
      u.target = foe.id;
      return;
    }
  }
  const reach = sight + 0.8;
  let bestD = reach * reach;
  for (const s of m.sites) {
    // Quase todos estão longe: descarta com uma conta só.
    if (Math.abs(s.x - u.x) >= reach || Math.abs(s.y - u.y) >= reach || !attackable(m, s, u.owner) || m.paths.landAt(s.x, s.y) !== land) continue;
    const d2 = (s.x - u.x) * (s.x - u.x) + (s.y - u.y) * (s.y - u.y);
    const h2 = (s.x - rally.x) * (s.x - rally.x) + (s.y - rally.y) * (s.y - rally.y);
    if (d2 < bestD && h2 < 25) {
      bestD = d2;
      u.targetSite = s.id;
    }
  }
}

function chase(
  m: Match,
  u: Unit,
  x: number,
  y: number,
  reach: number,
  speed: number,
  act: () => void,
  everySec: number,
): void {
  const d2 = (x - u.x) * (x - u.x) + (y - u.y) * (y - u.y);
  if (d2 > reach * reach) {
    walkTo(m, u, x, y, speed);
    return;
  }
  move(m, u, 0, 0);
  if (m.tick < u.readyAt) return;
  u.readyAt = m.tick + ticks(everySec);
  face(u, x);
  act();
}

/** Vai em linha reta quando dá; quando há água ou montanha no meio, procura caminho uma vez por segundo. */
export function walkTo(m: Match, u: Unit, x: number, y: number, speed: number): void {
  if ((m.tick + u.id) % 5 === 0 || u.repathAt === 0) {
    if (m.paths.clear(u.x, u.y, x, y, u.sail)) {
      u.path = null;
      u.repathAt = m.tick + 5;
    } else if (!u.path || m.tick >= u.repathAt) {
      u.path = m.paths.find(u.x, u.y, x, y, u.sail);
      u.pathAt = 0;
      u.repathAt = m.tick + 30 + (u.id % 11);
    }
  }
  let tx = x;
  let ty = y;
  if (u.path) {
    const next = advance(m, u, u.path);
    if (next) {
      tx = next.x;
      ty = next.y;
    }
  }
  const dx = tx - u.x;
  const dy = ty - u.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.02) {
    move(m, u, 0, 0);
    return;
  }
  const v = Math.min(speed, d * TICK_RATE);
  move(m, u, (dx / d) * v, (dy / d) * v);
}

function advance(m: Match, u: Unit, path: number[]): { x: number; y: number } | null {
  const { w } = m.map;
  while (u.pathAt < path.length) {
    const c = path[u.pathAt];
    const x = (c % w) + 0.5;
    const y = Math.floor(c / w) + 0.5;
    const close = (x - u.x) * (x - u.x) + (y - u.y) * (y - u.y) < 0.3;
    if (!close) return { x, y };
    u.pathAt++;
  }
  u.path = null;
  return null;
}

/** Lobo selvagem: passeia, revida e, enfraquecido, espera a decisão do herói. */
export function stepWild(m: Match, u: Unit): void {
  const c = m.cfg.beast;
  if (u.sail) {
    // A enchente pegou: boia parado até a água baixar. Se é água de sempre, nada para casa.
    const dx = u.homeX - u.x;
    const dy = u.homeY - u.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (m.disaster || d < 0.3) move(m, u, 0, 0);
    else move(m, u, (dx / d) * c.calmSpeed, (dy / d) * c.calmSpeed);
    u.sail = u.raft > 0;
    return;
  }
  if (u.mood === 'weak') {
    move(m, u, 0, 0);
    if (m.tick >= u.moodUntil) {
      u.mood = 'calm';
      u.hp = u.maxHp;
      u.captor = NEUTRAL;
      u.hunt = 0;
      u.tame = 0;
      m.events.push({ type: 'recovered', unit: u.id });
    }
    return;
  }
  if (u.mood === 'angry') {
    const foe = m.byId.get(u.foe);
    const away2 = (u.x - u.homeX) * (u.x - u.homeX) + (u.y - u.homeY) * (u.y - u.homeY);
    if (!foe || !foe.alive || aloft(foe) || m.tick >= u.moodUntil || away2 > 100) {
      u.mood = 'calm';
      u.goX = u.homeX;
      u.goY = u.homeY;
    } else {
      const k = SPECIES[u.species];
      const damage = k.wildDamage * growthOf(u).damage;
      chase(m, u, foe.x, foe.y, fighterOf(m, u).reach, k.wildSpeed, () => attackUnit(m, u, foe, damage, { near: true }), c.wildAttackEverySec);
      return;
    }
  }
  if (u.hp < u.maxHp && m.tick - u.lastHurt > ticks(8)) u.hp = Math.min(u.maxHp, u.hp + 0.3);
  if ((m.tick + u.id * 7) % 90 === 0) {
    const x = u.homeX + m.rng.range(-2.4, 2.4);
    const y = u.homeY + m.rng.range(-2.4, 2.4);
    if (m.paths.clear(u.x, u.y, x, y)) {
      u.goX = x;
      u.goY = y;
    }
  }
  const dx = u.goX - u.x;
  const dy = u.goY - u.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.15) move(m, u, 0, 0);
  else move(m, u, (dx / d) * c.calmSpeed, (dy / d) * c.calmSpeed);
}

/** Escudo por um tempo. Dois ao mesmo tempo não somam nem pioram: vale o mais forte e o que dura mais. */
export function shield(m: Match, u: Unit, part: number, sec: number): void {
  const on = m.tick < u.wardUntil;
  u.ward = on ? Math.max(u.ward, part) : part;
  u.wardUntil = Math.max(on ? u.wardUntil : 0, m.tick + ticks(sec));
}

/** Afasta quem está encostado, para o bando não virar um ponto só. */
export function separate(m: Match, grid: SpatialGrid): void {
  let u = m.units[0];
  let px = 0;
  let py = 0;
  // Uma função só para todas as unidades do passo.
  const push = (o: Unit, d2: number) => {
    if (o === u) return;
    const r = u.radius + o.radius + 0.08;
    if (d2 >= r * r) return;
    if (d2 < 1e-6) {
      px += u.id > o.id ? 0.05 : -0.05;
      return;
    }
    const d = Math.sqrt(d2);
    const k = ((r - d) / d) * 0.45;
    px += (u.x - o.x) * k;
    py += (u.y - o.y) * k;
  };
  for (u of m.units) {
    if (!u.alive || u.kind === 'hero' || u.rider >= 0 || (u.owner === NEUTRAL && (u.mood === 'weak' || isBoss(u)))) continue;
    px = 0;
    py = 0;
    grid.forNear(u.x, u.y, 0.75, push);
    if (px === 0 && py === 0) continue;
    u.x += Math.min(0.12, Math.max(-0.12, px));
    u.y += Math.min(0.12, Math.max(-0.12, py));
    settle(m, u);
  }
}

export function heal(m: Match): void {
  const calm = ticks(m.cfg.calmBeforeHealSec);
  for (const u of m.units) {
    if (!u.alive || u.owner === NEUTRAL || u.hp >= u.maxHp || m.tick - u.lastHurt < calm) continue;
    if (ownerAt(m, u.x, u.y) !== u.owner) continue;
    const rest = u.kind === 'hero' && asleep(m, u) ? m.cfg.bed.heal : 1;
    u.hp = Math.min(u.maxHp, u.hp + m.cfg[u.kind].healPerSec * rest * DT * (1 + bonus(m, 'heal', m.empires[u.owner], u.kind, u)));
  }
}
