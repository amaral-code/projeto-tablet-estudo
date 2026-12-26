import { LAVA, SNOW } from '../config/biomes';
import { WATER, type GameMap } from './types';

export const SEA = 0;
export const ICE = 1;
export const MAGMA = 2;

/**
 * Cada lago é uma coisa só: água, gelo ou lava, conforme a região onde está a maior parte dele.
 * O que encosta na borda do mapa é mar, sempre de água. Água e gelo se atravessam de jangada; lava, nunca.
 */
export function waterKinds(map: Pick<GameMap, 'w' | 'h' | 'terrain' | 'biome'>): Uint8Array {
  const { w, h, terrain, biome } = map;
  const kind = new Uint8Array(w * h);
  const seen = new Uint8Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (terrain[start] !== WATER || seen[start]) continue;
    const lake = [start];
    seen[start] = 1;
    let sea = false;
    let snow = 0;
    let lava = 0;
    for (let k = 0; k < lake.length; k++) {
      const i = lake[k];
      const x = i % w;
      const y = Math.floor(i / w);
      if (biome[i] === SNOW) snow++;
      else if (biome[i] === LAVA) lava++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) sea = true;
      // As diagonais contam: na tela as duas pontas se encostam.
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (terrain[n] !== WATER || seen[n]) continue;
          seen[n] = 1;
          lake.push(n);
        }
      }
    }
    const k = sea ? SEA : lava * 2 > lake.length ? MAGMA : snow * 2 > lake.length ? ICE : SEA;
    for (const i of lake) kind[i] = k;
  }
  return kind;
}
