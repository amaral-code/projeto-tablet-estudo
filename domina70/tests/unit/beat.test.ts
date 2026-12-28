import { describe, expect, it } from 'vitest';
import { NET } from '../../src/config/net';
import { Beat } from '../../src/net/beat';

/** Toca `sec` segundos a 60 quadros, com cada rodada chegando `lag(n)` ms depois de sair. Devolve quantos quadros ficaram parados. */
function play(b: Beat, sec: number, lag: (n: number) => number, from = { t: 0, at: 0, known: 0 }) {
  let stops = 0;
  const end = from.t + sec * 1000;
  while (from.t < end) {
    from.t += 1000 / 60;
    while (from.t >= from.known * NET.turnMs + lag(from.known)) from.known++;
    const pace = b.pace(1 / 60, from.known, from.at);
    const next = Math.min(from.at + pace * (NET.turnTicks * 10) / 60, from.known * NET.turnTicks);
    if (next - from.at < 0.1) stops++;
    from.at = next;
  }
  return { ...from, stops, from };
}

describe('compasso da partida online', () => {
  it('a distância da região não muda a folga; a oscilação muda', () => {
    const near = new Beat();
    const far = new Beat();
    const shaky = new Beat();
    play(near, 40, () => 70);
    play(far, 40, () => 450);
    play(shaky, 40, (n) => 70 + ((n * 37) % 11) * 20);
    expect(Math.abs(near.delay - far.delay)).toBeLessThan(5);
    expect(near.delay).toBeLessThan(90);
    expect(shaky.delay).toBeGreaterThan(near.delay + 100);
  });
  it('ligação que oscila sempre igual não para a tela depois de medida', () => {
    const b = new Beat();
    const lag = (n: number) => 100 + ((n * 37) % 11) * 20;
    const { from } = play(b, 15, lag);
    expect(play(b, 60, lag, from).stops).toBe(0);
  });
  it('relógio que perdeu tempo com a tela parada não deixa folga grande para trás', () => {
    const b = new Beat();
    const { from } = play(b, 20, () => 80);
    // Dez segundos passaram lá fora e nenhum aqui.
    from.t += 10000;
    from.known += 100;
    from.at += 300;
    b.pace(1 / 60, from.known, from.at);
    play(b, 5, () => 80, from);
    expect(b.delay).toBeLessThan(120);
  });
});
