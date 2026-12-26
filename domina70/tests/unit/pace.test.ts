import { describe, expect, it } from 'vitest';
import { Pace } from '../../src/render/pace';

/** Passa `sec` segundos de quadros, com a duração que `cost` der para a nitidez do momento. */
function play(p: Pace, cost: (scale: number) => number, sec: number): number {
  let changes = 0;
  for (let ms = 0; ms < sec * 1000; ) {
    const d = cost(p.scale);
    ms += d;
    if (p.frame(d)) changes++;
  }
  return changes;
}

describe('nitidez que se ajusta', () => {
  it('aparelho rápido nunca muda', () => {
    const p = new Pace(0.5);
    expect(play(p, () => 16.7, 120)).toBe(0);
    expect(p.scale).toBe(1);
  });
  it('placa lenta: desce até ficar bom e para ali', () => {
    const p = new Pace(0.5);
    const changes = play(p, (s) => 34 * s * s, 120);
    expect(p.scale).toBe(0.8);
    expect(changes).toBe(1);
  });
  it('lentidão que não é da placa, ou economia de bateria em 30 quadros: volta e não insiste', () => {
    const p = new Pace(0.5);
    expect(play(p, () => 33.3, 300)).toBe(2);
    expect(p.scale).toBe(1);
  });
  it('não passa do mínimo permitido', () => {
    const p = new Pace(0.8);
    play(p, (s) => 90 * s * s, 120);
    expect(p.scale).toBe(0.8);
    const one = new Pace(1);
    expect(play(one, () => 60, 120)).toBe(0);
  });
  it('trocar de aba não conta como lentidão', () => {
    const p = new Pace(0.5);
    let n = 0;
    for (let i = 0; i < 3000; i++) if (p.frame(i % 20 === 0 ? 900 : 16.7)) n++;
    expect(n).toBe(0);
  });
});
