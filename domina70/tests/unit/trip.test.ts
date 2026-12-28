import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../../src/audio/synth';
import { SCENES } from '../../src/render/art/trip';
import { victoryScene } from '../../src/render/art/victory';
import { NET } from '../../src/config/net';
import { migrate } from '../../src/services/storage';

describe('cenas de entrada', () => {
  it('são quatro, curtas, e cada uma acaba antes de a mesa online fechar', () => {
    expect(SCENES).toHaveLength(4);
    for (const s of SCENES) {
      expect(s.sec).toBeGreaterThan(6);
      expect(s.sec * 1000).toBeLessThanOrEqual(NET.waitMs);
    }
  });
  it('os sons existem, estão em ordem e cabem na cena', () => {
    for (const s of SCENES) {
      let last = 0;
      for (const [at, id] of [...s.sounds]) {
        expect(id in SOUNDS, id).toBe(true);
        expect(at).toBeGreaterThanOrEqual(last);
        expect(at).toBeLessThan(s.sec);
        last = at;
      }
    }
  });
  it('a festa da vitória aceita qualquer tropa, de ninguém a uma multidão, e não passa de 11 segundos', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ species: (['lobo', 'dragao', 'colosso', 'rex'] as const)[i % 4], giant: i % 5 === 0 }));
    for (const army of [{ soldiers: 0, elite: false, beasts: [] }, { soldiers: 300, elite: true, beasts: many }]) {
      const s = victoryScene(army);
      expect(s.sec).toBeLessThanOrEqual(11);
      expect(new Set(s.cast.map((p) => p.id)).size).toBe(s.cast.length);
      let last = 0;
      for (const [at, id] of s.sounds) {
        expect(id in SOUNDS, id).toBe(true);
        expect(at).toBeGreaterThanOrEqual(last);
        last = at;
      }
      expect(last).toBeLessThan(s.sec);
    }
  });
  it('quem já jogava recebe a cena ligada, e quem desligou continua sem ela', () => {
    expect(migrate({ v: 3 }).trip).toBe(true);
    expect(migrate({ v: 3, trip: false }).trip).toBe(false);
  });
});
