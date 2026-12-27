import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { DIFFICULTY, EASY_MATCHES, LEVELS, STYLE_IDS, type Difficulty } from '../../src/config/bots';
import { FIRST, type ModeId } from '../../src/config/modes';
import { levelOf, settleLevel } from '../../src/game/level';
import { planMatch, Session, type Plan } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { fingerprint } from '../../src/sim/match';
import { tameCost } from '../../src/sim/pads';
import { heroOf, spawnUnit } from '../../src/sim/units';
import type { Command } from '../../src/sim/types';
import { nextHint } from '../../src/ui/guide';

/** O que os rivais fizeram com quem está começando, em segundos: quedas, construções atacadas e vezes em que ela era o alvo. */
interface Peace {
  falls: number[];
  hits: number[];
  aimed: number[];
}

/** Quem está começando: segue a dica da tela, andando pelo caminho. */
function novice(s: Session): (i: number) => Command {
  const m = s.match;
  let at: { x: number; y: number } | null = null;
  let path: number[] = [];
  return (i) => {
    const hero = heroOf(m, 0);
    if (i % 9 === 0) {
      at = nextHint(m, 0, i > 60, true, false)?.at ?? null;
      const weak = m.units.find((u) => u.alive && u.mood === 'weak' && u.captor === 0);
      if (weak) at = m.empires[0].food >= tameCost(m, 0, weak) ? { x: weak.tameX, y: weak.tameY } : { x: weak.huntX, y: weak.huntY };
      path = at ? (m.paths.find(hero.x, hero.y, at.x, at.y) ?? []) : [];
    }
    if (!at) return { dx: 0, dy: 0 };
    const c = path.length > 3 ? path[2] : -1;
    const x = c < 0 ? at.x : (c % m.map.w) + 0.5;
    const y = c < 0 ? at.y : Math.floor(c / m.map.w) + 0.5;
    const d = Math.hypot(x - hero.x, y - hero.y);
    return d > 0.4 ? { dx: (x - hero.x) / d, dy: (y - hero.y) / d } : { dx: 0, dy: 0 };
  };
}

function follow(seed: number, seconds: number, map?: number, mode: ModeId = 'normal'): Peace {
  const s = new Session({ ...planMatch(seed, 'facil', { hero: 'novato', outfit: 0, fast: false }, map, mode), nth: 0 });
  const m = s.match;
  const out: Peace = { falls: [], hits: [], aimed: [] };
  const walk = novice(s);
  for (let i = 0; i < seconds * TICK_RATE && !m.over && m.empires[0].alive; i++) {
    Object.assign(s.input, walk(i));
    s.advance(1 / TICK_RATE + 1e-9, (events) => {
      for (const e of events) {
        if (e.type === 'down' && e.kind === 'hero' && e.empire === 0 && e.by > 0) out.falls.push(Math.round(i / TICK_RATE));
        if (e.type === 'hitSite' && m.sites[e.site].owner === 0) out.hits.push(Math.round(i / TICK_RATE));
      }
    });
    for (const b of s.bots) if (b && b.goal.kind === 'attack' && m.sites[b.goal.id].owner === 0) out.aimed.push(Math.round(i / TICK_RATE));
  }
  return out;
}

describe('fácil: quem está começando tem paz', () => {
  it('nenhum rival bate nem mira na pessoa antes de 150 segundos, em 20 começos e na primeira partida da vida', { timeout: 120_000 }, () => {
    const starts: [number, number | undefined, ModeId][] = [
      ...Array.from({ length: 20 }, (_, i): [number, undefined, ModeId] => [(i + 1) * 7919, undefined, 'normal']),
      [FIRST.normal.seed, FIRST.normal.map, 'normal'],
      [FIRST.rapida.seed, FIRST.rapida.map, 'rapida'],
    ];
    for (const [seed, map, mode] of starts) {
      const r = follow(seed, 150, map, mode);
      expect(r.falls, `quedas, semente ${seed}`).toEqual([]);
      expect(r.hits, `construções atacadas, semente ${seed}`).toEqual([]);
      expect(r.aimed, `mira na pessoa, semente ${seed}`).toEqual([]);
    }
  });

  it('sem bando ninguém procura briga com ela, nem depois; se ela bater primeiro, pode revidar', () => {
    const s = new Session({ ...planMatch(3, 'facil', { hero: 'novato', outfit: 0, fast: false }), nth: 0 });
    const m = s.match;
    for (let i = 0; i < 200 * TICK_RATE; i++) s.advance(1 / TICK_RATE + 1e-9, () => {});
    expect(m.empires[0].soldiers + m.empires[0].pets).toBe(0);
    // Um rival com tropa de sobra ao lado da casa dela.
    const bot = s.bots[1]!;
    const home = m.sites[m.empires[0].throneSite];
    const band = m.units.filter((u) => u.alive && u.owner === 1);
    const place = () => {
      for (const u of band) Object.assign(u, { x: home.x, y: home.y + 11, px: home.x, py: home.y + 11, hp: u.maxHp });
    };
    m.empires[1].food = 400;
    const aims = () => {
      let n = 0;
      for (let i = 0; i < 6 * TICK_RATE; i++) {
        place();
        bot.command(m);
        m.tick++;
        if (bot.goal.kind === 'attack' && m.sites[bot.goal.id].owner === 0) n++;
      }
      return n;
    };
    m.tick = 600 * TICK_RATE;
    for (let k = 0; k < 40; k++) band.push(spawnUnit(m, 'soldier', 1, home.x, home.y + 11));
    m.empires[1].soldiers = band.length - 1;
    expect(aims()).toBe(0);
    const mine = m.sites.find((o) => o.owner === 1 && !o.throne)!;
    Object.assign(mine, { lastHit: m.tick, lastHitBy: 0 });
    expect(aims()).toBeGreaterThan(0);
  });
});

