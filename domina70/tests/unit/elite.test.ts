import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { MODES } from '../../src/config/modes';
import { hitPower } from '../../src/sim/mods';
import { step } from '../../src/sim/match';
import type { Match } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { worksNear } from '../../src/sim/works';
import { newMatch } from './helpers';

const c = BALANCE.works.elite;

/** Põe o herói parado em cima do terreno de treinar, com a casa e a moeda pedidas. */
function onPad(house: number, coin: number): Match {
  const m = newMatch();
  const e = m.empires[0];
  const s = m.sites[e.throneSite];
  const h = heroOf(m, 0);
  h.x = h.px = s.x + c.x;
  h.y = h.py = s.y + c.y;
  e.house = house;
  e.coin = coin;
  return m;
}
const run = (m: Match, sec: number) => {
  for (let i = 0; i < sec * TICK_RATE; i++) step(m, []);
};
const pad = (m: Match) => worksNear(m, 0, heroOf(m, 0).x, heroOf(m, 0).y, 1).find((w) => w.kind === 'elite');

describe('tropa de elite', () => {
  it('só aparece depois de subir a casa, e some no último nível', () => {
    expect(pad(onPad(1, 999))).toBeUndefined();
    const m = onPad(2, 999);
    expect(pad(m)).toMatchObject({ good: 'coin', cost: c.coin[0] });
    m.empires[0].elite = c.coin.length;
    expect(pad(m)).toBeUndefined();
  });

  it('paga em moeda e deixa o soldado de agora e o próximo mais fortes', () => {
    const m = onPad(2, c.coin[0]);
    const old = spawnUnit(m, 'soldier', 0, heroOf(m, 0).x + 1, heroOf(m, 0).y);
    m.empires[0].soldiers++;
    const foe = spawnUnit(m, 'soldier', 1, 5, 5);
    const before = hitPower(m, old, 10);
    run(m, 4);
    expect(m.empires[0].elite).toBe(1);
    expect(m.empires[0].coin).toBeLessThan(c.coin[0]);
    const now = BALANCE.soldier.hp * (1 + c.hp);
    expect(old.maxHp).toBeCloseTo(now);
    expect(spawnUnit(m, 'soldier', 0, 5, 6).maxHp).toBeCloseTo(now);
    expect(hitPower(m, old, 10)).toBeCloseTo(before + 10 * c.damage);
    // Só a tropa de quem pagou.
    expect(foe.maxHp).toBe(BALANCE.soldier.hp);
    expect(spawnUnit(m, 'soldier', 1, 5, 6).maxHp).toBe(BALANCE.soldier.hp);
  });

  it('sem moeda bastante o terreno não cobra nada', () => {
    const m = onPad(2, c.coin[0] - 20);
    m.empires[0].house = 2;
    run(m, 2);
    expect(m.empires[0].elite).toBe(0);
    expect(m.empires[0].works.elite ?? 0).toBe(0);
  });

  it('na rápida custa metade', () => {
    expect(MODES.rapida.cfg.works.elite.coin.reduce((a, b) => a + b)).toBeLessThanOrEqual(c.coin.reduce((a, b) => a + b) / 2 + 1);
  });
});
