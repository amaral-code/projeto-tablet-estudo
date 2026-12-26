import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { Bot } from '../../src/ai/bot';
import { BOT_PROFILES } from '../../src/config/bots';
import { MAPS } from '../../src/config/empires';
import { planMatch, Session } from '../../src/game/session';
import { autoTool } from '../../src/sim/arsenal';
import { raiseWall } from '../../src/sim/base';
import { attackUnit } from '../../src/sim/combat';
import { climb, mountNear } from '../../src/sim/move';
import { LAND, NEUTRAL, WATER, type Match } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { MAGMA } from '../../src/sim/water';
import { evolvable, finishWork, ramSpots, worksNear } from '../../src/sim/works';
import { newMatch, run, teleport } from './helpers';

const MOVE = BALANCE.move;
const secs = (s: number) => Math.round(s * TICK_RATE);

/** Um corredor de chão limpo, sem nada para trombar. Devolve o começo dele. */
function lane(m: Match, length: number): { x: number; y: number } {
  const { w, h } = m.map;
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - length - 3; x++) {
      let ok = true;
      for (let k = -1; k <= length + 1 && ok; k++) {
        for (const d of [-1, 0, 1]) {
          const c = (y + d) * w + x + k;
          ok &&= m.map.terrain[c] === LAND && m.owner[c] === NEUTRAL;
        }
      }
      if (!ok) continue;
      for (const n of m.nodes) if (Math.abs(n.y - y) < 3 && n.x > x - 3 && n.x < x + length + 3) Object.assign(n, { x: -9, y: -9, left: 0 });
      return { x: x + 0.5, y: y + 0.5 };
    }
  }
  throw new Error('sem corredor');
}
/** Tira os bichos e os outros heróis do caminho. */
function alone(m: Match): void {
  for (const u of m.units) if (u.owner !== 0) Object.assign(u, { x: m.map.w - 2, y: m.map.h - 2, frozenUntil: 1e9 });
}
/** Margem de um rio que dá para atravessar em linha reta para a direita. */
function bank(m: Match): { x: number; y: number; wide: number } {
  const { w, h, terrain, water } = m.map;
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 9; x++) {
      const row = (d: number, a: number, b: number, ok: (c: number) => boolean) => {
        for (let k = a; k <= b; k++) if (!ok((y + d) * w + x + k)) return false;
        return true;
      };
      const land = (c: number) => terrain[c] === LAND && m.nodeAt[c] < 0;
      const wet = (c: number) => terrain[c] === WATER && water[c] !== MAGMA;
      for (let wide = 2; wide <= 5; wide++) {
        if ([-1, 0, 1].every((d) => row(d, -2, 0, land) && row(d, 1, wide, wet) && row(d, wide + 1, wide + 2, land))) return { x: x + 0.5, y: y + 0.5, wide };
      }
    }
  }
  throw new Error('sem rio');
}

describe('arrancada', () => {
  it('anda 2,6 células em 0,22 s e depois recarrega', () => {
    const m = newMatch();
    alone(m);
    const at = lane(m, 8);
    teleport(m, 0, at.x, at.y);
    const h = heroOf(m, 0);
    run(m, secs(MOVE.dash.sec), (q) => ({ dx: q.tick === 0 ? 1 : 0, dy: 0, dash: q.tick === 0 }));
    expect(h.x - at.x).toBeGreaterThan(MOVE.dash.cells * 0.9);
    expect(h.x - at.x).toBeLessThan(MOVE.dash.cells * 1.15);
    const again = () => run(m, 1, () => ({ dx: 1, dy: 0, dash: true })).some((e) => e.type === 'dash');
    expect(again()).toBe(false);
    run(m, secs(MOVE.dash.coolSec));
    expect(again()).toBe(true);
  });

  it('protege no começo e só no começo', () => {
    const m = newMatch();
    alone(m);
    const at = lane(m, 8);
    teleport(m, 0, at.x, at.y);
    const h = heroOf(m, 0);
    const foe = heroOf(m, 1);
    run(m, 1, () => ({ dx: 1, dy: 0, dash: true }));
    attackUnit(m, foe, h, 20);
    expect(h.hp).toBe(h.maxHp);
    run(m, secs(MOVE.dash.safeSec) + 1);
    attackUnit(m, foe, h, 20);
    expect(h.hp).toBeLessThan(h.maxHp);
  });

  it('não atravessa muralha', () => {
    const m = newMatch();
    alone(m);
    raiseWall(m, 1, 1, 1);
    const s = m.sites[m.empires[1].throneSite];
    const wall = m.walls.find((w) => w.empire === 1 && w.x < s.x - 4 && Math.abs(w.y - s.y) < 1)!;
    teleport(m, 0, wall.x - 1.4, wall.y);
    run(m, 12, () => ({ dx: 1, dy: 0, dash: true }));
    expect(heroOf(m, 0).x).toBeLessThan(wall.x);
  });
});

