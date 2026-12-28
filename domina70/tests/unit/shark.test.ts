import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { MAPS } from '../../src/config/empires';
import { LAND, WATER, type Match } from '../../src/sim/types';
import { isDeep } from '../../src/sim/shark';
import { heroOf } from '../../src/sim/units';
import { newMatch, run } from './helpers';

const C = BALANCE.shark;
/** Põe o herói de jangada no meio do canto de cima. */
function adrift(m: Match) {
  const h = heroOf(m, 0);
  h.x = h.px = 5.5;
  h.y = h.py = 5.5;
  h.raft = 2;
  return h;
}

describe('tubarão da beirada', () => {
  it('cerca, dá tempo de voltar, come quem fica e manda para a base', () => {
    const m = newMatch();
    const h = adrift(m);
    expect(isDeep(m, h.x, h.y)).toBe(true);
    const seen = run(m, Math.round((C.biteSec - 0.2) * 30));
    expect(seen.filter((e) => e.type === 'shark').map((e) => e.type === 'shark' && e.stage)).toEqual(['near']);
    expect(h.alive).toBe(true);
    const rest = run(m, 90);
    const stages = rest.filter((e) => e.type === 'shark').map((e) => e.type === 'shark' && e.stage);
    expect(stages).toEqual(['leap', 'eat']);
    expect(h.alive).toBe(false);
    expect(h.raft).toBe(0);
    run(m, BALANCE.hero.respawnSec * 30 + 5);
    const home = m.sites[m.empires[0].throneSite];
    expect(h.alive).toBe(true);
    expect(Math.hypot(h.x - home.x, h.y - home.y)).toBeLessThan(7);
  });

  it('quem volta para perto da terra no tempo escapa', () => {
    const m = newMatch();
    const h = adrift(m);
    run(m, 60);
    // Qualquer água perto da terra serve.
    const { w } = m.map;
    const c = m.map.terrain.findIndex((t, i) => t === WATER && m.paths.float[i] === 1 && m.deep[i] === 0 && m.map.terrain[i + 1] === LAND);
    h.x = h.px = (c % w) + 0.5;
    h.y = h.py = Math.floor(c / w) + 0.5;
    const seen = run(m, 150);
    expect(seen.some((e) => e.type === 'shark' && e.stage !== 'near')).toBe(false);
    expect(h.alive).toBe(true);
  });

  it('nunca sai do mar do fundo, e nos oito mapas o fundo fica longe de toda terra', () => {
    const m = newMatch(5);
    for (let i = 0; i < 40; i++) {
      run(m, 30);
      for (const s of m.sharks) expect(isDeep(m, s.x, s.y)).toBe(true);
    }
    for (const seed of MAPS) {
      const k = newMatch(1, 6, seed);
      const { w, h, terrain } = k.map;
      expect(k.sharks.length).toBe(4);
      for (const s of k.sharks) expect(isDeep(k, s.x, s.y)).toBe(true);
      for (let i = 0; i < w * h; i++) {
        if (!k.deep[i]) continue;
        const x = i % w;
        const y = (i - x) / w;
        for (let dy = 1 - C.shore; dy < C.shore; dy++) for (let dx = 1 - C.shore; dx < C.shore; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && terrain[ny * w + nx] !== WATER) throw new Error(`terra perto do fundo no mapa ${seed}`);
        }
      }
    }
  });

  it('não é unidade: ninguém acerta nem doma', () => {
    const m = newMatch();
    expect(m.units.some((u) => (u.species as string) === 'tubarao')).toBe(false);
    expect(m.sharks.every((s) => !('hp' in s) && !('owner' in s))).toBe(true);
  });
});
