import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { MAPS, PHASE1 } from '../../src/config/empires';
import { coverage, generateMap, inBase, treesNear } from '../../src/sim/map';
import { LAND } from '../../src/sim/types';

/** Os mapas oficiais e cem sementes que ninguém escolheu a dedo. Em quatro partes, para uma falha dizer onde foi. */
const FRESH = Array.from({ length: 100 }, (_, i) => 9001 + i * 37);

describe('bases grandes cabem em qualquer mapa', () => {
  it.each([
    ['oficiais', MAPS],
    ['novas, 1 a 25', FRESH.slice(0, 25)],
    ['novas, 26 a 50', FRESH.slice(25, 50)],
    ['novas, 51 a 75', FRESH.slice(50, 75)],
    ['novas, 76 a 100', FRESH.slice(75)],
  ])('sementes %s', (_, seeds) => {
    const w = BALANCE.wall;
    for (const seed of seeds) {
      const map = generateMap(seed, PHASE1.empires, BALANCE);
      expect(coverage(map, BALANCE), `terra alcançável na semente ${seed}`).toBeGreaterThanOrEqual(BALANCE.map.coverSpare);
      map.thrones.forEach((t, i) => {
        const c = map.sites[t];
        expect(treesNear(map.nodes, c, BALANCE), `árvores perto da casa ${i}, semente ${seed}`).toBeGreaterThanOrEqual(8);
        expect(map.nodes.some((n) => inBase(BALANCE, c, n.cx, n.cy))).toBe(false);
        for (let y = c.cy - w.up; y <= c.cy + w.down; y++) for (let x = c.cx - w.side; x <= c.cx + w.side; x++) if (map.terrain[y * map.w + x] !== LAND) throw new Error(`base sem chão na semente ${seed}`);
        for (const o of map.thrones) {
          const k = map.sites[o];
          // Entre duas muralhas sempre passa um bando.
          if (o > t) expect(Math.abs(c.cx - k.cx) >= w.side * 2 + 3 || Math.abs(c.cy - k.cy) >= w.up + w.down + 3, `bases ${t} e ${o} coladas na semente ${seed}`).toBe(true);
        }
      });
    }
  }, 120_000);
});
