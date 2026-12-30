import { allied, pairSeats, teamCells, teamsAlive, teamShare } from './team';
import { BALANCE, TICK_RATE, type Balance } from '../config/balance';
import { powerOf, powersOf } from '../config/powers';
import { GIANT, isBoss } from '../config/species';
import { regrow, stepSites } from './combat';
import { SpatialGrid } from './grid';
import { generateMap } from './map';
import { stepMerchant } from './merchant';
import { stepDisaster } from './disasters';
import { bossTime, stepBoss, stepBossUnit } from './boss';
import { hoardTime, stepHoard } from './hoard';
import { stepItems } from './items';
import { stepOrbs } from './orbs';
import { stepWheel } from './wheel';
import { stepPads } from './pads';
import { PathFinder } from './path';
import { grant, stepFires, stepRelics } from './relics';
import { Rng } from './rng';
import { deepSea, newSharks, stepSharks } from './shark';
import { dropBase } from './base';
import { claimAround, paint, splitLand, recountPosts } from './territory';
import { stepRams, placeSides } from './works';
import { hitWall } from './base';
import { stepGuard } from './guard';
import { lastChance, standUp, stepGhosts } from './ghost';
import { stepShip } from './ship';
import { firstTime, stepPortals, stepTatu } from './wonders';
import { firePowers } from './powers';
import { formUp, heal, heroOf, padOf, separate, spawnUnit, stepAlly, stepHero, stepWild, ticks } from './units';
import {
  LAND,
  NEUTRAL,
  type Command,
  type Empire,
  type EmpireSetup,
  type EndCause,
  type Match,
  type MatchSetup,
  type Site,
  type Unit,
} from './types';

const STILL: Command = { dx: 0, dy: 0 };
const grids = new WeakMap<Match, SpatialGrid>();

