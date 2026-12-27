/** Quanto tempo uma casa aguenta, do primeiro golpe do ataque que a derrubou até cair. `node out/cerco.mjs 40 rapida throne.hp.0=900 1`: partidas, modo, números para experimentar e primeira semente */
import { TICK_RATE } from '../src/config/balance';
import { HERO_IDS } from '../src/config/heroes';
import { MODES, type ModeId } from '../src/config/modes';
import { createMatch, step } from '../src/sim/match';
import { rivalsOf } from './rivals';

const [n = '40', mode = 'normal', set = '', from = '1'] = process.argv.slice(2);
const { cfg, maps } = MODES[mode as ModeId];
for (const s of set.split(',').filter(Boolean)) {
  const [path, v] = s.split('=');
  const keys = path.split('.');
  let at = cfg as any;
  for (const k of keys.slice(0, -1)) at = at[k];
  at[keys.at(-1)!] = Number(v);
}
const held: number[] = [];
const ends: number[] = [];
for (let seed = Number(from); seed < Number(from) + Number(n); seed++) {
  const m = createMatch({ choices: true, mapSeed: maps[seed % maps.length], seed, empires: Array.from({ length: 6 }, (_, i) => ({ civ: 'egito' as const, bot: true, hero: HERO_IDS[(seed + Math.floor(seed / 8) + i) % HERO_IDS.length] })) }, cfg);
  const { bots } = rivalsOf(seed, 6, 'normal');
  const since = new Map<number, number>();
  while (!m.over) {
    step(m, bots.map((b) => b.command(m)));
    for (const e of m.empires) {
      const s = m.sites[e.throneSite];
      if (!since.has(e.id) && s.hp < s.maxHp) since.set(e.id, m.tick);
      if (s.owner === e.id && s.hp >= s.maxHp) since.delete(e.id);
    }
    for (const e of m.events) if (e.type === 'eliminated') held.push((m.tick - (since.get(e.empire) ?? m.tick)) / TICK_RATE);
  }
  ends.push(m.tick / TICK_RATE);
}
held.sort((a, b) => a - b);
const q = (k: number) => held[Math.floor(k * (held.length - 1))]?.toFixed(1);
console.log(`${mode} ${set || 'hoje'}: ${held.length} casas; segundos de pé: 10% ${q(0.1)}, um quarto ${q(0.25)}, metade ${q(0.5)}, três quartos ${q(0.75)}; menos de 8 s: ${Math.round((held.filter((x) => x < 8).length / held.length) * 100)}%; pelo relógio ${Math.round((ends.filter((x) => x >= cfg.match.durationSec).length / ends.length) * 100)}%; partida ${(ends.reduce((a, b) => a + b, 0) / ends.length / 60).toFixed(2)} min`);
