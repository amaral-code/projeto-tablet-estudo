import { describe, expect, it } from 'vitest';
import { Lead } from '../../src/render/lead';
import { createMatch, step } from '../../src/sim/match';
import type { Command } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';

/** Partida com um herói que obedece `late` passos depois, como no jogo entre pessoas. Três quadros por passo. */
function world(late: number) {
  const m = createMatch({ mapSeed: 7, seed: 3, empires: [{ civ: 'egito', bot: false }, { civ: 'egito', bot: false }] });
  const h = heroOf(m, 0);
  const lead = new Lead();
  const queue: Command[] = Array.from({ length: late }, () => ({ dx: 0, dy: 0 }));
  const seen: { x: number; y: number }[] = [];
  const run = (steps: number, dx: number, dy: number) => {
    for (let i = 0; i < steps; i++) {
      queue.push({ dx, dy });
      step(m, [queue.shift()!, { dx: 0, dy: 0 }]);
      for (let f = 1; f <= 3; f++) {
        const alpha = f / 3;
        lead.update(m, h, { dx, dy }, alpha, 1 / 90, true);
        seen.push({ x: h.px + (h.x - h.px) * alpha + lead.x, y: h.py + (h.y - h.py) * alpha + lead.y });
      }
    }
  };
  return { m, h, lead, run, seen };
}

describe('o herói da pessoa responde na hora', () => {
  it('anda no primeiro quadro, mesmo com a regra nove passos atrás, e sem tranco', () => {
    const w = world(9);
    w.run(4, 0, 0);
    const from = w.seen.at(-1)!;
    const at = w.seen.length;
    w.run(4, 0, 1);
    expect(w.h.y).toBeCloseTo(from.y, 5);
    expect(w.seen[at].y).toBeGreaterThan(from.y + 0.02);
    w.run(16, 0, 1);
    // Cada quadro anda quase o mesmo tanto, também quando a regra acorda e alcança.
    const steps = w.seen.slice(at + 1).map((p, i) => p.y - w.seen[at + i].y);
    expect(Math.max(...steps)).toBeLessThan(Math.min(...steps) * 1.35);
  });

  it('parou de apertar, parou na tela; e no fim o desenho e a regra estão no mesmo lugar', () => {
    const w = world(9);
    w.run(4, 0, 0);
    w.run(20, 0, 1);
    const stop = w.seen.at(-1)!;
    w.run(60, 0, 0);
    for (const p of w.seen.slice(-180)) expect(Math.abs(p.y - stop.y)).toBeLessThan(0.3);
    expect(Math.abs(w.lead.x) + Math.abs(w.lead.y)).toBeLessThan(0.01);
  });

  it('não atravessa parede nem foge para longe quando a ligação trava', () => {
    const w = world(400);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      w.run(60, dx, dy);
      const p = w.seen.at(-1)!;
      expect(w.m.paths.blocked[Math.floor(p.y) * w.m.map.w + Math.floor(p.x)]).toBe(0);
      expect(Math.hypot(w.lead.x, w.lead.y)).toBeLessThan(4);
    }
  });
});