export function createMatch(setup: MatchSetup, cfg: Balance = BALANCE): Match {
  const n = setup.empires.length;
  if (n < cfg.match.minEmpires || n > cfg.match.maxEmpires) throw new Error(`número de impérios inválido: ${n}`);
  const map = generateMap(setup.mapSeed, n, cfg);
  const size = map.w * map.h;
  const rng = new Rng(setup.seed);
  const nodeAt = new Int16Array(size).fill(-1);
  map.nodes.forEach((nd, i) => (nodeAt[nd.cy * map.w + nd.cx] = i));

  const m: Match = {
    cfg,
    setup,
    tick: 0,
    rng,
    map,
    owner: new Int8Array(size).fill(NEUTRAL),
    claim: new Int16Array(size).fill(-1),
    nodeAt,
    siteNear: new Int16Array(size).fill(-1),
    nearBlocked: new Uint8Array(size),
    wallAt: new Int16Array(size).fill(-1),
    walls: [],
    road: new Uint8Array(size),
    bridges: map.bridges.map(() => false),
    rams: [],
    sites: map.sites.map((s, id) => ({
      id,
      kind: 'post',
      base: -1,
      cx: s.cx,
      cy: s.cy,
      x: s.cx + 0.5,
      y: s.cy + 0.5,
      owner: NEUTRAL,
      level: 0,
      throne: false,
      hp: 0,
      maxHp: 0,
      cells: 0,
      payer: NEUTRAL,
      progress: 0,
      lastHit: -10000,
      lastHitBy: NEUTRAL,
      strain: 0,
      readyAt: 0,
      exposedUntil: 0,
      spoilBy: NEUTRAL,
      spoilUntil: 0,
      richUntil: 0,
      side: null,
      road: false,
    })),
    nodes: map.nodes.map((nd, id) => ({
      id,
      kind: nd.kind,
      cx: nd.cx,
      cy: nd.cy,
      x: nd.cx + 0.5,
      y: nd.cy + 0.5,
      left: cfg.nodes[nd.kind].amount,
      max: cfg.nodes[nd.kind].amount,
      regrowAt: 0,
    })),
    units: [],
    byId: new Map(),
    empires: [],
    paths: new PathFinder(map.w, map.h, map.terrain, map.water, nodeAt, map.land),
    nextUnitId: 1,
    wildRespawns: [],
    fires: [],
    orbs: [],
    orbNext: { power: ticks(cfg.orbs.firstSec), weapon: ticks(cfg.orbs.weapon.firstSec), rare: ticks(cfg.rares.firstSec), id: 1 },
    merchant: null,
    disaster: null,
    storm: { at: ticks(cfg.disasters.firstSec), deck: [], last: null, side: -1 },
    boss: null,
    bossAt: bossTime(cfg, setup.seed).at,
    hoard: null,
    hoardAt: hoardTime(cfg, setup.seed),
    tide: new Uint8Array(size),
    wave: null,
    sharks: [],
    fallen: [],
    ship: null,
    shipAt: firstTime(cfg.ship.firstSec, setup.seed * 29 + 3),
    portals: null,
    portalAt: firstTime(cfg.portal.firstSec, setup.seed * 37 + 5),
    tatu: null,
    tatuAt: firstTime(cfg.tatu.firstSec, setup.seed * 43 + 9),
    bossNth: 0,
    deep: deepSea(map, cfg.shark.shore, cfg.shark.edge),
    events: [],
    over: null,
  };
  // Cantos da base, onde a casa ganha torres depois da muralha.
  for (const t of map.thrones) {
    for (const [dx, dy] of cfg.wall.corners) {
      const h = m.sites[t];
      m.sites.push({ ...h, id: m.sites.length, kind: 'corner', base: t, cx: h.cx + dx, cy: h.cy + dy, x: h.x + dx, y: h.y + dy });
    }
  }
  indexCells(m);
  placeSides(m);

  // Quem começa em qual trono muda a cada partida, mesmo com o mapa igual.
  const seats = rng.shuffle(map.thrones.slice());
  const start = setup.gentle ? { ...cfg.start, ...cfg.gentle.start } : cfg.start;
  const teams = setup.empires.map((e, id) => e.team ?? id);
  const home = (t: number) => m.sites[t];
  const drawn = new Set(teams).size < n ? pairSeats(teams, seats, (a, b) => (home(a).x - home(b).x) * (home(a).x - home(b).x) + (home(a).y - home(b).y) * (home(a).y - home(b).y)) : seats;
  const { homes } = setup;
  const order = homes && homes.length === n && new Set(homes).size === n && homes.every((t) => map.thrones.includes(t)) ? homes : drawn;
  setup.empires.forEach((e, id) => m.empires.push(newEmpire(id, e, order[id], start)));
  for (const e of m.empires) {
    const s = m.sites[e.throneSite];
    s.owner = e.id;
    s.level = 2;
    s.throne = true;
    s.kind = 'house';
    s.maxHp = cfg.throne.hp[0];
    s.hp = s.maxHp;
    claimAround(m, s);
    const p = padOf(m, s);
    // Fora do terreno de recrutar: quem começava com comida gastava tudo antes de tocar na tela.
    e.heroId = spawnUnit(m, 'hero', e.id, p.x, p.y + 1.4).id;
  }
  recountPosts(m);
  m.paths.deep = m.deep;
  m.sharks = newSharks(m);
  const small = map.dens.filter((d) => !d.giant && !d.isle && !d.fera).slice(0, Math.round(n * cfg.beast.perEmpire));
  // Primeira partida da vida: nenhum gigante mora perto de casa nenhuma.
  const far = cfg.gentle.giantFar * cfg.gentle.giantFar;
  const tame = (d: { x: number; y: number }) =>
    setup.gentle === true &&
    m.empires.some((e) => {
      const h = m.sites[e.throneSite];
      return (h.x - d.x) * (h.x - d.x) + (h.y - d.y) * (h.y - d.y) < far;
    });
  for (const d of [...small, ...map.dens.filter((k) => k.isle || ((k.giant || k.fera) && !tame(k)))]) spawnUnit(m, 'beast', NEUTRAL, d.x, d.y, d.species, d.giant);
  if (setup.dragons) {
    for (const e of m.empires) {
      const h = heroOf(m, e.id);
      spawnUnit(m, 'beast', e.id, h.x + 1.2, h.y + 0.3, 'dragao', true);
      e.pets++;
    }
  }
  grids.set(m, new SpatialGrid(map.w, map.h));
  return m;
}

function indexCells(m: Match): void {
  const { w, h, terrain } = m.map;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || terrain[ny * w + nx] !== LAND) m.nearBlocked[i] = 1;
        }
      }
      let bestD = 3.6 * 3.6;
      for (const s of m.sites) {
        const d = (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y);
        if (d < bestD) {
          bestD = d;
          m.siteNear[i] = s.id;
        }
      }
    }
  }
}

