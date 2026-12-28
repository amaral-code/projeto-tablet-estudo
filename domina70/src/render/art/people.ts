import type { EmpireLook } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import { curve, gleam, inside, line, oval, poly, rod, tone, type C } from './brush';
import { INK, SYMBOLS } from './icons';
import { finery, NEW_OUTFITS, newBack, newChest, newHead, wardrobe, type Mood, type Outfit } from './cast';
import { scream, squint } from './pain';
import { oar, toolSword } from './pieces';
import { dots, fur, stitches, strands, within } from './textures';

/**
 * Os heróis da loja. O corpo é o mesmo para todos; mudam cabelo, chapéu, roupa e enfeite.
 * Capa e cinto levam sempre a cor do império, para o time ser reconhecido de longe.
 */
const GOLD = '#FFC21A';
const STEEL = '#C9D2E6';
const LEATHER = '#8A4E28';

const FIRST: Record<Exclude<HeroId, keyof typeof NEW_OUTFITS>, readonly [Outfit, Outfit, Outfit]> = {
  novato: [
    { skin: '#E8A877', hair: '#8A4B22', cloth: '#F1E2BC', second: '#5E7DB8', trim: '#A8693C', cape: false },
    { skin: '#E8A877', hair: '#7A4522', cloth: '#3E9E4B', second: '#8A4E28', trim: GOLD, cape: true },
    { skin: '#E8A877', hair: '#7A4522', cloth: '#5B86D8', second: '#4A5A8A', trim: '#C9D2E6', cape: false },
  ],
  lenhadora: [
    { skin: '#F2B98C', hair: '#D9622B', cloth: '#D8373B', second: '#3B4A7A', trim: '#2A1636', cape: false },
    { skin: '#F2B98C', hair: '#D9622B', cloth: '#3E9E4B', second: '#6A4A2E', trim: '#2A1636', cape: false },
    { skin: '#F2B98C', hair: '#F0C04A', cloth: '#EDE6F5', second: '#7A5A44', trim: '#8E83A6', cape: true },
  ],
  gladiador: [
    { skin: '#B8703F', hair: '#2F1C16', cloth: '#C98446', second: '#8A3B2A', trim: '#E8362F', cape: true },
    { skin: '#B8703F', hair: '#2F1C16', cloth: '#C9D2E6', second: '#46557E', trim: '#4FB3FF', cape: true },
    { skin: '#B8703F', hair: '#2F1C16', cloth: '#3A3350', second: '#241C38', trim: GOLD, cape: true },
  ],
  arqueira: [
    { skin: '#8A5230', hair: '#2F1C16', cloth: '#2E8B4E', second: '#8A4E28', trim: '#F3CE92', cape: true },
    { skin: '#8A5230', hair: '#2F1C16', cloth: '#EEF3FA', second: '#7C93B8', trim: '#8FD3EE', cape: true },
    { skin: '#8A5230', hair: '#2F1C16', cloth: '#5A2F8C', second: '#33205A', trim: '#FF9AD4', cape: true },
  ],
  maga: [
    { skin: '#F7CFA8', hair: '#EAF4FF', cloth: '#3F8FE0', second: '#2A5AA8', trim: '#DFF4FF', cape: false },
    { skin: '#F7CFA8', hair: '#B26BFF', cloth: '#4A2F78', second: '#2C1A50', trim: '#9BE05A', cape: false },
    { skin: '#F7CFA8', hair: '#5A2A4A', cloth: '#FF8FBE', second: '#C2487F', trim: '#FFF3D6', cape: false },
  ],
  domador: [
    { skin: '#C98A5A', hair: '#4A2C1C', cloth: '#8E93A8', second: '#5E637A', trim: '#EEF0F7', cape: true },
    { skin: '#C98A5A', hair: '#4A2C1C', cloth: '#F4F1EA', second: '#BFB6A6', trim: '#4A5A8A', cape: true },
    { skin: '#C98A5A', hair: '#4A2C1C', cloth: '#F0902E', second: '#4A2C1C', trim: '#FFF3D6', cape: true },
  ],
  demolidor: [
    { skin: '#E8A877', hair: '#8A4E28', cloth: '#4A6FB8', second: '#33487A', trim: '#FFC21A', cape: false },
    { skin: '#E8A877', hair: '#3A3350', cloth: '#5E6A4A', second: '#3C4530', trim: '#F0902E', cape: false },
    { skin: '#E8A877', hair: '#D8D2E4', cloth: '#3A3350', second: '#241C38', trim: '#E8362F', cape: false },
  ],
  ventania: [
    { skin: '#D99A66', hair: '#23202E', cloth: '#29B5AE', second: '#17736F', trim: '#FFF3D6', cape: false },
    { skin: '#D99A66', hair: '#23202E', cloth: '#E8362F', second: '#8E1B33', trim: GOLD, cape: false },
    { skin: '#D99A66', hair: '#F4F1EA', cloth: '#2F3448', second: '#1B1E2C', trim: '#9BE05A', cape: false },
  ],
};

export const OUTFIT_COLORS = { ...NEW_OUTFITS, ...Object.fromEntries(Object.entries(FIRST).map(([id, [a, b, d]]) => [id, wardrobe(a, b, d)])) } as unknown as Record<HeroId, readonly Outfit[]>;

export function drawSymbol(c: C, look: EmpireLook, x: number, y: number, size: number, fill: string): void {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.fillStyle = fill;
  c.fill(new Path2D(SYMBOLS[look.symbol]), 'evenodd');
  c.restore();
}

const FACE = 'M-.37 -1.42C-.42 -1 -.26 -.76 .02 -.76 .3 -.76 .44 -1 .39 -1.42 .3 -1.62 -.28 -1.62 -.37 -1.42Z';
/** Cor dos olhos de cada herói. */
const IRIS: Record<HeroId, string> = { novato: '#7A4A22', lenhadora: '#2F9E5B', gladiador: '#8A4E1C', arqueira: '#C98A2B', maga: '#3F8FE0', domador: '#C97A1C', demolidor: '#4A7FB8', ventania: '#17A39B',
  padeiro: '#7A4A22', pescadora: '#17A39B', carteiro: '#2F9E5B', ferreira: '#C98A2B', pirata: '#4A7FB8', alquimista: '#8A5CC8', cavaleira: '#3F8FE0', cogumelo: '#8A1F2E', robo: '#5BE0FF' };

