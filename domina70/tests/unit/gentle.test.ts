import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { MODES } from '../../src/config/modes';
import { planMatch, Session } from '../../src/game/session';

const me = { hero: 'novato', outfit: 0, fast: false } as const;

describe('primeira partida da vida', () => {
  it.each([0, 1, 2, 3])('começa igual para todos, e sem gigante perto de casa (mapa %i)', (i) => {
    const map = MODES.normal.maps[i];
    const { match: m } = new Session({ ...planMatch(7, 'facil', { ...me }, map), nth: 0 });
    for (const e of m.empires) expect([e.wood, e.food, e.stone, e.coin]).toEqual([BALANCE.gentle.start.wood, BALANCE.gentle.start.food, 0, 0]);
    for (const u of m.units) {
      if (u.kind !== 'beast' || !u.giant || m.map.dens.find((d) => d.x === u.x && d.y === u.y)?.isle) continue;
      for (const e of m.empires) expect(Math.hypot(m.sites[e.throneSite].x - u.x, m.sites[e.throneSite].y - u.y)).toBeGreaterThanOrEqual(BALANCE.gentle.giantFar);
    }
  });

  it.each(['normal', 'rapida'] as const)('parado no começo, ninguém gasta nada sem querer (%s)', (mode) => {
    const s = new Session({ ...planMatch(7, 'facil', { ...me }, MODES[mode].maps[0], mode), nth: 0 });
    const e = s.match.empires[0];
    const had = [e.wood, e.food];
    s.advance(2, () => {});
    expect([e.wood, e.food, e.soldiers]).toEqual([...had, 0]);
  });

  it('da segunda em diante o bolso é o mesmo e os gigantes voltam para perto', () => {
    const { match: m } = new Session({ ...planMatch(7, 'facil', { ...me }, MODES.normal.maps[0]), nth: 1 });
    expect(m.empires.every((e) => e.wood === BALANCE.start.wood && e.food === BALANCE.start.food)).toBe(true);
    const dens = m.map.dens.filter((d) => d.giant && !d.isle).length;
    expect(m.units.filter((u) => u.kind === 'beast' && u.giant && !m.map.dens.find((d) => d.x === u.x && d.y === u.y)?.isle)).toHaveLength(dens);
  });
});