describe('embalo e estrada', () => {
  it('acelera até 12% em linha reta e zera ao virar', () => {
    const m = newMatch();
    alone(m);
    m.cfg.hero.speed = 1;
    const at = lane(m, 8);
    teleport(m, 0, at.x, at.y);
    const h = heroOf(m, 0);
    run(m, secs(1), () => ({ dx: 1, dy: 0 }));
    const slow = h.vx;
    run(m, secs(MOVE.run.afterSec + MOVE.run.growSec), () => ({ dx: 1, dy: 0 }));
    expect(h.vx / slow).toBeCloseTo(1 + MOVE.run.bonus, 2);
    run(m, 2, () => ({ dx: -1, dy: 0 }));
    expect(-h.vx / slow).toBeLessThan(1.01);
    m.cfg.hero.speed = 5.2;
  });

  it('estrada acelera o dono da terra e mais ninguém', () => {
    const m = newMatch();
    alone(m);
    const at = lane(m, 8);
    const h = heroOf(m, 0);
    const pace = (owner: number, road: number) => {
      const y = Math.floor(at.y) * m.map.w;
      for (let k = -1; k < 9; k++) {
        m.owner[y + Math.floor(at.x) + k] = owner;
        m.road[y + Math.floor(at.x) + k] = road;
      }
      teleport(m, 0, at.x, at.y);
      h.straight = 0;
      run(m, 8, () => ({ dx: 1, dy: 0 }));
      return h.vx;
    };
    expect(pace(0, 1) / pace(0, 0)).toBeCloseTo(1 + MOVE.road, 2);
    expect(pace(1, 1)).toBeCloseTo(pace(1, 0), 3);
  });
});

describe('montaria', () => {
  const ride = () => {
    const m = newMatch();
    alone(m);
    const at = lane(m, 8);
    teleport(m, 0, at.x, at.y);
    const beast = spawnUnit(m, 'beast', 0, at.x + 0.8, at.y, 'urso');
    m.empires[0].pets = 1;
    return { m, at, beast, h: heroOf(m, 0) };
  };

  it('parado ao lado de um animal grande, o botão monta; de novo, desce', () => {
    const { m, beast, h } = ride();
    expect(mountNear(m, h)?.id).toBe(beast.id);
    run(m, 1, () => ({ dx: 0, dy: 0, dash: true }));
    expect(h.mount).toBe(beast.id);
    run(m, 10, () => ({ dx: 1, dy: 0 }));
    expect([beast.x, beast.y]).toEqual([h.x, h.y]);
    run(m, secs(1));
    run(m, 1, () => ({ dx: 0, dy: 0, dash: true }));
    expect(h.mount).toBe(-1);
    expect(beast.rider).toBe(-1);
  });

  it('é mais rápido e cai depois de três golpes', () => {
    const { m, beast, h } = ride();
    run(m, 3, () => ({ dx: 1, dy: 0 }));
    const foot = h.vx;
    climb(m, h, beast);
    run(m, 6, () => ({ dx: 1, dy: 0 }));
    expect(h.vx / foot).toBeGreaterThan(1 + MOVE.mount.bonus * 0.95);
    for (let k = 0; k < MOVE.mount.hits; k++) attackUnit(m, heroOf(m, 1), h, 2);
    expect(h.mount).toBe(-1);
  });

  it('golpe que mirava o animal acerta quem está em cima, e o animal nunca cai montado', () => {
    const { m, beast, h } = ride();
    climb(m, h, beast);
    attackUnit(m, heroOf(m, 1), beast, 9999);
    expect(beast.alive).toBe(true);
    expect(h.alive).toBe(false);
    expect([h.mount, beast.rider]).toEqual([-1, -1]);
  });

  it('não monta em lobo comum nem em animal de outro', () => {
    const { m, beast, h } = ride();
    beast.owner = 1;
    expect(mountNear(m, h)).toBeNull();
    const wolf = spawnUnit(m, 'beast', 0, h.x + 0.5, h.y, 'lobo');
    expect(mountNear(m, h)).toBeNull();
    wolf.giant = true;
    expect(mountNear(m, h)?.id).toBe(wolf.id);
  });
});