/** Olhos grandes com cor e brilho, nariz, bochecha e boca. */
function face(c: C, id: HeroId, skin: string, mood: Mood): void {
  curve(c, FACE, skin, 0.07, 0.05);
  // Sombra do cabelo na testa e luz na maçã do rosto: o rosto deixa de ser chapado.
  within(c, FACE, () => {
    c.fillStyle = 'rgba(58,22,70,.2)';
    c.beginPath();
    c.ellipse(0.02, -1.52, 0.5, 0.25, 0, 0, Math.PI * 2);
    c.fill();
  });
  curve(c, FACE, null, 0.07);
  if (mood === 'sono') strands(c, [[-0.19, -1.13, -0.11, -1.06, -0.03, -1.13], [0.12, -1.13, 0.2, -1.06, 0.28, -1.13]], INK, 0.045);
  else if (mood === 'dor') {
    squint(c, -0.12, -1.13, 0.092, 1);
    squint(c, 0.205, -1.13, 0.092, -1);
  }
  else for (const [x, r] of [[-0.11, 1], [0.2, 1]] as const) {
    oval(c, x, -1.13, 0.076 * r, 0.112 * r, INK, 0);
    within(c, `M${x - 0.06} -1.2L${x + 0.06} -1.2 ${x + 0.06} -1.03 ${x - 0.06} -1.03Z`, () => oval(c, x, -1.09, 0.054, 0.055, IRIS[id], 0));
    oval(c, x + 0.004, -1.115, 0.03, 0.05, INK, 0);
    gleam(c, x - 0.022, -1.175, 0.026, 0.034, 0, 1);
    gleam(c, x + 0.028, -1.075, 0.012, 0.014, 0, 0.9);
  }
  // Nariz
  strands(c, [[0.05, -1.035, 0.085, -1.02, 0.055, -1.0]], tone(skin, -0.42), 0.026);
  oval(c, -0.25, -0.98, 0.075, 0.046, 'rgba(232,84,63,.4)', 0);
  oval(c, 0.325, -0.98, 0.06, 0.046, 'rgba(232,84,63,.4)', 0);
  c.strokeStyle = INK;
  c.lineCap = 'round';
  c.lineWidth = 0.035;
  c.beginPath();
  if (mood === 'sono') {
    c.fillStyle = '#8A1F2E';
    c.beginPath();
    c.ellipse(0.06, -0.9, 0.045, 0.035, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  } else if (mood === 'dor') scream(c, 0.055, -0.885, 0.105, 0.078);
  else if (mood === 'alegre') {
    c.moveTo(-0.045, -0.945);
    c.quadraticCurveTo(0.055, -0.83, 0.155, -0.945);
    c.closePath();
    c.fillStyle = '#8A1F2E';
    c.fill();
    c.stroke();
    poly(c, [[-0.02, -0.94], [0.13, -0.94], [0.11, -0.915], [0, -0.915]], '#FFFFFF', 0, 0);
  } else {
    c.moveTo(0, -0.92);
    c.quadraticCurveTo(0.06, mood === 'bravo' ? -0.945 : mood === 'triste' ? -0.985 : -0.905, 0.13, -0.925);
    c.stroke();
  }
  if (mood === 'triste') return droop(c, skin);
  if (mood === 'bravo') {
    line(c, [[-0.22, -1.29], [-0.03, -1.235]], INK, 0.052);
    line(c, [[0.32, -1.29], [0.13, -1.235]], INK, 0.052);
  } else if (mood !== 'dor') {
    strands(c, [[-0.19, -1.275, -0.11, -1.31, -0.04, -1.275], [0.13, -1.275, 0.2, -1.31, 0.27, -1.275]], tone(skin, -0.5), 0.03);
  }
}
/** Olhar baixo: pálpebra pela metade e sobrancelha caída para fora. Chateado, sem choro. */
function droop(c: C, skin: string): void {
  for (const [x, out] of [[-0.11, -1], [0.2, 1]] as const) {
    within(c, `M${x - 0.12} -1.3L${x + 0.12} -1.3 ${x + 0.12} -1.135 ${x - 0.12} -1.135Z`, () => oval(c, x, -1.13, 0.094, 0.13, tone(skin, -0.08), 0));
    line(c, [[x - 0.085, -1.137], [x + 0.085, -1.137]], INK, 0.036);
    line(c, [[x - out * 0.07, -1.325], [x + out * 0.1, -1.225]], tone(skin, -0.6), 0.042);
  }
}
/** Bota de cano dobrado, sola clara e bico com brilho. */
function boot(c: C, x0: number, x1: number, toe: number): void {
  poly(c, [[x0, -0.12], [x1, -0.12], [x1 + toe, 0.01], [x0 - 0.01, 0.01]], LEATHER, 0.055);
  line(c, [[x0 + 0.02, -0.005], [x1 + toe - 0.02, -0.005]], '#4A2816', 0.03);
  line(c, [[x0 + 0.03, -0.115], [x1 - 0.03, -0.115]], '#D99A5E', 0.034);
  gleam(c, x1 + toe * 0.3 - 0.05, -0.055, 0.028, 0.015, 0, 0.45);
}

/** Como estão os braços: parado na vitrine, com a ferramenta na mão (ela fica em (0.42, -0.42)). */
export type Pose = 'rest' | 'tool';
/** Ombro, cotovelo e mão. */
type Joint = readonly [number, number, number, number, number, number];
const ARMS: Record<Pose, readonly [Joint, Joint]> = {
  rest: [[-0.27, -0.7, -0.46, -0.55, -0.42, -0.34], [0.29, -0.7, 0.5, -0.56, 0.42, -0.35]],
  tool: [[-0.27, -0.7, -0.46, -0.55, -0.42, -0.34], [0.29, -0.7, 0.51, -0.59, 0.43, -0.42]],
};
/** Quem tem manga até o pulso e quem luta de braço de fora. O resto usa manga curta com punho. */
const LONG: readonly HeroId[] = ['maga', 'alquimista', 'cavaleira', 'robo', 'carteiro', 'lenhadora'];
const BARE: readonly HeroId[] = ['gladiador', 'ferreira'];

/** Um pedaço, de `a` a `b`, da curva que sai do ombro, passa pelo cotovelo e chega na mão. */
function bend(c: C, [sx, sy, ex, ey, hx, hy]: Joint, a: number, b: number, color: string, w: number, off = 0, cap: CanvasLineCap = 'butt'): void {
  // O braço é uma peça só, macia: o cotovelo puxa a curva, sem virar uma dobradiça.
  const cx = ex + (ex - (sx + hx) / 2) * 0.45;
  const cy = ey + (ey - (sy + hy) / 2) * 0.45;
  const at = (t: number, u: number, p0: number, p1: number, p2: number) => (1 - t) * (1 - u) * p0 + ((1 - t) * u + t * (1 - u)) * p1 + t * u * p2;
  c.beginPath();
  c.moveTo(at(a, a, sx, cx, hx) + off, at(a, a, sy, cy, hy) + off);
  c.quadraticCurveTo(at(a, b, sx, cx, hx) + off, at(a, b, sy, cy, hy) + off, at(b, b, sx, cx, hx) + off, at(b, b, sy, cy, hy) + off);
  c.lineWidth = w;
  c.lineCap = cap;
  c.strokeStyle = color;
  c.stroke();
}
/** Dedos da mão aberta e o dedão, a partir do pulso. */
const FINGERS = [[-0.075, -0.215], [0.012, -0.24], [0.096, -0.205]] as const;
/** Mão, primeiro só o contorno e depois a pele: assim ela sai do punho sem risco no meio. `open` é a de quem acena. */
function hand(c: C, x: number, y: number, skin: string, open: boolean, border: boolean): void {
  const w = border ? 0.115 : 0;
  const fill = border ? INK : skin;
  if (!open) {
    // O dedão fica do lado do corpo.
    const s = x < 0 ? 1 : -1;
    oval(c, x, y, 0.1 + w / 2, 0.096 + w / 2, fill, 0);
    oval(c, x + s * 0.07, y - 0.035, 0.044 + w / 2, 0.052 + w / 2, fill, 0);
    if (border) return;
    strands(c, [[x + s * 0.035, y - 0.045, x + s * 0.03, y + 0.005, x + s * 0.068, y + 0.022]], tone(skin, -0.45), 0.024);
    strands(c, [[x - s * 0.045, y + 0.045, x - s * 0.04, y + 0.068, x - s * 0.02, y + 0.08], [x + s * 0.008, y + 0.05, x + s * 0.012, y + 0.072, x + s * 0.03, y + 0.076]], tone(skin, -0.35), 0.02);
    gleam(c, x - 0.03, y - 0.05, 0.03, 0.018, -0.4, 0.45);
    return;
  }
  c.save();
  c.translate(x, y);
  c.rotate(0.24);
  line(c, [[0, -0.02], [-0.135, -0.075]], fill, 0.08 + w);
  for (const [fx, fy] of FINGERS) line(c, [[fx * 0.5, -0.06], [fx, fy]], fill, 0.078 + w);
  oval(c, 0.008, -0.05, 0.1 + w / 2, 0.105 + w / 2, fill, 0);
  if (!border) {
    // A dobra entre os dedos e a palma.
    line(c, [[-0.032, -0.165], [-0.024, -0.135]], tone(skin, -0.45), 0.022);
    line(c, [[0.05, -0.17], [0.042, -0.137]], tone(skin, -0.45), 0.022);
    strands(c, [[-0.05, -0.03, 0.005, 0.0, 0.06, -0.035]], tone(skin, -0.3), 0.022);
  }
  c.restore();
}
function arm(c: C, id: HeroId, o: Outfit, joint: Joint, open = false): void {
  const [, , , , hx, hy] = joint;
  const long = LONG.includes(id);
  const bare = BARE.includes(id);
  // Até onde vai a manga, e a cor do que cobre o braço.
  const cuff = bare ? 0 : long ? 0.9 : 0.6;
  const wide = 0.2;
  const slim = 0.145;
  bend(c, joint, 0, 1, INK, slim + 0.115);
  if (cuff) bend(c, joint, 0, cuff + 0.03, INK, wide + 0.11);
  else bend(c, joint, 0, 0.5, INK, 0.17 + 0.11);
  hand(c, hx, hy, o.skin, open, true);
  bend(c, joint, 0, 1, o.skin, slim, 0, 'round');
  bend(c, joint, 0.1, 0.95, tone(o.skin, -0.2), slim * 0.3, slim * 0.24);
  hand(c, hx, hy, o.skin, open, false);
  if (!cuff) {
    bend(c, joint, 0, 0.5, o.skin, 0.17, 0, 'round');
    bend(c, joint, 0.08, 0.6, tone(o.skin, 0.3), 0.04, -0.04, 'round');
    bend(c, joint, 0.62, 0.84, INK, slim + 0.1);
    return bend(c, joint, 0.66, 0.8, LEATHER, slim + 0.03);
  }
  // Ombro redondo que se funde com a roupa, manga e a barra dela.
  bend(c, joint, 0, 0.12, o.cloth, wide, 0, 'round');
  bend(c, joint, 0, cuff, o.cloth, wide);
  bend(c, joint, 0.1, cuff - 0.12, tone(o.cloth, -0.2), wide * 0.3, wide * 0.23);
  bend(c, joint, 0.06, cuff - 0.16, tone(o.cloth, 0.34), wide * 0.2, -wide * 0.22, 'round');
  bend(c, joint, cuff - 0.03, cuff + 0.03, INK, wide + 0.02);
  bend(c, joint, cuff - 0.14, cuff - 0.03, o.trim, wide + 0.01);
}
/** Orelhas: de quem tem a cabeça de fora do cabelo ou do capuz. Vão antes do rosto. */
export function ears(c: C, skin: string): void {
  for (const x of [-0.41, 0.43]) {
    oval(c, x, -1.06, 0.08, 0.105, skin, 0.055);
    strands(c, [[x - 0.02, -1.11, x + 0.03, -1.07, x - 0.01, -1.02]], tone(skin, -0.36), 0.024);
  }
}
/** O cabelo que aparece embaixo de chapéu, capuz ou elmo: só dentro do rosto, com costeletas curtas. Nada vaza para fora. */
export function tucked(c: C, hair: string, low = -1.1): void {
  within(c, FACE, () => {
    curve(c, `M-.6 -1.8L.62 -1.8 .62 ${low}L.42 ${low}C.35 ${low - 0.05} .35 -1.26 .31 -1.33 .2 -1.38 .1 -1.33 .02 -1.37 -.08 -1.33 -.2 -1.38 -.29 -1.33 -.33 -1.26 -.33 ${low - 0.05} -.4 ${low}L-.6 ${low}Z`, hair, 0.045, 0);
  });
  curve(c, FACE, null, 0.07);
}

export function hero(c: C, look: EmpireLook, id: HeroId, outfit: number, pose: Pose = 'rest', mood?: Mood): void {
  const o = OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
  back(c, look, id, outfit, o);
  legs(c, o);
  trunk(c, look, id, outfit, o);
  for (const joint of ARMS[pose]) arm(c, id, o, joint);
  shoulders(c, id, outfit, o);
  head(c, look, id, outfit, o, mood);
}

/** Quadros de um passo inteiro. O pé da frente toca o chão no quadro 0 e o outro na metade. */
export const STRIDE = 8;
/** Quanto o tronco sobe para as pernas aparecerem, em células. */
export const RISE = 0.12;
const REACH = 0.25;
const LIFT = 0.15;

/** Uma perna no ponto `at` do passo: no chão ela vai para trás; no ar ela volta para a frente, dobrada. */
function step(c: C, cloth: string, hip: number, at: number, far: boolean): void {
  const x = Math.cos(at) * REACH;
  const up = Math.max(0, -Math.sin(at)) * LIFT;
  const top = -0.27 - RISE;
  const foot = hip + x;
  const color = far ? tone(cloth, -0.22) : cloth;
  // O joelho vai para a frente quando a perna está no ar.
  rod(c, [[hip, top], [hip + x * 0.5 + 0.03 + up * 0.55, (top - 0.09) / 2 - up * 0.45], [foot, -0.1 - up]], color, 0.165, 0.055);
  c.save();
  c.translate(foot, -0.06 - up);
  c.rotate(x > 0 ? (-0.3 * x) / REACH : (-0.6 * x) / REACH);
  c.translate(0, 0.06);
  boot(c, -0.12, 0.1, 0.05);
  c.restore();
  if (!far) return;
  c.fillStyle = 'rgba(42,22,54,.16)';
  c.beginPath();
  c.ellipse(foot + 0.01, -0.06 - up, 0.13, 0.055, 0, 0, Math.PI * 2);
  c.fill();
}

/** O herói andando: pernas que se revezam, braço livre que acompanha e capa que balança. A mão da ferramenta fica firme. */
export function strider(c: C, look: EmpireLook, id: HeroId, outfit: number, frame: number): void {
  const o = OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
  const at = (frame / STRIDE) * Math.PI * 2;
  c.save();
  // Entorta só embaixo: o ombro fica no lugar.
  const sway = 0.07 + Math.sin(at * 2) * 0.05;
  c.transform(1, 0, -sway, 1, -sway * 0.8, -RISE);
  back(c, look, id, outfit, o);
  c.restore();
  step(c, o.second, 0.06, at + Math.PI, true);
  step(c, o.second, -0.01, at, false);
  c.save();
  c.translate(0, -RISE);
  trunk(c, look, id, outfit, o);
  const swing = -Math.cos(at);
  arm(c, id, o, [-0.27, -0.7, -0.42 + swing * 0.05, -0.53, -0.37 + swing * 0.16, -0.35 - Math.abs(swing) * 0.04]);
  arm(c, id, o, ARMS.tool[1]);
  shoulders(c, id, outfit, o);
  head(c, look, id, outfit, o);
  c.restore();
}

// ---------------------------------------------------------------- poses das cenas de entrada

/** Espada presa na mão: a lâmina passa por trás dos dedos fechados. */
function grip(c: C, o: Outfit, x: number, y: number, tilt: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  toolSword(c);
  c.restore();
  hand(c, x, y, o.skin, false, true);
  hand(c, x, y, o.skin, false, false);
}
const outfitOf = (id: HeroId, outfit: number): Outfit => OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
/** Braço que ergue a espada: sobe por fora do chapéu. */
const HIGH: Joint = [0.28, -0.7, 0.64, -0.62, 0.72, -0.94];

/** Correndo com a espada na mão. */
export function runner(c: C, look: EmpireLook, id: HeroId, outfit: number, frame: number): void {
  strider(c, look, id, outfit, frame);
  grip(c, outfitOf(id, outfit), 0.43, -0.42 - RISE, 0.72);
}
/** De pé, com a espada para o alto. */
export function victor(c: C, look: EmpireLook, id: HeroId, outfit: number): void {
  const o = outfitOf(id, outfit);
  back(c, look, id, outfit, o);
  legs(c, o);
  trunk(c, look, id, outfit, o);
  arm(c, id, o, ARMS.rest[0]);
  shoulders(c, id, outfit, o);
  head(c, look, id, outfit, o, 'alegre');
  arm(c, id, o, HIGH);
  grip(c, o, HIGH[4], HIGH[5], 0.22);
}
/** Espada guardada nas costas: só o cabo passa do ombro. */
function sheathed(c: C): void {
  c.save();
  c.translate(-0.4, -0.9);
  c.rotate(2.5);
  toolSword(c);
  c.restore();
}

/** Como vai quem está montado: com as duas mãos no pescoço do bicho, com a espada na mão ou com ela para o alto. */
export type Ride = 'hold' | 'sword' | 'up';
/** Montado, de lado para a direita. O apoio é o assento. */
export function rider(c: C, look: EmpireLook, id: HeroId, outfit: number, how: Ride): void {
  const o = outfitOf(id, outfit);
  c.save();
  c.translate(0, 0.2);
  c.rotate(how === 'up' ? 0 : 0.07);
  if (how === 'hold') sheathed(c);
  back(c, look, id, outfit, o);
  trunk(c, look, id, outfit, o);
  // A perna de cá abraça o bicho, com o pé para trás.
  const cloth = id === 'maga' ? o.cloth : o.second;
  rod(c, [[0.03, -0.17], [0.34, -0.06], [0.2, 0.22]], cloth, 0.17, 0.055);
  c.save();
  c.translate(0.18, 0.36);
  c.rotate(0.18);
  boot(c, -0.12, 0.1, 0.06);
  c.restore();
  if (how === 'hold') arm(c, id, o, [-0.27, -0.7, -0.2, -0.38, 0.24, -0.34]);
  else if (how === 'up') arm(c, id, o, ARMS.rest[0]);
  if (how !== 'up') arm(c, id, o, [0.29, -0.7, 0.4, -0.42, 0.56, -0.36]);
  shoulders(c, id, outfit, o);
  head(c, look, id, outfit, o, how === 'up' ? 'alegre' : undefined);
  if (how === 'sword') {
    arm(c, id, o, [-0.28, -0.7, -0.56, -0.62, -0.62, -0.4]);
    grip(c, o, -0.62, -0.4, -0.8);
  }
  if (how === 'up') {
    arm(c, id, o, HIGH);
    grip(c, o, HIGH[4], HIGH[5], 0.22);
  }
  c.restore();
}

/** Quadros de uma braçada inteira. */
export const CRAWL = 12;
/** Onde a mão de cá bate na água, no quadro em que ela entra. */
export const CATCH = 1.0;
/** Uma perna deitada na água: bate para cima e para baixo a partir do quadril, com o pé esticado. */
function flutter(c: C, cloth: string, up: number, far: boolean): void {
  const color = far ? tone(cloth, -0.22) : cloth;
  const foot: [number, number] = [-0.98, 0.16 - up * 0.17];
  rod(c, [[-0.42, 0.13], [-0.7, 0.17 - up * 0.02], foot], color, 0.165, 0.055);
  c.save();
  c.translate(foot[0], foot[1]);
  c.rotate(1.75 + up * 0.3);
  c.translate(0, 0.02);
  boot(c, -0.12, 0.1, 0.05);
  c.restore();
}
/**
 * Nado de frente para a direita: corpo deitado na linha da água (o zero), um braço volta por cima enquanto o outro puxa por baixo,
 * e as pernas batem. `dive`: esticado no ar, com as duas mãos na frente.
 */
export function swimmer(c: C, look: EmpireLook, id: HeroId, outfit: number, k: number | 'dive'): void {
  const o = outfitOf(id, outfit);
  const dive = k === 'dive';
  const at = dive ? 0 : -(k / CRAWL) * Math.PI * 2;
  const roll = dive ? 0 : Math.sin(at) * 0.05;
  const cloth = id === 'maga' ? o.cloth : o.second;
  // Mão no ângulo `a`: zero lá na frente. O ângulo diminui: ela entra na frente, puxa por baixo e volta por cima.
  const reach = (a: number, sx: number, sy: number): Joint => {
    const up = Math.sin(a);
    const hx = 0.26 + Math.cos(a) * 0.76;
    const hy = 0.08 - (up > 0 ? up * 0.8 : up * 0.42);
    return [sx, sy, (sx + hx) / 2 - 0.1 * Math.max(0, up), (sy + hy) / 2 - (up > 0 ? 0.14 * up : 0.08 * up), hx, hy];
  };
  const ahead = (dy: number): Joint => [0.16, dy, 0.62, dy - 0.04, 1.12, dy];
  c.save();
  c.translate(0, dive ? 0 : -0.13 + Math.sin(at * 2) * 0.018);
  c.rotate(dive ? 0 : 0.03);
  arm(c, id, o, dive ? ahead(0.08) : reach(at + Math.PI, 0.16, -0.06));
  flutter(c, cloth, dive ? 0.2 : Math.sin(at * 3 + Math.PI), true);
  flutter(c, cloth, dive ? -0.1 : Math.sin(at * 3), false);
  // O tronco de pé, deitado com o pescoço na frente.
  c.save();
  c.translate(0.2, 0.02);
  c.rotate(1.42 + roll);
  c.translate(0, 0.76);
  sheathed(c);
  back(c, look, id, outfit, { ...o, cape: false });
  trunk(c, look, id, outfit, o);
  shoulders(c, id, outfit, o);
  c.restore();
  // A cabeça fica de pé, com o queixo na água.
  c.save();
  c.translate(0.36, dive ? 0.1 : 0.08);
  c.rotate((dive ? 0.32 : 0.1) + roll);
  c.scale(0.94, 0.94);
  c.translate(0, 0.72);
  head(c, look, id, outfit, o, 'alegre');
  c.restore();
  arm(c, id, o, dive ? ahead(0.2) : reach(at, -0.02, 0.06));
  c.restore();
}

const NIGHTWEAR = '#8FC4F2';
/** De pijama: parado, se espreguiçando (`yawn`) ou andando no quadro `frame`. */
export function sleeper(c: C, look: EmpireLook, id: HeroId, outfit: number, frame: number | 'rest' | 'yawn'): void {
  const mine = outfitOf(id, outfit);
  const o: Outfit = { ...mine, cloth: NIGHTWEAR, second: NIGHTWEAR, trim: '#FFFFFF', cape: false };
  // A maga tem o cabelo comprido, que aparece por trás do corpo.
  if (id === 'maga') back(c, look, id, outfit, o);
  const walking = typeof frame === 'number';
  const at = walking ? (frame / STRIDE) * Math.PI * 2 : 0;
  c.save();
  if (walking) {
    step(c, o.second, 0.06, at + Math.PI, true);
    step(c, o.second, -0.01, at, false);
    c.translate(0, -RISE);
  } else legs(c, o);
  const top = 'M-.29 -.84 .3 -.84 .37 -.2C.2 -.13 -.2 -.13 -.36 -.2Z';
  curve(c, top, NIGHTWEAR);
  within(c, top, () => strands(c, [[-0.22, -0.9, -0.23, -0.5, -0.26, -0.1], [0.23, -0.9, 0.24, -0.5, 0.27, -0.1], [-0.1, -0.9, -0.1, -0.5, -0.12, -0.1], [0.12, -0.9, 0.12, -0.5, 0.14, -0.1]], '#FFFFFF', 0.045));
  curve(c, top, null);
  dots(c, [[0.01, -0.62, 0.03], [0.01, -0.45, 0.03], [0.01, -0.28, 0.03]], GOLD);
  const swing = walking ? Math.cos(at) : 0;
  // `carteiro` só empresta a manga comprida.
  if (frame === 'yawn') {
    head(c, look, id, outfit, mine, 'sono');
    arm(c, 'carteiro', o, [-0.28, -0.7, -0.64, -0.7, -0.66, -1.06]);
    arm(c, 'carteiro', o, [0.29, -0.7, 0.66, -0.7, 0.68, -1.06]);
  } else {
    arm(c, 'carteiro', o, [-0.27, -0.7, -0.44, -0.54, -0.4 - swing * 0.14, -0.35]);
    arm(c, 'carteiro', o, [0.29, -0.7, 0.48, -0.56, 0.41 + swing * 0.12, -0.35]);
    head(c, look, id, outfit, mine, 'alegre');
  }
  c.restore();
}

/** As partes soltas, para a tela de início mexer cada uma. O braço da direita acena inteiro, a partir do ombro. */
export type HeroPart = 'back' | 'legs' | 'body' | 'left' | 'right' | 'pads' | 'head' | 'lids';
const WAVE: Joint = [0.27, -0.7, 0.58, -0.7, 0.72, -1.02];
/** De quem o chapéu é tão largo que esconderia a mão: o braço que acena passa pela frente dele. */
export const ARM_OVER: readonly HeroId[] = ['pirata', 'cogumelo', 'carteiro', 'maga', 'pescadora'];
export function heroPart(c: C, look: EmpireLook, id: HeroId, outfit: number, part: HeroPart, mood?: Mood): void {
  const o = OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
  if (part === 'back') back(c, look, id, outfit, o);
  else if (part === 'legs') legs(c, o);
  else if (part === 'body') trunk(c, look, id, outfit, o);
  else if (part === 'left') arm(c, id, o, ARMS.tool[0]);
  else if (part === 'right') arm(c, id, o, WAVE, true);
  else if (part === 'pads') shoulders(c, id, outfit, o);
  else if (part === 'head') head(c, look, id, outfit, o, mood);
  else if (id !== 'robo' && id !== 'alquimista') {
    // Pálpebras para a piscada; o tapa-olho do pirata fica onde está. Tela e óculos não piscam.
    for (const x of id === 'pirata' ? [-0.11] : [-0.11, 0.2]) {
      oval(c, x, -1.125, 0.09, 0.125, o.skin, 0);
      strands(c, [[x - 0.085, -1.12, x, -1.05, x + 0.085, -1.12]], INK, 0.042);
    }
  }
}

function legs(c: C, o: Outfit): void {
  poly(c, [[-0.2, -0.28], [-0.03, -0.28], [-0.04, -0.06], [-0.22, -0.06]], o.second, 0.06);
  poly(c, [[0.05, -0.28], [0.22, -0.28], [0.24, -0.06], [0.06, -0.06]], o.second, 0.06);
  boot(c, -0.26, -0.03, 0.01);
  boot(c, 0.05, 0.27, 0.05);
}

/** Tronco e cinto: igual em pé e sentado. */
function trunk(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit): void {
  if (id === 'maga') curve(c, 'M-.26 -.84 .28 -.84 .46 -.1C.2 -.02 -.2 -.02 -.44 -.1Z', o.cloth);
  else curve(c, 'M-.29 -.84 .3 -.84 .36 -.22C.2 -.16 -.2 -.16 -.35 -.22Z', o.cloth);
  // Dobras do pano e barra costurada
  const dark = tone(o.cloth, -0.3);
  if (id === 'maga') {
    strands(c, [[-0.24, -0.3, -0.27, -0.2, -0.33, -0.1], [0.26, -0.3, 0.3, -0.2, 0.35, -0.1], [-0.19, -0.3, -0.19, -0.2, -0.22, -0.08]], dark, 0.03);
    stitches(c, [-0.4, -0.115], [0.42, -0.115], o.trim, 0.03);
  } else {
    strands(c, [[-0.2, -0.3, -0.19, -0.25, -0.21, -0.2], [0.18, -0.3, 0.18, -0.25, 0.2, -0.2], [0.27, -0.8, 0.24, -0.66, 0.28, -0.52]], dark, 0.03);
    if (id !== 'gladiador') stitches(c, [-0.31, -0.235], [0.33, -0.235], tone(o.cloth, 0.5), 0.022);
  }
  chest(c, look, id, outfit, o);
  // Cinto na cor do império
  poly(c, [[-0.34, -0.46], [0.35, -0.46], [0.37, -0.32], [-0.36, -0.32]], look.color, 0.05);
  stitches(c, [-0.31, -0.435], [0.32, -0.435], look.light, 0.02);
  line(c, [[-0.33, -0.345], [0.34, -0.345]], look.dark, 0.026);
  poly(c, [[-0.085, -0.47], [0.105, -0.47], [0.11, -0.31], [-0.09, -0.31]], GOLD, 0.04, 0.025);
  poly(c, [[-0.03, -0.425], [0.05, -0.425], [0.055, -0.355], [-0.035, -0.355]], look.dark, 0, 0);
  // Bolsinha
  if (id !== 'maga' && id !== 'gladiador') curve(c, 'M.17 -.37L.31 -.37C.34 -.3 .33 -.24 .24 -.24 .15 -.24 .14 -.3 .17 -.37Z', LEATHER, 0.036, 0.03);
}

/** O que vai por cima dos ombros, depois dos braços. */
function shoulders(c: C, id: HeroId, outfit: number, o: Outfit): void {
  if (id === 'gladiador' || (id === 'demolidor' && outfit === 2)) {
    for (const x of [-0.34, 0.36]) {
      oval(c, x, -0.74, 0.16, 0.125, o.cloth === '#C9D2E6' ? STEEL : o.trim, 0.055);
      gleam(c, x - 0.05, -0.79, 0.045, 0.022, -0.4, 0.7);
      dots(c, [[x - 0.09, -0.7, 0.017], [x, -0.675, 0.017], [x + 0.09, -0.7, 0.017]], GOLD);
    }
  }
  finery(c, outfit);
}

/** Quadros de uma remada inteira. O quadro `ROWS` é o descanso: o remo atravessado, com as duas mãos nele. */
export const ROWS = 10;
/** Parte da remada com a pá dentro da água. */
export const PULL = 0.56;
/** Quem rema fica sentado: o corpo e o rosto descem isto, em células. */
export const OAR_SINK = 0.13;
const OAR_SIZE = 0.94;

/** Vai e vem da remada, de -1 (pá na frente) a 1 (pá atrás). `t` de 0 a 1. */
const stroke = (t: number): number => (t < PULL ? -Math.cos((t / PULL) * Math.PI) : Math.cos(((t - PULL) / (1 - PULL)) * Math.PI));

/** Onde está o remo neste quadro: o meio do cabo, o ângulo dele e quanto o tronco se inclina. Corpo, mãos e espuma leem daqui. */
function paddle(k: number): { x: number; y: number; a: number; lean: number } {
  if (k === ROWS) return { x: -0.02, y: -0.3, a: 1.28, lean: 0 };
  const t = (k + 0.5) / ROWS;
  const s = stroke(t);
  const lift = t < PULL ? 0 : Math.sin(((t - PULL) / (1 - PULL)) * Math.PI);
  return { x: 0.16 - s * 0.12, y: -0.42 - lift * 0.17, a: ((16 - s * 40 + lift * 14) * Math.PI) / 180, lean: -s * 0.13 };
}
/** Ponto da pá em cada quadro, medido do assento: é onde a água espuma. */
export const BLADES = Array.from({ length: ROWS }, (_, k) => {
  const { x, y, a, lean } = paddle(k);
  const px = x + Math.sin(a) * OAR_SIZE;
  const py = y + Math.cos(a) * OAR_SIZE;
  return [px * Math.cos(lean) - py * Math.sin(lean), px * Math.sin(lean) + py * Math.cos(lean) + OAR_SINK] as const;
});
/** As duas mãos fecham no cabo: a de trás em cima e a da frente embaixo. */
function grips(k: number): readonly [Joint, Joint] {
  const { x, y, a } = paddle(k);
  const at = (d: number) => [x + Math.sin(a) * d, y + Math.cos(a) * d] as const;
  const [ux, uy] = at(k === ROWS ? -0.26 : -0.2);
  const [lx, ly] = at(0.24);
  return [
    [-0.27, -0.68, Math.min(-0.36, ux - 0.34), (uy - 0.68) / 2 + 0.2, ux, uy],
    [0.29, -0.68, Math.max(0.42, lx + 0.14), (ly - 0.68) / 2 + 0.04, lx, ly],
  ];
}
function held(c: C, k: number, size = OAR_SIZE): void {
  const { x, y, a } = paddle(k);
  c.save();
  c.translate(x, y);
  c.rotate(-a);
  c.scale(size, size);
  oar(c);
  c.restore();
}

/** Sentado na jangada, remando com as duas mãos: o tronco vai para a frente quando a pá entra e volta puxando. */
export function rower(c: C, look: EmpireLook, id: HeroId, outfit: number, k = ROWS, scared = false): void {
  const o = OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
  const { lean } = paddle(k);
  c.save();
  c.translate(0, OAR_SINK);
  c.rotate(lean);
  back(c, look, id, outfit, o);
  trunk(c, look, id, outfit, o);
  c.restore();
  const cloth = id === 'maga' ? o.cloth : o.second;
  for (const s of [-1, 1]) {
    rod(c, [[s * 0.13, -0.13], [s * 0.4, -0.2], [s * 0.29, -0.02]], cloth, 0.15, 0.055);
    // Joelho com luz e bota vista de frente, com a sola clara
    gleam(c, s * 0.39 - 0.03, -0.235, 0.04, 0.02, 0, 0.45);
    oval(c, s * 0.27, 0.0, 0.125, 0.09, LEATHER, 0.05);
    strands(c, [[s * 0.27 - 0.08, 0.035, s * 0.27, 0.075, s * 0.27 + 0.08, 0.035]], '#4A2816', 0.028);
    gleam(c, s * 0.27 - 0.035, -0.035, 0.035, 0.016, 0, 0.5);
  }
  // O remo passa por cima dos joelhos, e as mãos por cima dele.
  c.save();
  c.translate(0, OAR_SINK);
  c.rotate(lean);
  held(c, k);
  for (const joint of grips(k)) arm(c, id, o, joint);
  shoulders(c, id, outfit, o);
  head(c, look, id, outfit, o, scared ? 'dor' : undefined);
  c.restore();
}

const BED_WOOD = '#B8713C';
/** Cama de madeira com cabeceira, travesseiro e coberta na cor do império. O apoio é o meio dela. */
export function bed(c: C, look: EmpireLook): void {
  // Cabeceira
  curve(c, 'M-.74 .1L-.74 -.86C-.5 -1.16 .5 -1.16 .74 -.86L.74 .1Z', BED_WOOD, 0.07);
  strands(c, [[-0.6, -0.78, 0, -1.02, 0.6, -0.78]], tone(BED_WOOD, 0.35), 0.04);
  strands(c, [[-0.36, -0.9, -0.38, -0.7, -0.36, -0.5], [0, -0.96, 0.02, -0.74, 0, -0.5], [0.36, -0.9, 0.34, -0.7, 0.36, -0.5]], tone(BED_WOOD, -0.28), 0.03);
  for (const x of [-0.74, 0.74]) oval(c, x, -0.9, 0.11, 0.11, GOLD, 0.05);
  // Colchão e travesseiro
  poly(c, [[-0.66, -0.52], [0.66, -0.52], [0.68, 0.56], [-0.68, 0.56]], '#FFF6E0', 0.06);
  curve(c, 'M-.47 -.6C-.3 -.7 .3 -.7 .47 -.6 .55 -.46 .53 -.32 .46 -.22 .3 -.14 -.3 -.14 -.46 -.22 -.53 -.32 -.55 -.46 -.47 -.6Z', '#FFFFFF', 0.055);
  strands(c, [[-0.4, -0.54, -0.3, -0.5, -0.32, -0.42], [0.4, -0.54, 0.3, -0.5, 0.32, -0.42]], '#C9D2E6', 0.03);
  blanket(c, look, false);
  // Pé da cama
  poly(c, [[-0.76, 0.5], [0.76, 0.5], [0.76, 0.76], [-0.76, 0.76]], BED_WOOD, 0.065);
  line(c, [[-0.68, 0.57], [0.68, 0.57]], tone(BED_WOOD, 0.35), 0.035);
  for (const x of [-0.7, 0.7]) poly(c, [[x - 0.09, 0.42], [x + 0.09, 0.42], [x + 0.08, 0.88], [x - 0.08, 0.88]], tone(BED_WOOD, -0.2), 0.055);
}

/** Coberta com a dobra clara e o símbolo. Com alguém embaixo ela faz volume. */
function blanket(c: C, look: EmpireLook, full: boolean): void {
  const top = full ? -0.2 : -0.06;
  const shape = full ? 'M-.7 -.12C-.5 -.3 .5 -.3 .7 -.12L.74 .56C.4 .64 -.4 .64 -.74 .56Z' : 'M-.7 -.04C-.4 -.09 .4 -.09 .7 -.04L.73 .56 -.73 .56Z';
  curve(c, shape, look.color, 0.06);
  within(c, shape, () => {
    strands(c, [[-0.7, top + 0.17, 0, top + 0.07, 0.7, top + 0.17]], '#FFF6E0', 0.17);
    strands(c, [[-0.7, top + 0.28, 0, top + 0.18, 0.7, top + 0.28]], look.dark, 0.035);
    if (full) strands(c, [[-0.3, 0.12, -0.36, 0.34, -0.3, 0.56], [0.3, 0.12, 0.36, 0.34, 0.3, 0.56]], look.dark, 0.045);
    strands(c, [[-0.56, 0.2, -0.6, 0.36, -0.56, 0.52], [0.56, 0.2, 0.6, 0.36, 0.56, 0.52]], look.light, 0.035);
  });
  curve(c, shape, null, 0.06);
  drawSymbol(c, look, 0, 0.33, 0.34, '#FFFFFF');
}

/** Quem dorme: a cabeça no travesseiro, de olho fechado, e a coberta por cima. Vai em cima da peça `bed`. */
export function napper(c: C, look: EmpireLook, id: HeroId, outfit: number, mood: Mood = 'sono'): void {
  const o = OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
  c.save();
  c.translate(0, 0.44);
  c.scale(0.8, 0.8);
  head(c, look, id, outfit, o, mood);
  c.restore();
  blanket(c, look, true);
  // Mãos segurando a dobra
  for (const x of [-0.3, 0.3]) oval(c, x, -0.13, 0.085, 0.07, o.skin, 0.045);
  poly(c, [[-0.76, 0.5], [0.76, 0.5], [0.76, 0.76], [-0.76, 0.76]], BED_WOOD, 0.065);
  line(c, [[-0.68, 0.57], [0.68, 0.57]], tone(BED_WOOD, 0.35), 0.035);
  for (const x of [-0.7, 0.7]) poly(c, [[x - 0.09, 0.42], [x + 0.09, 0.42], [x + 0.08, 0.88], [x - 0.08, 0.88]], tone(BED_WOOD, -0.2), 0.055);
}

/** O que fica atrás do corpo: capa, cabelo comprido, cachecol, aljava. */
function back(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit): void {
  if (o.cape) {
    const cape = 'M-.34 -.86C-.62 -.5 -.68 -.22 -.6 -.05 -.44 -.12 -.36 0 -.2 -.06 -.04 .02 .12 -.02 .26 -.06 .4 0 .5 -.1 .58 -.06 .62 -.26 .54 -.56 .34 -.86Z';
    curve(c, cape, look.color);
    within(c, cape, () => {
      strands(c, [[-0.4, -0.6, -0.48, -0.36, -0.46, -0.08], [0.4, -0.6, 0.47, -0.36, 0.44, -0.08]], look.dark, 0.055);
      strands(c, [[-0.46, -0.52, -0.55, -0.32, -0.535, -0.14], [0.45, -0.54, 0.54, -0.34, 0.515, -0.16]], look.light, 0.03);
      strands(c, [[-0.62, -0.115, -0.5, -0.16, -0.36, -0.05], [0.62, -0.115, 0.5, -0.15, 0.36, -0.055]], GOLD, 0.034);
    });
    curve(c, cape, null);
  }
  if (id === 'maga') {
    curve(c, 'M-.46 -1.4C-.66 -1 -.62 -.5 -.46 -.24L.48 -.24C.64 -.5 .66 -1 .48 -1.4Z', o.hair);
    strands(c, [[-0.46, -1.1, -0.56, -0.7, -0.44, -0.32], [-0.38, -0.9, -0.45, -0.6, -0.36, -0.3], [0.48, -1.1, 0.57, -0.7, 0.45, -0.32], [0.4, -0.9, 0.46, -0.6, 0.37, -0.3]], tone(o.hair, -0.24), 0.032);
    strands(c, [[-0.52, -1.0, -0.56, -0.86, -0.545, -0.7]], tone(o.hair, 0.7), 0.04);
  }
  if (id === 'ventania') {
    const scarf = 'M-.2 -.84C-.5 -.96 -.72 -.8 -.98 -.92 -.9 -.74 -.98 -.62 -.86 -.5 -.6 -.62 -.4 -.5 -.16 -.68Z';
    curve(c, scarf, look.color);
    within(c, scarf, () => {
      strands(c, [[-0.3, -0.82, -0.56, -0.8, -0.88, -0.78], [-0.26, -0.7, -0.54, -0.68, -0.84, -0.6]], look.dark, 0.032);
      strands(c, [[-0.8, -0.98, -0.74, -0.74, -0.8, -0.48], [-0.7, -0.98, -0.64, -0.74, -0.7, -0.48]], '#FFFFFF', 0.04);
    });
    curve(c, scarf, null);
  }
  if (id === 'lenhadora') {
    // Machado preso nas costas: é ele que conta quem ela é, até em sombra.
    rod(c, [[0.34, -0.3], [-0.52, -1.3]], '#B9793F', 0.075, 0.05);
    curve(c, 'M-.44 -1.3C-.34 -1.44 -.36 -1.62 -.5 -1.72 -.72 -1.68 -.92 -1.5 -.96 -1.26 -.82 -1.14 -.66 -1.14 -.56 -1.2Z', '#DCE6F2', 0.055, 0.05);
    strands(c, [[-0.55, -1.6, -0.74, -1.52, -0.84, -1.3]], '#8FA3BC', 0.032);
    poly(c, [[-0.54, -1.42], [-0.4, -1.28], [-0.5, -1.18], [-0.64, -1.32]], look.color, 0.045);
  }
  if (id === 'gladiador') {
    // Escudo redondo de bronze, com a cor do império no meio.
    oval(c, -0.44, -0.62, 0.36, 0.38, '#D9963F', 0.065);
    oval(c, -0.44, -0.62, 0.24, 0.26, look.color, 0.045);
    oval(c, -0.44, -0.62, 0.09, 0.1, GOLD, 0.04);
    gleam(c, -0.58, -0.82, 0.05, 0.1, 0.7, 0.6);
  }
  if (id === 'arqueira') {
    // Arco atravessado, saindo por cima do ombro.
    line(c, [[0.36, -1.5], [0.78, -0.24]], '#FFFFFF', 0.03);
    strands(c, [[0.36, -1.5, 1.12, -1.2, 0.78, -0.24]], INK, 0.17);
    strands(c, [[0.36, -1.5, 1.12, -1.2, 0.78, -0.24]], '#C98A4B', 0.085);
    poly(c, [[-0.52, -0.44], [-0.3, -0.36], [-0.12, -0.92], [-0.34, -1]], LEATHER, 0.06);
    stitches(c, [-0.47, -0.46], [-0.31, -0.95], '#F3CE92', 0.024);
    for (const x of [-0.42, -0.32, -0.22]) {
      rod(c, [[x + 0.08, -0.9], [x + 0.02, -1.12]], '#F3CE92', 0.035, 0.045);
      curve(c, `M${x - 0.045} -1.13L${x + 0.03} -1.07 ${x + 0.055} -1.17 ${x + 0.01} -1.26 ${x - 0.055} -1.2Z`, look.color, 0.034, 0.02);
    }
  }
  newBack(c, look, id, o);
  if (id === 'demolidor') {
    // Pavio e bomba nas costas
    oval(c, -0.42, -0.72, 0.21, 0.21, '#3A3350', 0.06);
    line(c, [[-0.5, -0.92], [-0.6, -1.06]], '#F3CE92', 0.05);
    gleam(c, -0.5, -0.8, 0.06, 0.035, -0.6, 0.6);
    curve(c, 'M-.62 -1.24L-.58 -1.15 -.49 -1.14 -.55 -1.07 -.53 -.98 -.62 -1.02 -.71 -.98 -.69 -1.07 -.75 -1.14 -.66 -1.15Z', '#FF8A2B', 0.034, 0.02);
    oval(c, -0.62, -1.09, 0.035, 0.035, '#FFF3B0', 0);
  }
  void outfit;
}

/** Detalhes da roupa. */
function chest(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit): void {
  const clip = () => {
    c.moveTo(-0.29, -0.82);
    c.lineTo(0.3, -0.82);
    c.lineTo(0.34, -0.24);
    c.lineTo(-0.33, -0.24);
    c.closePath();
  };
  switch (id) {
    case 'novato':
      if (outfit === 0) {
        // Colete de couro aberto, alça da mochila e o lenço do time
        curve(c, 'M-.3 -.84L-.1 -.84C-.13 -.66 -.13 -.54 -.12 -.44L-.33 -.44Z', o.trim, 0.045);
        curve(c, 'M.31 -.84L.13 -.84C.16 -.66 .16 -.54 .15 -.44L.35 -.44Z', o.trim, 0.045);
        stitches(c, [-0.14, -0.8], [-0.15, -0.48], '#F3CE92', 0.02);
        stitches(c, [0.17, -0.8], [0.18, -0.48], '#F3CE92', 0.02);
        for (const y of [-0.6, -0.53]) line(c, [[-0.05, y], [0.08, y - 0.02]], LEATHER, 0.024);
        poly(c, [[0.2, -0.64], [0.31, -0.65], [0.32, -0.54], [0.21, -0.53]], '#E8B45A', 0.03, 0.02);
        curve(c, 'M-.27 -.85C-.1 -.76 .14 -.76 .3 -.85L.26 -.74C.16 -.68 .1 -.67 .06 -.66L.02 -.52 -.05 -.66C-.12 -.67 -.2 -.69 -.24 -.75Z', look.color, 0.045);
        strands(c, [[-0.18, -0.76, 0.01, -0.7, 0.2, -0.76]], look.light, 0.024);
        dots(c, [[0.01, -0.61, 0.018]], '#FFFFFF');
      } else if (outfit === 1) {
        line(c, [[-0.26, -0.78], [0.3, -0.48]], LEATHER, 0.09);
        oval(c, 0.02, -0.63, 0.05, 0.05, GOLD, 0.035);
      } else {
        poly(c, [[-0.2, -0.82], [-0.1, -0.82], [-0.08, -0.46], [-0.2, -0.46]], o.second, 0.035);
        poly(c, [[0.12, -0.82], [0.22, -0.82], [0.22, -0.46], [0.1, -0.46]], o.second, 0.035);
      }
      break;
    case 'lenhadora':
      inside(c, clip, () => {
        for (const x of [-0.2, 0, 0.2]) line(c, [[x, -0.84], [x, -0.2]], o.trim, 0.035);
        for (const y of [-0.72, -0.56]) line(c, [[-0.4, y], [0.4, y]], o.trim, 0.035);
      });
      if (outfit === 2) curve(c, 'M-.34 -.86C-.2 -.7 .22 -.7 .36 -.86 .3 -.96 -.26 -.96 -.34 -.86Z', '#FFFFFF', 0.055);
      break;
    case 'gladiador':
      line(c, [[0.01, -0.8], [0.01, -0.5]], tone(o.cloth, -0.4), 0.04);
      gleam(c, -0.15, -0.74, 0.08, 0.03, -0.3, 0.6);
      gleam(c, 0.13, -0.74, 0.05, 0.022, -0.3, 0.4);
      curve(c, 'M-.2 -.66C-.14 -.58 -.06 -.58 -.02 -.64M.04 -.64C.08 -.58 .16 -.58 .22 -.66', null, 0.035);
      for (const x of [-0.26, -0.13, 0, 0.13, 0.26]) {
        poly(c, [[x - 0.055, -0.32], [x + 0.055, -0.32], [x + 0.05, -0.14], [x - 0.05, -0.14]], o.second, 0.035);
        dots(c, [[x, -0.18, 0.018]], GOLD);
      }
      break;
    case 'arqueira':
      line(c, [[-0.24, -0.82], [0.3, -0.5]], INK, 0.13);
      line(c, [[-0.24, -0.82], [0.3, -0.5]], LEATHER, 0.08);
      stitches(c, [-0.2, -0.8], [0.28, -0.515], '#F3CE92', 0.02);
      curve(c, 'M.16 -.78C.26 -.78 .28 -.7 .26 -.64 .18 -.64 .14 -.7 .16 -.78Z', o.trim, 0.03, 0.02);
      break;
    case 'maga':
      poly(c, [[-0.08, -0.84], [0.1, -0.84], [0.14, -0.1], [-0.12, -0.1]], o.second, 0.04);
      for (const y of [-0.72, -0.58, -0.22]) oval(c, 0.01, y, 0.036, 0.036, o.trim, 0.025);
      dots(c, [[-0.2, -0.66, 0.02], [0.22, -0.6, 0.02], [-0.26, -0.2, 0.022], [0.3, -0.22, 0.022]], o.trim);
      break;
    case 'domador':
      curve(c, 'M-.36 -.86C-.3 -.62 -.14 -.7 -.08 -.58 0 -.7 .1 -.58 .16 -.68 .24 -.6 .34 -.66 .38 -.86Z', o.trim, 0.05);
      strands(c, [[-0.24, -0.78, -0.22, -0.72, -0.18, -0.7], [-0.1, -0.76, -0.09, -0.7, -0.06, -0.66], [0.13, -0.78, 0.13, -0.73, 0.16, -0.7], [0.26, -0.78, 0.25, -0.73, 0.27, -0.69]], tone(o.trim, -0.24), 0.026);
      poly(c, [[-0.05, -0.6], [0.05, -0.6], [0, -0.48]], '#FFFFFF', 0.035);
      break;
    case 'demolidor':
      poly(c, [[-0.2, -0.7], [0.22, -0.7], [0.22, -0.46], [-0.2, -0.46]], o.second, 0.04);
      poly(c, [[-0.09, -0.62], [0.11, -0.62], [0.11, -0.49], [-0.09, -0.49]], tone2nd(o.second), 0.03, 0.02);
      for (const x of [-0.16, 0.18]) oval(c, x, -0.66, 0.032, 0.032, GOLD, 0.02);
      line(c, [[-0.22, -0.84], [-0.16, -0.68]], o.trim, 0.06);
      line(c, [[0.24, -0.84], [0.18, -0.68]], o.trim, 0.06);
      break;
    case 'ventania':
      poly(c, [[-0.29, -0.84], [0.02, -0.52], [0.3, -0.84], [0.18, -0.84], [0.02, -0.68], [-0.16, -0.84]], o.trim, 0.04);
      break;
    default:
      newChest(c, look, id, o);
  }
}

function head(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit, as?: Mood): void {
  const mood: Mood = as ?? (id === 'gladiador' || id === 'demolidor' ? 'bravo' : id === 'maga' || id === 'ventania' ? 'calmo' : 'alegre');
  switch (id) {
    case 'novato':
      ears(c, o.skin);
      face(c, id, o.skin, mood);
      if (outfit === 1) {
        // Chapéu de aventureiro
        tucked(c, o.hair);
        curve(c, 'M-.62 -1.38C-.4 -1.5 .44 -1.5 .66 -1.38 .5 -1.26 -.46 -1.26 -.62 -1.38Z', LEATHER);
        curve(c, 'M-.36 -1.42C-.4 -1.86 -.16 -1.94 .02 -1.82 .22 -1.94 .44 -1.86 .4 -1.42Z', LEATHER);
        strands(c, [[0.02, -1.8, 0.04, -1.7, 0.02, -1.6], [-0.27, -1.78, -0.31, -1.68, -0.29, -1.58]], tone(LEATHER, -0.34), 0.034);
        poly(c, [[-0.36, -1.52], [0.4, -1.52], [0.4, -1.4], [-0.36, -1.4]], look.color, 0.045);
        stitches(c, [-0.5, -1.345], [0.54, -1.345], '#D99A5E', 0.022);
      } else if (outfit === 2) {
        // Balde na cabeça, com a alça embaixo do queixo
        tucked(c, o.hair);
        c.save();
        c.translate(0, -0.1);
        curve(c, 'M-.44 -1.24 -.34 -1.86C-.2 -1.94 .24 -1.94 .38 -1.86L.48 -1.24C.24 -1.14 -.2 -1.14 -.44 -1.24Z', '#AEB9CF');
        line(c, [[-0.4, -1.38], [0.44, -1.38]], '#7C86A3', 0.045);
        gleam(c, -0.22, -1.62, 0.04, 0.12, 0.1);
        gleam(c, -0.14, -1.64, 0.014, 0.09, 0.1, 0.5);
        for (const x of [-0.4, 0.44]) oval(c, x, -1.27, 0.035, 0.035, '#7C86A3', 0.02);
        strands(c, [[0.2, -1.74, 0.26, -1.68, 0.22, -1.6]], '#7C86A3', 0.035);
        c.restore();
      } else {
        // Cabelo em mechas soltas, com o topete para a frente
        const hair = 'M-.45 -1.1C-.56 -1.26 -.58 -1.44 -.52 -1.56L-.64 -1.62C-.56 -1.7 -.5 -1.72 -.44 -1.72L-.48 -1.88C-.36 -1.88 -.28 -1.85 -.22 -1.8 -.16 -1.98 0 -2.08 .2 -2.08 .15 -2 .16 -1.94 .2 -1.88 .3 -1.95 .42 -1.95 .54 -1.88 .47 -1.83 .46 -1.78 .47 -1.72 .56 -1.72 .62 -1.68 .67 -1.6 .6 -1.58 .57 -1.55 .56 -1.5 .6 -1.36 .56 -1.22 .47 -1.1 .47 -1.22 .45 -1.31 .4 -1.39 .37 -1.32 .32 -1.28 .25 -1.25 .27 -1.33 .26 -1.39 .23 -1.45 .14 -1.33 -.02 -1.27 -.2 -1.28 -.15 -1.33 -.12 -1.38 -.12 -1.43 -.22 -1.35 -.32 -1.31 -.4 -1.32 -.43 -1.25 -.45 -1.18 -.45 -1.1Z';
        curve(c, hair, o.hair, 0.066);
        within(c, hair, () => {
          strands(c, [[-0.34, -1.74, -0.46, -1.58, -0.44, -1.36], [-0.1, -1.84, -0.2, -1.64, -0.16, -1.42], [0.24, -1.84, 0.3, -1.64, 0.27, -1.44], [0.44, -1.72, 0.52, -1.54, 0.48, -1.32], [0.1, -1.98, 0.02, -1.8, 0.06, -1.62]], tone(o.hair, -0.3), 0.036);
          strands(c, [[-0.24, -1.72, -0.35, -1.58, -0.33, -1.42], [0.0, -1.94, -0.08, -1.76, -0.04, -1.56], [0.32, -1.8, 0.4, -1.64, 0.38, -1.48], [0.14, -1.7, 0.18, -1.56, 0.12, -1.42]], tone(o.hair, 0.42), 0.04);
        });
        curve(c, hair, null, 0.066);
      }
      break;
    case 'lenhadora':
      curve(c, 'M-.4 -1.3C-.56 -1.1 -.56 -.8 -.44 -.62 -.32 -.7 -.34 -1 -.3 -1.2Z', o.hair, 0.06);
      curve(c, 'M.42 -1.3C.58 -1.1 .58 -.8 .46 -.62 .34 -.7 .36 -1 .32 -1.2Z', o.hair, 0.06);
      // Trança: gominhos cruzados e laço na cor do império
      for (const s of [-1, 1]) {
        const x = 0.01 + s * 0.43;
        for (const y of [-1.06, -0.95, -0.84]) strands(c, [[x - 0.055, y - 0.03, x, y + 0.035, x + 0.055, y - 0.03]], tone(o.hair, -0.4), 0.03);
        for (const y of [-1.0, -0.89]) strands(c, [[x - 0.05, y - 0.015, x - 0.025, y + 0.02, x - 0.005, y + 0.02]], tone(o.hair, 0.45), 0.026);
        poly(c, [[x - 0.06, -0.77], [x + 0.06, -0.77], [x + 0.05, -0.71], [x - 0.05, -0.71]], look.color, 0.03, 0.015);
      }
      face(c, id, o.skin, mood);
      tucked(c, o.hair);
      const wool = outfit === 2 ? '#8E83A6' : o.cloth;
      const cap = 'M-.44 -1.42C-.46 -1.86 .46 -1.86 .47 -1.42Z';
      curve(c, cap, wool);
      within(c, cap, () => {
        for (const [y, n] of [[-1.7, 3], [-1.6, 4]] as const)
          for (let k = -n; k <= n; k++) strands(c, [[k * 0.1 - 0.03, y - 0.025, k * 0.1 + 0.015, y + 0.03, k * 0.1 + 0.06, y - 0.025]], tone(wool, k % 2 ? -0.28 : 0.32), 0.026);
      });
      curve(c, cap, null);
      poly(c, [[-0.48, -1.52], [0.51, -1.52], [0.51, -1.36], [-0.48, -1.36]], outfit === 2 ? '#FFFFFF' : o.second, 0.055);
      for (let k = 0; k < 9; k++) line(c, [[-0.4 + k * 0.104, -1.48], [-0.4 + k * 0.104, -1.4]], tone(outfit === 2 ? '#FFFFFF' : o.second, -0.3), 0.026);
      oval(c, 0.02, -1.82, 0.11, 0.105, '#FFF3D6', 0.05);
      strands(c, [[-0.03, -1.85, -0.01, -1.81, -0.04, -1.78], [0.05, -1.86, 0.06, -1.82, 0.03, -1.79]], '#D8C29A', 0.024);
      break;
    case 'gladiador':
      face(c, id, o.skin, mood);
      curve(c, 'M-.46 -.96C-.54 -1.5 -.4 -1.78 .02 -1.78 .44 -1.78 .58 -1.5 .5 -.96L.36 -.92 .38 -1.24 .08 -1.32 .02 -1.12 -.04 -1.32 -.34 -1.24 -.32 -.92Z', o.cloth);
      gleam(c, -0.29, -1.52, 0.04, 0.12, 0.25, 0.65);
      strands(c, [[-0.37, -1.22, -0.39, -1.1, -0.37, -0.98], [0.42, -1.22, 0.44, -1.1, 0.42, -0.98]], tone(o.cloth, 0.45), 0.03);
      dots(c, [[-0.41, -1.32, 0.022], [0.45, -1.32, 0.022], [-0.28, -1.36, 0.02], [0.32, -1.36, 0.02]], GOLD);
      curve(c, 'M-.42 -1.66C-.46 -2.02 -.16 -2.2 .1 -2.12 .4 -2.08 .56 -1.86 .52 -1.62 .36 -1.76 -.2 -1.82 -.42 -1.66Z', o.trim);
      for (const x of [-0.28, -0.16, -0.04, 0.08, 0.2, 0.32, 0.43]) strands(c, [[x, -2.04 + Math.abs(x - 0.06) * 0.3, x + 0.035, -1.92, x + 0.03, -1.82 + Math.abs(x - 0.04) * 0.2]], tone(o.trim, x < 0 ? -0.3 : -0.38), 0.03);
      strands(c, [[-0.24, -1.98, -0.1, -2.1, 0.12, -2.07]], tone(o.trim, 0.55), 0.034);
      break;
    case 'arqueira':
      curve(c, 'M-.52 -.76C-.7 -1.3 -.44 -1.8 .02 -1.86 .5 -1.8 .74 -1.3 .56 -.76Z', o.cloth);
      strands(c, [[-0.5, -1.2, -0.54, -1, -0.48, -0.82], [0.54, -1.2, 0.58, -1, 0.52, -0.82], [-0.3, -1.68, -0.44, -1.52, -0.49, -1.32]], tone(o.cloth, -0.34), 0.034);
      stitches(c, [-0.45, -0.795], [0.5, -0.795], o.trim, 0.024);
      face(c, id, o.skin, mood);
      bangs(c, o.hair);
      curve(c, 'M.34 -1.7C.42 -1.98 .62 -2.06 .74 -2.04 .7 -1.88 .6 -1.68 .42 -1.58Z', look.color, 0.05);
      strands(c, [[0.4, -1.66, 0.54, -1.84, 0.68, -1.98]], look.light, 0.028);
      strands(c, [[0.48, -1.78, 0.47, -1.84, 0.49, -1.89], [0.56, -1.87, 0.55, -1.93, 0.58, -1.97], [0.52, -1.75, 0.57, -1.75, 0.61, -1.78], [0.6, -1.84, 0.64, -1.84, 0.68, -1.87]], look.dark, 0.022);
      break;
    case 'maga':
      face(c, id, o.skin, mood);
      tucked(c, o.hair, -1.02);
      curve(c, 'M-.72 -1.36C-.4 -1.54 .44 -1.54 .76 -1.36 .5 -1.22 -.46 -1.22 -.72 -1.36Z', o.cloth);
      strands(c, [[-0.56, -1.33, 0, -1.24, 0.6, -1.33]], tone(o.cloth, -0.36), 0.03);
      const hat = 'M-.4 -1.42C-.3 -1.8 -.1 -2.1 .36 -2.3 .3 -2.1 .36 -1.8 .44 -1.42 .2 -1.34 -.2 -1.34 -.4 -1.42Z';
      curve(c, hat, o.cloth);
      within(c, hat, () => {
        strands(c, [[-0.1, -1.98, 0.08, -1.92, 0.32, -2.0], [-0.2, -1.8, 0.04, -1.7, 0.36, -1.8]], tone(o.cloth, -0.34), 0.036);
        // Estrelinhas bordadas
        for (const [x, y, r] of [[-0.08, -1.62, 0.055], [0.18, -1.66, 0.04], [0.1, -1.98, 0.036]] as const)
          poly(c, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], o.trim, 0, 0);
      });
      curve(c, hat, null);
      poly(c, [[-0.39, -1.5], [0.42, -1.5], [0.44, -1.38], [-0.4, -1.38]], look.color, 0.045);
      poly(c, [[-0.05, -1.515], [0.1, -1.515], [0.1, -1.365], [-0.05, -1.365]], GOLD, 0.034, 0.02);
      oval(c, 0.37, -2.28, 0.085, 0.085, o.trim, 0.045);
      gleam(c, 0.34, -2.31, 0.028, 0.02, -0.5, 0.95);
      break;
    case 'domador': {
      // Capuz de pele com orelhas do bicho
      for (const s of [-1, 1]) {
        curve(c, `M${s * 0.24 + 0.02} -1.7L${s * 0.42 + 0.02} -2.1 ${s * 0.54 + 0.02} -1.56Z`, o.cloth, 0.065);
        curve(c, `M${s * 0.34 + 0.02} -1.72L${s * 0.42 + 0.02} -1.94 ${s * 0.48 + 0.02} -1.66Z`, '#FFB7A8', 0);
      }
      const hood = 'M-.54 -.78C-.72 -1.3 -.46 -1.8 .02 -1.84 .5 -1.8 .76 -1.3 .58 -.78Z';
      curve(c, hood, o.cloth);
      fur(c, hood, o.cloth, { gap: 0.15, size: 0.075, lean: 0.5, strong: 0.8 });
      if (outfit === 2) for (const x of [-0.26, 0.02, 0.3]) line(c, [[x, -1.8], [x * 0.8, -1.6]], o.second, 0.07);
      face(c, id, o.skin, mood);
      bangs(c, o.hair);
      for (const s of [-1, 1]) line(c, [[0.05 + s * 0.25, -1.0], [0.05 + s * 0.355, -1.02]], look.color, 0.05);
      break;
    }
    case 'demolidor':
      ears(c, o.skin);
      face(c, id, o.skin, mood);
      // Barba
      curve(c, 'M-.38 -1.1C-.4 -.74 -.16 -.56 .04 -.58 .26 -.56 .46 -.74 .42 -1.1 .32 -.98 .2 -1.02 .06 -.98 -.1 -1.02 -.28 -.98 -.38 -1.1Z', o.hair);
      strands(c, [[-0.28, -0.94, -0.27, -0.84, -0.21, -0.74], [-0.15, -0.93, -0.14, -0.82, -0.09, -0.68], [0.05, -0.8, 0.05, -0.74, 0.05, -0.65], [0.24, -0.93, 0.23, -0.82, 0.18, -0.69], [0.34, -0.95, 0.33, -0.86, 0.28, -0.76]], tone(o.hair, -0.32), 0.03);
      strands(c, [[-0.21, -0.94, -0.2, -0.86, -0.16, -0.77], [0.17, -0.94, 0.17, -0.86, 0.13, -0.77]], tone(o.hair, 0.4), 0.03);
      line(c, [[0, -0.86], [0.12, -0.86]], INK, 0.035);
      curve(c, 'M-.46 -1.36C-.46 -1.84 .5 -1.84 .5 -1.36Z', o.trim);
      strands(c, [[-0.2, -1.65, -0.26, -1.55, -0.27, -1.44], [0.27, -1.66, 0.33, -1.56, 0.34, -1.44]], tone(o.trim, -0.34), 0.034);
      gleam(c, -0.31, -1.58, 0.03, 0.075, 0.5, 0.75);
      poly(c, [[-0.52, -1.42], [0.56, -1.42], [0.56, -1.3], [-0.52, -1.3]], tone2(o.trim), 0.05);
      dots(c, [[-0.42, -1.36, 0.022], [-0.24, -1.36, 0.022], [0.3, -1.36, 0.022], [0.47, -1.36, 0.022]], tone(o.trim, 0.55));
      oval(c, 0.04, -1.56, 0.17, 0.17, '#7C86A3', 0.05);
      oval(c, 0.04, -1.56, 0.13, 0.13, '#FFF7C8', 0.055);
      gleam(c, 0, -1.6, 0.04, 0.05, 0, 0.9);
      break;
    case 'ventania':
      face(c, id, o.skin, mood);
      // Lenço no rosto e testeira
      curve(c, 'M-.38 -1.04C-.34 -.74 .38 -.74 .42 -1.04 .2 -.98 -.16 -.98 -.38 -1.04Z', o.cloth, 0.055);
      strands(c, [[-0.26, -0.96, -0.12, -0.88, 0.02, -0.87], [0.3, -0.96, 0.2, -0.89, 0.1, -0.87]], tone(o.cloth, -0.34), 0.03);
      curve(c, 'M-.44 -1.24C-.56 -1.6 -.4 -1.76 -.26 -1.76 -.24 -1.94 0 -1.98 .06 -1.84 .2 -2.02 .4 -1.9 .38 -1.74 .56 -1.7 .56 -1.4 .47 -1.24Z', o.hair);
      strands(c, [[-0.24, -1.72, -0.34, -1.62, -0.34, -1.5], [0.04, -1.8, -0.04, -1.66, 0.0, -1.5], [0.35, -1.72, 0.4, -1.62, 0.36, -1.5]], tone(o.hair, o.hair === '#F4F0E6' ? -0.2 : 0.3), 0.034);
      poly(c, [[-0.42, -1.44], [0.46, -1.44], [0.45, -1.28], [-0.41, -1.28]], look.color, 0.05);
      drawSymbol(c, look, 0.04, -1.36, 0.13, '#fff');
      break;
    default:
      newHead(c, look, id, o, face, as);
  }
}
/** Franja de lado, de quem usa capuz: fica toda dentro da abertura do rosto. */
function bangs(c: C, hair: string): void {
  within(c, FACE, () => {
    curve(c, 'M-.6 -1.8L.62 -1.8 .62 -1.1 .42 -1.1C.38 -1.28 .28 -1.38 .1 -1.45 -.04 -1.33 -.22 -1.31 -.31 -1.27 -.35 -1.22 -.36 -1.16 -.4 -1.1L-.6 -1.1Z', hair, 0.05, 0.04);
    strands(c, [[0.04, -1.55, -0.1, -1.44, -0.27, -1.38], [0.14, -1.55, 0.26, -1.49, 0.34, -1.36]], tone(hair, 0.35), 0.03);
  });
  curve(c, FACE, null, 0.07);
}
function tone2nd(hex: string): string {
  return hex === '#33487A' ? '#46609C' : hex === '#3C4530' ? '#56633F' : '#3C3058';
}
function tone2(hex: string): string {
  return hex === '#FFC21A' ? '#E09A10' : hex === '#F0902E' ? '#C06A18' : '#A82028';
}