function newEmpire(id: number, setup: EmpireSetup, throneSite: number, start: Balance['start']): Empire {
  const hero = setup.hero ?? 'novato';
  const [power] = powersOf(hero);
  return {
    id,
    team: setup.team ?? id,
    civ: setup.civ,
    bot: setup.bot,
    hero,
    outfit: setup.outfit ?? 0,
    fast: setup.fast === true,
    // O primeiro uso já vem com meia recarga: ninguém começa a partida soltando poder.
    power,
    powers: [power],
    armed: false,
    picks: 0,
    spin: { open: false, used: 0, readyAt: 0 },
    freePosts: 0,
    items: { used: 0, readyAt: 0 },
    storms: setup.storms ?? 0,
    mightUntil: -1,
    wingsUntil: -1,
    heartUntil: -1,
    powerAt: Math.round(powerOf(power).cooldownSec * 0.5 * TICK_RATE),
    hasteUntil: -1,
    hasteBy: 1,
    cast: null,
    feastUntil: -1,
    elite: 0,
    works: {},
    alive: true,
    heroId: -1,
    throneSite,
    ...start,
    house: 1,
    wall: 0,
    door: 1,
    work: { house: 0, wall: 0, doors: [0, 0, 0] },
    cells: 0,
    posts: 0,
    soldiers: 0,
    pets: 0,
    tamed: 0,
    recruit: 0,
    padSince: 0,
    padKey: -1,
    guard: 0,
    bestShare: 0,
    relics: [],
    offer: null,
    owed: 0,
    swapped: false,
    charge: { hits: 0, picks: 0, chanceAt: 0 },
    bought: { relic: 0, heal: 0, trade: 0 },
    place: 0,
    close: false,
    callUntil: -1,
    again: false,
    gate: 0,
    stats: {
      powers: 0,
      gathered: { wood: 0, stone: 0, food: 0 },
      postsBuilt: 0,
      towersBuilt: 0,
      recruited: 0,
      hunted: 0,
      tamed: 0,
      towersTaken: 0,
      postsTaken: 0,
      thronesTaken: 0,
      coins: 0,
      looted: 0,
      heroDeaths: 0,
      roads: 0,
      bridges: 0,
      rams: 0,
      feasts: 0,
      evolved: 0,
      drills: 0,
      dashes: 0,
      rides: 0,
      rafts: 0,
      swept: 0,
      gifts: 0,
      bosses: 0,
      rares: 0,
      storms: 0,
      flights: 0,
      flames: 0,
      ships: 0,
      portals: 0,
      tatus: 0,
    },
  };
}

/** Avança um passo fixo. `commands[i]` é o comando do império i; ausente quer dizer parado. */
export function step(m: Match, commands: readonly (Command | undefined)[]): void {
  m.events.length = 0;
  if (m.over) return;
  m.tick++;
  const grid = grids.get(m)!;
  for (const u of m.units) {
    u.px = u.x;
    u.py = u.y;
  }
  revive(m);
  stepGhosts(m, commands);
  stepRelics(m, commands);
  stepMerchant(m);
  stepOrbs(m, commands);
  stepWheel(m, commands);
  stepItems(m, commands);
  stepDisaster(m);
  stepBoss(m);
  stepHoard(m);
  stepSharks(m);
  stepShip(m);
  stepPortals(m);
  stepTatu(m);
  if (m.tick % 10 === 0) formUp(m);
  for (const e of m.empires) stepGuard(m, e);
  grid.rebuild(m.units);

  // Copiar o tamanho evita agir com quem nasceu neste mesmo passo.
  const count = m.units.length;
  // Alterna a ordem de ação para ninguém ter vantagem por ser o primeiro da lista.
  const flip = m.tick % 2 === 0;
  for (let k = 0; k < count; k++) {
    const u = m.units[flip ? count - 1 - k : k];
    if (!u.alive) continue;
    if (m.tick < u.frozenUntil) {
      u.vx = u.vy = 0;
      continue;
    }
    if (u.owner === NEUTRAL && isBoss(u)) stepBossUnit(m, u);
    else if (u.owner === NEUTRAL) stepWild(m, u);
    else if (u.kind === 'hero') stepHero(m, grid, u, commands[u.owner] ?? STILL);
    else stepAlly(m, grid, u);
    if (m.over) return;
  }
  separate(m, grid);
  firePowers(m, grid);
  if (m.over) return;
  stepFires(m, grid);
  stepRams(m, (w, by, damage) => hitWall(m, w, by, damage));
  stepSites(m, grid);
  stepPads(m);
  heal(m);
  regrow(m);
  respawnWild(m);
  bury(m);
  checkEnd(m);
}

