import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { coverage, generateMap, inBase, treesNear } from '../../src/sim/map';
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
    expect(coverage(map, BALANCE)).toBeGreaterThan(0.95);
    // A base inteira de cada casa é chão firme e sem recurso no caminho da muralha.
    for (const t of map.thrones) {
      const c = map.sites[t];
      for (let y = c.cy - BALANCE.wall.up; y <= c.cy + BALANCE.wall.down; y++) {
        for (let x = c.cx - BALANCE.wall.side; x <= c.cx + BALANCE.wall.side; x++) expect(map.terrain[y * map.w + x]).toBe(LAND);
      }
      expect(map.nodes.some((n) => inBase(BALANCE, c, n.cx, n.cy))).toBe(false);
      expect(treesNear(map.nodes, c, BALANCE)).toBeGreaterThanOrEqual(8);
    }
    for (const s of map.sites) expect(map.terrain[s.cy * map.w + s.cx]).toBe(LAND);
    for (const n of map.nodes) expect(map.terrain[n.cy * map.w + n.cx]).toBe(LAND);

    // O continente e cada ilha são um pedaço só: dá para ir a pé a qualquer célula da mesma terra.
    let total = 0;
    for (let land = 1; land <= map.isles.length + 1; land++) {
      const first = map.sites.find((s) => map.land[s.cy * map.w + s.cx] === land)!;
      const seen = new Set<number>([first.cy * map.w + first.cx]);
      const queue = [...seen];
      while (queue.length) {
        const c = queue.pop()!;
        expect(map.land[c]).toBe(land);
        for (const n of [c - 1, c + 1, c - map.w, c + map.w]) {
          if (map.terrain[n] === LAND && !seen.has(n)) {
            seen.add(n);
            queue.push(n);
          }
        }
      }
      total += seen.size;
    }
    expect(total).toBe(map.conquerable);
  });

  it('a mesma semente gera o mesmo mapa', () => {
    expect(generateMap(11, 6, BALANCE)).toEqual(generateMap(11, 6, BALANCE));
  });
});