/** O herói com cara de dor. Só o rosto vira peça: `atlas.ts` recorta o resto. */
export function heroOuch(c: C, look: EmpireLook, id: HeroId, outfit: number): void {
  hero(c, look, id, outfit, 'tool', 'dor');
}

/** Soldado: capacete, escudo com o símbolo e lança. Aparece às centenas: detalhe grande e pouco. Tropa treinada usa metal dourado. */
export function soldier(c: C, look: EmpireLook, elite = false, ouch = false, step = 0): void {
  const metal = elite ? '#FFCB45' : STEEL;
  for (const [x0, x1, toe, side] of [[-0.17, -0.03, 0, -1], [0.04, 0.18, 0.03, 1]] as const) {
    // No passo uma perna vai à frente e a outra fica para trás, com o calcanhar no ar.
    const ahead = step * side;
    c.save();
    if (ahead) {
      c.translate((x0 + x1) / 2 + ahead * 0.1, ahead < 0 ? -0.05 : 0);
      c.rotate(ahead < 0 ? 0.42 : -0.16);
      c.translate(-(x0 + x1) / 2, 0);
    }
    poly(c, [[x0, -0.18], [x1, -0.18], [x1 + toe, 0], [x0 - (toe ? 0 : 0.03), 0]], LEATHER, 0.06);
    line(c, [[x0 + 0.01, -0.005], [x1 + toe - 0.01, -0.005]], '#4A2816', 0.028);
    c.restore();
  }
  curve(c, 'M-.25 -.62 .25 -.62 .3 -.14 -.3 -.14Z', look.color, 0.065);
  line(c, [[-0.27, -0.3], [0.05, -0.3]], LEATHER, 0.05);
  strands(c, [[-0.2, -0.24, -0.2, -0.21, -0.22, -0.18], [-0.09, -0.24, -0.09, -0.21, -0.1, -0.18]], look.dark, 0.026);
  rod(c, [[-0.36, -0.02], [-0.36, -1.02]], '#C98446', 0.055);
  line(c, [[-0.375, -0.1], [-0.375, -0.9]], '#E8B075', 0.016);
  poly(c, [[-0.36, -1.3], [-0.25, -1.05], [-0.36, -0.96], [-0.47, -1.05]], metal, 0.055);
  poly(c, [[-0.36, -1.24], [-0.36, -1], [-0.43, -1.05]], '#FFFFFF', 0, 0);
  line(c, [[-0.4, -0.93], [-0.32, -0.93]], look.color, 0.05);
  // Braço que segura a lança: manga, punho e mão numa peça só.
  const hold: Joint = [-0.17, -0.57, -0.3, -0.52, -0.36, -0.42];
  bend(c, hold, 0, 1, INK, 0.25);
  oval(c, -0.36, -0.41, 0.135, 0.13, INK, 0);
  bend(c, hold, 0, 0.8, look.color, 0.15, 0, 'round');
  bend(c, hold, 0.1, 0.75, look.light, 0.035, -0.035, 'round');
  oval(c, -0.36, -0.41, 0.085, 0.08, '#D99A66', 0);
  strands(c, [[-0.4, -0.385, -0.36, -0.365, -0.315, -0.385]], '#8A5A3A', 0.022);
  helm(c, look, metal, elite, ouch);
  // Escudo com aro de metal
  const shield = 'M.26 -.72C.36 -.66 .46 -.64 .56 -.64 .58 -.34 .46 -.12 .26 -.02 .06 -.12 -.06 -.34 -.04 -.64 .06 -.64 .16 -.66 .26 -.72Z';
  curve(c, shield, metal, 0.065);
  dots(c, [[0.26, -0.665, 0.018], [0.51, -0.6, 0.018], [0.01, -0.6, 0.018], [0.26, -0.065, 0.018]], elite ? '#B4700F' : '#7C86A3');
  const field = 'M.26 -.62C.34 -.58 .42 -.57 .49 -.57 .5 -.34 .4 -.18 .26 -.1 .12 -.18 .02 -.34 .03 -.57 .1 -.57 .18 -.58 .26 -.62Z';
  curve(c, field, look.color, 0.035, 0.03);
  within(c, field, () => {
    c.fillStyle = 'rgba(255,255,255,.14)';
    c.fillRect(0, -0.7, 0.26, 0.7);
  });
  drawSymbol(c, look, 0.26, -0.38, 0.27, '#fff');
}

