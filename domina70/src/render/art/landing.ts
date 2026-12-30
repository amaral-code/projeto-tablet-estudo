import type { BiomeId } from '../../config/biomes';
import { paintIcon } from './icons';
import { BED, beat, chance, clamp, clouds, DRAGON, dust, ease, ground, hop, HOUSE, inOrder, mix, OAK, prop, PUFF, RIDER, RUN, SEAT_DRAGON, SHADE, STAR, SUN, TUFT, WIN, type Scene, type Stage } from './trip';

/** A chegada: o dragão traz a pessoa, ela pula, ele vai embora, e a casa e a cama sobem na frente dela. */

const HAMMER = prop('martelo', [-0.6, -0.6, 0.6, 0.6], (c) => {
  c.translate(-0.5, -0.5);
  c.scale(1 / 24, 1 / 24);
  paintIcon(c, 'hammer');
});
const JUMP = 1.7;
const TOUCH = 2.35;
/** Cada pancada levanta um pedaço da casa. */
const HITS = [2.95, 3.5, 4.05] as const;
const RISEN = [0.36, 0.7, 1] as const;
const BED_AT = 4.7;
const CHEER = 5.4;
const HERO_X = 0.05;
const HOUSE_X = 1.95;
const BED_X = -1.6;
const SIZE = 1.35;

const ZOOM = (s: Stage): number => (s.tall ? 0.68 : 0.88);
/** Em pé o chão desce, para sobrar céu e não terra. */
const CAM = (s: Stage): number => (s.tall ? -1.35 : 0);

const SOIL: Record<BiomeId, readonly [grass: string, earth: string]> = {
  campo: ['#6CC457', '#B8773F'], deserto: ['#F0CE7E', '#C98F4E'], neve: ['#F2FAFF', '#9CB4CC'], selva: ['#3FA35A', '#8A5A36'], vulcao: ['#8A5A62', '#5A3440'], prehistoria: ['#9CC24A', '#A8703E'],
};

function dragonAt(s: Stage, t: number): readonly [number, number, number] {
  const come = ease(t, 0, JUMP - 0.25);
  const go = clamp((t - TOUCH - 0.1) / 1.5);
  const x = mix(-s.w * 0.9, HERO_X, come) + go * go * s.w * 1.4;
  const y = mix(-s.h * 0.72, -2.15, come) - go * go * s.h * 0.8;
  return [x, y, t < JUMP ? 0.16 * (1 - come) : -0.3 * go];
}

