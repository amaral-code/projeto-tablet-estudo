/**
 * Partidas só de bots, sem tela. É a régua do equilíbrio: a mesma lista de sementes antes e depois de cada regra.
 *
 *   npm run simulate -- --matches 160                       resumo no terminal
 *   npm run simulate -- --matches 64 --json out/antes.json  guarda para comparar
 *   npm run simulate -- --matches 64 --vs out/antes.json    mostra antes e depois
 *   --set post.hp=300,throne.hp.0=900                       experimenta números sem editar a configuração
 *   --from 1000    primeira semente     --empires 6     --map 7 | random | oficiais     --player facil
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { BALANCE, TICK_RATE } from '../src/config/balance';
import { BOT_PROFILES, type Difficulty } from '../src/config/bots';
import { MAPS, PHASE1 } from '../src/config/empires';
import { HERO_IDS } from '../src/config/heroes';
import { Bot } from '../src/ai/bot';
import { createMatch, step } from '../src/sim/match';

interface Job {
  seeds: number[];
  empires: number;
  /** Nulo: um mapa por semente. */
  mapSeed: number | null;
  /** Roda os mapas que o jogo sorteia. */
  official: boolean;
  player: Difficulty | null;
  bots: Difficulty;
  set: string;
}

function override(list: string): void {
  for (const item of list.split(',').filter(Boolean)) {
    const [path, value] = item.split('=');
    const keys = path.split('.');
    let at = BALANCE as any;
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

interface Result {
  seed: number;
  sec: number;
  cause: string;
  winner: number;
  share: number;
  hero: string;
  heroes: string[];
  /** Fatia do mapa que trocou de dono em cada minuto. */
  moved: number[];
  leadAt: number[];
  neutralAt: number[];
  armyAt: number[];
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
  const m = createMatch({
    mapSeed: job.official ? MAPS[seed % MAPS.length] : (job.mapSeed ?? seed),
    seed,
    // Troca de herói a cada volta completa pelos mapas, para mapa e herói não andarem juntos.
    empires: Array.from({ length: job.empires }, (_, i) => ({ civ: 'egito' as const, bot: !(job.player && i === 0), hero: HERO_IDS[(seed + Math.floor(seed / 8) + i) % HERO_IDS.length] })),
  });
  const bots = m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, e.id === 0 && job.player ? job.player : job.bots, seed));
  const r: Result = {
    seed, sec: 0, cause: '', winner: 0, share: 0, hero: '', heroes: m.empires.map((e) => e.hero), moved: [], leadAt: [], neutralAt: [], armyAt: [],
    leadChanges: 0, firstFight: 0, firstPost: 0, firstFall: 0, neutralGone: 0, heroDeaths: 0, heroMinutes: 0, left: { wood: 0, stone: 0, food: 0, coin: 0 },
    postsLost: 0, playerOut: 0, playerPlace: 0, house: 0, wall: 0, stats: {}, maxUnits: 0, msPerTick: 0,
  };
  let walls = 0;
  let lead = -1;
  const last = m.owner.slice();
  const touched = new Set<number>();
  const minute = 60 * TICK_RATE;
  const t0 = performance.now();
  while (!m.over) {
    step(m, bots.map((b) => b.command(m)));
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
      if ((ev.type as string) === 'postDown') r.postsLost++;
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
      r.armyAt.push(live.reduce((a, e) => a + e.soldiers + e.pets, 0) / live.length);
    }
  }
  r.msPerTick = (performance.now() - t0) / m.tick;
  const win = m.empires[m.over.winner];
  r.sec = m.tick / TICK_RATE;
  r.cause = m.over.cause;
  r.winner = win.id;
  r.share = win.cells / m.map.conquerable;
  r.hero = win.hero;
  r.playerPlace = m.empires[0].place;
  const live = m.empires.filter((e) => e.alive);
  for (const g of GOODS) r.left[g] = live.reduce((a, e) => a + e[g], 0) / live.length;
  for (const e of m.empires) for (const [k, v] of Object.entries(e.stats)) if (typeof v === 'number') r.stats[k] = (r.stats[k] ?? 0) + v;
  r.heroDeaths = r.stats.heroDeaths;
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
    ['Milissegundos por passo', avg(rs.map((r) => r.msPerTick)).toFixed(2)],
  ];
}

function report(rs: Result[], job: Omit<Job, 'seeds'>, before: Result[] | null): void {
  const maps = job.official ? `${MAPS.length} mapas oficiais` : job.mapSeed === null ? 'um mapa por partida' : `mapa ${job.mapSeed}`;
  console.log(`${rs.length} partidas, ${job.empires} impérios, ${maps}, bots ${job.bots}${job.player ? `, lugar da pessoa ${job.player}` : ''}\n`);
  const now = table(rs);
  const old = before ? table(before) : null;
  const w = Math.max(...now.map(([k]) => k.length));
  for (const [i, [k, v]] of now.entries()) console.log(`  ${k.padEnd(w)}  ${old ? `${old[i][1].padEnd(24)}→  ` : ''}${v}`);
  const by = new Map<string, { played: number; won: number }>();
  for (const r of rs) for (const h of r.heroes) by.set(h, { played: (by.get(h)?.played ?? 0) + 1, won: (by.get(h)?.won ?? 0) + (r.hero === h ? 1 : 0) });
  console.log(`\n  vitórias por herói (o justo é ${pct(1 / job.empires)}): ${HERO_IDS.filter((h) => by.has(h)).map((h) => `${h} ${pct(by.get(h)!.won / by.get(h)!.played)}`).join(', ')}`);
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
  const job: Omit<Job, 'seeds'> = {
    empires: Number(arg('empires', String(PHASE1.empires))),
    official: map === 'oficiais',
    mapSeed: map === 'random' || map === 'oficiais' ? null : Number(map),
    player: (arg('player', '') || null) as Difficulty | null,
    bots: arg('bots', 'normal') as Difficulty,
    set: arg('set', ''),
  };
  const threads = Math.min(matches, Math.max(1, Number(arg('threads', String(availableParallelism())))));
  const file = fileURLToPath(import.meta.url);
  const parts = await Promise.all(
    Array.from({ length: threads }, (_, t) => {
      const seeds = Array.from({ length: matches }, (_, i) => i + from).filter((i) => i % threads === t);
      return new Promise<Result[]>((ok, fail) => {
        const w = new Worker(file, { workerData: { ...job, seeds } });
        w.once('message', ok);
        w.once('error', fail);
      });
    }),
  );
  const rs = parts.flat().sort((a, b) => a.seed - b.seed);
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
  override(job.set);
  parentPort!.postMessage(job.seeds.map((s) => play(s, job)));
}
