/**
 * Partidas só de bots, sem tela. Fase 1: resumo no terminal, para conferir ritmo e fim de partida.
 * A versão com CSV e colunas documentadas é da fase 2.
 *
 *   npm run simulate -- --matches 60 --empires 6 --player normal
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { TICK_RATE } from '../src/config/balance';
import { BOT_PROFILES, type Difficulty } from '../src/config/bots';
import { MAPS, PHASE1 } from '../src/config/empires';
import { HERO_IDS } from '../src/config/heroes';
import { Bot } from '../src/ai/bot';
import { createMatch, step } from '../src/sim/match';

interface Job {
  seeds: number[];
  empires: number;
  mapSeed: number | null;
  /** Roda os mapas que o jogo sorteia. */
  official: boolean;
  player: Difficulty | null;
  bots: Difficulty;
}
interface Result {
  sec: number;
  cause: string;
  winner: number;
  share: number;
  hunted: number;
  tamed: number;
  built: number;
  towers: number;
  recruited: number;
  thrones: number;
  house: number;
  wall: number;
  coins: number;
  leadAt: number[];
  neutralAt: number[];
  armyAt: number[];
  firstPost: number;
  firstFall: number;
  neutralGone: number;
  heroDeaths: number;
  playerOut: number;
  hero: string;
  maxUnits: number;
  msPerTick: number;
}

function play(seed: number, job: Job): Result {
  const setup = {
    mapSeed: job.official ? MAPS[seed % MAPS.length] : (job.mapSeed ?? seed),
    seed,
    empires: Array.from({ length: job.empires }, (_, i) => ({ civ: 'egito' as const, bot: !(job.player && i === 0), hero: HERO_IDS[(seed + i) % HERO_IDS.length] })),
  };
  const m = createMatch(setup);
  const bots = m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, e.id === 0 && job.player ? job.player : job.bots, seed));
  let walls = 0;
  let firstPost = 0;
  let firstFall = 0;
  let neutralGone = 0;
  let playerOut = 0;
  let maxUnits = 0;
  const leadAt: number[] = [];
  const neutralAt: number[] = [];
  const armyAt: number[] = [];
  const t0 = performance.now();
  while (!m.over) {
    step(m, bots.map((b) => b.command(m)));
    for (const ev of m.events) {
      if (ev.type === 'built' && !firstPost && ev.empire === 0) firstPost = m.tick / TICK_RATE;
      if (ev.type === 'wall' && ev.level === 1) walls++;
      if (ev.type === 'eliminated') {
        if (!firstFall) firstFall = m.tick / TICK_RATE;
        if (ev.empire === 0) playerOut = m.tick / TICK_RATE;
      }
    }
    if (!neutralGone && m.sites.every((s) => s.owner >= 0 || s.kind === 'corner')) neutralGone = m.tick / TICK_RATE;
    maxUnits = Math.max(maxUnits, m.units.length);
    if (m.tick % (60 * TICK_RATE) === 0) {
      const cells = m.empires.map((e) => e.cells);
      leadAt.push(Math.max(...cells) / m.map.conquerable);
      neutralAt.push(1 - cells.reduce((a, b) => a + b, 0) / m.map.conquerable);
      const live = m.empires.filter((e) => e.alive);
      armyAt.push(live.reduce((a, e) => a + e.soldiers + e.pets, 0) / live.length);
    }
  }
  const sum = (f: (e: (typeof m.empires)[number]) => number) => m.empires.reduce((a, e) => a + f(e), 0);
  return {
    sec: m.tick / TICK_RATE,
    cause: m.over.cause,
    winner: m.over.winner,
    share: m.empires[m.over.winner].cells / m.map.conquerable,
    hunted: sum((e) => e.stats.hunted),
    tamed: sum((e) => e.stats.tamed),
    built: sum((e) => e.stats.postsBuilt),
    towers: sum((e) => e.stats.towersBuilt),
    recruited: sum((e) => e.stats.recruited),
    thrones: sum((e) => e.stats.thronesTaken),
    house: Math.max(...m.empires.map((e) => e.house)),
    wall: walls / m.empires.length,
    coins: sum((e) => e.stats.coins),
    heroDeaths: sum((e) => e.stats.heroDeaths),
    leadAt,
    neutralAt,
    armyAt,
    firstPost,
    firstFall,
    neutralGone,
    playerOut,
    hero: m.empires[m.over.winner].hero,
    maxUnits,
    msPerTick: (performance.now() - t0) / m.tick,
  };
}

