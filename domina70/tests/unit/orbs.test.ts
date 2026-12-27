import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { MAPS } from '../../src/config/empires';
import { powersOf } from '../../src/config/powers';
import { SWEEP, weaponOf } from '../../src/config/weapons';
import { HERO_IDS } from '../../src/config/heroes';
import { bonus, cooldownOf } from '../../src/sim/mods';
import { createMatch, step } from '../../src/sim/match';
import { freeSpot } from '../../src/sim/orbs';
import { LAND, NEUTRAL, type Command, type Match, type SimEvent } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';

const start = (mapSeed: number, seed = 1, extra: object = {}): Match =>
  createMatch({ mapSeed, seed, empires: Array.from({ length: 6 }, (_, i) => ({ civ: 'egito' as const, bot: i > 0, hero: HERO_IDS[i] })), ...extra });
const run = (m: Match, ticks: number, cmd: Command = { dx: 0, dy: 0 }): SimEvent[] => {
  const out: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(m, [cmd]);
    out.push(...m.events);
  }
  return out;
};
const put = (m: Match, x: number, y: number) => {
  const h = heroOf(m, 0);
  h.x = h.px = x;
  h.y = h.py = y;
};

/** Terra ligada à casa de alguém, contando a travessia de jangada. */
function reachable(m: Match): Uint8Array {
  const { w, h } = m.map;
  const seen = new Uint8Array(w * h);
  const from = m.map.sites[m.map.thrones[0]];
  const queue = [(from.cy + 2) * w + from.cx];
  seen[queue[0]] = 1;
  while (queue.length) {
    const c = queue.pop()!;
    const x = c % w;
    for (const [n, ok] of [[c - 1, x > 0], [c + 1, x < w - 1], [c - w, c >= w], [c + w, c < w * (h - 1)]] as const) {
      if (!ok || seen[n] || (m.paths.blocked[n] && !m.paths.float[n])) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  return seen;
}

describe('lugares sorteados', () => {
  const seeds = [...MAPS, ...Array.from({ length: 24 }, (_, i) => 5000 + i * 37)];
  it.each(seeds)('mapa %i: 300 lugares, todos dentro do mapa, em terra firme e alcançáveis', (seed) => {
    const m = start(seed);
    const ok = reachable(m);
    const { w, h } = m.map;
    const cells = new Set<number>();
    const lands = new Set<number>();
    for (let k = 0; k < 300; k++) {
      const c = freeSpot(m);
      expect(c).toBeGreaterThanOrEqual(0);
      const x = c % w;
      const y = Math.floor(c / w);
      expect(x > 0 && y > 0 && x < w - 1 && y < h - 1).toBe(true);
      expect(m.map.terrain[c]).toBe(LAND);
      expect(m.paths.blocked[c]).toBe(0);
      expect(m.nodeAt[c]).toBe(-1);
      expect(ok[c]).toBe(1);
      cells.add(c);
      lands.add(m.map.land[c]);
    }
    // Não é uma lista fixa: quase nenhum repete, e cai no continente e nas ilhas.
    expect(cells.size).toBeGreaterThan(200);
    expect(lands.size).toBeGreaterThan(3);
  }, 120_000);
});

describe('cristal de poder', () => {
  const ready = (seed = 3) => {
    const m = start(MAPS[0], seed);
    run(m, BALANCE.orbs.firstSec * TICK_RATE + 10);
    return m;
  };

  it('nascem todos juntos, longe uns dos outros, e quem é pego renasce em outro lugar', () => {
    const m = ready();
    expect(m.orbs).toHaveLength(BALANCE.orbs.count);
    for (const a of m.orbs) for (const b of m.orbs) if (a !== b) expect((a.x - b.x) ** 2 + (a.y - b.y) ** 2).toBeGreaterThan(BALANCE.orbs.apart ** 2 * 0.1);
    const [o] = m.orbs;
    put(m, o.x, o.y);
    run(m, 1);
    expect(m.orbs).toHaveLength(BALANCE.orbs.count - 1);
    put(m, heroOf(m, 0).x, heroOf(m, 0).y);
    run(m, (BALANCE.orbs.againSec + 1) * TICK_RATE);
    expect(m.orbs).toHaveLength(BALANCE.orbs.count);
    expect(m.orbs.some((k) => k.id === o.id)).toBe(false);
  });

  it('dá só poderes do próprio herói, sem repetir, já prontos; cheio, com quatro, só recarrega', () => {
    const m = ready();
    const e = m.empires[0];
    const before = cooldownOf(m, e);
    for (let k = 2; k <= 6; k++) {
      e.powerAt = m.tick + 900;
      const o = m.orbs.find((q) => q.kind === 'power')!;
      put(m, o.x, o.y);
      const got = run(m, 1).find((ev) => ev.type === 'orb' && ev.empire === 0);
      expect(e.powers).toHaveLength(Math.min(BALANCE.orbs.kit, k));
      expect(e.powerAt).toBeLessThanOrEqual(m.tick);
      expect(got && 'power' in got ? got.power : undefined).toBe(k <= BALANCE.orbs.kit ? e.power : null);
    }
    expect(new Set(e.powers).size).toBe(BALANCE.orbs.kit);
    expect(e.powers.every((p) => powersOf('novato').includes(p))).toBe(true);
    // Mais poderes, recarga mais curta.
    e.power = e.powers[0];
    expect(cooldownOf(m, e)).toBeCloseTo(before * (1 - 3 * BALANCE.orbs.faster));
  });

  it('trocar o poder do botão vale só entre os que já tem', () => {
    const m = ready();
    const e = m.empires[0];
    e.powers = ['lanche', 'turma'];
    run(m, 1, { dx: 0, dy: 0, use: 1 });
    expect(e.power).toBe('turma');
    run(m, 1, { dx: 0, dy: 0, use: 4 });
    expect(e.power).toBe('turma');
  });
});

describe('arma de herói', () => {
  const ready = (weapons: boolean) => {
    const m = start(MAPS[1], 2, { weapons });
    run(m, BALANCE.orbs.weapon.firstSec * TICK_RATE + 10);
    return m;
  };
  const points = (m: Match) => m.orbs.filter((o) => o.kind === 'weapon');

  it('só existe quando a partida é de uma pessoa contra o computador', () => {
    expect(points(ready(false))).toHaveLength(0);
    expect(points(ready(true))).toHaveLength(BALANCE.orbs.weapon.count);
  });

  it('passar por cima não dá nada; pedir no ponto dá a arma e os pontos somem', () => {
    const m = ready(true);
    const [o] = points(m);
    put(m, o.x, o.y);
    run(m, 20);
    expect(m.empires[0].armed).toBe(false);
    const ev = run(m, 1, { dx: 0, dy: 0, arm: true });
    expect(ev.some((e) => e.type === 'armed' && e.empire === 0)).toBe(true);
    expect(m.empires[0].armed).toBe(true);
    run(m, 30);
    expect(points(m)).toHaveLength(0);
  });

  it('longe do ponto o pedido não vale, e rival nunca pega', () => {
    const m = ready(true);
    run(m, 1, { dx: 0, dy: 0, arm: true });
    expect(m.empires[0].armed).toBe(false);
    const [o] = points(m);
    const rival = heroOf(m, 1);
    rival.x = rival.px = o.x;
    rival.y = rival.py = o.y;
    step(m, [undefined, { dx: 0, dy: 0, arm: true }]);
    expect(m.empires[1].armed).toBe(false);
  });

  it('o golpe pega também quem está em volta, sem passar do limite nem provocar bicho manso', () => {
    const m = ready(true);
    const h = heroOf(m, 0);
    const wild = m.units.filter((u) => u.owner === NEUTRAL && u.alive);
    const calm = wild[0];
    const around = Array.from({ length: 8 }, (_, i) => spawnUnit(m, 'soldier', 1, h.x + 0.6 + (i % 4) * 0.15, h.y + Math.floor(i / 4) * 0.15));
    const [cx, cy] = [calm.x, calm.y];
    const hitOnce = (armed: boolean) => {
      m.empires[0].armed = armed;
      for (const [i, s] of around.entries()) Object.assign(s, { hp: 1000, maxHp: 1000, alive: true, x: h.x + 0.6 + (i % 4) * 0.15, y: h.y + Math.floor(i / 4) * 0.15 });
      Object.assign(calm, { x: h.x + 1, y: h.y + 0.4, mood: 'calm', hp: calm.maxHp });
      Object.assign(h, { readyAt: 0, tool: 'sword' });
      const mine = run(m, 1, { dx: 0, dy: 0, tool: 'sword' }).filter((e) => e.type === 'hit' && e.by === h.id);
      return new Set(mine.map((e) => (e.type === 'hit' ? e.unit : -1)));
    };
    expect(hitOnce(false).size).toBe(1);
    const struck = hitOnce(true);
    expect(struck.size).toBe(1 + SWEEP.foes);
    expect(struck.has(calm.id)).toBe(false);
    Object.assign(calm, { x: cx, y: cy });
  });

  it.each(HERO_IDS)('a arma de %s dá todos os bônus que a carta promete, dentro dos tetos', (hero) => {
    const m = createMatch({ mapSeed: MAPS[0], seed: 1, weapons: true, empires: [{ civ: 'egito', bot: false, hero }, ...Array.from({ length: 5 }, () => ({ civ: 'egito' as const, bot: true }))] });
    const e = m.empires[0];
    for (const k of weaponOf(hero).mods) {
      const who = k.who === 'band' ? 'soldier' : k.who === 'all' ? 'soldier' : k.who;
      const read = () => bonus(m, k.stat, e, who, null, k.site);
      e.armed = false;
      const was = read();
      e.armed = true;
      expect(read() - was).toBeCloseTo(k.add);
      e.armed = false;
    }
  });
});
