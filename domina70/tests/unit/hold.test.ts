import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { MODES, type ModeId } from '../../src/config/modes';
import { damageSite } from '../../src/sim/combat';
import { createMatch, step } from '../../src/sim/match';
import { sitePad } from '../../src/sim/pads';
import { heroOf } from '../../src/sim/units';

const idle = { dx: 0, dy: 0 };
const fresh = (mode: ModeId = 'normal') =>
  createMatch({ mapSeed: MODES[mode].maps[0], seed: 5, empires: Array.from({ length: mode === 'normal' ? 6 : 4 }, () => ({ civ: 'egito' as const, bot: false })) }, MODES[mode].cfg);

describe('tempo de reagir', () => {
  for (const mode of ['normal', 'rapida'] as const) {
    it(`casa cheia não cai antes de quase ${mode === 'normal' ? 9 : 7} segundos, por maior que seja o bando: ${mode}`, () => {
      const m = fresh(mode);
      const house = m.sites[m.empires[0].throneSite];
      const { holdSec, burst } = m.cfg.throne;
      const from = m.tick;
      while (m.empires[0].alive && m.tick - from < 60 * TICK_RATE) {
        for (let k = 0; k < 20; k++) if (m.empires[0].alive) damageSite(m, house, 1, 60);
        step(m, m.empires.map(() => idle));
      }
      const sec = (m.tick - from) / TICK_RATE;
      expect(sec).toBeGreaterThan(holdSec * (1 - burst) - 0.5);
      expect(sec).toBeLessThan(holdSec + 1);
    });
  }

  it('golpe pequeno passa inteiro', () => {
    const m = fresh();
    const house = m.sites[m.empires[0].throneSite];
    damageSite(m, house, 1, 40);
    expect(house.maxHp - house.hp).toBeCloseTo(40 * m.cfg.match.siegeStart, 4);
  });

  it('passar andando por cima de um terreno não gasta; parar nele gasta', () => {
    const m = fresh();
    const hero = heroOf(m, 0);
    m.empires[0].wood = 99;
    const site = m.sites.filter((s) => sitePad(m, s, 0)?.kind === 'post').sort((a, b) => (a.x - hero.x) ** 2 + (a.y - hero.y) ** 2 - (b.x - hero.x) ** 2 - (b.y - hero.y) ** 2)[0];
    for (let k = 0; k < 20; k++) {
      Object.assign(hero, { x: site.x - 0.6 + k * 0.06, y: site.y + 0.3 });
      step(m, m.empires.map((_, i) => (i === 0 ? { dx: 1, dy: 0 } : idle)));
      if ((hero.x - site.x) ** 2 > 1) break;
    }
    expect(m.empires[0].wood).toBe(99);
    Object.assign(hero, { x: site.x, y: site.y + 0.4, vx: 0, vy: 0 });
    for (let k = 0; k < 20; k++) step(m, m.empires.map(() => idle));
    expect(m.empires[0].wood).toBeLessThan(99);
  });
});
