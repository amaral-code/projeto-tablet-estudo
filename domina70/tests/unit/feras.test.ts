import { describe, expect, it } from 'vitest';
import { BIOMES } from '../../src/config/biomes';
import { MAPS } from '../../src/config/empires';
import { giantOf, SPECIES, SPECIES_IDS } from '../../src/config/species';
import { inYard } from '../../src/sim/base';
import { NEUTRAL } from '../../src/sim/types';
import { newMatch } from './helpers';

const FERAS = SPECIES_IDS.filter((id) => SPECIES[id].fera);

describe('feras', () => {
  it('são três, bem mais fortes que o bicho comum da mesma região', () => {
    expect(FERAS).toHaveLength(3);
    for (const id of FERAS) {
      const common = SPECIES_IDS.find((k) => SPECIES[k].biome === SPECIES[id].biome && !SPECIES[k].fera && !SPECIES[k].onlyGiant)!;
      expect(SPECIES[id].hp).toBeGreaterThan(SPECIES[common].hp * 1.8);
      expect(SPECIES[id].damage).toBeGreaterThan(SPECIES[common].damage);
      expect(SPECIES[id].tameCost).toBeGreaterThan(SPECIES[common].tameCost);
      // O gigante da região continua sendo o de sempre.
      expect(giantOf(SPECIES[id].biome)).toBe(common);
    }
  });

  it.each(MAPS)('mapa %i: no máximo uma de cada, na região certa e longe das bases', (map) => {
    const m = newMatch(3, 6, map);
    for (const id of FERAS) {
      const dens = m.map.dens.filter((d) => d.species === id);
      expect(dens.length).toBeLessThanOrEqual(1);
      for (const d of dens) {
        const x = Math.floor(d.x);
        const y = Math.floor(d.y);
        expect(BIOMES[m.map.biome[y * m.map.w + x]]).toBe(SPECIES[id].biome);
        expect(m.map.thrones.some((t) => inYard(m.cfg.wall, m.sites[t], x, y, 2))).toBe(false);
        expect(m.units.some((u) => u.species === id && u.owner === NEUTRAL)).toBe(true);
      }
    }
    // Todo mapa oficial tem pelo menos uma.
    expect(m.map.dens.some((d) => d.fera)).toBe(true);
  });
});
