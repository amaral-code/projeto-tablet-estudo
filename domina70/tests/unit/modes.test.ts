import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { MODES, NEWS, QUICK_MAPS } from '../../src/config/modes';
import { planMatch, Session, type Loadout } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { Wardrobe } from '../../src/game/wardrobe';
import { migrate } from '../../src/services/storage';
import { coverage, generateMap, inBase, treesNear } from '../../src/sim/map';
import { fingerprint } from '../../src/sim/match';
import { LAND } from '../../src/sim/types';

const LOADOUT: Loadout = { hero: 'novato', outfit: 0, fast: false };
const { cfg, empires } = MODES.rapida;

describe('partida rápida', () => {
  it.each([...QUICK_MAPS])('mapa %i: quatro bases inteiras, árvores perto de todas e terra para dominar', (seed) => {
    const map = generateMap(seed, empires, cfg);
    const w = cfg.wall;
    expect(map.thrones).toHaveLength(empires);
    expect(coverage(map, cfg)).toBeGreaterThanOrEqual(cfg.map.coverSpare);
    for (const t of map.thrones) {
      const c = map.sites[t];
      expect(treesNear(map.nodes, c, cfg)).toBeGreaterThanOrEqual(8);
      expect(map.nodes.some((n) => inBase(cfg, c, n.cx, n.cy))).toBe(false);
      for (let y = c.cy - w.up; y <= c.cy + w.down; y++) for (let x = c.cx - w.side; x <= c.cx + w.side; x++) expect(map.terrain[y * map.w + x]).toBe(LAND);
      for (const o of map.thrones) {
        const k = map.sites[o];
        if (o > t) expect(Math.abs(c.cx - k.cx) >= w.side * 2 + 3 || Math.abs(c.cy - k.cy) >= w.up + w.down + 3).toBe(true);
      }
    }
  });

  it('termina entre dois minutos e meio e sete minutos em todos os mapas', { timeout: 60_000 }, () => {
    const secs = QUICK_MAPS.map((_, i) => {
      const s = new Session(planMatch(i + 1, 'normal', null, undefined, 'rapida'));
      while (!s.match.over) s.advance(0.1, () => {});
      return s.match.tick / TICK_RATE;
    });
    expect(Math.min(...secs)).toBeGreaterThan(150);
    // O relógio mais a onda final de cor.
    expect(Math.max(...secs)).toBeLessThan(cfg.match.durationSec + 15);
    expect(secs.reduce((a, b) => a + b, 0) / secs.length).toBeLessThan(6 * 60);
  });

  it('não mexe nos números da partida normal', () => {
    expect(cfg.match.winShare).toBe(BALANCE.match.winShare);
    expect(BALANCE.match.durationSec).toBeGreaterThan(cfg.match.durationSec);
    expect(BALANCE.boss.on).toBe(true);
    expect(BALANCE.start).toEqual({ wood: 12, stone: 0, food: 10, coin: 0 });
    expect(new Session(planMatch(4, 'normal', LOADOUT)).match.cfg).toBe(BALANCE);
  });

  it('guardada no meio, continua rápida e igual à que nunca parou', { timeout: 30_000 }, () => {
    const s = new Session({ ...planMatch(12, 'normal', LOADOUT, undefined, 'rapida'), nth: 7 });
    for (let t = 0; t < 100; t++) s.advance(1, () => {});
    const back = unpack(pack(s))!;
    expect(back.match.empires).toHaveLength(empires);
    expect(back.match.cfg).toBe(cfg);
    for (let t = 0; t < 40; t++) for (const x of [s, back]) x.advance(1, () => {});
    expect(fingerprint(back.match)).toBe(fingerprint(s.match));
  });

  it('paga metade do ouro da normal para o mesmo resultado', () => {
    const pay = (mode: 'normal' | 'rapida') => {
      const s = new Session(planMatch(3, 'normal', LOADOUT, undefined, mode));
      s.match.empires[0].bestShare = 0.8;
      s.match.empires[0].stats.thronesTaken = 2;
      return new Wardrobe(migrate({})).reward(s.match, 0, true);
    };
    expect(pay('rapida')).toBe(Math.round(pay('normal') / 2));
  });
});

describe('novidades aos poucos', () => {
  const setup = (nth?: number) => new Session({ ...planMatch(5, 'normal', LOADOUT), nth }).match.setup;
  it('a primeira partida é só o essencial, e cada novidade entra na vez dela', () => {
    expect(setup(0)).toMatchObject({ merchant: false, rares: false, wheel: false, weapons: false, boss: false });
    expect(setup(NEWS.merchant)).toMatchObject({ merchant: true, wheel: true, rares: false, weapons: false, boss: false });
    expect(setup(NEWS.rares)).toMatchObject({ merchant: true, rares: true, wheel: true, weapons: true, boss: false });
    expect(setup(NEWS.boss)).toMatchObject({ merchant: true, rares: true, wheel: true, weapons: true, boss: true });
  });
  it('partida guardada por uma versão antiga não perde nada', () => {
    expect(setup()).toMatchObject({ merchant: true, rares: true, wheel: true, weapons: true, boss: true });
  });
  it('sem mercador, ele não aparece mesmo', () => {
    const at = (nth: number) => {
      const s = new Session({ ...planMatch(5, 'normal', LOADOUT), nth });
      for (let t = 0; t < BALANCE.merchant.firstSec + 5; t++) s.advance(1, () => {});
      return s.match.merchant;
    };
    expect(at(0)).toBeNull();
    expect(at(1)).not.toBeNull();
  });
});
