/**
 * Ritmo de quem joga devagar: quanto do mapa a pessoa tem em cada minuto e quando ergue cada posto.
 *   npx rolldown tools/ritmo.ts --platform node --format esm --file out/ritmo.mjs && node out/ritmo.mjs normal 64 [post.costWood=8,...]
 * O lugar 0 é um piloto fácil que anda a 65% da velocidade: quem está aprendendo erra o caminho e para.
 */
import { TICK_RATE } from '../src/config/balance';
import { HERO_IDS } from '../src/config/heroes';
import { MODES, type ModeId } from '../src/config/modes';
import { createMatch, step } from '../src/sim/match';
import { rivalsOf } from './rivals';

const [mode, count, set = '', level = 'normal'] = process.argv.slice(2);
const { maps, cfg, empires } = MODES[mode as ModeId];
for (const item of set.split(',').filter(Boolean)) {
  const [path, value] = item.split('=');
  const keys = path.split('.');
  const last = keys.pop()!;
  (keys.reduce((o, k) => o[k], cfg as any))[last] = Number(value);
}
const SLOW = 0.65;
const MIN = 5;
const mine = Array(MIN + 1).fill(0);
const rival = Array(MIN + 1).fill(0);
const posts: number[][] = Array.from({ length: 6 }, () => []);
const n = Number(count);
let out = 0;
for (let seed = 0; seed < n; seed++) {
  const m = createMatch({ choices: true, wheel: false, mapSeed: maps[seed % maps.length], seed, empires: Array.from({ length: empires }, (_, i) => ({ civ: 'egito' as const, bot: i > 0, hero: HERO_IDS[(seed + i) % HERO_IDS.length] })) }, cfg);
  const { bots } = rivalsOf(seed, empires, level as 'normal');
  bots[0] = rivalsOf(seed, 1, 'facil').bots[0];
  let k = 0;
  for (let min = 0; min <= MIN; min++) {
    while (!m.over && m.tick < min * 60 * TICK_RATE) {
      const orders = bots.map((b) => b.command(m));
      orders[0] = { ...orders[0], dx: orders[0].dx * SLOW, dy: orders[0].dy * SLOW };
      step(m, orders);
      for (const ev of m.events) if (ev.type === 'built' && ev.empire === 0 && k < posts.length) posts[k++].push(m.tick / TICK_RATE);
    }
    mine[min] += m.empires[0].cells / m.map.conquerable / n;
    rival[min] += m.empires.slice(1).reduce((a, e) => a + e.cells, 0) / m.map.conquerable / (empires - 1) / n;
  }
  if (!m.empires[0].alive) out++;
}
const pct = (l: number[]) => l.map((x) => (x * 100).toFixed(1).padStart(5)).join('');
const mid = (l: number[]) => (l.sort((a, b) => a - b)[l.length >> 1] ?? 0).toFixed(0).padStart(5);
console.log(`${mode} ${set || 'como está'}\n  pessoa % nos min 0-${MIN} ${pct(mine)}\n  rival  %           ${pct(rival)}\n  obras 1 a 6, em s  ${posts.map(mid).join('')}   caiu até o min ${MIN}: ${out}/${n}`);
