import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { ANCIENT, DESERT, SNOW } from '../../src/config/biomes';
import { MAPS, PHASE1 } from '../../src/config/empires';
import { generateMap } from '../../src/sim/map';
import { createMatch, step } from '../../src/sim/match';
import { PathFinder } from '../../src/sim/path';
import { claimAround } from '../../src/sim/territory';
import { LAND, WATER, type Match } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';

const FRESH = Array.from({ length: 40 }, (_, i) => 5003 + i * 41);

describe('ilhas em volta do continente', () => {
  it.each([
    ['oficiais', MAPS],
    ['novas, 1 a 20', FRESH.slice(0, 20)],
    ['novas, 21 a 40', FRESH.slice(20)],
  ])('sementes %s: seis ilhas, todas alcançáveis e nada fora do mapa', (_, seeds) => {
    for (const seed of seeds) {
      const m = generateMap(seed, PHASE1.empires, BALANCE);
      const at = (x: number, y: number) => Math.floor(y) * m.w + Math.floor(x);
      expect(m.isles, `semente ${seed}`).toHaveLength(6);
      expect(m.isles.filter((k) => k.biome === ANCIENT)).toHaveLength(1);
      for (const b of [SNOW, DESERT]) expect(m.isles.some((k) => k.biome === b), `ilha de ${b} na semente ${seed}`).toBe(true);
      for (let y = 0; y < m.h; y++) {
        for (let x = 0; x < m.w; x++) {
          const l = m.land[y * m.w + x];
          if (x < 1 || y < 1 || x >= m.w - 1 || y >= m.h - 1) {
            if (m.terrain[y * m.w + x] !== WATER) throw new Error(`terra na borda do mapa, semente ${seed}`);
            continue;
          }
          if (l < 2) continue;
          // Entre uma terra e outra sempre há água para a jangada.
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (![0, l].includes(m.land[(y + dy) * m.w + x + dx])) throw new Error(`terras coladas em ${x},${y}, semente ${seed}`);
        }
      }
      const paths = new PathFinder(m.w, m.h, m.terrain, m.water, new Int16Array(m.w * m.h).fill(-1), m.land);
      for (const k of m.isles) {
        const sites = m.sites.filter((s) => m.land[at(s.cx, s.cy)] === k.land);
        expect(sites.length, `terrenos na ilha ${k.land}, semente ${seed}`).toBeGreaterThanOrEqual(2);
        expect(m.dens.some((d) => m.land[at(d.x, d.y)] === k.land), `animal na ilha ${k.land}, semente ${seed}`).toBe(true);
        const home = m.sites[m.thrones[0]];
        expect(paths.find(home.cx + 0.5, home.cy + 0.5, sites[0].cx + 0.5, sites[0].cy + 0.5, true), `rota de jangada até a ilha ${k.land}, semente ${seed}`).not.toBeNull();
        expect(paths.find(home.cx + 0.5, home.cy + 0.5, sites[0].cx + 0.5, sites[0].cy + 0.5)).toBeNull();
      }
      expect(m.dens.filter((d) => d.giant && d.isle).map((d) => d.species)).toEqual(['rex']);
      for (const d of m.dens) expect(m.terrain[at(d.x, d.y)]).toBe(LAND);
    }
  }, 120_000);

  it('do meio de qualquer base, há uma ilha perto', () => {
    for (const seed of MAPS) {
      const m = generateMap(seed, PHASE1.empires, BALANCE);
      const away = m.thrones.map((t) => Math.min(...m.sites.filter((s) => m.land[s.cy * m.w + s.cx] > 1).map((s) => Math.hypot(s.cx - m.sites[t].cx, s.cy - m.sites[t].cy))));
      expect(Math.max(...away), `mapa ${seed}`).toBeLessThan(38);
    }
  });
});

/** Partida vazia, com o herói na praia do continente, de frente para uma ilha. */
function beach(): { m: Match; isle: { x: number; y: number }; land: number } {
  const m = createMatch({ mapSeed: 10, seed: 3, empires: Array.from({ length: 6 }, () => ({ civ: 'egito' as const, bot: true })) });
  const side = m.map.isles.find((k) => k.x < m.map.main.x)!;
  const y = Math.floor(side.y);
  let x = m.map.main.x;
  while (m.map.land[y * m.map.w + x] !== 1) x++;
  const h = heroOf(m, 0);
  Object.assign(h, { x: x + 1.5, y: y + 0.5, px: x + 1.5, py: y + 0.5 });
  m.units = m.units.filter((u) => u.owner >= 0);
  return { m, isle: side, land: side.land };
}

describe('travessia', () => {
  it('o bando vai de jangada junto com o herói, pisa na ilha e volta', () => {
    const { m, land } = beach();
    const h = heroOf(m, 0);
    const band = [0, 1, 2, 3].map((i) => spawnUnit(m, 'soldier', 0, h.x + 1 + i * 0.4, h.y));
    m.empires[0].soldiers = band.length;
    let wet = 0;
    const go = (dx: number, until: number) => {
      for (let t = 0; t < 900 && m.paths.landAt(h.x, h.y) !== until; t++) {
        step(m, [{ dx, dy: 0 }]);
        wet = Math.max(wet, band.filter((u) => u.raft === 2).length);
      }
      for (let t = 0; t < 40; t++) step(m, [{ dx, dy: 0 }]);
      for (let t = 0; t < 240; t++) step(m, []);
    };
    go(-1, land);
    expect(wet).toBeGreaterThan(0);
    expect(m.paths.landAt(h.x, h.y)).toBe(land);
    for (const u of band) {
      expect(m.paths.landAt(u.x, u.y), `soldado em ${u.x.toFixed(1)},${u.y.toFixed(1)}`).toBe(land);
      expect(u.raft).toBe(0);
    }
    go(1, 1);
    for (const u of band) expect(m.paths.landAt(u.x, u.y)).toBe(1);
  });

  it('posto na praia não toma terra do outro lado do mar', () => {
    const { m, land } = beach();
    const s = m.sites.filter((k) => m.paths.landAt(k.x, k.y) === land)[0];
    s.owner = 0;
    s.level = 1;
    claimAround(m, s);
    for (let i = 0; i < m.owner.length; i++) if (m.claim[i] === s.id) expect(m.map.land[i]).toBe(land);
  });
});