describe('jangada', () => {
  it('empurrar a margem atravessa o rio, devagar e sem coletar', () => {
    const m = newMatch(1, 6, MAPS[0]);
    alone(m);
    const at = bank(m);
    teleport(m, 0, at.x, at.y);
    const h = heroOf(m, 0);
    const events = run(m, secs(6), () => (h.x < at.x + at.wide + 1.2 ? { dx: 1, dy: 0 } : { dx: 0, dy: 0 }));
    expect(events.filter((e) => e.type === 'raft').map((e) => e.type === 'raft' && e.on)).toEqual([true, false]);
    expect(h.x).toBeGreaterThan(at.x + at.wide);
    expect(h.raft).toBe(0);
  });

  it('esbarrar de passagem não põe ninguém na água', () => {
    const m = newMatch(1, 6, MAPS[0]);
    alone(m);
    const at = bank(m);
    teleport(m, 0, at.x, at.y);
    run(m, 5, () => ({ dx: 1, dy: 0 }));
    run(m, 5, () => ({ dx: -1, dy: 0 }));
    expect(heroOf(m, 0).raft).toBe(0);
    expect(heroOf(m, 0).x).toBeLessThan(at.x + 1);
  });

  it('soldado não entra na água', () => {
    const m = newMatch(1, 6, MAPS[0]);
    const at = bank(m);
    const s = spawnUnit(m, 'soldier', 0, at.x + 0.3, at.y);
    teleport(m, 0, at.x + at.wide + 1.5, at.y);
    run(m, secs(2));
    expect(m.map.terrain[Math.floor(s.y) * m.map.w + Math.floor(s.x)]).toBe(LAND);
  });
});

describe('recuo', () => {
  it('golpe forte empurra; pesado quase não sai do lugar', () => {
    const m = newMatch();
    alone(m);
    const at = lane(m, 8);
    const pushed = (species: 'lobo' | 'urso', giant: boolean) => {
      teleport(m, 0, at.x, at.y);
      const u = spawnUnit(m, 'beast', NEUTRAL, at.x + 1, at.y, species, giant);
      u.maxHp = u.hp = 1e6;
      u.frozenUntil = 0;
      attackUnit(m, heroOf(m, 0), u, 20);
      const v = u.kx;
      u.alive = false;
      return v;
    };
    expect(pushed('lobo', false)).toBeGreaterThan(3);
    expect(pushed('urso', true)).toBe(0);
  });
});

describe('ferramenta automática', () => {
  it('machado na árvore, espada de perto, arco de longe', () => {
    const m = newMatch();
    alone(m);
    const n = m.nodes.find((q) => q.kind === 'wood')!;
    const h = heroOf(m, 0);
    teleport(m, 0, n.x + 0.9, n.y);
    expect(autoTool(m, h)).toBe('axe');
    const foe = heroOf(m, 1);
    foe.x = h.x + 1;
    foe.y = h.y;
    expect(autoTool(m, h)).toBe('sword');
    const at = lane(m, 8);
    teleport(m, 0, at.x, at.y);
    foe.x = at.x + 4;
    foe.y = at.y;
    expect(autoTool(m, h)).toBe('bow');
  });
});

describe('mão firme', () => {
  it('inimigo na beira do alcance não faz a mão trocar de ferramenta sem parar', () => {
    const m = newMatch();
    alone(m);
    const at = lane(m, 8);
    teleport(m, 0, at.x, at.y);
    const h = heroOf(m, 0);
    const foe = heroOf(m, 1);
    let swaps = 0;
    for (let k = 0; k < 40; k++) {
      foe.x = h.x + 2.4 + (k % 2 ? 0.1 : -0.1);
      foe.y = h.y;
      const tool = autoTool(m, h);
      if (tool !== h.tool) swaps++;
      h.tool = tool;
    }
    expect(swaps).toBeLessThanOrEqual(1);
  });
});

