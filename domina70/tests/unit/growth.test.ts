import { describe, expect, it } from 'vitest';
import { Bot } from '../../src/ai/bot';
import { BOT_PROFILES } from '../../src/config/bots';
import { growth } from '../../src/game/growth';
import { planMatch, Session } from '../../src/game/session';
import { NEUTRAL } from '../../src/sim/types';

/** Joga a partida inteira pelo computador e guarda, a cada passo pedido, uma cópia de quem tinha cada célula. */
function play(seed: number, sec: number): { s: Session; owners: Map<number, Int8Array> } {
  const s = new Session(planMatch(seed, 'normal', null));
  const pilot = new Bot(0, BOT_PROFILES.equilibrado, 'normal', seed);
  const owners = new Map<number, Int8Array>();
  while (s.match.tick < sec * 30 && !s.match.over) {
    s.input = { ...pilot.command(s.match), pick: s.match.empires[0].offer ? 0 : undefined };
    s.advance(1 / 30 + 1e-9, () => {});
    if (s.match.tick % 30 === 0) owners.set(s.match.tick / 30, s.match.owner.slice());
  }
  return { s, owners };
}
const count = (o: Int8Array, id: number) => o.reduce((n, v) => n + Number(v === id), 0);

describe('mapa inteiro: quem cresceu no último minuto', () => {
  it('a diferença é a do mapa de 60 segundos atrás, célula por célula', () => {
    const { s, owners } = play(4, 150);
    const m = s.match;
    const now = owners.get(150)!;
    const old = owners.get(90)!;
    const { list, fresh } = growth(s);
    expect(list).toHaveLength(6);
    for (const g of list) {
      const share = (o: Int8Array) => (count(o, g.id) / m.map.conquerable) * 100;
      expect(g.pct).toBeCloseTo(share(now), 6);
      expect(g.change).toBeCloseTo(share(now) - share(old), 6);
    }
    expect(list.some((g) => g.change > 0)).toBe(true);
    for (let c = 0; c < now.length; c++) expect(fresh[c]).toBe(Number(now[c] !== NEUTRAL && now[c] !== old[c]));
    // Do maior para o menor, com quem caiu no fim.
    const alive = list.filter((g) => g.alive);
    expect(alive.map((g) => g.pct)).toEqual(alive.map((g) => g.pct).sort((a, b) => b - a));
    expect(list.slice(0, alive.length).every((g) => g.alive)).toBe(true);
    // Joga dois minutos e meio de verdade: máquina ocupada leva mais que os 5 segundos de costume.
  }, 120_000);

  it('antes de um minuto, conta desde o começo da partida', () => {
    const { s } = play(4, 20);
    const start = s.history.start;
    for (const g of growth(s).list) expect(g.change).toBeCloseTo(((s.match.empires[g.id].cells - count(start, g.id)) / s.match.map.conquerable) * 100, 6);
  });
});
