import { BOSS_IDS, isBoss, SPECIES_IDS, type SpeciesId } from '../../config/species';
import { beast, flying } from './beasts';
import { oval, tone } from './brush';
import { champion, cheerer } from './people';
import { chance, clamp, clouds, dust, ease, FAR_RANGE, hop, HOUSE, inOrder, mix, OAK, PUFF, CLOUD, prop, SHADE, STAR, strip, tiled, TOWER, TUFT, type Prop, type Scene, type Stage } from './trip';

/** A tropa que estava com a pessoa quando ela venceu. */
export interface Army {
  soldiers: number;
  elite: boolean;
  beasts: readonly { species: SpeciesId; giant: boolean }[];
}

/** Quem joga o herói para cima: três atrás e quatro na frente. */
const THROWERS = 7;

// ---------------------------------------------------------------- peças

const CUP = prop('taca', [-1.2, -2.6, 1.5, 0.2], (c, p) => champion(c, p.look, p.hero, p.outfit, false), 1.4);
const AIR = prop('taca-ar', [-1.2, -2.6, 1.5, 0.35], (c, p) => champion(c, p.look, p.hero, p.outfit, true), 1.2);
/** Quadros do braço, da cintura até esticado. */
const REACH = 6;
const cheer = (elite: boolean, spear: boolean): Prop[] => strip(REACH, (k) => prop(`viva${elite ? 'e' : ''}${spear ? 'l' : ''}${k}`, [-0.8, -2.1, 0.7, 0.12], (c, p) => cheerer(c, p.look, elite, k / (REACH - 1), spear)));
const TEAM = { plain: cheer(false, false), elite: cheer(true, false), plainSpear: cheer(false, true), eliteSpear: cheer(true, true) };
const ANIMAL = Object.fromEntries([...SPECIES_IDS, ...BOSS_IDS].map((id) => [id, prop(`bicho-${id}`, id === 'kraken' ? [-2.75, -3.25, 2.75, 0.42] : id === 'brasa' ? [-2.3, -3.6, 2.35, 0.3] : [-1.95, -3.2, 1.95, 0.3], (c, p) => beast(c, id as SpeciesId, p.look), 1.5)])) as Record<SpeciesId, Prop>;
const WINGS = [1.12, 0.62, 0.05, -0.45, -0.6, -0.2, 0.36, 0.86];
const FLIES = WINGS.map((w, k) => prop(`festa-dragao${k}`, [-1.35, -2.0, 1.2, 0.5], (c, p) => flying(c, 'dragao', p.look, w), 1.2));

// ---------------------------------------------------------------- tempo

/** A câmera abre, a tropa chega e ergue o herói. */
const OPENS = { from: 0.9, to: 1.8 };
const RUSH = { from: 1.25, to: 2.15 };
const CATCH = 2.6;
/** Quanto as mãos seguram o herói entre um arremesso e outro. */
const HOLD = 0.34;
/** Cada arremesso: quanto tempo no ar e até onde sobe, em partes do mais alto. */
const TOSSES = [[0.96, 0.5], [1.16, 0.78], [1.34, 1], [1.34, 1]] as const;
const RISES: number[] = [];
const FALLS: number[] = [];
{
  let t = CATCH;
  for (const [air] of TOSSES) {
    RISES.push(t + HOLD);
    FALLS.push((t += HOLD + air));
  }
}
const LAST = FALLS[FALLS.length - 1];
const END = LAST + 1.9;
/** Deitado nas mãos da tropa. */
const LYING = -1.3;
/** Do pé ao meio do corpo. */
const MIDDLE = 0.94;
/** O campeão aparece um pouco maior que a tropa. */
const GRAND = 1.2;
/** O arremesso mais alto, em células: com a tela em pé sobra céu. */
const peakOf = (s: Stage): number => (s.tall ? 4.3 : 2.75);

/** O quanto os braços de quem joga estão esticados. */
function push(t: number): number {
  if (t < RUSH.to) return 0.5 + 0.5 * Math.abs(Math.sin(t * 7));
  if (t < CATCH) return mix(0.7, 0.55, ease(t, RUSH.to, CATCH));
  const n = RISES.findIndex((at) => t < at);
  if (n >= 0 && t >= RISES[n] - HOLD) {
    const k = (t - RISES[n] + HOLD) / HOLD;
    // Cede com o peso e empurra de uma vez.
    return k < 0.5 ? mix(0.6, 0.12, ease(k, 0, 0.5)) : mix(0.12, 1, ease(k, 0.5, 1));
  }
  if (t >= LAST) return t < LAST + 0.35 ? mix(0.6, 0.3, Math.sin(clamp((t - LAST) / 0.35) * Math.PI)) : mix(0.6, 0.85, ease(t, LAST + 0.35, LAST + 0.7)) + Math.sin((t - LAST) * 9) * 0.05;
  const up = RISES.reduce((a, at) => (at <= t ? at : a), 0);
  return mix(1, 0.6, ease(t, up + 0.2, up + 0.6));
}
/** Altura das mãos. */
const palms = (e: number): number => -(0.72 + e * 0.62);

