import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { coverage, generateMap } from '../../src/sim/map';
import { LAND } from '../../src/sim/types';

describe('mapa', () => {
  it.each([
    [1, 6],
    [7, 6],
    [23, 6],
    [5, 20],
    [9, 30],
  ])('semente %i com %i impérios é jogável', (seed, empires) => {
    const map = generateMap(seed, empires, BALANCE);
    expect(map.thrones).toHaveLength(empires);
    expect(new Set(map.thrones).size).toBe(empires);
    expect(coverage(map.terrain, map.w, map.h, map.sites, BALANCE.post.claimRadius)).toBeGreaterThan(0.95);
    for (const s of map.sites) expect(map.terrain[s.cy * map.w + s.cx]).toBe(LAND);
    for (const n of map.nodes) expect(map.terrain[n.cy * map.w + n.cx]).toBe(LAND);

    // Toda terra é uma ilha só: dá para chegar a qualquer célula.
    const seen = new Set<number>([map.sites[0].cy * map.w + map.sites[0].cx]);
    const queue = [...seen];
    while (queue.length) {
      const c = queue.pop()!;
      for (const n of [c - 1, c + 1, c - map.w, c + map.w]) {
        if (map.terrain[n] === LAND && !seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    expect(seen.size).toBe(map.conquerable);
  });

  it('a mesma semente gera o mesmo mapa', () => {
    expect(generateMap(11, 6, BALANCE)).toEqual(generateMap(11, 6, BALANCE));
  });
});
