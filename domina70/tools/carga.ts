/**
 * Quantas partidas cabem num servidor, se um dia houver partida entre pessoas. Hoje cada partida roda no aparelho de quem joga.
 *   npx tsx tools/carga.ts [--partidas 40] [--sec 20] [--processos 4]
 * Cada processo mantém várias partidas ao mesmo tempo, em tempo real, a 30 passos por segundo, já no meio do jogo.
 */
import { fork } from 'node:child_process';
import { MAPS } from '../src/config/empires';
import { BOT_PROFILES } from '../src/config/bots';
import { HERO_IDS } from '../src/config/heroes';
import { Bot } from '../src/ai/bot';
import { createMatch, step } from '../src/sim/match';

const num = (name: string, or: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : Number(process.argv[i + 1]);
};
const GAMES = num('partidas', 40);
const SEC = num('sec', 20);
const PROCESSES = num('processos', 4);
const TICK_MS = 1000 / 30;

interface Load {
  busy: number;
  late: number;
  worst: number;
  steps: number;
  megabytes: number;
  units: number;
}

if (process.send) {
  const before = process.memoryUsage().heapUsed;
  const games = Array.from({ length: GAMES }, (_, k) => {
    const seed = num('base', 0) + k + 1;
    const m = createMatch({ mapSeed: MAPS[seed % MAPS.length], seed, empires: HERO_IDS.slice(0, 6).map((hero) => ({ civ: 'egito' as const, bot: true, hero })) });
    return { m, bots: m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, 'normal', seed)) };
  });
  const turn = () => {
    for (const { m, bots } of games) if (!m.over) step(m, bots.map((b) => b.command(m)));
  };
  // Do minuto 3 em diante os exércitos já estão grandes: é o trecho mais pesado.
  for (let i = 0; i < 180 * 30; i++) turn();
  process.send('pronto');
  process.on('message', () => {
    const t0 = performance.now();
    const out: Load = { busy: 0, late: 0, worst: 0, steps: 0, megabytes: (process.memoryUsage().heapUsed - before) / 1e6 / GAMES, units: games.reduce((n, g) => n + g.m.units.length, 0) / GAMES };
    const beat = () => {
      const from = performance.now();
      turn();
      const cost = performance.now() - from;
      out.busy += cost;
      out.worst = Math.max(out.worst, cost);
      if (cost > TICK_MS) out.late++;
      out.steps++;
      if (performance.now() - t0 > SEC * 1000) {
        process.send!(out);
        process.exit(0);
      }
      setTimeout(beat, Math.max(0, t0 + out.steps * TICK_MS - performance.now()));
    };
    beat();
  });
} else {
  const kids = Array.from({ length: PROCESSES }, (_, i) => fork(process.argv[1], [...process.argv.slice(2), '--base', String(i * 1000)], { execArgv: process.execArgv }));
  let ready = 0;
  const all: Load[] = [];
  for (const kid of kids) {
    kid.on('message', (msg) => {
      if (msg === 'pronto') {
        if (++ready === kids.length) for (const k of kids) k.send('vai');
        return;
      }
      all.push(msg as Load);
      if (all.length < kids.length) return;
      const sum = (f: (l: Load) => number) => all.reduce((n, l) => n + f(l), 0);
      const steps = sum((l) => l.steps);
      const use = sum((l) => l.busy) / steps / TICK_MS;
      console.log(`${GAMES * PROCESSES} partidas ao mesmo tempo (${GAMES * PROCESSES * 6} lugares), ${PROCESSES} processos, ${SEC} s no meio do jogo`);
      console.log(`  processador usado em cada processo   ${(use * 100).toFixed(0)}%`);
      console.log(`  passos atrasados                     ${((sum((l) => l.late) / steps) * 100).toFixed(1)}% (o pior levou ${Math.max(...all.map((l) => l.worst)).toFixed(0)} ms; o limite é 33)`);
      console.log(`  memória por partida                  ${(sum((l) => l.megabytes) / PROCESSES).toFixed(1)} MB`);
      console.log(`  unidades por partida                 ${(sum((l) => l.units) / PROCESSES).toFixed(0)}`);
      console.log(`  partidas por núcleo, usando metade   ${Math.floor((GAMES / use) * 0.5)}`);
    });
  }
}
