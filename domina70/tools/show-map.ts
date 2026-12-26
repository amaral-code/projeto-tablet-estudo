/** Imprime um mapa no terminal: npx tsx tools/show-map.ts <semente> <impérios> */
import { BALANCE } from '../src/config/balance';
import { coverage, generateMap } from '../src/sim/map';

const map = generateMap(Number(process.argv[2] ?? 7), Number(process.argv[3] ?? 6), BALANCE);
const mark = new Map<number, string>();
for (const n of map.nodes) mark.set(n.cy * map.w + n.cx, { wood: 't', stone: 'o', food: 'f' }[n.kind]);
for (const d of map.dens) mark.set(Math.floor(d.y) * map.w + Math.floor(d.x), 'L');
map.sites.forEach((s, i) => mark.set(s.cy * map.w + s.cx, map.thrones.includes(i) ? '@' : '+'));
for (let y = 0; y < map.h; y++) {
  let line = '';
  for (let x = 0; x < map.w; x++) line += (mark.get(y * map.w + x) ?? ' ~^'[map.terrain[y * map.w + x]]) + ' ';
  console.log(line);
}
const land = map.conquerable / (map.w * map.h);
console.log(
  `${map.w} x ${map.h}, terra ${(land * 100).toFixed(0)}%, terrenos ${map.sites.length}, alcance ${(coverage(map.terrain, map.w, map.h, map.sites, BALANCE.post.claimRadius) * 100).toFixed(1)}%`,
);