describe('obras', () => {
  const pay = (m: Match, kind: string, x: number, y: number) => {
    const w = worksNear(m, 0, x, y, 1).find((q) => q.kind === kind);
    if (!w) throw new Error(`não achou ${kind}`);
    Object.assign(m.empires[0], { wood: 500, stone: 500, food: 500, coin: 500 });
    teleport(m, 0, w.x, w.y);
    const before = m.empires[0][w.good];
    const events = run(m, secs(w.sec + 1.5));
    return { w, spent: before - m.empires[0][w.good], events };
  };

  it('ponte: paga em madeira e abre o rio para todos', () => {
    const m = MAPS.map((s) => newMatch(1, 6, s)).find((q) => q.map.bridges.length > 0)!;
    alone(m);
    const b = m.map.bridges[0];
    expect(b.cells.every((c) => m.paths.blocked[c] === 1)).toBe(true);
    const { spent } = pay(m, 'bridge', b.pads[0].x, b.pads[0].y);
    expect(spent).toBeGreaterThanOrEqual(BALANCE.works.bridge.wood);
    expect(m.bridges[0]).toBe(true);
    expect(b.cells.every((c) => m.paths.blocked[c] === 0)).toBe(true);
    expect(m.paths.clear(b.pads[0].x, b.pads[0].y, b.pads[1].x, b.pads[1].y)).toBe(true);
  });

  it('toda ponte possível liga duas margens firmes', () => {
    for (const seed of MAPS) {
      const m = newMatch(1, 6, seed);
      for (const b of m.map.bridges) {
        for (const p of b.pads) expect(m.paths.walkable(p.x, p.y)).toBe(true);
        for (const c of b.cells) expect(m.map.terrain[c]).toBe(WATER);
      }
    }
  });

  it('aríete derruba a muralha da frente sozinho', () => {
    const m = newMatch();
    alone(m);
    raiseWall(m, 1, 1, 1);
    const n = m.walls.length;
    const p = ramSpots(m, 1).find((q) => m.paths.walkable(q.x, q.y))!;
    const { events } = pay(m, 'ram', p.x, p.y);
    expect(events.some((e) => e.type === 'ram')).toBe(true);
    teleport(m, 0, 3, 3);
    run(m, secs(6));
    expect(m.walls.length).toBeLessThan(n);
    expect(m.rams).toHaveLength(0);
  });

  it('banquete: o bando bate 30% mais forte e depois passa', () => {
    const m = newMatch();
    alone(m);
    const h = heroOf(m, 0);
    for (let k = 0; k < 4; k++) spawnUnit(m, 'soldier', 0, h.x + k * 0.5, h.y);
    m.empires[0].soldiers = 4;
    const s = m.sites[m.empires[0].throneSite];
    pay(m, 'feast', s.x - BALANCE.wall.padSide, s.y - BALANCE.wall.padUp);
    expect(m.empires[0].feastUntil).toBeGreaterThan(m.tick);
    m.empires[0].food = 0;
    run(m, secs(BALANCE.works.feast.lastSec));
    expect(m.empires[0].feastUntil).toBeLessThanOrEqual(m.tick);
  });

  it('evolução deixa o animal mais forte, até duas vezes', () => {
    const m = newMatch();
    const h = heroOf(m, 0);
    const u = spawnUnit(m, 'beast', 0, h.x, h.y, 'lobo');
    m.empires[0].pets = 1;
    const base = u.maxHp;
    for (let k = 1; k <= 2; k++) {
      expect(evolvable(m, 0)?.id).toBe(u.id);
      finishWork(m, m.empires[0], { kind: 'evolve', key: 'evolve', id: u.id, x: 0, y: 0, good: 'food', cost: 0, sec: 1 });
      expect(u.maxHp).toBeCloseTo(base * (1 + BALANCE.works.evolve.hp * k), 5);
    }
    expect(evolvable(m, 0)).toBeNull();
  });
});

describe('bot na jangada', () => {
  it('não estaciona na água para coletar: na partida em que isso acontecia, chega e colhe', () => {
    const s = new Session(planMatch(2, 'facil', { hero: 'novato', outfit: 0, fast: false }));
    const pilot = new Bot(0, BOT_PROFILES.equilibrado, 'normal', 5);
    const h = heroOf(s.match, 0);
    let still = 0;
    let worst = 0;
    while (s.match.tick < secs(90)) {
      s.input = pilot.command(s.match);
      s.advance(1 / TICK_RATE, () => {});
      still = h.raft && h.x === h.px && h.y === h.py ? still + 1 : 0;
      worst = Math.max(worst, still);
    }
    // Pensar no próximo passo ou ficar gelado por uma maga ainda leva um instante.
    expect(worst).toBeLessThan(secs(2));
  });
});
