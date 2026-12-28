import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { MAPS } from '../../src/config/empires';
import { SPECIES } from '../../src/config/species';
import { guards, hoardTime } from '../../src/sim/hoard';
import { inYard } from '../../src/sim/base';
import type { Match, SimEvent } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';
import { newMatch, run } from './helpers';

const match = (map?: number, seed = 5): Match => {
  const m = newMatch(seed, 6, map);
  m.storm.at = Infinity;
  m.bossAt = -1;
  m.hoardAt = 1;
  return m;
};
/** Um passo de cada vez, até o tesouro aparecer. */
const appear = (m: Match): SimEvent[] => {
  const seen: SimEvent[] = [];
  for (let i = 0; i < 1000 && !m.hoard; i++) seen.push(...run(m, 1));
  return seen;
};

describe('tesouro guardado', () => {
  it.each(MAPS)('mapa %i: nasce no continente, longe das bases, com a guarda de pé em volta', (map) => {
    const m = match(map);
    const seen = appear(m);
    expect(seen.some((e) => e.type === 'hoard')).toBe(true);
    const k = m.hoard!;
    expect(m.map.land[Math.floor(k.y) * m.map.w + Math.floor(k.x)]).toBe(1);
    for (const t of m.map.thrones) expect(inYard(m.cfg.wall, m.sites[t], Math.floor(k.x), Math.floor(k.y), 3)).toBe(false);
    const g = guards(m);
    expect(g.length).toBeGreaterThanOrEqual(3);
    expect(g.filter((u) => SPECIES[u.species].fera).length).toBeLessThanOrEqual(1);
    for (const u of g) expect((u.x - k.x) ** 2 + (u.y - k.y) ** 2).toBeLessThan(9);
  });

  it('a guarda ataca quem chega perto, e o baú só abre depois que ela cai', () => {
    const m = match(MAPS[0]);
    appear(m);
    const k = m.hoard!;
    const h = heroOf(m, 2);
    const e = m.empires[2];
    h.x = h.px = k.x;
    h.y = h.py = k.y;
    h.safeUntil = 1e9;
    const coin = e.coin;
    run(m, 12);
    expect(guards(m).every((u) => u.mood === 'angry')).toBe(true);
    expect(m.hoard).not.toBeNull();
    expect(e.stats.rares).toBe(0);
    for (const u of guards(m)) u.mood = 'weak';
    h.x = k.x;
    h.y = k.y;
    const seen = run(m, 10);
    expect(seen.some((s) => s.type === 'hoardFree')).toBe(true);
    expect(seen.some((s) => s.type === 'hoardOpen' && s.empire === 2)).toBe(true);
    expect(seen.some((s) => s.type === 'rare' && s.empire === 2)).toBe(true);
    expect(e.coin).toBeGreaterThanOrEqual(coin + BALANCE.hoard.coin);
    expect(m.hoard).toBeNull();
    expect(m.hoardAt).toBeGreaterThan(m.tick);
  });

  it('ninguém foi: ele some com a guarda e volta depois em outro lugar', () => {
    const m = match(MAPS[1]);
    appear(m);
    const ids = m.hoard!.guards;
    m.hoard!.until = m.tick + 30;
    const seen = run(m, 60);
    expect(seen.some((s) => s.type === 'hoardGone')).toBe(true);
    expect(m.hoard).toBeNull();
    expect(ids.some((id) => m.byId.get(id)?.alive)).toBe(false);
  });

  it('a hora sai da semente, dentro da janela', () => {
    for (let s = 0; s < 200; s++) {
      const t = hoardTime(BALANCE, s) / 30;
      expect(t).toBeGreaterThanOrEqual(BALANCE.hoard.firstSec[0] - 1);
      expect(t).toBeLessThanOrEqual(BALANCE.hoard.firstSec[1] + 1);
    }
  });
});