export function landingScene(biome: BiomeId): Scene {
  const [grass, earth] = SOIL[biome];
  return {
    sec: 6.9,
    cast: [...DRAGON, RIDER[0], RUN[0], RUN[1], WIN, HOUSE, BED, HAMMER, OAK[0], TUFT[0], TUFT[1], PUFF, STAR, SHADE, SUN],
    sounds: inOrder([
      [0.2, 'swing', { vol: 0.5, pitch: 0.6 }], [0.75, 'swing', { vol: 0.5, pitch: 0.6 }], [1.3, 'swing', { vol: 0.5, pitch: 0.6 }], [JUMP, 'dash', { vol: 0.7 }], [TOUCH, 'step0', { vol: 1.6 }],
      [TOUCH + 0.3, 'swing', { vol: 0.6, pitch: 0.55 }], [HITS[0], 'built', { pitch: 0.85 }], [HITS[1], 'built', { pitch: 0.95 }], [HITS[2], 'house'], [BED_AT + 0.25, 'nap', { vol: 0.8 }], [CHEER, 'claim'],
    ]),
    eye(s, t) {
      s.look(-0.15, CAM(s), 1, ZOOM(s));
      return t < JUMP ? [HERO_X, -2.6] : [HERO_X, -0.9];
    },
    draw(s, t) {
      const { c } = s;
      s.sky('#3FA2E8', '#8FD5F5', '#E4F7F4');
      s.look(0, 0, 0.05);
      s.put(SUN, s.right - s.w * 0.2, s.top + s.h * 0.16);
      clouds(s, 0, 0, t, -3.4);
      s.look(-0.15, CAM(s), 1, ZOOM(s));
      if (biome === 'campo' || biome === 'selva') for (const x of [-4.6, -3.1, 3.9, 5.3, 6.9]) s.put(OAK[0], x, 0.03, { s: 1.2 + chance(x) * 0.5 });
      ground(s, -Infinity, Infinity, grass, earth);
      if (biome !== 'neve' && biome !== 'vulcao') for (let i = -5; i < 8; i++) s.put(TUFT[i & 1], i * 1.3 + 0.4, 0.02);

      // A casa sobe por pedaços, de baixo para cima, e assenta com um balanço.
      const stage = HITS.filter((h) => t >= h).length;
      if (stage > 0) {
        const q = t - HITS[stage - 1];
        const up = mix(stage > 1 ? RISEN[stage - 2] : 0, RISEN[stage - 1], ease(q, 0, 0.22));
        const sway = 0.12 * Math.exp(-q * 9) * Math.cos(q * 22);
        for (const x of [-1.5, 1.5]) dust(s, HOUSE_X + x, 0, t, HITS[stage - 1], 1.1);
        c.save();
        c.beginPath();
        c.rect(HOUSE_X - 2.6, 0.9 - 4.2 * up, 5.2, 4.2 * up + 0.4);
        c.clip();
        s.put(HOUSE, HOUSE_X, 0.02, { sx: 1 - sway * 0.5, sy: 1 + sway });
        c.restore();
      }
      // A cama cai e assenta.
      if (t > BED_AT) {
        const q = t - BED_AT;
        const land = q > 0.25 ? 0.16 * Math.exp(-(q - 0.25) * 9) * Math.cos((q - 0.25) * 22) : 0;
        s.put(BED, BED_X, -0.35 - (1 - clamp(q / 0.25) ** 2) * 3, { s: 0.95, sx: 1 + land * 0.6, sy: 1 - land });
        dust(s, BED_X, 0, t, BED_AT + 0.25, 1.2);
      }

      const [dx, dy, tilt] = dragonAt(s, t);
      const flap = beat(t, 13, 8);
      const lift = Math.sin((flap / 8) * Math.PI * 2) * 0.07;
      s.put(DRAGON[flap], dx, dy + lift, { s: SIZE, r: tilt });
      if (t < JUMP) s.put(RIDER[0], dx + Math.sin(tilt) * SEAT_DRAGON * 0.9, dy + lift - Math.cos(tilt) * SEAT_DRAGON * (SIZE / 1.5), { r: tilt });
      else {
        // Pula do lombo, assenta no chão e bate o martelo.
        const fall = clamp((t - JUMP) / (TOUCH - JUMP));
        const y = t < TOUCH ? -3.1 * (1 - fall * fall) - hop(t, JUMP, TOUCH, 0.5) : -HITS.reduce((n, h) => n + hop(t, h - 0.26, h, 0.34), 0) - hop(t, CHEER, CHEER + 0.45, 0.5) - hop(t, CHEER + 0.5, CHEER + 0.9, 0.35);
        const land = t > TOUCH ? 0.14 * Math.exp(-(t - TOUCH) * 10) : 0;
        s.put(SHADE, HERO_X, 0.02, { a: 0.4 + fall * 0.6, s: 0.6 + fall * 0.4 });
        s.put(t > CHEER ? WIN : RUN[t < TOUCH ? 1 : 0], HERO_X, y, { sx: 1 + land, sy: 1 - land });
        dust(s, HERO_X, 0, t, TOUCH, 1.3);
        if (t > HITS[0] - 0.45 && t < HITS[2] + 0.3) {
          const next = HITS.find((h) => h > t) ?? HITS[2];
          const w = clamp((next - t) / 0.3);
          s.put(HAMMER, HERO_X + 0.95, -1.25 + y * 0.6, { r: mix(0.9, -0.5, w), s: 0.95 });
        }
      }
      for (const h of HITS) for (let i = 0; i < 6; i++) {
        const k = (t - h) / 0.6;
        if (k > 0 && k < 1) s.put(STAR, HOUSE_X + (i - 2.5) * 0.55 * (0.5 + k), -1.2 - chance(i) * 1.4 - k * 0.9, { s: 0.5 * (1 - k), r: k * 2 });
      }
      if (t > CHEER) for (let i = 0; i < 10; i++) {
        const k = ((t - CHEER) * 0.9 + chance(i)) % 1;
        s.put(STAR, -3 + i * 0.75, -3.6 + k * 3, { s: 0.42, r: k * 3, a: Math.sin(k * Math.PI) });
      }
    },
  };
}
