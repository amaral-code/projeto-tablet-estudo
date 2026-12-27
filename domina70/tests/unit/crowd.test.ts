import { describe, expect, it } from 'vitest';
import { FEEL } from '../../src/config/feel';
import { Crowd, type Member } from '../../src/render/crowd';

/** Bando parado nos lugares da regra, com o desenho rodando por cima. Devolve quanto cada um andou no último quadro. */
function run(spots: [number, number][], sec: number, dt = 1 / 60): { members: Member[]; moved: number } {
  const crowd = new Crowd();
  const members: Member[] = spots.map(([x, y], i) => ({ x, y, offX: 0, offY: 0, fixed: i === 0 }));
  let moved = 0;
  for (let f = 0; f < sec / dt; f++) {
    crowd.begin();
    for (const m of members) crowd.add(m);
    crowd.settle(dt);
    moved = 0;
    members.forEach((m, i) => {
      const x = spots[i]![0] + m.offX;
      const y = spots[i]![1] + m.offY;
      moved = Math.max(moved, Math.hypot(x - m.x, y - m.y));
      m.x = x;
      m.y = y;
    });
  }
  return { members, moved };
}

describe('bando aberto no desenho', () => {
  const pack: [number, number][] = [[0, 0]];
  for (let i = 0; i < 24; i++) pack.push([Math.cos(i * 0.5) * (1 + (i % 3) * 0.5), -Math.sin(i * 0.5) * (1 + (i % 3) * 0.5)]);

  it('abre os colados, sem passar do teto e sem mexer no herói', () => {
    const { members } = run([[0, 0], [1, 0], [1, 0], [1.1, 0.1]], 3);
    const [hero, a, b] = members as [Member, Member, Member, Member];
    expect(hero.offX).toBe(0);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.6);
    for (const m of members) expect(Math.hypot(m.offX, m.offY)).toBeLessThanOrEqual(FEEL.crowd.most + 1e-9);
  });

  it('com o bando parado, ninguém treme', () => {
    // Menos de um centésimo de casa por segundo, no celular rápido e no lento.
    for (const dt of [1 / 60, 1 / 30, 1 / 15]) expect(run(pack, 6, dt).moved / dt).toBeLessThan(0.01);
  });
});
