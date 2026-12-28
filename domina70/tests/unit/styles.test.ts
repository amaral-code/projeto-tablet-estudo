import { describe, expect, it } from 'vitest';
import { distracted, leaderOf, marked, openLand, weakest } from '../../src/ai/habits';
import { Bot } from '../../src/ai/bot';
import { TICK_RATE } from '../../src/config/balance';
import { BOT_PROFILES, HABITS, type Difficulty, type StyleId } from '../../src/config/bots';
import { createMatch } from '../../src/sim/match';
import { NEUTRAL, type Match } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';

/** O que o teste espia por dentro do rival. */
interface Inside {
  goal: { kind: string; id: number; value: number };
  leader: number;
  prey: number;
  choose(m: Match, u: object): { kind: string; id: number; value: number };
  wishFor(m: Match, owner: number): { prize: number; bold: number };
  remember(m: Match): void;
  checkProgress(m: Match, e: object, u: object): void;
}
const table = (seed: number, person = false): Match => {
  const m = createMatch({ mapSeed: 7952, seed, empires: Array.from({ length: 6 }, (_, i) => ({ civ: 'egito' as const, bot: !(person && i === 0), hero: 'novato' as const })) });
  // Bolso vazio: aqui se mede o gosto de cada jeito, não o primeiro posto que o começo já paga.
  for (const e of m.empires) Object.assign(e, { wood: 0, food: 0 });
  return m;
};
const rival = (i: number, id: StyleId | 'equilibrado', seed = 1, level: Difficulty = 'normal') => new Bot(i, BOT_PROFILES[id], level, seed) as unknown as Inside;
/** Quantas vezes, em 40 sorteios, a primeira escolha é a que interessa. */
const often = (m: Match, id: StyleId | 'equilibrado', yes: (g: { kind: string; id: number }) => boolean) => {
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) if (yes(rival(1, id, seed).choose(m, heroOf(m, 1)))) n++;
  return n;
};

describe('o que cada jeito tem de só seu', () => {
  it('Conquista vai para onde há mais chão livre em volta', () => {
    const m = table(1);
    m.empires[1].wood = 400;
    const open = (id: StyleId | 'equilibrado') => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const g = rival(1, id, seed).choose(m, heroOf(m, 1));
        if (g.kind === 'build') sum += openLand(m, m.sites[g.id]);
      }
      return sum;
    };
    expect(open('terras')).toBeGreaterThanOrEqual(open('equilibrado'));
    expect(often(m, 'terras', (g) => g.kind === 'build')).toBeGreaterThan(30);
  });

  it('Ilhas atravessa o mar para erguer posto; os outros ficam no continente', () => {
    const m = table(1);
    m.empires[1].wood = 400;
    // Com o continente todo tomado em volta da casa, sobra escolher entre um posto longe e a ilha.
    const isle = (g: { kind: string; id: number }) => g.kind === 'build' && m.paths.landAt(m.sites[g.id].x, m.sites[g.id].y) > 1;
    const home = m.sites[m.empires[1].throneSite];
    for (const s of m.sites) if (s.kind === 'post' && s.owner === NEUTRAL && m.paths.landAt(s.x, s.y) === 1 && (s.x - home.x) ** 2 + (s.y - home.y) ** 2 < 14 ** 2) Object.assign(s, { owner: 1, level: 1, hp: 100, maxHp: 100 });
    expect(often(m, 'ilhas', isle)).toBeGreaterThan(often(m, 'equilibrado', isle) + 10);
  });

  it('Bichos enxerga o animal de mais longe', () => {
    const m = table(1);
    const u = heroOf(m, 1);
    // Só sobra bicho além do que os outros enxergam, e já não há o que recrutar.
    const d = (o: { x: number; y: number }) => Math.sqrt((o.x - u.x) ** 2 + (o.y - u.y) ** 2);
    for (const o of m.units) if (o.owner === NEUTRAL && (o.giant || d(o) < 18)) o.alive = false;
    expect(m.units.some((o) => o.alive && o.owner === NEUTRAL && d(o) < HABITS.bichos.reach)).toBe(true);
    Object.assign(m.empires[1], { food: 200, soldiers: 60, feastUntil: 9999 });
    for (const n of m.nodes) n.left = 0;
    const beast = (g: { kind: string }) => g.kind === 'wolf';
    expect(often(m, 'bichos', beast)).toBeGreaterThan(often(m, 'equilibrado', beast) + 10);
  });

  it('Ataque escolhe o mais fraco e insiste nele', () => {
    const m = table(1);
    for (const e of m.empires) Object.assign(e, { soldiers: 20 });
    m.empires[4].soldiers = 0;
    expect(weakest(m, 1, -1)).toBe(4);
    // Outro quase igual não tira a presa da mira.
    m.empires[3].soldiers = 0;
    expect(weakest(m, 1, 4)).toBe(4);
    const b = rival(1, 'ataque');
    b.prey = 4;
    b.leader = -1;
    expect(b.wishFor(m, 4).prize).toBeGreaterThan(b.wishFor(m, 2).prize + 2);
  });

  it('Emboscada espera o dono cair ou se afastar de casa', () => {
    const m = table(1);
    const b = rival(1, 'emboscada');
    b.leader = -1;
    const calm = b.wishFor(m, 2);
    expect(distracted(m, 2, 1)).toBe(false);
    heroOf(m, 2).alive = false;
    const now = b.wishFor(m, 2);
    expect(now.prize).toBeGreaterThan(calm.prize);
    expect(now.bold).toBeLessThan(calm.bold);
  });

  it('Vingança guarda mágoa de quem bateu e esquece com o tempo', () => {
    const m = table(1);
    const b = rival(1, 'vinganca');
    b.leader = -1;
    const home = m.sites[m.empires[1].throneSite];
    for (let i = 1; i <= 5; i++) {
      m.tick = i * TICK_RATE;
      home.lastHit = m.tick;
      home.lastHitBy = 3;
      b.remember(m);
    }
    expect(b.wishFor(m, 3).prize).toBeGreaterThan(b.wishFor(m, 2).prize);
    m.tick += 300 * TICK_RATE;
    b.remember(m);
    expect(b.wishFor(m, 3).prize).toBe(b.wishFor(m, 2).prize);
  });

  it('Fortaleza não ergue posto longe demais de casa', () => {
    const m = table(1);
    m.empires[1].wood = 400;
    const home = m.sites[m.empires[1].throneSite];
    const u = heroOf(m, 1);
    const site = m.sites.filter((s) => s.kind === 'post' && s.owner === NEUTRAL && m.paths.landAt(s.x, s.y) === 1).sort((a, b) => (b.x - home.x) ** 2 + (b.y - home.y) ** 2 - (a.x - home.x) ** 2 - (a.y - home.y) ** 2)[0];
    // No meio do caminho: o terreno longe da casa está mais à mão que o de perto.
    u.x = home.x + (site.x - home.x) * 0.72;
    u.y = home.y + (site.y - home.y) * 0.72;
    const there = (g: { kind: string; id: number }) => g.kind === 'build' && (m.sites[g.id].x - home.x) ** 2 + (m.sites[g.id].y - home.y) ** 2 > HABITS.fortaleza.leash ** 2;
    expect(often(m, 'fortaleza', there)).toBeLessThan(often(m, 'equilibrado', there));
  });
});

