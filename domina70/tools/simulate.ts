/**
 * Partidas só de bots, sem tela. É a régua do equilíbrio: a mesma lista de sementes antes e depois de cada regra.
 *
 *   npm run simulate -- --matches 160                       resumo no terminal
 *   npm run simulate -- --matches 64 --json out/antes.json  guarda para comparar
 *   npm run simulate -- --matches 64 --vs out/antes.json    mostra antes e depois
 *   --set post.hp=300,throne.hp.0=900                       experimenta números sem editar a configuração
 *   --relics uma | pares    cada império recebe uma relíquia (ou um par) em rodízio, sem outras escolhas
 *   --only a+b,c+d...       estes pares em até três lugares por partida e pares quaisquer nos outros: muita amostra contra gente comum
 *   --relics nenhuma        partida sem relíquia
 *   --armed                 com --player: a pessoa pega a arma de herói aos dois minutos
 *   --wheel 3               com --player: a pessoa gira a roda da sorte assim que ela abre, até tantas voltas
 *   --set relics.vampiro.part=0.15   número de relíquia
 *   --from 1000    primeira semente     --empires 6     --map 7 | random | oficiais     --player facil
 *   --bots facil | normal | dificil   nível de todos     --player: nível de quem fica no lugar 0
 *   --style terras   todos com o mesmo jeito; `equilibrado` é o piloto sem jeito nenhum
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { TICK_RATE } from '../src/config/balance';
import { STYLE_IDS, type Difficulty } from '../src/config/bots';
import { MODES, type ModeId } from '../src/config/modes';
import { HERO_IDS } from '../src/config/heroes';
import { powersOf } from '../src/config/powers';
import { COMBOS, COMBO_IDS, RELIC_IDS, RELICS, type RelicId } from '../src/config/relics';
import { createMatch, step } from '../src/sim/match';
import { DUOS } from '../src/sim/team';
import { rivalsOf, stylesOf } from './rivals';
import { FOLLIES, FOLLY_NAMES, Watch, type Folly } from './watch';

interface Job {
  mode: ModeId;
  empires: number;
  /** Nulo: um mapa por semente. */
  mapSeed: number | null;
  /** Roda os mapas que o jogo sorteia. */
  official: boolean;
  player: Difficulty | null;
  /** O lugar da pessoa pega a arma de herói aos dois minutos. */
  armed: boolean;
  /** Voltas na roda da sorte que o lugar da pessoa aproveita. */
  wheel: number;
  bots: Difficulty;
  /** Vazio: um jeito para cada império, em sorteio próprio. */
  style: string;
  set: string;
  /** Vazio: partida de verdade, com escolhas. */
  relics: '' | 'uma' | 'pares' | 'nenhuma';
  /** Vazio: todos os pares. */
  only: string;
}

function override(list: string, mode: ModeId): void {
  for (const item of list.split(',').filter(Boolean)) {
    const [path, value] = item.split('=');
    const keys = path.split('.');
    let at = (keys[0] === 'relics' ? { relics: RELICS } : keys[0] === 'combos' ? { combos: COMBOS } : MODES[mode].cfg) as any;
    for (const k of keys.slice(0, -1)) at = at[k];
    const last = keys[keys.length - 1];
    if (at?.[last] === undefined) throw new Error(`não existe na configuração: ${path}`);
    at[last] = Number(value);
  }
}

const GOODS = ['wood', 'stone', 'food', 'coin'] as const;
/** Depois deste minuto o mapa já está dividido: é daí que se conta partida parada. */
const STILL_FROM = 4;
/** Minuto parado: menos de 1% do mapa trocou de dono. */
const STILL_SHARE = 0.01;

const PAIRS: RelicId[][] = RELIC_IDS.flatMap((a, i) => RELIC_IDS.slice(i + 1).map((b) => [a, b]));