function helm(c: C, look: EmpireLook, metal: string, elite: boolean, ouch: boolean, joy = false): void {
  // Cabeça e capacete
  oval(c, 0, -0.84, 0.29, 0.28, '#D99A66', 0.065);
  if (ouch) {
    squint(c, -0.09, -0.79, 0.075, 1);
    squint(c, 0.16, -0.79, 0.075, -1);
    scream(c, -0.1, -0.665, 0.075, 0.055);
  } else if (joy) {
    // Olhos que riem e a boca aberta de quem grita viva.
    for (const x of [-0.08, 0.17]) strands(c, [[x - 0.065, -0.745, x, -0.84, x + 0.065, -0.745]], INK, 0.042);
    curve(c, 'M-.06 -.7L.15 -.7C.14 -.6 -.04 -.6 -.06 -.7Z', '#8E2A34', 0.035, 0);
  } else for (const x of [-0.06, 0.16]) {
    oval(c, x, -0.775, 0.05, 0.072, INK, 0);
    oval(c, x, -0.755, 0.034, 0.036, '#7A4A22', 0);
    gleam(c, x - 0.012, -0.805, 0.019, 0.023, 0, 1);
  }
  curve(c, 'M-.33 -.86C-.36 -1.32 .36 -1.32 .34 -.86L.2 -.9 -.18 -.9Z', metal, 0.065);
  gleam(c, -0.17, -1.09, 0.032, 0.062, 0.6, 0.85);
  strands(c, [[0.0, -1.2, 0.02, -1.1, 0.0, -1.0]], elite ? '#D98E1A' : '#8E99B8', 0.028);
  poly(c, [[-0.35, -0.98], [0.36, -0.98], [0.35, -0.86], [-0.34, -0.86]], look.color, 0.045);
  dots(c, [[-0.22, -0.92, 0.021], [0.0, -0.92, 0.021], [0.22, -0.92, 0.021]], GOLD);
  curve(c, 'M-.06 -1.16C-.1 -1.36 .1 -1.42 .2 -1.36 .16 -1.28 .14 -1.2 .1 -1.14Z', look.light, 0.045);
  strands(c, [[0.02, -1.18, 0.06, -1.27, 0.14, -1.33]], look.dark, 0.022);
}