const me = { hero: 'novato' as const, outfit: 0, fast: false };
const go = (s: Session, sec: number) => {
  for (let i = 0; i < sec; i++) s.advance(1 + 1e-9, () => {});
};

describe('jeito e nível dos rivais', () => {
  it('cada rival tem um jeito diferente, a mesma semente repete e a revanche traz os mesmos', { timeout: 60_000 }, () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const plan = planMatch(seed, 'dificil', me);
      const { styles, match } = new Session(plan);
      expect(new Set(styles).size).toBe(styles.length);
      for (const id of styles.slice(1)) seen.add(id);
      expect(new Session(plan).styles).toEqual(styles);
      // Perdeu duas e o nível baixou: os rivais são os mesmos, só pensam mais devagar.
      const again = new Session({ ...plan, seed: seed + 500, difficulty: 'facil', castLevel: 'dificil' });
      expect(again.styles).toEqual(styles);
      expect(again.match.empires.map((e) => e.hero)).toEqual(match.empires.map((e) => e.hero));
      expect(new Session(planMatch(seed, 'facil', me)).styles).not.toContain('ataque');
    }
    expect([...seen].sort()).toEqual([...STYLE_IDS].sort());
  });

  it('nível não dá recurso, força nem tropa: a partida começa igual nos três', () => {
    const start = (difficulty: Difficulty) => new Session({ ...planMatch(4, difficulty, me), castLevel: 'normal' });
    const [easy, normal, hard] = LEVELS.map((l) => start(l).match);
    expect(fingerprint(easy)).toBe(fingerprint(normal));
    expect(fingerprint(hard)).toBe(fingerprint(normal));
    const plain = (m: typeof easy) => JSON.stringify(m.empires);
    expect(plain(easy)).toBe(plain(normal));
    expect(plain(hard)).toBe(plain(normal));
    expect(DIFFICULTY.dificil.decideSec).toBeLessThan(DIFFICULTY.normal.decideSec);
    // O difícil não procura a pessoa mais do que procuraria outro rival.
    expect(DIFFICULTY.dificil.mercy).toBe(1);
  });

  it('partida guardada antes dos jeitos continua abrindo', { timeout: 60_000 }, () => {
    const s = new Session(planMatch(5, 'normal', me));
    go(s, 40);
    const old = JSON.parse(pack(s)) as { plan: Plan; bots: (Record<string, unknown> | null)[] };
    for (const b of old.bots) for (const k of ['near', 'nearAt', 'work', 'waitAt', 'prey', 'grudge', 'grudgeAt', 'angryUntil', 'rest']) if (b) delete b[k];
    const back = unpack(JSON.stringify(old));
    expect(back).not.toBeNull();
    const at = back!.match.tick;
    go(back!, 20);
    expect(back!.match.tick).toBeGreaterThan(at + 19 * TICK_RATE);
  });

  it('o automático começa fácil, sobe com duas vitórias seguidas e alivia quando a pessoa perde', () => {
    const save = { matches: 0, rivals: 'auto' as Difficulty | 'auto', form: { at: 'normal' as Difficulty, run: 0 } };
    const play = (won: boolean) => {
      save.matches++;
      return settleLevel(save, won);
    };
    for (let i = 0; i < EASY_MATCHES; i++) {
      expect(levelOf(save)).toBe('facil');
      expect(play(true)).toBeNull();
    }
    expect(levelOf(save)).toBe('normal');
    expect(play(true)).toBeNull();
    expect(play(false)).toBeNull();
    expect(play(true)).toBeNull();
    expect(play(true)).toBe('up');
    expect(levelOf(save)).toBe('dificil');
    expect(play(true)).toBeNull();
    // Quem perde no difícil volta um nível na hora; no normal, com duas seguidas.
    expect(play(false)).toBe('down');
    expect(levelOf(save)).toBe('normal');
    for (const last of [null, 'down']) expect(play(false)).toBe(last);
    expect(levelOf(save)).toBe('facil');
    // Escolha da pessoa manda, e o automático fica parado enquanto isso.
    save.rivals = 'dificil';
    expect(levelOf(save)).toBe('dificil');
    expect(play(true)).toBeNull();
    save.rivals = 'auto';
    expect(levelOf(save)).toBe('facil');
  });

  it('todo rival continua exato depois de guardar e abrir, nos três níveis', { timeout: 120_000 }, () => {
    for (const [i, level] of LEVELS.entries()) {
      const s = new Session(planMatch(20 + i, level, null));
      go(s, 130);
      const back = unpack(pack(s))!;
      go(s, 40);
      go(back, 40);
      expect(fingerprint(back.match), level).toBe(fingerprint(s.match));
    }
  });
});
