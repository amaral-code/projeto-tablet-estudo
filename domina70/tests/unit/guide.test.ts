import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { FIRST, type ModeId } from '../../src/config/modes';
import { planMatch, Session } from '../../src/game/session';
import { tameCost } from '../../src/sim/pads';
import { heroOf } from '../../src/sim/units';
import { nextHint, steady, type Hint } from '../../src/ui/guide';

interface Run {
  posts: number[];
  changes: number[];
  soldiers: number;
  /** Animais domados ou caçados. */
  beasts: number;
  alive: boolean;
}

/** Quem nunca jogou e só faz o que a dica manda, andando pelo rastro. Devolve quando ergueu cada posto e quando a dica mudou. */
function follow(seed: number, seconds: number, map?: number, mode: ModeId = 'normal'): Run {
  const plan = planMatch(seed, 'facil', { hero: 'novato', outfit: 0, fast: false }, map, mode);
  plan.nth = 0;
  const s = new Session(plan);
  const m = s.match;
  const posts: number[] = [];
  const changes: number[] = [];
  let shown = null as Hint | null;
  let last: string | undefined;
  let path: number[] = [];
  for (let i = 0; i < seconds * TICK_RATE && !m.over; i++) {
    const hero = heroOf(m, 0);
    if (i % 9 === 0) {
      const next = nextHint(m, 0, i > 2 * TICK_RATE, true, false);
      if (next?.text !== last) changes.push(i / TICK_RATE);
      last = next?.text;
      shown = next;
      path = shown?.at ? (m.paths.find(hero.x, hero.y, shown.at.x, shown.at.y) ?? []) : [];
    }
    s.input.dx = 0;
    s.input.dy = 0;
    if (shown?.button === 'power') s.input.power = true;
    if (shown?.button === 'dash') {
      s.input.dash = true;
      s.input.dx = 1;
    }
    const weak = m.units.find((u) => u.alive && u.mood === 'weak' && u.captor === 0);
    // Domar com comida; sem ela, caçar: qualquer uma das escolhas libera a próxima dica.
    const goal = !weak ? shown?.at : m.empires[0].food >= tameCost(m, 0, weak) ? { x: weak.tameX, y: weak.tameY } : { x: weak.huntX, y: weak.huntY };
    if (goal) {
      const c = !weak && path.length > 3 ? path[2] : -1;
      const x = c < 0 ? goal.x : (c % m.map.w) + 0.5;
      const y = c < 0 ? goal.y : Math.floor(c / m.map.w) + 0.5;
      const d = Math.hypot(x - hero.x, y - hero.y);
      if (d > 0.4) {
        s.input.dx = (x - hero.x) / d;
        s.input.dy = (y - hero.y) / d;
      }
    }
    s.advance(1 / TICK_RATE + 1e-9, () => {});
    if (m.empires[0].stats.postsBuilt > posts.length) posts.push(i / TICK_RATE);
  }
  return { posts, changes, soldiers: m.empires[0].stats.recruited, beasts: m.empires[0].stats.tamed + m.empires[0].stats.hunted, alive: heroOf(m, 0).alive };
}

describe('dicas da primeira partida', () => {
  it('quem só segue a dica toma terreno em segundos, em mapas diferentes', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { posts } = follow(seed * 7919, 60);
      expect(posts[0], `primeiro posto, semente ${seed}`).toBeLessThan(30);
      expect(posts[2], `terceiro posto, semente ${seed}`).toBeLessThan(60);
    }
  });

  it('a primeira partida da vida rende cinco terrenos, um soldado e um animal em um minuto', () => {
    for (const mode of ['normal', 'rapida'] as const) {
      const run = follow(FIRST[mode].seed, 60, FIRST[mode].map, mode);
      expect(run.posts.length, mode).toBeGreaterThanOrEqual(5);
      expect(run.posts[0], mode).toBeLessThan(12);
      expect(run.soldiers, mode).toBeGreaterThanOrEqual(1);
      expect(run.beasts, mode).toBeGreaterThanOrEqual(1);
      expect(run.alive, mode).toBe(true);
    }
  });

  it('a dica não fica pulando: no máximo 4 trocas em qualquer trecho de 3 segundos', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { changes } = follow(seed * 7919, 60);
      changes.forEach((t, i) => expect(changes.slice(i).filter((k) => k < t + 3).length, `semente ${seed}, aos ${t.toFixed(0)} s`).toBeLessThanOrEqual(4));
    }
  });

  it('na beira do desastre o aviso de perigo segura até a pessoa ficar fora de verdade', () => {
    const flee: Hint = { text: 'fleeTsunami', icon: 'd-tsunami', at: null, danger: true };
    const grow: Hint = { text: 'hintGrow', icon: 'wood', at: null };
    // O texto segura, mas a trilha some: a salvo, ela levaria para fora do lugar seguro.
    expect(steady({ ...flee, at: { x: 3, y: 4 } }, grow, 0.3)).toEqual({ ...flee, at: null });
    expect(steady(flee, grow, 2.1)).toBe(grow);
    expect(steady(grow, flee, 0)).toBe(flee);
    expect(steady(flee, null, Infinity)).toBeNull();
  });
});

describe('dica no meio da partida', () => {
  const late = () => {
    const { match: m } = new Session({ ...planMatch(7, 'normal', { hero: 'novato', outfit: 0, fast: false }), nth: 5 });
    const e = m.empires[0];
    Object.assign(e, { wall: 1, house: 2, food: 60, wood: 0 });
    Object.assign(e.stats, { postsBuilt: 9, recruited: 5, tamed: 2, dashes: 1, powers: 1, rides: 1 });
    return { m, e, ask: () => nextHint(m, 0, true, true, false, ['hintOrb', 'hintWeapon', 'hintHouse'])?.text };
  };

  it('sem tropa manda recrutar; com a tropa pronta, atacar', () => {
    const { e, ask } = late();
    e.soldiers = 1;
    e.pets = 4;
    expect(ask()).toBe('hintRecruit');
    e.soldiers = 20;
    expect(ask()).toBe('hintAttack');
  });

  it('com inimigos na porta, defender vem antes de atacar', () => {
    const { m, e, ask } = late();
    e.soldiers = 20;
    const home = m.sites[e.throneSite];
    for (const r of [1, 2, 3]) Object.assign(heroOf(m, r), { x: home.x + r, y: home.y + 6 });
    expect(ask()).toBe('hintDefend');
  });
});