function revive(m: Match): void {
  for (const u of m.units) {
    if (u.alive || u.reviveAt === 0 || m.tick < u.reviveAt) continue;
    const e = m.empires[u.owner];
    const p = padOf(m, m.sites[e.throneSite]);
    standUp(u, p.x, p.y + (u.kind === 'hero' ? 0.9 : 0.4), 1);
    m.events.push({ type: 'back', unit: u.id, empire: u.owner });
  }
}

function respawnWild(m: Match): void {
  if (m.wildRespawns.length === 0) return;
  const i = m.wildRespawns.findIndex((r) => m.tick >= r.at);
  if (i < 0) return;
  const { giant } = m.wildRespawns[i];
  m.wildRespawns.splice(i, 1);
  const free = m.map.dens.filter(
    (d) => d.giant === giant && !m.tide[Math.floor(d.y) * m.map.w + Math.floor(d.x)] && !m.units.some((u) => u.alive && (u.x - d.x) * (u.x - d.x) + (u.y - d.y) * (u.y - d.y) < 36),
  );
  if (free.length === 0) {
    m.wildRespawns.push({ at: m.tick + ticks(5), giant });
    return;
  }
  const d = free[m.rng.int(free.length)];
  spawnUnit(m, 'beast', NEUTRAL, d.x, d.y, d.species, d.giant);
}

/** Quando o próximo animal nasce, depois de um caçado ou domado. */
export function scheduleWild(m: Match, giant: boolean): void {
  m.wildRespawns.push({ at: m.tick + ticks(giant ? GIANT.respawnSec : m.cfg.beast.respawnSec), giant });
}

/** Tira da lista quem não volta mais. O herói fica, mesmo eliminado: a tela e os bots ainda perguntam por ele. */
function bury(m: Match): void {
  let k = 0;
  for (const u of m.units) {
    if (u.alive || u.reviveAt > 0 || u.kind === 'hero') m.units[k++] = u;
    else m.byId.delete(u.id);
  }
  m.units.length = k;
}

/** A casa caiu: metade da terra para quem a quebrou, o resto livre. Soldados somem, lobos voltam a ser livres. */
export function eliminate(m: Match, loser: number, by: number, throne: Site): void {
  const e = m.empires[loser];
  e.bestShare = Math.max(e.bestShare, teamShare(m, loser));
  e.place = teamsAlive(m);
  e.alive = false;
  e.cast = null;
  heroOf(m, loser).mount = -1;
  dropBase(m, loser);
  splitLand(m, loser, by, throne);
  for (const u of m.units) {
    if (u.owner !== loser) continue;
    // O chefe domado vai embora com o dono.
    if (u.kind === 'beast' && u.alive && !isBoss(u)) {
      setFree(u);
      continue;
    }
    if (u.alive) {
      m.events.push({ type: 'down', unit: u.id, kind: u.kind, empire: loser, by, foe: -1, x: u.x, y: u.y, returns: false });
    }
    u.alive = false;
    u.reviveAt = 0;
  }
  e.soldiers = 0;
  e.pets = 0;
  e.offer = null;
  e.owed = 0;
  m.events.push({ type: 'eliminated', empire: loser, by, x: throne.x, y: throne.y });
  grant(m, by);
  if (teamsAlive(m) !== 1) {
    lastChance(m, loser);
    return;
  }
  // Da dupla que sobrou, a onda sai da cor de quem tem mais terra.
  startWave(m, m.empires.filter((o) => o.alive).reduce((a, b) => (b.cells > a.cells ? b : a)).id, throne);
}

