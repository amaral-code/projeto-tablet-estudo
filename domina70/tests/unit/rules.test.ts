import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { attackUnit, damageSite } from '../../src/sim/combat';
import { createMatch, fingerprint, step } from '../../src/sim/match';
import { postCost, tameCost } from '../../src/sim/pads';
import { share } from '../../src/sim/territory';
import { LAND, NEUTRAL, type Match } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { botsFor, newMatch, run, teleport } from './helpers';

function count(m: Match, owner: number): number {
  return m.owner.reduce((n, o) => n + (o === owner ? 1 : 0), 0);
}
function freeSite(m: Match) {
  const t = m.sites[m.empires[0].throneSite];
  return m.sites
    .filter((s) => s.owner === NEUTRAL)
    .sort((a, b) => (a.x - t.x) ** 2 + (a.y - t.y) ** 2 - ((b.x - t.x) ** 2 + (b.y - t.y) ** 2))[0];
}
/** Um lobo selvagem sozinho, em chão aberto e longe de qualquer terreno marcado. */
function wolfInTheOpen(m: Match) {
  const { w, h } = m.map;
  for (let y = 5; y < h - 5; y++) {
    for (let x = 5; x < w - 5; x++) {
      let ok = m.siteNear[y * w + x] < 0;
      for (let dy = -2; dy <= 2 && ok; dy++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const c = (y + dy) * w + x + dx;
          ok = m.map.terrain[c] === LAND && m.nodeAt[c] < 0;
        }
      }
      if (ok && m.units.every((u) => (u.x - x) ** 2 + (u.y - y) ** 2 > 12)) return spawnUnit(m, 'wolf', NEUTRAL, x, y);
    }
  }
  throw new Error('sem espaço aberto');
}

describe('território', () => {
  it('cada trono já nasce com a terra em volta', () => {
    const m = newMatch();
    for (const e of m.empires) {
      expect(e.cells).toBeGreaterThan(30);
      expect(e.cells).toBe(count(m, e.id));
    }
  });

  it('água e montanha nunca têm dono', () => {
    const m = newMatch(3);
    const bots = botsFor(m, 3);
    for (let i = 0; i < 3000 && !m.over; i++) step(m, bots.map((b) => b.command(m)));
    for (let i = 0; i < m.owner.length; i++) if (m.map.terrain[i] !== LAND) expect(m.owner[i]).toBe(NEUTRAL);
  });

  it('ficar no terreno gasta a madeira aos poucos e ergue o posto em cerca de 1 segundo', () => {
    const m = newMatch();
    const e = m.empires[0];
    const s = freeSite(m);
    e.wood = 50;
    const cost = postCost(m, 0);
    const before = e.cells;
    teleport(m, 0, s.x, s.y);
    run(m, 15);
    expect(s.owner).toBe(NEUTRAL);
    expect(e.wood).toBeLessThan(50);
    expect(e.wood).toBeGreaterThan(50 - cost);
    run(m, 25);
    expect(s.owner).toBe(0);
    expect(e.wood).toBe(50 - cost);
    expect(e.cells).toBeGreaterThan(before + 20);
  });

  it('sem madeira suficiente a obra para onde estava e continua depois', () => {
    const m = newMatch();
    const e = m.empires[0];
    const s = freeSite(m);
    const cost = postCost(m, 0);
    e.wood = 5;
    teleport(m, 0, s.x, s.y);
    run(m, 60);
    expect(e.wood).toBe(0);
    expect(s.owner).toBe(NEUTRAL);
    e.wood = cost - 5;
    run(m, 40);
    expect(s.owner).toBe(0);
    expect(e.wood).toBe(0);
  });

  it('derrubar um posto libera a área', () => {
    const m = newMatch();
    const s = freeSite(m);
    m.empires[0].wood = 50;
    teleport(m, 0, s.x, s.y);
    run(m, 40);
    const held = m.empires[0].cells;
    damageSite(m, s, 1, 9999);
    expect(s.owner).toBe(NEUTRAL);
    expect(m.empires[0].cells).toBeLessThan(held);
    expect(m.empires[0].cells).toBe(count(m, 0));
    expect(m.empires[1].wood).toBe(BALANCE.post.lootWood);
  });

  it('derrubar o trono elimina o império e entrega exatamente metade das células', () => {
    const m = newMatch(5);
    const bots = botsFor(m, 5);
    for (let i = 0; i < 70 * TICK_RATE; i++) step(m, bots.map((b) => b.command(m)));
    const loser = m.empires[2];
    const winner = m.empires[1];
    const lost = loser.cells;
    const had = winner.cells;
    const neutral = count(m, NEUTRAL);
    damageSite(m, m.sites[loser.throneSite], 1, 999999);
    expect(loser.alive).toBe(false);
    expect(loser.cells).toBe(0);
    expect(winner.cells).toBe(had + Math.ceil(lost / 2));
    expect(count(m, NEUTRAL)).toBe(neutral + Math.floor(lost / 2));
    expect(m.sites.some((s) => s.owner === 2)).toBe(false);
    expect(m.units.some((u) => u.owner === 2 && u.alive)).toBe(false);
    // O herói caído continua consultável: a câmera da pessoa eliminada ainda olha para ele.
    run(m, 10 * TICK_RATE);
    expect(heroOf(m, 2).alive).toBe(false);
  });
});