describe('todo rival', () => {
  it('olha para quem está perto de vencer, seja pessoa ou rival, com a mesma vontade', () => {
    for (const person of [true, false]) {
      const m = table(1, person);
      const all = m.map.conquerable;
      m.empires.forEach((e, i) => (e.cells = all * (i === 0 ? 0.45 : 0.1)));
      expect(leaderOf(m)).toBe(0);
      const b = rival(1, 'equilibrado');
      b.leader = 0;
      expect(b.wishFor(m, 0)).toEqual({ prize: 2.2, bold: 0.85 });
      expect(b.wishFor(m, 2).prize).toBeLessThan(0);
      // Perto do segundo colocado não há aliança: a briga é entre os dois.
      m.empires[1].cells = all * 0.4;
      expect(leaderOf(m)).toBe(-1);
    }
  });

  it('desiste do ponto que não consegue alcançar', () => {
    const m = table(1);
    const b = rival(1, 'equilibrado');
    const e = m.empires[1];
    const u = heroOf(m, 1);
    const site = m.sites.find((s) => s.kind === 'post' && s.owner === NEUTRAL && (s.x - u.x) ** 2 + (s.y - u.y) ** 2 > 60)!;
    b.goal = { kind: 'build', id: site.id, value: 9 };
    m.tick = 1000;
    b.checkProgress(m, e, u);
    m.tick += 3 * TICK_RATE;
    b.checkProgress(m, e, u);
    expect(b.goal.id).toBe(site.id);
    m.tick += 5 * TICK_RATE;
    b.checkProgress(m, e, u);
    expect(b.goal.kind).toBe('idle');
    e.wood = 400;
    for (const s of m.sites) if (s !== site && s.kind === 'post' && s.owner === NEUTRAL) s.owner = 1;
    expect(b.choose(m, u)).not.toMatchObject({ kind: 'build', id: site.id });
  });

  it('no difícil, sai de cima da marca do pisão', () => {
    const m = table(1);
    const u = heroOf(m, 1);
    const out = { x: 0, y: 0 };
    expect(marked(m, u, out)).toBe(false);
    m.boss = { mark: { at: 100, spots: [{ x: u.x - 0.5, y: u.y }] } } as unknown as Match['boss'];
    expect(marked(m, u, out)).toBe(true);
    expect(out.x).toBeGreaterThan(0);
  });
});