/** Soldado em festa, sem escudo: `up` é o quanto os braços já subiram, de 0 (na cintura) a 1 (esticados). Com `spear`, sacode a lança. */
export function cheerer(c: C, look: EmpireLook, elite: boolean, up: number, spear = false): void {
  const metal = elite ? '#FFCB45' : STEEL;
  for (const [x0, x1, toe] of [[-0.2, -0.05, 0], [0.05, 0.2, 0.03]] as const) {
    poly(c, [[x0, -0.18], [x1, -0.18], [x1 + toe, 0], [x0 - (toe ? 0 : 0.03), 0]], LEATHER, 0.06);
    line(c, [[x0 + 0.01, -0.005], [x1 + toe - 0.01, -0.005]], '#4A2816', 0.028);
  }
  curve(c, 'M-.25 -.62 .25 -.62 .3 -.14 -.3 -.14Z', look.color, 0.065);
  line(c, [[-0.27, -0.3], [0.28, -0.3]], LEATHER, 0.05);
  drawSymbol(c, look, 0, -0.45, 0.2, '#fff');
  if (!spear) helm(c, look, metal, elite, false, true);
  for (const s of [-1, 1]) {
    // Os braços sobem por fora do capacete.
    const hx = s * (0.5 - up * 0.08);
    const hy = -0.62 - up * 0.62;
    const hold: Joint = [s * 0.2, -0.56, s * (0.46 - up * 0.02), -0.5 - up * 0.22, hx, hy];
    if (spear && s < 0) {
      rod(c, [[hx - 0.05, hy + 0.52], [hx + 0.05, hy - 0.52]], '#C98446', 0.055);
      c.save();
      c.translate(hx + 0.41, hy + 0.55);
      poly(c, [[-0.36, -1.3], [-0.25, -1.05], [-0.36, -0.96], [-0.47, -1.05]], metal, 0.055);
      poly(c, [[-0.36, -1.24], [-0.36, -1], [-0.43, -1.05]], '#FFFFFF', 0, 0);
      c.restore();
    }
    bend(c, hold, 0, 1, INK, 0.25);
    oval(c, hx, hy, 0.135, 0.13, INK, 0);
    bend(c, hold, 0, 0.8, look.color, 0.15, 0, 'round');
    bend(c, hold, 0.1, 0.75, look.light, 0.035, -0.035, 'round');
    oval(c, hx, hy, 0.085, 0.08, '#D99A66', 0);
  }
  if (spear) helm(c, look, metal, elite, false, true);
}

