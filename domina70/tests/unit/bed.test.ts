import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { MAPS } from '../../src/config/empires';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { basePads, houseOf } from '../../src/sim/base';
import { asleep, bedOf } from '../../src/sim/bed';
import { attackUnit } from '../../src/sim/combat';
import type { Match } from '../../src/sim/types';
import { heroOf, padOf, spawnUnit } from '../../src/sim/units';
import { step } from '../../src/sim/match';
import { botsFor, newMatch, run, teleport } from './helpers';

const secs = (s: number) => Math.round(s * TICK_RATE);
/** Herói machucado, em pé na própria cama. */
function tired(): { m: Match; h: ReturnType<typeof heroOf> } {
  const m = newMatch();
  m.storm.at = 1e9;
  const h = heroOf(m, 0);
  h.hp = h.maxHp * 0.2;
  const b = bedOf(m, 0);
  teleport(m, 0, b.x + 0.4, b.y - 0.3);
  return { m, h };
}

describe('cama', () => {
  it('parar em cima deita, dorme e cura três vezes mais rápido', () => {
    const { m, h } = tired();
    const seen = run(m, secs(0.4));
    expect(asleep(m, h)).toBe(false);
    seen.push(...run(m, secs(0.4)));
    expect(asleep(m, h)).toBe(true);
    expect(h).toMatchObject(bedOf(m, 0));
    expect(seen.filter((e) => e.type === 'nap')).toHaveLength(1);
    const before = h.hp;
    run(m, secs(1));
    expect(h.hp - before).toBeCloseTo(BALANCE.hero.healPerSec * BALANCE.bed.heal, 0);
  });
  it('passar andando não deita, e andar levanta na hora', () => {
    const { m, h } = tired();
    run(m, secs(1));
    expect(asleep(m, h)).toBe(true);
    const x = h.x;
    const seen = run(m, 3, () => ({ dx: 1, dy: 0 }));
    expect(asleep(m, h)).toBe(false);
    expect(h.x).toBeGreaterThan(x);
    expect(seen.some((e) => e.type === 'nap' && !e.on)).toBe(true);
    const b = bedOf(m, 0);
    teleport(m, 0, b.x - 0.8, b.y);
    expect(run(m, secs(0.5), () => ({ dx: 0.5, dy: 0 })).some((e) => e.type === 'nap')).toBe(false);
  });
  it('apanhar ou ter inimigo por perto acorda, e ninguém dorme na cama dos outros', () => {
    const { m, h } = tired();
    run(m, secs(1));
    const far = spawnUnit(m, 'soldier', 1, h.x + 30, h.y);
    attackUnit(m, far, h, 5);
    far.alive = false;
    run(m, 1);
    expect(asleep(m, h)).toBe(false);
    run(m, secs(BALANCE.calmBeforeHealSec + 1));
    expect(asleep(m, h)).toBe(true);
    const foe = spawnUnit(m, 'soldier', 1, h.x + 4, h.y);
    run(m, 2);
    expect(asleep(m, h)).toBe(false);
    foe.alive = false;
    const other = bedOf(m, 1);
    teleport(m, 0, other.x, other.y);
    heroOf(m, 1).alive = false;
    for (const u of m.units) if (u.owner === 1) u.alive = false;
    run(m, secs(1));
    expect(asleep(m, h)).toBe(false);
  });
  it('nos 8 mapas a cama fica em chão livre, dentro da muralha e longe de todo terreno que gasta', () => {
    for (const map of MAPS) {
      const m = newMatch(1, 6, map);
      const r = m.cfg.pad.radius + m.cfg.bed.radius * 0.7;
      for (const e of m.empires) {
        const b = bedOf(m, e.id);
        const s = houseOf(m, e.id);
        expect(m.paths.walkable(b.x, b.y), `mapa ${map}`).toBe(true);
        expect(Math.abs(b.x - s.x) < m.cfg.wall.side && b.y - s.y < m.cfg.wall.down - 1).toBe(true);
        e.house = 1;
        const pads = [...basePads(m, e.id), ...m.sites.filter((k) => k.base === e.throneSite && k.kind === 'corner'), padOf(m, s)];
        e.wall = 1;
        pads.push(...basePads(m, e.id));
        for (const p of pads) expect(Math.hypot(p.x - b.x, p.y - b.y), `mapa ${map} ${'kind' in p ? p.kind : ''}`).toBeGreaterThan(r);
      }
    }
  });
  it('os rivais também dormem quando estão machucados em casa', () => {
    let naps = 0;
    // Uma ou duas sonecas por partida, e há partida sem nenhuma: por isso quatro, e basta uma.
    for (const seed of [1, 2, 3, 4]) {
      const m = newMatch(seed);
      const bots = botsFor(m, seed);
      for (let i = 0; i < secs(420) && !m.over; i++) {
        step(m, bots.map((b) => b.command(m)));
        for (const e of m.events) if (e.type === 'nap' && e.on) naps++;
      }
    }
    expect(naps).toBeGreaterThan(0);
  }, 120_000);
  it('partida guardada com o herói dormindo volta com ele dormindo', () => {
    const s = new Session(planMatch(3, 'normal', { hero: 'novato', outfit: 0, fast: false }));
    const h = heroOf(s.match, 0);
    s.match.storm.at = 1e9;
    Object.assign(h, bedOf(s.match, 0), { px: h.x, py: h.y });
    s.input = { dx: 0, dy: 0 };
    for (let i = 0; i < 40; i++) s.advance(1 / 30 + 1e-9, () => {});
    expect(asleep(s.match, h)).toBe(true);
    const back = unpack(pack(s))!;
    expect(asleep(back.match, heroOf(back.match, 0))).toBe(true);
  });
});
