/**
 * Mostra onde os rivais fazem bobagem: tempo perdido por tipo, por objetivo, e os piores momentos com semente e segundo.
 *
 *   npx tsx tools/fiscal.ts --matches 16 --from 1 --bots normal --mode normal --show 12
 */
import { TICK_RATE } from '../src/config/balance';
import type { Difficulty } from '../src/config/bots';
import { MODES, type ModeId } from '../src/config/modes';
import { HERO_IDS } from '../src/config/heroes';
import { createMatch, step } from '../src/sim/match';
import { rivalsOf } from './rivals';
import { FOLLIES, FOLLY_NAMES, Watch, type Folly } from './watch';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const mode = arg('mode', 'normal') as ModeId;
const { maps, cfg, empires } = MODES[mode];
const from = Number(arg('from', '1'));
const count = Number(arg('matches', '16'));

const total = Object.fromEntries(FOLLIES.map((f) => [f, 0])) as Record<Folly, number>;
let life = 0;
const goals = new Map<string, number>();
const lost = new Map<string, number>();
const long: { line: string; sec: number }[] = [];
for (let seed = from; seed < from + count; seed++) {
  const m = createMatch({ mapSeed: maps[seed % maps.length], seed, empires: Array.from({ length: empires }, (_, i) => ({ civ: 'egito' as const, bot: true, hero: HERO_IDS[(seed + Math.floor(seed / 8) + i) % HERO_IDS.length] })) }, cfg);
  const { bots, styles } = rivalsOf(seed, empires, arg('bots', 'normal') as Difficulty, arg('style', ''));
  const watch = new Watch(m);
  while (!m.over) {
    const orders = bots.map((b) => b.command(m));
    step(m, orders);
    watch.look(m, orders, bots.map((b) => b.goal));
  }
  life += watch.life.reduce((a, b) => a + b, 0);
  for (const [k, n] of watch.why) lost.set(k, (lost.get(k) ?? 0) + n);
  for (const f of FOLLIES) total[f] += watch.bad[f].reduce((a, b) => a + b, 0);
  for (const s of watch.seen) goals.set(`${s.folly} ${s.goal.split(':')[0]}`, (goals.get(`${s.folly} ${s.goal.split(':')[0]}`) ?? 0) + 1);
  // Junta as olhadas seguidas do mesmo rival num episódio só.
  const open = new Map<string, { first: number; last: number; n: number; goal: string; x: number; y: number }>();
  const shut = (k: string) => {
    const e = open.get(k)!;
    long.push({ sec: e.n / 2, line: `${k} semente ${seed} mapa ${m.map.seed} ${styles[Number(k.split(' ')[1])]} aos ${Math.round(e.first / TICK_RATE)} s por ${e.n / 2} s em ${e.x},${e.y} querendo ${e.goal}` });
    open.delete(k);
  };
  for (const s of watch.seen) {
    const k = `${s.folly} ${s.empire}`;
    const e = open.get(k);
    if (e && s.tick - e.last > 60) shut(k);
    const now = open.get(k);
    if (now) {
      now.last = s.tick;
      now.n++;
    } else open.set(k, { first: s.tick, last: s.tick, n: 1, goal: s.goal, x: s.x, y: s.y });
  }
  for (const k of [...open.keys()]) shut(k);
}
console.log(`${count} partidas, ${Math.round(life / 120)} minutos de herói`);
for (const f of FOLLIES) console.log(`  ${FOLLY_NAMES[f].padEnd(20)} ${((total[f] / life) * 100).toFixed(2)}% do tempo`);
console.log('  por objetivo:', [...goals].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, n]) => `${k} ${(n / 2).toFixed(0)} s`).join(', '));
console.log('  caminhada perdida, de que para quê:', [...lost].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${(n / 2).toFixed(0)} s`).join(', '));
for (const l of long.sort((a, b) => b.sec - a.sec).slice(0, Number(arg('show', '12')))) console.log(`  ${l.line}`);
