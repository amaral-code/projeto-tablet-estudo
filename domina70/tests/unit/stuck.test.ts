import { describe, expect, it } from 'vitest';
import { MODES, type ModeId } from '../../src/config/modes';
import { raiseWall } from '../../src/sim/base';
import { createMatch, step } from '../../src/sim/match';
import { heroOf } from '../../src/sim/units';
import type { Match } from '../../src/sim/types';

const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;

/** O herói estava em cima do terreno e a construção subiu ali. Para algum lado ele tem de conseguir ir embora. */
function trapped(m: Match): string[] {
  const hero = heroOf(m, 0);
  const idle = { dx: 0, dy: 0 };
  const e = m.empires[0];
  // Só o herói na conta: rival, bicho e bando não atrapalham a prova.
  for (const u of m.units) if (u !== hero) u.alive = false;
  const bad: string[] = [];
  for (const s of m.sites) {
    if (s.throne) continue;
    const was = { owner: s.owner, level: s.level, hp: s.hp, maxHp: s.maxHp };
    for (const [ox, oy] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]]) {
      const x = s.x + ox;
      const y = s.y + oy;
      if (m.paths.blocked[Math.floor(y) * m.map.w + Math.floor(x)]) continue;
      let far = 0;
      for (const [dx, dy] of DIRS) {
        Object.assign(s, { owner: 0, level: 2, hp: 500, maxHp: 500 });
        Object.assign(hero, { x, y, px: x, py: y, vx: 0, vy: 0, kx: 0, ky: 0, alive: true, hp: hero.maxHp, raft: 0, dashUntil: 0 });
        for (let k = 0; k < 24; k++) step(m, m.empires.map((_, i) => (i === 0 ? { dx, dy } : idle)));
        far = Math.max(far, Math.sqrt((hero.x - s.x) ** 2 + (hero.y - s.y) ** 2));
        if (far > 1.6) break;
      }
      if (far <= 1.6) bad.push(`terreno ${s.id} (${s.kind}), pé em ${ox},${oy}: só ${far.toFixed(2)}`);
    }
    Object.assign(s, was);
    e.wood = e.stone = e.food = e.coin = 0;
  }
  return bad;
}

describe('ninguém fica preso dentro da construção', () => {
  for (const mode of ['normal', 'rapida'] as ModeId[]) {
    it.each(MODES[mode].maps.map((seed) => [seed]))(`${mode}, mapa %i`, { timeout: 60_000 }, (seed) => {
      const m = createMatch({ mapSeed: seed, seed: 3, empires: Array.from({ length: MODES[mode].empires }, () => ({ civ: 'egito' as const, bot: false })) }, JSON.parse(JSON.stringify(MODES[mode].cfg)));
      m.cfg.boss.on = false;
      m.cfg.match.durationSec = 1e9;
      raiseWall(m, 0, 1, 1);
      expect(trapped(m)).toEqual([]);
    });
  }
});
