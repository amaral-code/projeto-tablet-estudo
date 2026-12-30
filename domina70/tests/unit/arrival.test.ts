import { describe, expect, it } from 'vitest';
import { Arrival } from '../../src/game/arrival';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { allied, mateOf } from '../../src/sim/team';

const fresh = (seed: number, mode: 'normal' | 'duplas' = 'normal') => new Session(planMatch(seed, 'normal', { hero: 'novato', outfit: 0, fast: false }, undefined, mode));
const land = (a: Arrival) => {
  for (let i = 0; i < 20 && !a.done; i++) a.next();
};

describe('chegada de dragão', () => {
  it('escolher um lugar troca com quem ia para lá; ninguém fica sem casa', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { match } = fresh(seed);
      const a = new Arrival(match, 0, seed);
      const before = [...a.homes];
      const spot = before[1 + (seed % 5)];
      expect(a.choose(spot)).toBe(true);
      expect(a.homes[0]).toBe(spot);
      expect([...a.homes].sort()).toEqual([...before].sort());
      land(a);
      expect(a.done).toBe(true);
    }
  });
  it('lugar de quem já desceu não se toma, e quem desceu não sai de lá', () => {
    const a = new Arrival(fresh(3).match, 0, 3);
    const first = a.next();
    const home = a.homes[first];
    expect(a.free(home)).toBe(false);
    expect(a.choose(home)).toBe(false);
    expect(a.choose(a.homes[a.homes.findIndex((_, i) => i !== 0 && !a.landed[i])])).toBe(true);
    expect(a.homes[first]).toBe(home);
    expect(a.choose(a.homes[0])).toBe(false);
  });
  it('nas duplas o par troca junto e o parceiro continua vizinho', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { match } = fresh(seed, 'duplas');
      const pairs = new Set(match.empires.map((e) => [e.throneSite, match.empires[mateOf(match, e.id)].throneSite].sort().join()));
      for (const e of match.empires) {
        const a = new Arrival(match, 0, seed);
        expect(a.choose(e.throneSite)).toBe(true);
        expect(pairs).toContain([a.homes[0], a.homes[mateOf(match, 0)]].sort().join());
        land(a);
        expect(a.done).toBe(true);
        expect(new Set(a.homes).size).toBe(6);
      }
    }
  });
  it('sem a pessoa escolher, o parceiro espera e os rivais descem', () => {
    const { match } = fresh(4, 'duplas');
    const a = new Arrival(match, 0, 4);
    const down: number[] = [];
    for (let id = a.next(); id >= 0; id = a.next()) down.push(id);
    expect(down).toHaveLength(4);
    expect(down.some((id) => allied(match, id, 0))).toBe(false);
  });
  it('a partida nasce com cada um onde pousou, e o resto igual ao sorteio', () => {
    const s = fresh(5);
    const homes = [...s.match.empires.map((e) => e.throneSite)].reverse();
    const n = new Session({ ...s.plan, homes });
    expect(n.match.empires.map((e) => e.throneSite)).toEqual(homes);
    expect(n.names).toEqual(s.names);
    expect(n.match.empires.map((e) => e.hero)).toEqual(s.match.empires.map((e) => e.hero));
    for (let i = 0; i < 40; i++) n.advance(0.05, () => {});
    const back = unpack(pack(n))!;
    expect(back.match.empires.map((e) => e.throneSite)).toEqual(homes);
    expect(back.match.tick).toBe(n.match.tick);
  });
  it('lista torta de lugares não derruba: vale o sorteio', () => {
    const s = fresh(6);
    const drawn = s.match.empires.map((e) => e.throneSite);
    for (const homes of [[], [0, 0, 0, 0, 0, 0], [99, 98, 97, 96, 95, 94], drawn.slice(1)]) expect(new Session({ ...s.plan, homes }).match.empires.map((e) => e.throneSite)).toEqual(drawn);
  });
});
