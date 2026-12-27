import { describe, expect, it } from 'vitest';
import { Bot } from '../../src/ai/bot';
import { BOT_PROFILES } from '../../src/config/bots';
import { TICK_RATE } from '../../src/config/balance';
import { powerOf, POWER_IDS } from '../../src/config/powers';
import { createMatch, step } from '../../src/sim/match';
import { recountPosts } from '../../src/sim/territory';
import { inTurn } from '../../src/sim/turn';
import { NEUTRAL, type Match } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';

const SEATS = 6;
const table = (seed: number): Match => createMatch({ mapSeed: 7952, seed, empires: Array.from({ length: SEATS }, () => ({ civ: 'egito' as const, bot: true, hero: 'novato' as const })) });
const rivals = (seed: number) => Array.from({ length: SEATS }, (_, i) => new Bot(i, BOT_PROFILES.equilibrado, 'normal', seed));
/** Fatia de cada assento: justo é um sexto. */
const fair = (count: number[], what: string) => {
  const all = count.reduce((a, b) => a + b, 0);
  for (const [seat, n] of count.entries()) {
    expect(n / all, `${what}, assento ${seat}: ${count.join(' ')}`).toBeGreaterThan(0.1);
    expect(n / all, `${what}, assento ${seat}: ${count.join(' ')}`).toBeLessThan(0.24);
  }
};

describe('nenhum assento é favorecido', () => {
  it('com todos querendo soltar poder no mesmo instante, quem sai na frente varia', { timeout: 60_000 }, () => {
    const cure = POWER_IDS.find((id) => powerOf(id).kind === 'heal')!;
    const m = table(3);
    const bots = rivals(3);
    const first = Array<number>(SEATS).fill(0);
    let until = 0;
    for (let round = 0; round < 420; round++) {
      for (const e of m.empires) {
        const u = heroOf(m, e.id);
        u.hp = u.maxHp * 0.4;
        e.powers = [cure];
        e.power = cure;
        e.powerAt = m.tick;
      }
      until = m.tick + 200;
      for (let who = -1; who < 0 && m.tick < until; ) {
        step(m, bots.map((b) => b.command(m)));
        for (const ev of m.events) {
          if (ev.type !== 'power' || who >= 0) continue;
          who = ev.empire;
          first[who]++;
        }
      }
      expect(m.tick).toBeLessThan(until);
    }
    fair(first, 'primeiro a soltar');
  });

  it('a vez de pegar cristal e de acertar poder mirado gira entre todos, e um não passa sempre antes do outro', () => {
    const m = table(4);
    const first = Array<number>(SEATS).fill(0);
    const before = Array<number>(SEATS * SEATS).fill(0);
    const rounds = 6000;
    for (m.tick = 1; m.tick <= rounds; m.tick++) {
      const line = Array.from({ length: SEATS }, (_, k) => inTurn(m, k).id);
      expect(new Set(line).size).toBe(SEATS);
      first[line[0]]++;
      line.forEach((a, i) => line.slice(i + 1).forEach((b) => before[a * SEATS + b]++));
    }
    fair(first, 'primeiro da fila');
    for (let a = 0; a < SEATS; a++) for (let b = 0; b < SEATS; b++) if (a !== b) expect(before[a * SEATS + b] / rounds, `${a} antes de ${b}`).toBeCloseTo(0.5, 1);
  });

  it('com todos empatados em terra, o desastre guardado não cai sempre no primeiro assento', () => {
    const m = table(5);
    for (const e of m.empires) {
      const home = m.sites[e.throneSite];
      const near = (s: { x: number; y: number }) => (s.x - home.x) * (s.x - home.x) + (s.y - home.y) * (s.y - home.y);
      const free = m.sites.filter((s) => s.kind === 'post' && s.owner === NEUTRAL).sort((a, b) => near(a) - near(b));
      for (const s of free.slice(0, 2)) Object.assign(s, { owner: e.id, level: 1, hp: 10, maxHp: 10 });
      e.cells = 100;
      e.storms = 1;
    }
    recountPosts(m);
    m.tick = 300 * TICK_RATE;
    const hit = new Set<number>();
    for (const [i, bot] of rivals(5).entries()) {
      const cmd: { storm?: { x: number; y: number } } = {};
      (bot as unknown as { throwStorm(m: Match, e: Match['empires'][number], cmd: object): void }).throwStorm(m, m.empires[i], cmd);
      if (cmd.storm) hit.add(m.sites.find((s) => s.x === cmd.storm!.x && s.y === cmd.storm!.y)!.owner);
    }
    expect(hit.size).toBeGreaterThanOrEqual(4);
  });
});

describe('rival não congela a caminho do ataque', () => {
  type Inside = { goal: { kind: string; id: number; value: number }; aim(m: Match, u: object): { x: number; y: number } };
  const scene = () => {
    const m = table(6);
    const e = m.empires[1];
    const u = heroOf(m, 1);
    const bot = rivals(6)[1] as unknown as Inside;
    const foe = m.sites.find((s) => s.kind === 'post' && s.owner === NEUTRAL)!;
    Object.assign(foe, { owner: 2, level: 1, hp: 50, maxHp: 50, x: u.x + 7, y: u.y });
    // Oito soldados que não estão por perto.
    e.soldiers = 8;
    bot.goal = { kind: 'attack', id: foe.id, value: 10 };
    const still = () => {
      const to = bot.aim(m, u);
      return to.x === u.x && to.y === u.y;
    };
    return { m, e, still };
  };

  it('bando de guarda na base não é esperado: ele só sai quando o herói sai', () => {
    const { m, e, still } = scene();
    m.tick = 1000;
    expect(still()).toBe(true);
    e.guard = 100_000;
    expect(still()).toBe(false);
  });

  it('bando atrasado é esperado só uns segundos', () => {
    const { m, still } = scene();
    m.tick = 1000;
    expect(still()).toBe(true);
    m.tick += 5 * TICK_RATE;
    expect(still()).toBe(false);
  });
});