describe('fim de partida', () => {
  it('70% das células encerra com vitória', () => {
    const m = newMatch();
    for (let i = 0; i < m.owner.length && share(m, 0) < 0.71; i++) {
      if (m.map.terrain[i] !== LAND || m.owner[i] !== NEUTRAL) continue;
      m.owner[i] = 0;
      m.empires[0].cells++;
    }
    // Completa com terra dos outros, se faltar.
    for (let i = 0; i < m.owner.length && share(m, 0) < 0.71; i++) {
      if (m.owner[i] <= 0) continue;
      m.empires[m.owner[i]].cells--;
      m.owner[i] = 0;
      m.empires[0].cells++;
    }
    run(m, 1);
    expect(m.over).toEqual({ winner: 0, cause: 'share' });
  });

  it('no fim do tempo vence o maior território', () => {
    const m = newMatch();
    const s = freeSite(m);
    m.empires[0].wood = 50;
    teleport(m, 0, s.x, s.y);
    run(m, 40);
    m.tick = BALANCE.match.durationSec * TICK_RATE - 1;
    run(m, 2);
    expect(m.over).toEqual({ winner: 0, cause: 'time' });
    expect(m.empires[0].place).toBe(1);
  });
});

describe('herói', () => {
  it('corta a árvore só de encostar', () => {
    const m = newMatch();
    const n = m.nodes.find((k) => k.kind === 'wood')!;
    teleport(m, 0, n.x, n.y + 0.85);
    const ev = run(m, 5 * TICK_RATE);
    expect(ev.filter((e) => e.type === 'gather' && e.empire === 0 && e.kind === 'wood').length).toBeGreaterThanOrEqual(BALANCE.nodes.wood.amount);
  });

  it('caído, volta ao trono em 5 segundos', () => {
    const m = newMatch();
    const h = heroOf(m, 0);
    const foe = heroOf(m, 1);
    attackUnit(m, foe, h, 999);
    expect(h.alive).toBe(false);
    run(m, 5 * TICK_RATE - 5);
    expect(h.alive).toBe(false);
    run(m, 6);
    expect(h.alive).toBe(true);
    const t = m.sites[m.empires[0].throneSite];
    expect(Math.abs(h.x - t.x) + Math.abs(h.y - t.y)).toBeLessThan(4);
  });

  it('não atravessa água nem montanha', () => {
    const m = newMatch(9);
    const bots = botsFor(m, 9);
    for (let i = 0; i < 90 * TICK_RATE && !m.over; i++) {
      step(m, bots.map((b) => b.command(m)));
      if (i % 30) continue;
      for (const u of m.units) if (u.alive) expect(m.map.terrain[Math.floor(u.y) * m.map.w + Math.floor(u.x)]).toBe(LAND);
    }
  });
});

