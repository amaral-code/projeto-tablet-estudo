import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { FIRST, type ModeId } from '../../src/config/modes';
import { planMatch, Session } from '../../src/game/session';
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