/** Taça de ouro com duas alças, a estrela no meio e a fita do império. O apoio é a mão, na haste. */
export function trophy(c: C, look: EmpireLook): void {
  for (const s of [-1, 1]) curve(c, `M${s * 0.2} -.62C${s * 0.46} -.68 ${s * 0.46} -.3 ${s * 0.16} -.3`, null, 0.13, 0);
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 0.2, -0.62);
    c.bezierCurveTo(s * 0.46, -0.68, s * 0.46, -0.3, s * 0.16, -0.3);
    c.strokeStyle = '#F0A91B';
    c.lineWidth = 0.055;
    c.stroke();
  }
  rod(c, [[0, -0.2], [0, 0.1]], '#E8A015', 0.1, 0.05);
  poly(c, [[-0.2, 0.12], [0.2, 0.12], [0.24, 0.24], [-0.24, 0.24]], '#8A4E28', 0.055);
  curve(c, 'M-.27 -.76L.27 -.76C.28 -.42 .18 -.16 0 -.15 -.18 -.16 -.28 -.42 -.27 -.76Z', GOLD, 0.06, 0.05);
  curve(c, 'M.08 -.74L.24 -.74C.25 -.44 .16 -.22 .04 -.19 .12 -.34 .12 -.56 .08 -.74Z', '#E8930F', 0, 0);
  gleam(c, -0.15, -0.55, 0.04, 0.13, 0.12, 0.85);
  oval(c, 0, -0.76, 0.28, 0.06, '#FFE58A', 0.05);
  drawSymbol(c, look, 0, -0.45, 0.22, '#fff');
  curve(c, 'M-.03 .02C-.2 .1 -.22 .3 -.14 .42L-.06 .34 .02 .42C.02 .28 .04 .14 .05 .03Z', look.color, 0.045, 0.02);
}
/** O campeão, radiante, com a taça no alto. No ar, as pernas se abrem de alegria. */
export function champion(c: C, look: EmpireLook, id: HeroId, outfit: number, air: boolean): void {
  const o = outfitOf(id, outfit);
  back(c, look, id, outfit, o);
  if (air) {
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 0.12, -0.26);
      c.rotate(-s * 0.55);
      poly(c, [[-0.085, -0.04], [0.085, -0.04], [0.095, 0.2], [-0.095, 0.2]], o.second, 0.06);
      c.translate(0, 0.26);
      boot(c, -0.12, 0.12, s * 0.04);
      c.restore();
    }
  } else legs(c, o);
  trunk(c, look, id, outfit, o);
  shoulders(c, id, outfit, o);
  head(c, look, id, outfit, o, 'alegre');
  arm(c, id, o, [-0.27, -0.7, -0.62, -0.66, -0.76, -1.0], false);
  c.save();
  c.translate(HIGH[4], HIGH[5]);
  c.rotate(0.16);
  trophy(c, look);
  c.restore();
  arm(c, id, o, HIGH);
}

