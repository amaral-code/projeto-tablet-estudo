import { WATER, type GameMap } from '../sim/types';
import { SEA, waterKinds } from '../sim/water';

/** Até onde a conta da distância vai, em células: mais longe que isto é tudo mar fundo ou tudo interior. */
export const FAR = 8;

const made = new WeakMap<object, { sea: Float32Array; inland: Float32Array }>();

/** Distância até a margem: `sea`, da água até a terra; `inland`, da terra até o mar ou rio. Gelo e lava não fazem praia. */
export function coast(map: Pick<GameMap, 'w' | 'h' | 'terrain' | 'biome'>): { sea: Float32Array; inland: Float32Array } {
  const old = made.get(map);
  if (old) return old;
  const { terrain } = map;
  const kinds = waterKinds(map);
  const out = { sea: sweep(map, (i) => terrain[i] !== WATER), inland: sweep(map, (i) => terrain[i] === WATER && kinds[i] === SEA) };
  made.set(map, out);
  return out;
}

/** Duas passadas pela grade, uma para cada lado: basta para uma distância quase redonda. */
function sweep({ w, h }: Pick<GameMap, 'w' | 'h'>, start: (i: number) => boolean): Float32Array {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = start(i) ? 0 : FAR;
  const look = (i: number, x: number, y: number, dx: number, dy: number, cost: number) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h) d[i] = Math.min(d[i], d[ny * w + nx] + cost);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      look(i, x, y, -1, 0, 1);
      look(i, x, y, 0, -1, 1);
      look(i, x, y, -1, -1, 1.41);
      look(i, x, y, 1, -1, 1.41);
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      look(i, x, y, 1, 0, 1);
      look(i, x, y, 0, 1, 1);
      look(i, x, y, 1, 1, 1.41);
      look(i, x, y, -1, 1, 1.41);
    }
  }
  return d;
}
