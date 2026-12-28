/**
 * Procura mapas para um tamanho de partida: os que saem na primeira tentativa, com casas bem separadas e parecidas em árvore e
 * terreno por perto. Escreve a lista para `config/modes.ts`, um pouco de cada jeito de terreno.
 *   npx rolldown tools/mapas.ts --platform node --format esm --file out/mapas.mjs --log-level silent && node out/mapas.mjs relampago 3
 */
import { MODES, type ModeId } from '../src/config/modes';
import { LAND_IDS } from '../src/config/lands';
import { easyMap, generateMap, landOf } from '../src/sim/map';

const mode = process.argv[2] as ModeId;
const each = Number(process.argv[3] ?? 3);
const { cfg, empires } = MODES[mode];
const all: { seed: number; land: string; score: number }[] = [];
const until = Date.now() + 25_000;
let tried = 0;
for (let seed = 1; Date.now() < until && seed < 6000; seed++) {
  tried++;
  if (!easyMap(seed, empires, cfg)) continue;
  const map = generateMap(seed, empires, cfg);
  const homes = map.thrones.map((t) => map.sites[t]);
  const near = homes.map((h) => map.sites.filter((s) => s !== h && (s.cx - h.cx) ** 2 + (s.cy - h.cy) ** 2 < 190).length);
  const gap = homes.map((h) => Math.min(...homes.filter((o) => o !== h).map((o) => Math.hypot(o.cx - h.cx, o.cy - h.cy))));
  const giants = map.dens.filter((d) => d.giant && !d.isle).length;
  if (empires === 6 && giants < 5) continue;
  // Justo: o pior vizinho não fica muito atrás do melhor, nem em terreno nem em distância.
  all.push({ seed, land: landOf(seed, cfg), score: Math.min(...near) / Math.max(...near) + Math.min(...gap) / Math.max(...gap) });
}
const pick = LAND_IDS.flatMap((l) => all.filter((m) => m.land === l).sort((a, b) => b.score - a.score).slice(0, each));
if (!pick.length) throw new Error(`nenhum mapa em ${tried}`);
const one = generateMap(pick[0].seed, empires, cfg);
console.log(mode, `${one.w}x${one.h}`, 'postos', one.sites.length, `${all.length}/${tried}`, LAND_IDS.map((l) => `${l}:${all.filter((m) => m.land === l).length}`).join(' '));
// Em rodízio de jeito, para a lista também não repetir.
console.log(JSON.stringify(Array.from({ length: each }, (_, i) => LAND_IDS.map((l) => pick.filter((m) => m.land === l)[i]?.seed)).flat().filter((x) => x !== undefined)));