/** Onde está o meio do corpo do herói e o quanto ele está virado. */
function flight(t: number, peak: number): { y: number; r: number; air: boolean } {
  if (t < CATCH - 0.5) return { y: -MIDDLE - (t > 0.5 ? Math.abs(Math.sin((t - 0.5) * 5.2)) * 0.34 : 0), r: 0, air: false };
  const rest = palms(push(t)) - 0.32;
  if (t < CATCH) {
    const k = ease(t, CATCH - 0.5, CATCH);
    return { y: mix(-MIDDLE, rest, k) - hop(t, CATCH - 0.5, CATCH, 0.5), r: LYING * k, air: true };
  }
  for (let n = 0; n < TOSSES.length; n++) {
    if (t < RISES[n]) return { y: rest, r: LYING, air: true };
    if (t >= FALLS[n]) continue;
    const [air, high] = TOSSES[n];
    const k = (t - RISES[n]) / air;
    const from = palms(1) - 0.32;
    const last = n === TOSSES.length - 1;
    const to = last ? palms(0.6) - MIDDLE : palms(0.6) - 0.32;
    const y = mix(from, to, k) - 4 * high * peak * k * (1 - k);
    const turn = ease(k, 0.06, 0.94);
    // Um: balança. Dois: fica de pé no ar. Três: cambalhota inteira. Quatro: cai em pé nas mãos deles.
    const r = n === 0 ? LYING + Math.sin(turn * Math.PI) * 0.5 : n === 1 ? LYING * (1 - Math.sin(turn * Math.PI)) : n === 2 ? LYING + turn * Math.PI * 2 : LYING * (1 - turn);
    return { y, r, air: true };
  }
  return { y: palms(push(t)) - MIDDLE, r: Math.sin((t - LAST) * 4.5) * 0.05, air: false };
}

// ---------------------------------------------------------------- quem fica onde

interface Spot {
  x: number;
  y: number;
  s: number;
  /** Fase do pulo, para ninguém pular junto. */
  at: number;
}
/** Fileiras atrás do herói, do meio para as pontas, com um vão para ele. */
const CROWD: readonly Spot[] = Array.from({ length: 5 }, (_, row) =>
  Array.from({ length: 11 }, (_, i): Spot => {
    const side = i % 2 ? 1 : -1;
    const step = Math.ceil(i / 2) * 0.68;
    return { x: side * step + (row % 2 ? 0.34 : 0) + (chance(row * 13 + i) - 0.5) * 0.12, y: -0.62 - row * 0.4, s: 1 - row * 0.055, at: chance(row * 31 + i * 7) * 6 };
  }),
)
  .flat()
  .sort((a, b) => Math.hypot(a.x, (a.y + 0.6) * 1.9) - Math.hypot(b.x, (b.y + 0.6) * 1.9));
const sides = (list: readonly (readonly [number, number])[]): Spot[] => list.flatMap(([x, y], i) => [-1, 1].map((side) => ({ x: side * x, y, s: 1, at: i * 1.7 + side })));
/** Os bichos, dos dois lados: os comuns perto, os gigantes atrás, onde não tapam ninguém. */
const PENS = sides([[2.15, 0.1], [2.35, 1.05], [3.4, 0.45], [2.1, -0.95], [3.4, -0.75]]);
const BIG_PENS = sides([[3.05, -1.35], [4.5, -0.7], [4.9, -1.7]]);
const RING: readonly Spot[] = [[-0.72, -0.2], [0, -0.26], [0.72, -0.2], [-1.05, 0.26], [-0.36, 0.34], [0.36, 0.34], [1.05, 0.26]].map(([x, y], i) => ({ x, y, s: 1, at: i }));

// ---------------------------------------------------------------- a cena

