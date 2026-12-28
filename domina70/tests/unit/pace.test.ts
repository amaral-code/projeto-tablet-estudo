import { describe, expect, it } from 'vitest';
import { firstGuess, Pace } from '../../src/render/pace';

/** Passa `sec` segundos de quadros, com a duração que `cost` der para a nitidez do momento. */
function play(p: Pace, cost: (scale: number) => number, sec: number): number {
  let changes = 0;
  for (let ms = 0; ms < sec * 1000; ) {
    const d = Math.max(1000 / p.fps, cost(p.scale));
    ms += d;
    if (p.frame(d)) changes++;
  }
  return changes;
}

describe('qualidade que se ajusta', () => {
  it('aparelho rápido nunca muda', () => {
    const p = new Pace('high');
    expect(play(p, () => 16.7, 120)).toBe(0);
    expect(p.level).toBe('high');
  });
  it('placa lenta: desce até ficar bom e para ali', () => {
    const p = new Pace('high');
    expect(play(p, (s) => 29 * s * s, 120)).toBe(1);
    expect(p.level).toBe('mid');
  });
  it('aparelho fraco de verdade chega à baixa, em 30 quadros estáveis', () => {
    const p = new Pace('high');
    expect(play(p, (s) => 90 * s, 120)).toBe(2);
    expect(p.level).toBe('low');
    const cpu = new Pace('high');
    play(cpu, () => 40, 120);
    expect(cpu.level).toBe('low');
    expect(p.fps).toBe(30);
  });
  it('troca nitidez por movimento: 45 quadros na alta viram quase 60', () => {
    const p = new Pace('high');
    play(p, (s) => 22 * s * s, 120);
    expect(p.level).toBe('mid');
    expect(p.fps).toBe(60);
  });
  it('na baixa vai a 60 se o aparelho aguenta', () => {
    const p = new Pace('low');
    play(p, () => 17, 60);
    expect(p.fps).toBe(60);
  });
  it('economia de bateria em 30 quadros: volta e não insiste', () => {
    const p = new Pace('high');
    expect(play(p, () => 33.3, 300)).toBe(2);
    expect(p.level).toBe('high');
  });
  it('trocar de aba não conta como lentidão', () => {
    const p = new Pace('high');
    let n = 0;
    for (let i = 0; i < 3000; i++) if (p.frame(i % 20 === 0 ? 900 : 16.7)) n++;
    expect(n).toBe(0);
  });
  it('começa por onde o aparelho aguenta', () => {
    expect(firstGuess(2, 8)).toBe('low');
    expect(firstGuess(4, 4)).toBe('mid');
    expect(firstGuess(8, 8)).toBe('high');
    // iPhone não conta a memória.
    expect(firstGuess(undefined, 6)).toBe('high');
    expect(firstGuess(undefined, undefined)).toBe('high');
  });
});