/** Quanto o soldado desce ao se ajoelhar para remar. */
export const KNEEL = 0.1;
/** Soldado na jangada: ajoelhado, escudo nas costas e o remo nas duas mãos, no mesmo compasso do herói. */
export function paddler(c: C, look: EmpireLook, elite: boolean, k: number): void {
  const metal = elite ? '#FFCB45' : STEEL;
  const { lean } = paddle(k);
  c.save();
  c.translate(0, KNEEL);
  c.rotate(lean);
  // Escudo preso nas costas: só a beira aparece.
  curve(c, 'M-.46 -.7C-.3 -.78 -.1 -.76 0 -.66L-.02 -.2C-.14 -.1 -.3 -.1 -.4 -.2 -.5 -.36 -.5 -.56 -.46 -.7Z', metal, 0.06);
  curve(c, 'M-.4 -.63C-.28 -.69 -.1 -.68 -.04 -.6L-.08 -.24C-.18 -.17 -.28 -.18 -.35 -.26 -.43 -.38 -.43 -.52 -.4 -.63Z', look.dark, 0.03);
  curve(c, 'M-.25 -.62 .25 -.62 .3 -.14 -.3 -.14Z', look.color, 0.065);
  line(c, [[-0.27, -0.3], [0.28, -0.3]], LEATHER, 0.05);
  c.restore();
  // Joelhos no chão da jangada
  for (const x of [-0.17, 0.17]) {
    oval(c, x, -0.05, 0.13, 0.09, LEATHER, 0.055);
    gleam(c, x - 0.03, -0.08, 0.035, 0.016, 0, 0.45);
  }
  c.save();
  c.translate(0, KNEEL);
  c.rotate(lean);
  held(c, k, 0.86);
  const hands = grips(k);
  for (const [i, [, , , , hx, hy]] of hands.entries()) {
    const s = i ? 1 : -1;
    const hold: Joint = [s * 0.19, -0.55, s * 0.3 + hx * 0.2, (hy - 0.55) / 2 + 0.08, hx, hy];
    bend(c, hold, 0, 1, INK, 0.23);
    oval(c, hx, hy, 0.13, 0.125, INK, 0);
    bend(c, hold, 0, 0.8, look.color, 0.14, 0, 'round');
    bend(c, hold, 0.1, 0.75, look.light, 0.032, -0.03, 'round');
    oval(c, hx, hy, 0.082, 0.077, '#D99A66', 0);
    strands(c, [[hx - 0.04, hy + 0.025, hx, hy + 0.045, hx + 0.045, hy + 0.025]], '#8A5A3A', 0.022);
  }
  helm(c, look, metal, elite, false);
  c.restore();
}