describe('lobo: caçar ou domar', () => {
  function weaken(m: Match) {
    const w = wolfInTheOpen(m);
    teleport(m, 0, w.x, w.y + 1);
    for (let i = 0; i < 10 * TICK_RATE && w.mood !== 'weak'; i++) run(m, 1);
    expect(w.mood).toBe('weak');
    return w;
  }

  it('enfraquecido, espera a escolha sem decidir pela pessoa', () => {
    const m = newMatch();
    const w = weaken(m);
    m.empires[0].food = 50;
    run(m, 3 * TICK_RATE);
    expect(w.mood).toBe('weak');
    expect(w.owner).toBe(NEUTRAL);
    expect(m.empires[0].food).toBe(50);
  });

  it('domar gasta comida e o lobo passa a seguir o herói', () => {
    const m = newMatch();
    const w = weaken(m);
    const e = m.empires[0];
    e.food = 50;
    const cost = tameCost(m, 0);
    teleport(m, 0, w.tameX, w.tameY);
    run(m, 1.5 * TICK_RATE);
    expect(w.owner).toBe(0);
    expect(e.wolves).toBe(1);
    expect(e.food).toBe(50 - cost);
    expect(tameCost(m, 0)).toBeGreaterThan(cost);
  });

  it('caçar rende comida na hora e o lobo some', () => {
    const m = newMatch();
    const w = weaken(m);
    teleport(m, 0, w.huntX, w.huntY);
    run(m, 1.5 * TICK_RATE);
    expect(w.alive).toBe(false);
    expect(m.empires[0].food).toBe(BALANCE.wolf.huntFood);
  });

  it('sem decisão, o lobo se recupera e segue livre', () => {
    const m = newMatch();
    const w = weaken(m);
    teleport(m, 0, m.sites[m.empires[0].throneSite].x, m.sites[m.empires[0].throneSite].y + 3);
    run(m, (BALANCE.wolf.weakSec + 1) * TICK_RATE);
    expect(w.mood).toBe('calm');
    expect(w.owner).toBe(NEUTRAL);
  });

  it('lobo domado desmaia e volta; soldado some de vez', () => {
    const m = newMatch();
    const t = m.sites[m.empires[0].throneSite];
    const w = spawnUnit(m, 'wolf', 0, t.x + 1.5, t.y + 2);
    const s = spawnUnit(m, 'soldier', 0, t.x - 1.5, t.y + 2);
    m.empires[0].wolves = 1;
    m.empires[0].soldiers = 1;
    attackUnit(m, heroOf(m, 1), w, 999);
    attackUnit(m, heroOf(m, 1), s, 999);
    expect(m.empires[0].soldiers).toBe(0);
    run(m, (BALANCE.wolf.reviveSec + 1) * TICK_RATE);
    expect(w.alive).toBe(true);
    expect(m.units.includes(s)).toBe(false);
  });
});

describe('repetição exata', () => {
  function play(seed: number, ticks: number) {
    const m = newMatch(seed);
    const bots = botsFor(m, seed);
    for (let i = 0; i < ticks && !m.over; i++) step(m, bots.map((b) => b.command(m)));
    return fingerprint(m);
  }
  it('mesma semente e mesmas ações dão o mesmo resultado', () => {
    expect(play(42, 4000)).toBe(play(42, 4000));
  });
  it('sementes diferentes dão partidas diferentes', () => {
    expect(play(1, 900)).not.toBe(play(2, 900));
  });
});

describe('tamanho da partida', () => {
  it('aceita 30 impérios', { timeout: 15_000 }, () => {
    const m = newMatch(1, 30, 9);
    const bots = botsFor(m);
    for (let i = 0; i < 300; i++) step(m, bots.map((b) => b.command(m)));
    expect(m.empires.every((e) => e.cells > 0)).toBe(true);
  });
  it('recusa mais de 30', () => {
    expect(() => createMatch({ mapSeed: 1, seed: 1, empires: Array.from({ length: 31 }, () => ({ civ: 'egito' as const, bot: true })) })).toThrow();
  });
});