/** Caiu a última casa rival: a cor de quem sobrou sai dali e toma o mapa. */
function startWave(m: Match, winner: number, from: Site): void {
  const { w } = m.map;
  const far = (c: number) => ((c % w) - from.cx) * ((c % w) - from.cx) + (Math.floor(c / w) - from.cy) * (Math.floor(c / w) - from.cy);
  const cells: number[] = [];
  for (let c = 0; c < m.owner.length; c++) if (m.map.terrain[c] === LAND && !allied(m, m.owner[c], winner)) cells.push(c);
  cells.sort((a, b) => far(a) - far(b) || a - b);
  // Quem jogou melhor termina com mais: a fatia de antes conta na parte acima de 80%.
  const { floor } = m.cfg.wave;
  const want = Math.ceil((floor + (1 - floor) * teamShare(m, winner)) * m.map.conquerable) - teamCells(m, winner);
  cells.length = Math.max(0, Math.min(cells.length, want));
  const e = m.empires[winner];
  e.offer = null;
  e.owed = 0;
  m.wave = { empire: winner, x: from.x, y: from.y, from: m.tick, cells, done: 0 };
  m.events.push({ type: 'wave', empire: winner, x: from.x, y: from.y });
}

function stepWave(m: Match): void {
  const v = m.wave!;
  const k = Math.min(1, (m.tick - v.from) / (m.cfg.wave.sec * TICK_RATE));
  if (m.tick % 3 !== 0 && k < 1) return;
  // Começa devagar, corre no meio e encosta no fim.
  const to = Math.round(v.cells.length * k * k * (3 - 2 * k));
  const cells = v.cells.slice(v.done, to);
  v.done = to;
  if (cells.length) {
    paint(m, cells, m.sites[m.empires[v.empire].throneSite]);
    m.events.push({ type: 'claim', empire: v.empire, x: v.x, y: v.y, cells, wave: true });
  }
}

function setFree(u: Unit): void {
  u.rider = -1;
  u.owner = NEUTRAL;
  u.mood = 'calm';
  u.captor = NEUTRAL;
  u.target = -1;
  u.targetSite = -1;
  u.homeX = u.x;
  u.homeY = u.y;
  u.goX = u.x;
  u.goY = u.y;
}

function checkEnd(m: Match): void {
  if (m.wave) stepWave(m);
  let leader = -1;
  let alive = 0;
  for (const e of m.empires) {
    if (!e.alive) continue;
    alive++;
    const s = teamShare(m, e.id);
    if (s > e.bestShare) e.bestShare = s;
    if (leader < 0) leader = e.id;
    else {
      // Manda a terra do time; dentro dele, quem tem mais.
      const lead = teamCells(m, e.id) - teamCells(m, leader);
      if (lead > 0 || (lead === 0 && e.cells > m.empires[leader].cells)) leader = e.id;
    }
  }
  if (m.wave) {
    if (m.wave.done >= m.wave.cells.length && m.tick - m.wave.from >= m.cfg.wave.sec * TICK_RATE) finish(m, leader, 'last');
    return;
  }
  if (teamShare(m, leader) >= m.cfg.match.winShare) finish(m, leader, 'share');
  else if (m.tick >= m.cfg.match.durationSec * TICK_RATE) finish(m, leader, 'time');
}

function finish(m: Match, winner: number, cause: EndCause): void {
  const alive = m.empires.filter((e) => e.alive).sort((a, b) => teamCells(m, b.id) - teamCells(m, a.id) || a.id - b.id);
  const teams = [...new Set(alive.map((e) => e.team))];
  for (const e of alive) e.place = teams.indexOf(e.team) + 1;
  m.over = { winner, cause };
  m.events.push({ type: 'end', winner, cause });
}

export function secondsLeft(m: Match): number {
  return Math.max(0, m.cfg.match.durationSec - m.tick / TICK_RATE);
}

/** Impressão digital do estado: igual em dois aparelhos quando a partida é igual. */
export function fingerprint(m: Match): string {
  let h = 2166136261;
  const mix = (v: number) => {
    h = Math.imul(h ^ (v | 0), 16777619);
    h ^= h >>> 13;
  };
  mix(m.tick);
  mix(m.rng.state);
  for (let i = 0; i < m.owner.length; i++) mix(m.owner[i]);
  for (const u of m.units) {
    mix(u.id);
    mix(u.x * 4096);
    mix(u.y * 4096);
    mix(u.hp * 256);
    mix(u.owner);
  }
  for (const e of m.empires) {
    mix(e.wood);
    mix(e.stone);
    mix(e.food);
    mix(e.coin);
  }
  return (h >>> 0).toString(16);
}

export { heroOf };