function report(rs: Result[], job: Job): void {
  const n = rs.length;
  const avg = (f: (r: Result) => number, list = rs) => (list.length ? list.reduce((a, r) => a + f(r), 0) / list.length : 0);
  const pct = (k: number) => `${((k / n) * 100).toFixed(0)}%`;
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const by = (c: string) => rs.filter((r) => r.cause === c).length;
  const seen = (f: (r: Result) => number) => clock(avg(f, rs.filter((r) => f(r) > 0)));
  console.log(`${n} partidas, ${job.empires} impérios, bots ${job.bots}${job.player ? `, lugar da pessoa: ${job.player}` : ''}`);
  console.log(`  fim por 80% ${pct(by('share'))}, por ser o último de pé ${pct(by('last'))}, por tempo ${pct(by('time'))}`);
  console.log(`  duração média    ${clock(avg((r) => r.sec))}   maior território no fim ${(avg((r) => r.share) * 100).toFixed(0)}%`);
  const spread = (f: (r: Result) => number) => rs.map(f).filter((v) => v > 0).sort((a, b) => a - b).map(clock).join(' ');
  console.log(`  durações: ${spread((r) => r.sec)}\n  1ª casa cai: ${spread((r) => r.firstFall)}`);
  console.log(`  1º posto ${seen((r) => r.firstPost)} | terrenos livres acabam ${seen((r) => r.neutralGone)} | 1º trono cai ${seen((r) => r.firstFall)}`);
  console.log(`  por partida: postos ${avg((r) => r.built).toFixed(0)}, torres ${avg((r) => r.towers).toFixed(0)}, soldados ${avg((r) => r.recruited).toFixed(0)}, tronos ${avg((r) => r.thrones).toFixed(1)}, quedas de herói ${avg((r) => r.heroDeaths).toFixed(0)}`);
  const curve = (f: (r: Result) => number[], k: number) =>
    [1, 3, 5, 7, 9, 11, 13, 15, 17, 19].map((i) => (avg((r) => f(r)[i], rs.filter((r) => f(r)[i] !== undefined)) * k).toFixed(0).padStart(3)).join(' ');
  console.log(`  nos minutos 2, 4, 6…: líder % ${curve((r) => r.leadAt, 100)} | neutro % ${curve((r) => r.neutralAt, 100)} | exército ${curve((r) => r.armyAt, 1)}`);
  console.log(`  maior casa: nível ${avg((r) => r.house).toFixed(1)}, impérios com muralha ${(avg((r) => r.wall) * 100).toFixed(0)}%, moedas por partida ${avg((r) => r.coins).toFixed(0)}`);
  const h = avg((r) => r.hunted);
  const t = avg((r) => r.tamed);
  console.log(`  caçar ${h.toFixed(1)} / domar ${t.toFixed(1)} (domar ${((t / (h + t || 1)) * 100).toFixed(0)}%)`);
  console.log(`  lugar 0 vence ${pct(rs.filter((r) => r.winner === 0).length)}, é eliminado em ${pct(rs.filter((r) => r.playerOut > 0).length)} (média ${seen((r) => r.playerOut)})`);
  const wins = new Map<string, number>();
  for (const r of rs) wins.set(r.hero, (wins.get(r.hero) ?? 0) + 1);
  console.log(`  vitórias por herói: ${HERO_IDS.map((h) => `${h} ${wins.get(h) ?? 0}`).join(', ')}`);
  console.log(`  unidades no pico ${Math.max(...rs.map((r) => r.maxUnits))}, ${avg((r) => r.msPerTick).toFixed(3)} ms por passo`);
}

if (isMainThread) {
  const arg = (name: string, fallback: string) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : fallback;
  };
  const matches = Number(arg('matches', '60'));
  const map = arg('map', 'oficiais');
  const job: Omit<Job, 'seeds'> = {
    empires: Number(arg('empires', String(PHASE1.empires))),
    official: map === 'oficiais',
    mapSeed: map === 'random' || map === 'oficiais' ? null : Number(map),
    player: (arg('player', '') || null) as Difficulty | null,
    bots: arg('bots', 'normal') as Difficulty,
  };
  const threads = Math.min(matches, Math.max(1, availableParallelism() - 1));
  const file = fileURLToPath(import.meta.url);
  const parts = await Promise.all(
    Array.from({ length: threads }, (_, t) => {
      const seeds = Array.from({ length: matches }, (_, i) => i + 1).filter((i) => i % threads === t);
      return new Promise<Result[]>((ok, fail) => {
        // Caminho direto do carregador, para o worker também entender TypeScript.
        const w = new Worker(file, { workerData: { ...job, seeds }, execArgv: ['--import', 'tsx'] });
        w.once('message', ok);
        w.once('error', fail);
      });
    }),
  );
  report(parts.flat(), { ...job, seeds: [] });
} else {
  const job = workerData as Job;
  parentPort!.postMessage(job.seeds.map((s) => play(s, job)));
}
