/**
 * Procura o começo da primeira partida da vida (`FIRST` em `config/modes.ts`): quem só segue as dicas tem de render em um minuto.
 *   npx rolldown tools/comeco.ts --platform node --format esm --file out/comeco.mjs --log-level silent && node out/comeco.mjs normal
 */
import { MODES, type ModeId } from '../src/config/modes';
import { follow } from './seguir';

const mode = process.argv[2] as ModeId;
const end = Date.now() + 50_000;
const good: { map: number; seed: number; s: number }[] = [];
for (let seed = 1; seed < 60 && Date.now() < end; seed++) for (const map of MODES[mode].maps) {
  if (Date.now() > end) break;
  const r = follow(seed, 60, map, mode);
  const jump = Math.max(0, ...r.changes.map((t, i) => r.changes.slice(i).filter((k) => k < t + 3).length));
  if (!r.alive || r.posts.length < 5 || r.posts[0] > 12 || r.soldiers < 1 || jump > 4) continue;
  good.push({ map, seed, s: r.posts.length + r.beasts * 1.5 - r.posts[0] / 4 });
}
console.log(mode, good.length, JSON.stringify(good.sort((a, b) => b.s - a.s).slice(0, 4)));