/** Papel picado. Cada pedaço cai no seu ritmo e gira sem parar. */
function confetti(s: Stage, t: number, colors: readonly string[]): void {
  const { c } = s;
  const wide = s.right - s.left;
  const tall = s.foot - s.top;
  for (let i = 0; i < 70; i++) {
    const start = 0.35 + chance(i) * 1.6;
    if (t < start) continue;
    const fall = ((t - start) * (0.2 + chance(i + 90) * 0.13)) % 1.12;
    const x = s.left + chance(i + 30) * wide + Math.sin(t * 1.7 + i) * 0.16;
    const y = s.top - 0.4 + fall * tall;
    const flip = Math.cos(t * (3 + chance(i + 5) * 3) + i);
    c.save();
    c.translate(x, y);
    c.rotate(i + t * 0.9);
    c.scale(1, flip);
    c.fillStyle = colors[i % colors.length];
    if (i % 3) c.fillRect(-0.1, -0.06, 0.2, 0.12);
    else {
      c.beginPath();
      c.arc(0, 0, 0.075, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
}

/** A festa: ele com a taça, a tropa inteira atrás, e todos o jogando para o alto. */
export function victoryScene(army: Army): Scene {
  const calm = army.elite ? TEAM.elite : TEAM.plain;
  const armed = army.elite ? TEAM.eliteSpear : TEAM.plainSpear;
  // Quem venceu quase sozinho ainda tem a gente da casa para festejar.
  const crowd = CROWD.slice(0, clamp(army.soldiers - THROWERS, 4, CROWD.length));
  const flyer = army.beasts.some((b) => b.species === 'dragao');
  const herd = army.beasts.filter((b, i, all) => !(b.species === 'dragao' && all.findIndex((x) => x.species === 'dragao') === i));
  const large = (b: Army['beasts'][number]) => b.giant || isBoss(b);
  const big = herd.filter(large).slice(0, BIG_PENS.length);
  const small = herd.filter((b) => !large(b)).slice(0, PENS.length);
  type Actor = Spot & { paint: (s: Stage, t: number) => void };
  const actors: Actor[] = [
    ...crowd.map((spot, i): Actor => ({
      ...spot,
      paint(s, t) {
        const jump = Math.abs(Math.sin(t * 5.4 + spot.at)) * 0.2;
        s.put(SHADE, spot.x, spot.y + 0.02, { s: 0.72 * spot.s, a: 0.8 });
        const up = Math.round((0.55 + 0.45 * Math.sin(t * 10.8 + spot.at)) * (REACH - 1));
        s.put((i % 3 === 1 ? armed : calm)[up], spot.x, spot.y - jump, { s: spot.s });
      },
    })),
    ...[...big.map((b, i) => [b, BIG_PENS[i]] as const), ...small.map((b, i) => [b, PENS[i]] as const)].map(([b, spot]): Actor => {
      const size = isBoss(b) ? 1.25 : b.giant ? 1.5 : 1.12;
      return {
        ...spot,
        paint(s, t) {
          const beat = Math.sin(t * 4.6 + spot.at);
          s.put(SHADE, spot.x, spot.y + 0.03, { s: 1.5 * size });
          s.put(ANIMAL[b.species], spot.x, spot.y - Math.max(0, beat) * 0.16, { s: size, sx: spot.x > 0 ? -1 : 1, sy: 1 + Math.min(0, beat) * 0.05, r: beat * 0.04 * (spot.x > 0 ? 1 : -1) });
        },
      };
    }),
    ...RING.map((spot, i): Actor => ({
      ...spot,
      paint(s, t) {
        // Vêm correndo de fora e fecham a roda.
        const k = ease(t, RUSH.from + i * 0.03, RUSH.to + i * 0.03);
        const x = mix(spot.x + (spot.x < 0 || (spot.x === 0 && i % 2) ? -3.4 : 3.4), spot.x, k);
        const run = k > 0 && k < 1 ? Math.abs(Math.sin(t * 15 + i)) * 0.12 : 0;
        const e = clamp(push(t));
        const dip = t > CATCH ? (0.5 - Math.min(0.5, e)) * 0.16 : 0;
        s.put(SHADE, x, spot.y + 0.02, { s: 0.75 });
        s.put(calm[Math.round(e * (REACH - 1))], x, spot.y - run, { sy: 1 - dip });
      },
    })),
  ].sort((a, b) => a.y - b.y);
  const behind = actors.filter((a) => a.y < 0);
  const front = actors.filter((a) => a.y >= 0);
  const used = new Set<Prop>([CUP, AIR, ...calm, ...armed, ...[...big, ...small].map((b) => ANIMAL[b.species]), ...(flyer ? FLIES : []), HOUSE, TOWER, OAK[0], OAK[1], FAR_RANGE, CLOUD, SHADE, STAR, PUFF, ...TUFT]);

  const zoom = (s: Stage, t: number) => mix(s.tall ? 1.5 : 1.35, s.tall ? 0.66 : 0.74, ease(t, OPENS.from, OPENS.to)) + 0.12 * ease(t, LAST + 0.3, END);
  const camera = (s: Stage, t: number, far = 1) => {
    const z = zoom(s, t);
    // O herói fica no meio da tela; em pé, um pouco mais para baixo, porque ele vai voar.
    s.look((s.w * (s.tall ? 0.1 : 0.14) * -1) / z, (s.tall ? -0.15 : -0.09) * (s.h / z), far, z);
  };

  return {
    sec: END,
    cast: [...used],
    sounds: inOrder([
      [0.45, 'claim'], [0.6, 'hooray'], [1.6, 'step1'], [1.85, 'step1'], [2.1, 'step1'],
      ...RISES.map((at) => [at, 'dash', { vol: 0.65 }] as const),
      ...FALLS.slice(0, -1).map((at) => [at, 'step1', { vol: 1.5 }] as const),
      [RISES[1] + 0.1, 'hooray'], [LAST + 0.1, 'mission'], [LAST + 0.25, 'hooray'],
    ]),
    eye(s, t) {
      camera(s, t);
      return [0, flight(t, peakOf(s)).y];
    },
    draw(s, t) {
      const { c } = s;
      const { look } = s.props;
      s.sky('#3E9BE0', '#8AD3F2', '#FFE9B5');
      // Os raios giram devagar atrás de quem venceu.
      camera(s, t);
      const reach = Math.hypot(s.right - s.left, s.foot - s.top);
      c.fillStyle = 'rgba(255,255,255,.2)';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.1;
        c.beginPath();
        c.moveTo(0, -2.4);
        c.lineTo(Math.cos(a) * reach, -2.4 + Math.sin(a) * reach);
        c.lineTo(Math.cos(a + 0.26) * reach, -2.4 + Math.sin(a + 0.26) * reach);
        c.fill();
      }
      clouds(s, 0, 0, t, -3.2);
      camera(s, t);
      tiled(s, FAR_RANGE, -2.55, 13.4);
      // O campo, com a beira redonda lá atrás.
      const grass = '#6CC457';
      oval(c, 0, 6.6, 13, 9.4, grass, 0.09);
      c.fillStyle = tone(grass, -0.13);
      for (let i = 0; i < 26; i++) {
        c.beginPath();
        c.ellipse((chance(i) - 0.5) * 11, -1.9 + chance(i + 50) * 7, 0.34, 0.08, 0, 0, Math.PI * 2);
        c.fill();
      }
      for (let i = 0; i < 12; i++) s.put(TUFT[i % 2], ((i * 0.37) % 1) * 9 - 4.5, 0.9 + ((i * 0.61) % 1) * 3.6, { s: 1.1 });
      s.put(OAK[0], -4.6, -2.1, { s: 1.3 });
      s.put(OAK[1], 4.7, -2.15, { s: 1.4 });
      s.put(TOWER, -2.75, -2.35, { s: 1.05 });
      s.put(HOUSE, 2.55, -2.45, { s: 0.95 });
      if (flyer) {
        // O dragão passa por cima da festa, de um lado para o outro.
        const turn = t * 0.75 - 1.2;
        const right = Math.cos(turn) > 0;
        s.put(FLIES[Math.floor(t * 13) % FLIES.length], Math.sin(turn) * (s.tall ? 2.9 : 4.2), (s.tall ? -7.7 : -5) + Math.sin(t * 1.9) * 0.35, { s: 1.15, sx: right ? 1 : -1 });
      }
      for (const a of behind) a.paint(s, t);

      const { y, r, air } = flight(t, peakOf(s));
      s.put(SHADE, 0, 0.05, { s: 1.1 - clamp((-y - MIDDLE) / 5) * 0.5, a: 0.9 });
      const x = -Math.sin(r) * MIDDLE;
      const foot = y + Math.cos(r) * MIDDLE;
      // Quem está nas mãos passa por trás das mãos da frente.
      s.put(air ? AIR : CUP, x, foot, { r, s: GRAND });
      for (const a of front) a.paint(s, t);
      dust(s, 0, 0.05, t, CATCH - 0.5, 1);
      // Estrelas no alto de cada arremesso
      for (let n = 0; n < TOSSES.length; n++) {
        const k = (t - RISES[n] - TOSSES[n][0] * 0.42) / 0.6;
        if (k <= 0 || k >= 1) continue;
        const top = palms(1) - 0.3 - TOSSES[n][1] * peakOf(s);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + n;
          s.put(STAR, Math.cos(a) * (0.9 + k * 1.1), top + Math.sin(a) * (0.7 + k * 0.9), { s: 0.42 * (1 - k * 0.5), r: k * 3 + i, a: 1 - k * k });
        }
      }
      confetti(s, t, [look.color, look.light, '#FFC21A', '#FFFFFF', '#FF6B5E', '#5CC46A']);
    },
  };
}
