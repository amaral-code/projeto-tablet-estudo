import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../../src/audio/synth';
import { SCENES } from '../../src/render/art/trip';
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
  it('quem já jogava recebe a cena ligada, e quem desligou continua sem ela', () => {
    expect(migrate({ v: 3 }).trip).toBe(true);
    expect(migrate({ v: 3, trip: false }).trip).toBe(false);
  });
});