/** Mercador: chapéu de palha, bigode e uma mochila maior que ele. Não usa cor de império, porque não é de ninguém. */
export function merchant(c: C, step = 0): void {
  const cloth = '#C97F3E';
  // Mochila com rolo, bolso, remendo e panela pendurada
  curve(c, 'M-.74 -1.3C-.8 -1.6 -.2 -1.64 -.14 -1.3L-.1 -.24C-.14 -.12 -.72 -.12 -.8 -.26Z', cloth, 0.065);
  curve(c, 'M-.68 -.62L-.28 -.62C-.26 -.4 -.3 -.3 -.48 -.3 -.66 -.3 -.7 -.4 -.68 -.62Z', '#A8632C', 0.045, 0.04);
  stitches(c, [-0.64, -0.55], [-0.32, -0.55], '#F3CE92', 0.022);
  curve(c, 'M-.78 -1.12C-.8 -1.44 -.16 -1.44 -.1 -1.12L-.12 -.9C-.3 -.8 -.62 -.8 -.8 -.92Z', '#8A3B2A', 0.055);
  stitches(c, [-0.72, -0.94], [-0.56, -0.885], '#E8A06A', 0.022);
  stitches(c, [-0.36, -0.885], [-0.19, -0.94], '#E8A06A', 0.022);
  oval(c, -0.46, -0.86, 0.08, 0.08, GOLD, 0.045);
  gleam(c, -0.485, -0.885, 0.026, 0.018, -0.5, 0.95);
  const roll = 'M-.86 -1.54C-.9 -1.72 0 -1.76 -.02 -1.56 0 -1.4 -.84 -1.38 -.86 -1.54Z';
  curve(c, roll, '#5FA8D8', 0.06);
  within(c, roll, () => strands(c, [[-0.84, -1.56, -0.46, -1.62, -0.04, -1.58], [-0.84, -1.49, -0.46, -1.53, -0.04, -1.5]], '#3F84B4', 0.028));
  curve(c, roll, null, 0.06);
  line(c, [[-0.62, -1.68], [-0.6, -1.44]], '#FFF6E0', 0.05);
  line(c, [[-0.28, -1.69], [-0.28, -1.44]], '#FFF6E0', 0.05);
  // Pernas e túnica
  for (const [x0, x1, toe, side] of [[-0.18, -0.02, 0, -1], [0.08, 0.22, 0.04, 1]] as const) {
    const ahead = step * side;
    c.save();
    c.translate((x0 + x1) / 2 + ahead * 0.12, ahead < 0 ? -0.05 : 0);
    c.rotate(ahead < 0 ? 0.4 : ahead * -0.18);
    c.translate(-(x0 + x1) / 2, 0);
    boot(c, x0, x1, toe);
    c.restore();
  }
  curve(c, 'M-.24 -.66 .28 -.66 .36 -.12C.2 -.06 -.18 -.06 -.32 -.12Z', '#8A5CC8', 0.065);
  strands(c, [[-0.16, -0.24, -0.16, -0.18, -0.2, -0.11], [0.18, -0.24, 0.19, -0.18, 0.23, -0.11], [0.02, -0.62, 0.03, -0.52, 0.02, -0.43]], '#5E3A96', 0.03);
  poly(c, [[-0.3, -0.4], [0.33, -0.4], [0.34, -0.29], [-0.31, -0.29]], '#FFF6E0', 0.045);
  for (const x of [-0.2, -0.04, 0.12, 0.27]) line(c, [[x - 0.03, -0.375], [x, -0.315]], '#E23D4B', 0.03);
  // Mão com moeda
  const give: Joint = [0.22, -0.56, 0.38, -0.44, 0.47, -0.47];
  bend(c, give, 0, 1, INK, 0.27);
  oval(c, 0.47, -0.48, 0.145, 0.14, INK, 0);
  bend(c, give, 0, 0.8, '#8A5CC8', 0.165, 0, 'round');
  oval(c, 0.47, -0.48, 0.095, 0.09, '#E8A877', 0);
  oval(c, 0.52, -0.62, 0.135, 0.135, GOLD, 0.05);
  oval(c, 0.52, -0.62, 0.08, 0.08, '#FFD95A', 0.022);
  gleam(c, 0.475, -0.675, 0.032, 0.02, -0.6, 1);
  // Cabeça, bigode e chapéu de aba larga
  oval(c, 0.05, -0.9, 0.29, 0.28, '#E8A877', 0.065);
  for (const x of [0.02, 0.24]) {
    oval(c, x, -0.915, 0.05, 0.07, INK, 0);
    oval(c, x, -0.895, 0.034, 0.036, '#3F8FE0', 0);
    gleam(c, x - 0.012, -0.945, 0.019, 0.022, 0, 1);
  }
  oval(c, 0.14, -0.845, 0.05, 0.04, '#D98A5E', 0.026);
  curve(c, 'M.13 -.8C.05 -.86 -.08 -.82 -.12 -.72 -.02 -.7 .08 -.72 .13 -.76 .18 -.72 .28 -.7 .38 -.72 .34 -.82 .21 -.86 .13 -.8Z', '#FFFFFF', 0.045);
  strands(c, [[0.07, -0.79, 0, -0.78, -0.05, -0.74], [0.19, -0.79, 0.27, -0.78, 0.31, -0.74]], '#B9C2D6', 0.02);
  curve(c, 'M-.5 -1.04C-.4 -1.16 .5 -1.16 .6 -1.04 .5 -.94 -.4 -.94 -.5 -1.04Z', STRAW, 0.06);
  for (const x of [-0.38, -0.27, 0.36, 0.47]) strands(c, [[x, -1.09, x + 0.02, -1.05, x + (x < 0 ? -0.02 : 0.05), -1.0]], '#C99A3A', 0.024);
  const crown = 'M-.2 -1.08C-.2 -1.42 .3 -1.42 .3 -1.08 .16 -1.02 -.08 -1.02 -.2 -1.08Z';
  curve(c, crown, STRAW, 0.06);
  within(c, crown, () => strands(c, [[-0.12, -1.3, 0.05, -1.24, 0.24, -1.3], [-0.04, -1.36, -0.08, -1.28, -0.07, -1.18], [0.14, -1.36, 0.18, -1.28, 0.17, -1.18], [0.05, -1.36, 0.05, -1.28, 0.05, -1.18]], '#C99A3A', 0.024));
  curve(c, crown, null, 0.06);
  curve(c, 'M-.21 -1.12C-.06 -1.06 .16 -1.06 .31 -1.12L.3 -1.2C.16 -1.14 -.06 -1.14 -.2 -1.2Z', '#E23D4B', 0.035);
}
const STRAW = '#F2CB6B';