/** Rodízio que não anda junto com mapa nem herói: cada relíquia aparece igual, uma por império na partida. */
function gifts(seed: number, job: Job): (RelicId[] | undefined)[] {
  const list = job.relics === 'uma' ? RELIC_IDS.map((r) => [r]) : job.relics === 'pares' ? PAIRS : null;
  if (!list) return Array.from({ length: job.empires }, () => undefined);
  if (job.only) {
    const focus = job.only.split(',').map((p) => p.split('+') as RelicId[]);
    const others = shuffled(PAIRS.length, seed).map((k) => PAIRS[k]).filter((p) => !focus.some((f) => f.every((r) => p.includes(r))));
    const n = Math.min(3, focus.length);
    const mine = Array.from({ length: n }, (_, i) => focus[(seed * n + i) % focus.length]);
    const seats = shuffled(job.empires, seed + 77);
    return seats.map((k) => (k < n ? mine[k] : others[k]));
  }
  // Um embaralho por volta, com sorteio próprio: a mesma semente sempre dá a mesma mesa.
  const round = Math.floor((seed * job.empires) / list.length);
  return Array.from({ length: job.empires }, (_, i) => {
    const at = seed * job.empires + i;
    return shuffled(list.length, Math.floor(at / list.length)).map((k) => list[k])[at % list.length];
  }).map((g, i, all) => (all.findIndex((o) => o.join() === g.join()) < i ? list[(list.indexOf(g) + 1 + round) % list.length] : g));
}
function shuffled(n: number, seed: number): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  let s = (seed * 2654435761) >>> 0;
  for (let i = n - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface Result {
  /** Relíquias de cada império no fim, e quando cada um caiu. */
  relics: string[][];
  tradesByWare: Record<string, number>;
  seed: number;
  sec: number;
  cause: string;
  winner: number;
  share: number;
  hero: string;
  heroes: string[];
  /** Jeito de cada império, tempo bobo e tempo de vida somados, em meios segundos. */
  styles?: string[];
  /** O que cada império fez, e por quantos minutos viveu: é onde se vê a diferença entre os jeitos. */
  deeds?: Record<string, number>[];
  folly?: Record<Folly, number>;
  life?: number;
  /** Fatia do mapa que trocou de dono em cada minuto. */
  moved: number[];
  leadAt: number[];
  neutralAt: number[];
  armyAt: number[];
  /** Fatia das ilhas com dono em cada minuto, e quantos impérios ergueram posto em alguma. */
  isleAt?: number[];
  sailors?: number;
  /** Poderes de cada império no fim, usos de cada um e o segundo em que cada império achou o segundo e o quinto. */
  powers?: string[][];
  used?: Record<string, number>;
  learnAt?: number[][];
  /** Desastres da partida, postos que levaram, presentes pegos e prêmios da roda. */
  storms?: Record<string, number>;
  swept?: number;
  /** Novidades da 0.25, somadas dos impérios. */
  news?: Record<string, number>;
  presents?: number;
  prizes?: string[];
  leadChanges: number;
  firstFight: number;
  firstPost: number;
  firstFall: number;
  neutralGone: number;
  /** Quedas de herói e minutos de vida somados de todos os impérios. */
  heroDeaths: number;
  heroMinutes: number;
  left: Record<(typeof GOODS)[number], number>;
  postsLost: number;
  playerOut: number;
  playerPlace: number;
  house: number;
  wall: number;
  stats: Record<string, number>;
  maxUnits: number;
  msPerTick: number;
}

function play(seed: number, job: Job): Result {
  const gift = gifts(seed, job);
  const { maps, cfg } = MODES[job.mode];
  const m = createMatch({
    choices: job.relics === '',
    wheel: job.wheel > 0,
    mapSeed: job.official ? maps[seed % maps.length] : (job.mapSeed ?? seed),
    seed,
    // Troca de herói a cada volta completa pelos mapas, para mapa e herói não andarem juntos.
    empires: Array.from({ length: job.empires }, (_, i) => ({ civ: 'egito' as const, bot: !(job.player && i === 0), hero: HERO_IDS[(seed + Math.floor(seed / 8) + i) % HERO_IDS.length], gift: gift[i], ...(MODES[job.mode].duos ? { team: DUOS[i] } : {}) })),
  }, cfg);
  const { bots } = rivalsOf(seed, job.empires, job.bots, job.style);
  if (job.player) bots[0] = rivalsOf(seed, 1, job.player, stylesOf(seed, job.empires, job.style)[0]).bots[0];
  const watch = new Watch(m);
  const goals = bots.map((b) => b.goal);
  const r: Result = {
    relics: [], tradesByWare: {}, seed, sec: 0, cause: '', winner: 0, share: 0, hero: '', heroes: m.empires.map((e) => e.hero), moved: [], leadAt: [], neutralAt: [], armyAt: [],
    leadChanges: 0, firstFight: 0, firstPost: 0, firstFall: 0, neutralGone: 0, heroDeaths: 0, heroMinutes: 0, left: { wood: 0, stone: 0, food: 0, coin: 0 },
    postsLost: 0, playerOut: 0, playerPlace: 0, house: 0, wall: 0, stats: {}, maxUnits: 0, msPerTick: 0,
  };
  let walls = 0;
  const abroad = new Set<number>();
  r.isleAt = [];
  r.used = {};
  r.storms = {};
  r.swept = r.presents = 0;
  r.prizes = [];
  r.learnAt = m.empires.map(() => []);
  r.styles = stylesOf(seed, job.empires, job.style);
  const isle = [...m.map.land].flatMap((l, i) => (l > 1 ? [i] : []));
  let lead = -1;
  const last = m.owner.slice();
  const touched = new Set<number>();
  const minute = 60 * TICK_RATE;
  let spent = 0;
  r.deeds = m.empires.map(() => ({ min: 0, isle: 0, early: 0 }));
  const goalTicks = m.empires.map(() => 0);
  while (!m.over) {
    if (job.armed && m.tick === 120 * TICK_RATE) m.empires[0].armed = true;
    // O relógio só conta rivais e regras: as medidas daqui não entram.
    const t0 = performance.now();
    const orders = bots.map((b) => b.command(m));
    if (job.wheel > 0 && m.empires[0].spin.open && m.empires[0].spin.used < job.wheel) orders[0] = { ...orders[0], spin: true };
    step(m, orders);
    spent += performance.now() - t0;
    bots.forEach((b, i) => (goals[i] = b.goal));
    watch.look(m, orders, goals);
    bots.forEach((b, i) => {
      if (b.goal.kind === 'attack' || b.goal.kind === 'ram') goalTicks[i]++;
    });
    const sec = m.tick / TICK_RATE;
    for (const ev of m.events) {
      if (ev.type === 'built' && !r.firstPost && ev.empire === 0) r.firstPost = sec;
      else if (ev.type === 'wall' && ev.level === 1) walls++;
      else if (ev.type === 'hit' && !r.firstFight && ev.by >= 0) {
        const a = m.byId.get(ev.by);
        const b = m.byId.get(ev.unit);
        if (a && b && a.owner >= 0 && b.owner >= 0) r.firstFight = sec;
      } else if (ev.type === 'eliminated') {
        if (!r.firstFall) r.firstFall = sec;
        if (ev.empire === 0) r.playerOut = sec;
      }
      if (ev.type === 'built' && m.paths.landAt(m.sites[ev.site].x, m.sites[ev.site].y) > 1) {
        abroad.add(ev.empire);
        r.deeds![ev.empire].isle++;
      }
      if (ev.type === 'postDown' && sec < 300) r.deeds![ev.by].early++;
      if (ev.type === 'eliminated') r.deeds![ev.empire].min = sec / 60;
      if (ev.type === 'power') r.used[ev.power] = (r.used[ev.power] ?? 0) + 1;
      else if (ev.type === 'orb' && ev.power) r.learnAt[ev.empire].push(sec);
      if (ev.type === 'warn') r.storms[ev.disaster] = (r.storms[ev.disaster] ?? 0) + 1;
      else if (ev.type === 'swept') r.swept++;
      else if (ev.type === 'gift') r.presents++;
      else if (ev.type === 'spin') r.prizes.push(ev.prize);
      if (ev.type === 'postDown') r.postsLost++;
      else if (ev.type === 'trade') r.tradesByWare[ev.ware] = (r.tradesByWare[ev.ware] ?? 0) + 1;
    }
    if (m.tick % 10 === 0) {
      for (let i = 0; i < last.length; i++) {
        if (m.owner[i] === last[i]) continue;
        last[i] = m.owner[i];
        touched.add(i);
      }
    }
    if (m.tick % 150 === 0) {
      const top = m.empires.reduce((a, b) => (b.cells > a.cells ? b : a)).id;
      if (lead >= 0 && top !== lead) r.leadChanges++;
      lead = top;
    }
    if (!r.neutralGone && m.sites.every((s) => s.owner >= 0 || s.kind === 'corner')) r.neutralGone = sec;
    r.maxUnits = Math.max(r.maxUnits, m.units.length);
    if (m.tick % minute === 0) {
      const cells = m.empires.map((e) => e.cells);
      r.moved.push(touched.size / m.map.conquerable);
      touched.clear();
      r.leadAt.push(Math.max(...cells) / m.map.conquerable);
      r.neutralAt.push(1 - cells.reduce((a, b) => a + b, 0) / m.map.conquerable);
      const live = m.empires.filter((e) => e.alive);
      r.heroMinutes += live.length;
      r.isleAt.push(isle.filter((i) => m.owner[i] >= 0).length / Math.max(1, isle.length));
      r.armyAt.push(live.reduce((a, e) => a + e.soldiers + e.pets, 0) / live.length);
    }
  }
  r.msPerTick = spent / m.tick;
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  r.folly = Object.fromEntries(FOLLIES.map((f) => [f, sum(watch.bad[f])])) as Record<Folly, number>;
  r.life = sum(watch.life);
  r.sailors = abroad.size;
  const win = m.empires[m.over.winner];
  r.sec = m.tick / TICK_RATE;
  r.cause = m.over.cause;
  r.winner = win.id;
  r.share = win.cells / m.map.conquerable;
  r.hero = win.hero;
  r.relics = m.empires.map((e) => e.relics.slice());
  r.powers = m.empires.map((e) => e.powers.slice());
  r.playerPlace = m.empires[0].place;
  const live = m.empires.filter((e) => e.alive);
  for (const g of GOODS) r.left[g] = live.reduce((a, e) => a + e[g], 0) / live.length;
  for (const e of m.empires) for (const [k, v] of Object.entries(e.stats)) if (typeof v === 'number') r.stats[k] = (r.stats[k] ?? 0) + v;
  m.empires.forEach((e, i) => {
    const d = r.deeds![i];
    d.min ||= r.sec / 60;
    Object.assign(d, { posts: e.stats.postsBuilt, towers: e.stats.towersBuilt, tamed: e.stats.tamed, downed: e.stats.postsTaken, houses: e.stats.thronesTaken, wall: e.wall, attack: goalTicks[i] / m.tick });
  });
  r.heroDeaths = r.stats.heroDeaths;
  r.news = Object.fromEntries((['flights', 'flames', 'ships', 'portals', 'tatus', 'bosses'] as const).map((k) => [k, m.empires.reduce((a, e) => a + e.stats[k], 0)]));
  r.news.bossesSeen = m.bossNth;
  r.house = Math.max(...m.empires.map((e) => e.house));
  r.wall = walls / m.empires.length;
  return r;
}

// ------------------------------------------------------------ resumo

const avg = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

function still(rs: Result[]): { share: number; longest: number } {
  let quiet = 0;
  let total = 0;
  const longest: number[] = [];
  for (const r of rs) {
    let run = 0;
    let top = 0;
    for (const v of r.moved.slice(STILL_FROM)) {
      total++;
      run = v < STILL_SHARE ? run + 1 : 0;
      if (run > 0) quiet++;
      top = Math.max(top, run);
    }
    longest.push(top);
  }
  return { share: total ? quiet / total : 0, longest: avg(longest) };
}

/** As linhas da tabela do documento, na mesma ordem para qualquer rodada. */
function table(rs: Result[]): [string, string][] {
  const n = rs.length;
  const at = (f: (r: Result) => number[], min: number) => avg(rs.filter((r) => f(r)[min - 1] !== undefined).map((r) => f(r)[min - 1]));
  const seen = (f: (r: Result) => number) => avg(rs.map(f).filter((v) => v > 0));
  const s = still(rs);
  const sorted = rs.map((r) => r.sec).sort((a, b) => a - b);
  return [
    ['Minutos parados depois do minuto 4', pct(s.share)],
    ['Maior sequência parada', `${s.longest.toFixed(1)} min`],
    ['Mapa sem terreno livre', `${clock(seen((r) => r.neutralGone))} (em ${pct(rs.filter((r) => r.neutralGone > 0).length / n)})`],
    ['Primeira luta entre impérios', clock(seen((r) => r.firstFight))],
    ['Primeira casa cai', clock(seen((r) => r.firstFall))],
    ['Duração média', clock(avg(sorted))],
    ['Duração: a mais curta, a do meio e a mais longa', `${clock(sorted[0])}, ${clock(sorted[Math.floor(n / 2)])}, ${clock(sorted[n - 1])}`],
    ['Acabam pelo relógio', pct(rs.filter((r) => r.cause === 'time').length / n)],
    ['Acabam por 80% do mapa', pct(rs.filter((r) => r.cause === 'share').length / n)],
    ['Fatia do vencedor no fim', pct(avg(rs.map((r) => r.share)))],
    ['Trocas de líder', avg(rs.map((r) => r.leadChanges)).toFixed(1)],
    ['Fatia do líder no minuto 10', pct(at((r) => r.leadAt, 10))],
    ['Quedas de cada herói por minuto', (rs.reduce((a, r) => a + r.heroDeaths, 0) / rs.reduce((a, r) => a + r.heroMinutes, 0)).toFixed(2)],
    ['Quedas somadas por minuto', (rs.reduce((a, r) => a + r.heroDeaths, 0) / rs.reduce((a, r) => a + r.sec / 60, 0)).toFixed(1)],
    ['Sobra: madeira, pedra, comida, moeda', GOODS.map((g) => Math.round(avg(rs.map((r) => r.left[g])))).join(', ')],
    ['Postos derrubados por partida', avg(rs.map((r) => r.postsLost)).toFixed(0)],
    ['Exército nos minutos 3, 6 e 9', [3, 6, 9].map((k) => at((r) => r.armyAt, k).toFixed(0)).join(', ')],
    ['Terra livre nos minutos 3, 6 e 9', [3, 6, 9].map((k) => pct(at((r) => r.neutralAt, k))).join(', ')],
    ['Ilhas com dono nos minutos 3, 6 e 9', [3, 6, 9].map((k) => pct(at((r) => r.isleAt ?? [], k))).join(', ')],
    ['Impérios que ergueram posto em ilha', avg(rs.map((r) => r.sailors ?? 0)).toFixed(1)],
    ['Desastres por partida', avg(rs.map((r) => Object.values(r.storms ?? {}).reduce((a, b) => a + b, 0))).toFixed(1)],
    ['Postos que o desastre levou, presentes pegos', `${avg(rs.map((r) => r.swept ?? 0)).toFixed(0)}, ${avg(rs.map((r) => r.presents ?? 0)).toFixed(0)}`],
    ['Voos, chamas, navios, portais, tatus, chefes vencidos e vindos', ['flights', 'flames', 'ships', 'portals', 'tatus', 'bosses', 'bossesSeen'].map((k) => avg(rs.map((r) => r.news?.[k] ?? 0)).toFixed(1)).join(', ')],
    ['Voltas na roda', avg(rs.map((r) => r.prizes?.length ?? 0)).toFixed(1)],
    ...FOLLIES.map((f): [string, string] => {
      const known = rs.filter((r) => r.folly);
      return [`Tempo do herói: ${FOLLY_NAMES[f].toLowerCase()}`, known.length ? `${((known.reduce((a, r) => a + r.folly![f], 0) / known.reduce((a, r) => a + r.life!, 0)) * 100).toFixed(2)}%` : 'sem dados'];
    }),
    ['Milissegundos por passo', avg(rs.map((r) => r.msPerTick)).toFixed(2)],
  ];
}

/** Vitórias e fim de cada jeito, com a margem do acaso: duas vezes o desvio de quem vencesse na sorte. */
function styleTable(rs: Result[], empires: number): void {
  if (!rs[0].styles) return;
  const rows = STYLE_IDS.flatMap((id) => {
    const seats = rs.flatMap((r) => r.styles!.flatMap((s, i) => (s === id ? [r.winner === i] : [])));
    if (seats.length === 0) return [];
    const fair = 1 / empires;
    return [`${id} ${((seats.filter(Boolean).length / seats.length) * 100).toFixed(1)}% de ${seats.length} (±${(200 * Math.sqrt((fair * (1 - fair)) / seats.length)).toFixed(1)})`];
  });
  if (rows.length) console.log(`  vitórias por jeito: ${rows.join(', ')}`);
  if (!rs[0].deeds) return;
  for (const id of STYLE_IDS) {
    const d = rs.flatMap((r) => r.deeds!.filter((_, i) => r.styles![i] === id));
    if (d.length === 0) continue;
    const per = (k: string) => (d.reduce((a, x) => a + x[k], 0) / d.reduce((a, x) => a + x.min, 0)).toFixed(2);
    console.log(`    ${id.padEnd(10)} por minuto: postos ${per('posts')}, em ilha ${per('isle')}, torres ${per('towers')}, animais ${per('tamed')}, postos derrubados ${per('downed')}, casas ${per('houses')}; até o minuto 5 derrubou ${avg(d.map((x) => x.early)).toFixed(1)}; atacando ${pct(avg(d.map((x) => x.attack)))} do tempo; vive ${avg(d.map((x) => x.min)).toFixed(1)} min`);
  }
}

/** Vitórias por relíquia, por par ou, na partida de verdade, por quem terminou com ela. */
/** Quem achou mais poderes viveu mais: a taxa de vitória aqui é pista, não prova. */
function powerTable(rs: Result[]): void {
  if (!rs[0].powers) return;
  const found = rs.flatMap((r) => r.powers!.map((list, i) => ({ list, won: r.winner === i })));
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  console.log(`\n  poderes por império no fim: ${avg(found.map((f) => f.list.length)).toFixed(1)}; achou o primeiro em ${avg(rs.flatMap((r) => r.learnAt!.flatMap((l) => l.slice(0, 1)))).toFixed(0)} s; com os cinco: ${pct(avg(found.map((f) => (f.list.length === 5 ? 1 : 0))))}`);
  for (const h of HERO_IDS) {
    const line = powersOf(h).map((p) => {
      const has = found.filter((f) => f.list.includes(p));
      const uses = rs.reduce((a, r) => a + (r.used![p] ?? 0), 0);
      return `${p} ${pct(avg(has.map((f) => (f.won ? 1 : 0))))} (${(uses / Math.max(1, has.length)).toFixed(1)} usos)`;
    });
    console.log(`  ${h}: ${line.join(', ')}`);
  }
}

function relicTable(rs: Result[], mode: Job['relics']): void {
  if (mode === 'nenhuma' || !rs[0].relics) return;
  const count = (keys: (list: string[]) => string[]) => {
    const at = new Map<string, { played: number; won: number }>();
    for (const r of rs) {
      r.relics.forEach((list, i) => {
        for (const k of keys(list)) {
          const v = at.get(k) ?? { played: 0, won: 0 };
          v.played++;
          if (r.winner === i) v.won++;
          at.set(k, v);
        }
      });
    }
    return [...at].sort((a, b) => b[1].won / b[1].played - a[1].won / a[1].played);
  };
  const show = (list: [string, { played: number; won: number }][]) => list.map(([k, v]) => `${k} ${pct(v.won / v.played)} (${v.played})`).join(', ');
  if (mode === 'pares') {
    const pairs = count((l) => (l.length === 2 ? [l.join('+')] : []));
    console.log(`\n  vitórias por par, os 20 primeiros: ${show(pairs.slice(0, 20))}`);
    console.log(`  os 10 últimos: ${show(pairs.slice(-10))}`);
    console.log(`  combinações: ${show(pairs.filter(([k]) => COMBO_IDS.some((c) => COMBOS[c].of.every((x) => k.split('+').includes(x)))))}`);
  }
  console.log(`\n  vitórias por relíquia${mode === '' ? ' (quem terminou com ela)' : ''}: ${show(count((l) => l))}`);
  if (mode !== '') return;
  const rows = [0, 1, 2, 3, 4, 5].map((n) => [n, rs.flatMap((r) => r.relics.map((l, i) => ({ n: l.length, won: r.winner === i }))).filter((x) => x.n === n)] as const);
  console.log(`  impérios por número de relíquias: ${rows.map(([n, l]) => `${n}: ${l.length} (${pct(l.filter((x) => x.won).length / Math.max(1, l.length))} vencem)`).join(', ')}`);
  console.log(`  combinações por partida: ${avg(rs.map((r) => r.relics.reduce((a, l) => a + COMBO_IDS.filter((c) => COMBOS[c].of.every((x) => l.includes(x))).length, 0))).toFixed(1)}`);
  console.log(`  mercador, por partida: ${['relic', 'heal', 'trade'].map((w) => `${w} ${avg(rs.map((r) => r.tradesByWare[w] ?? 0)).toFixed(1)}`).join(', ')}`);
}

function report(rs: Result[], job: Job, before: Result[] | null): void {
  const maps = job.official ? `${MODES[job.mode].maps.length} mapas oficiais` : job.mapSeed === null ? 'um mapa por partida' : `mapa ${job.mapSeed}`;
  console.log(`${rs.length} partidas, ${job.empires} impérios, ${maps}, bots ${job.bots}${job.player ? `, lugar da pessoa ${job.player}` : ''}\n`);
  const now = table(rs);
  const old = before ? table(before) : null;
  const w = Math.max(...now.map(([k]) => k.length));
  for (const [i, [k, v]] of now.entries()) console.log(`  ${k.padEnd(w)}  ${old ? `${old[i][1].padEnd(24)}→  ` : ''}${v}`);
  const by = new Map<string, { played: number; won: number }>();
  for (const r of rs) for (const h of r.heroes) by.set(h, { played: (by.get(h)?.played ?? 0) + 1, won: (by.get(h)?.won ?? 0) + (r.hero === h ? 1 : 0) });
  console.log(`\n  vitórias por herói (o justo é ${pct(1 / job.empires)}): ${HERO_IDS.filter((h) => by.has(h)).map((h) => `${h} ${pct(by.get(h)!.won / by.get(h)!.played)}`).join(', ')}`);
  styleTable(rs, job.empires);
  relicTable(rs, job.relics);
  powerTable(rs);
  console.log(`  lugar 0: vence ${pct(rs.filter((r) => r.winner === 0).length / rs.length)}, perde a casa em ${pct(rs.filter((r) => r.playerOut > 0).length / rs.length)}`);
  const keys = Object.keys(rs[0].stats);
  console.log(`  por partida: ${keys.map((k) => `${k} ${avg(rs.map((r) => r.stats[k])).toFixed(0)}`).join(', ')}`);
  console.log(`  casa mais alta ${avg(rs.map((r) => r.house)).toFixed(1)}, impérios com muralha ${pct(avg(rs.map((r) => r.wall)))}, unidades no pico ${Math.max(...rs.map((r) => r.maxUnits))}`);
}

if (isMainThread) {
  const arg = (name: string, fallback: string) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : fallback;
  };
  const matches = Number(arg('matches', '64'));
  const from = Number(arg('from', '1'));
  const map = arg('map', 'oficiais');
  const mode = arg('mode', 'normal') as ModeId;
  const job: Job = {
    mode,
    empires: Number(arg('empires', String(MODES[mode].empires))),
    official: map === 'oficiais',
    mapSeed: map === 'random' || map === 'oficiais' ? null : Number(map),
    player: (arg('player', '') || null) as Difficulty | null,
    bots: arg('bots', 'normal') as Difficulty,
    style: arg('style', ''),
    set: arg('set', ''),
    relics: arg('relics', '') as Job['relics'],
    armed: process.argv.includes('--armed'),
    wheel: Number(arg('wheel', '0')),
    only: arg('only', ''),
  };
  const threads = Math.min(matches, Math.max(1, Number(arg('threads', String(availableParallelism())))));
  const file = fileURLToPath(import.meta.url);
  const rs: Result[] = [];
  let next = from;
  // Cada linha pega a próxima semente quando acaba a sua. Interromper mostra o resumo do que já saiu.
  let stop = false;
  process.once('SIGINT', () => (stop = true)).once('SIGTERM', () => (stop = true));
  await Promise.all(
    Array.from({ length: threads }, () => {
      return new Promise<void>((ok, fail) => {
        const w = new Worker(file, { workerData: job });
        const give = () => {
          if (stop || next >= from + matches) void w.terminate().then(() => ok());
          else w.postMessage(next++);
        };
        w.on('message', (r: Result) => {
          rs.push(r);
          if (rs.length % 50 === 0) console.error(`${rs.length} de ${matches}`);
          give();
        });
        w.once('error', fail);
        give();
      });
    }),
  );
  rs.sort((a, b) => a.seed - b.seed);
  const out = arg('json', '');
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(rs));
  }
  const vs = arg('vs', '');
  const seeds = new Set(rs.map((r) => r.seed));
  report(rs, job, vs ? (JSON.parse(readFileSync(vs, 'utf8')) as Result[]).filter((r) => seeds.has(r.seed)) : null);
} else {
  const job = workerData as Job;
  override(job.set, job.mode);
  parentPort!.on('message', (seed: number) => parentPort!.postMessage(play(seed, job)));
}
