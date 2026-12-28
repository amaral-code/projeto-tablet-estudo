import type { EmpireLook } from '../../config/empires';
import type { BossId } from '../../config/species';
import { curve, gleam, line, oval, poly, rod, tone, type C, type Pt } from './brush';
import { INK } from './icons';
import { squint } from './pain';
import { dots, strands, tufts, within } from './textures';

/**
 * Os chefes secretos, de lado e olhando para a direita, como os animais. O Colosso e o Titã são o mesmo corpo de blocos:
 * um é pedra com musgo e uma ruína nas costas, o outro é gelo com presas, barba de pingentes e coroa de cristal.
 * `raise`: o punho da frente no alto, pronto para descer. O Rei Dragão mora em `rei.ts`; daqui ele só usa a coroa.
 */
export const BOSS_BOX: [number, number, number, number] = [-1.95, -3.2, 1.95, 0.16];

interface Block {
  base: string;
  dark: string;
  light: string;
  shine: string;
  glow: string;
  /** O miolo do brilho, quase branco. */
  core: string;
}
const STONE: Block = { base: '#8E93A6', dark: '#5C5B76', light: '#C3C9D6', shine: '#E9EDF3', glow: '#FFA41C', core: '#FFF3B0' };
const ICE: Block = { base: '#6FBCEB', dark: '#3B7FBE', light: '#B5E6FB', shine: '#F2FCFF', glow: '#7A5CFF', core: '#F0E9FF' };
const MOSS = '#5FBF4A';
const MOSS_DARK = '#2F8A43';

/** Um bloco: a forma de fora e as faces de luz e de sombra, sempre com a luz vindo de cima e da esquerda. */
function block(c: C, d: string, color: string, faces: readonly (readonly [string, readonly Pt[]])[], w = 0.085): void {
  curve(c, d, color, 0);
  within(c, d, () => {
    for (const [fill, pts] of faces) poly(c, pts, fill, 0, 0);
  });
  curve(c, d, null, w);
}

/** Juntas acesas: a força que segura um bloco no outro. */
function joint(c: C, x: number, y: number, r: number, glow: string, core: string): void {
  oval(c, x, y, r, r, INK, 0);
  oval(c, x, y, r * 0.74, r * 0.74, glow, 0);
  oval(c, x - r * 0.12, y - r * 0.14, r * 0.36, r * 0.36, core, 0);
}

export function golem(c: C, id: BossId, look: EmpireLook | null, ouch = false, raise = false): void {
  const ice = id === 'geleira';
  const p = ice ? ICE : STONE;
  const glow = look ? look.color : p.glow;
  const core = look ? look.light : p.core;
  const deep = tone(p.dark, -0.25);

  // O que nasce nas costas fica por trás de tudo.
  if (ice) {
    for (const [x, y, tx, ty, w] of [[-1.0, -1.5, -1.68, -2.3, 0.2], [-0.78, -1.74, -1.2, -2.78, 0.24], [-0.1, -1.9, 0.12, -2.6, 0.17], [-0.42, -1.9, -0.5, -3.04, 0.26]] as const) crystal(c, x, y, tx, ty, w);
    curve(c, 'M-1.1 -1.8C-.9 -2.1 -.5 -2.06 -.3 -2.14 0 -2.2 .3 -2.1 .36 -1.94L.2 -1.8 -.9 -1.7Z', '#F6FDFF', 0.06, 0.05);
  } else {
    ruin(c);
    sapling(c, -0.62, -2.0);
  }

  // Braço de trás, mais escuro
  joint(c, 0.98, -1.3, 0.17, glow, core);
  block(c, 'M.66 -1.78C.84 -1.92 1.16 -1.82 1.26 -1.58L1.2 -1.28 .84 -1.2 .62 -1.42Z', p.dark, [[p.base, [[0.6, -2], [1.3, -2], [1.2, -1.62], [0.7, -1.58]]]]);
  block(c, 'M.8 -1.14L1.28 -1.2C1.5 -1.06 1.6 -.72 1.54 -.42 1.46 -.18 1.02 -.14 .86 -.34 .74 -.6 .7 -.92 .8 -1.14Z', p.dark, [
    [p.base, [[0.7, -1.3], [1.6, -1.3], [1.5, -0.92], [0.86, -0.86]]],
    [deep, [[0.7, -0.36], [1.6, -0.5], [1.6, 0], [0.7, 0]]],
  ]);
  for (const x of [0.98, 1.18, 1.38]) curve(c, `M${x - 0.1} -.36C${x - 0.1} -.45 ${x + 0.09} -.46 ${x + 0.1} -.37L${x + 0.08} -.12C${x + 0.05} -.05 ${x - 0.06} -.05 ${x - 0.08} -.12Z`, p.base, 0.05, 0.03);
  // Perna de trás
  block(c, 'M.12 -.72L.66 -.7 .8 -.12C.72 .04 .2 .06 .12 -.06Z', p.dark, [[p.base, [[0.1, -0.8], [0.7, -0.8], [0.74, -0.42], [0.16, -0.4]]]]);
  line(c, [[0.18, -0.04], [0.74, -0.06]], deep, 0.06);
  // Perna da frente
  block(c, 'M-.68 -.74L-.04 -.72 .06 -.1C-.02 .08 -.66 .08 -.78 -.08Z', p.base, [
    [p.light, [[-0.8, -0.9], [0.1, -0.9], [-0.1, -0.46], [-0.6, -0.4]]],
    [p.dark, [[-0.12, -0.7], [0.2, -0.7], [0.2, 0.1], [-0.06, 0.1]]],
  ]);
  // Unhas de pedra
  for (const x of [-0.58, -0.37, -0.16]) curve(c, `M${x - 0.08} .0C${x - 0.09} -.13 ${x + 0.09} -.13 ${x + 0.08} .0 ${x + 0.04} .04 ${x - 0.04} .04 ${x - 0.08} .0Z`, p.shine, 0.045, 0.02);

  // Barriga e peito: dois blocos, o de cima muito mais largo
  block(c, 'M-.7 -1.02L.6 -1.02C.66 -.8 .56 -.56 .4 -.5L-.44 -.48C-.64 -.56 -.76 -.8 -.7 -1.02Z', p.dark, [[p.base, [[-0.8, -1.1], [0.2, -1.1], [0.1, -0.72], [-0.6, -0.66]]]]);
  const chest = 'M-1.06 -1.62C-.98 -1.92 -.62 -2.06 -.24 -2.06L.36 -2.02C.72 -1.96 .94 -1.72 .9 -1.42L.74 -1.08C.6 -.92 -.6 -.88 -.84 -1.04 -1 -1.2 -1.1 -1.4 -1.06 -1.62Z';
  block(c, chest, p.base, [
    [p.light, [[-1.2, -2.2], [1, -2.2], [0.5, -1.74], [-0.2, -1.7], [-0.74, -1.54], [-1.1, -1.3]]],
    [p.shine, [[-0.9, -1.86], [-0.3, -2.02], [0.1, -2.0], [-0.24, -1.88], [-0.7, -1.74]]],
    [p.dark, [[0.56, -1.72], [1, -1.9], [1, -0.8], [0.32, -0.8], [0.62, -1.2]]],
    [tone(p.base, -0.22), [[-1.1, -1.12], [-0.3, -1.06], [0.4, -1.08], [0.3, -0.8], [-1, -0.8]]],
  ]);
  // A runa do peito: um losango aceso, com raios gravados na pedra
  strands(c, [[-0.36, -1.44, -0.52, -1.5, -0.62, -1.62], [-0.36, -1.24, -0.54, -1.2, -0.68, -1.26], [0.34, -1.44, 0.48, -1.54, 0.5, -1.7], [0.34, -1.24, 0.5, -1.2, 0.6, -1.3], [0, -1.02, -0.02, -0.86, 0.06, -0.7]], INK, 0.105);
  strands(c, [[-0.36, -1.44, -0.52, -1.5, -0.62, -1.62], [-0.36, -1.24, -0.54, -1.2, -0.68, -1.26], [0.34, -1.44, 0.48, -1.54, 0.5, -1.7], [0.34, -1.24, 0.5, -1.2, 0.6, -1.3], [0, -1.02, -0.02, -0.86, 0.06, -0.7]], glow, 0.05);
  poly(c, [[-0.01, -1.7], [0.32, -1.35], [-0.01, -1.0], [-0.34, -1.35]], glow, 0.08, 0.05);
  poly(c, [[-0.01, -1.58], [0.1, -1.36], [-0.01, -1.14], [-0.12, -1.36]], core, 0, 0);
  gleam(c, -0.13, -1.46, 0.035, 0.07, 0.7, 0.85);

  // Cabeça: capacete de pedra com testa pesada, na frente do peito
  const head = 'M.24 -1.84L.3 -2.2C.42 -2.4 .72 -2.48 1.02 -2.4L1.26 -2.16 1.3 -1.8C1.22 -1.56 1 -1.44 .72 -1.46 .44 -1.48 .26 -1.62 .24 -1.84Z';
  block(c, head, p.base, [
    [p.light, [[0.2, -2.6], [1.4, -2.6], [1.24, -2.16], [0.84, -2.1], [0.36, -2.08]]],
    [p.shine, [[0.42, -2.3], [0.72, -2.42], [0.94, -2.4], [0.7, -2.28], [0.46, -2.18]]],
    [p.dark, [[0.2, -1.74], [0.5, -1.64], [1.1, -1.62], [1.4, -1.8], [1.4, -1.3], [0.2, -1.3]]],
  ]);
  // O vão escuro dos olhos, com o brilho dentro
  curve(c, 'M.48 -2.02C.7 -2.08 1.06 -2.06 1.24 -1.98L1.22 -1.76C1.04 -1.7 .72 -1.7 .52 -1.76Z', INK, 0);
  if (ouch) {
    squint(c, 0.7, -1.885, 0.1, 1, glow);
    squint(c, 1.05, -1.885, 0.095, -1, glow);
  } else for (const [x, r] of [[0.7, 0.092], [1.05, 0.082]] as const) {
    oval(c, x, -1.88, r * 1.2, r, glow, 0);
    oval(c, x + 0.01, -1.885, r * 0.62, r * 0.6, core, 0);
    gleam(c, x - 0.03, -1.915, r * 0.28, r * 0.22, 0, 1);
  }
  if (ice) {
    // Barba de pingentes e duas presas curvas de mamute
    for (const [x, h] of [[0.5, 0.26], [0.66, 0.4], [0.84, 0.5], [1.02, 0.38], [1.18, 0.24]] as const) poly(c, [[x - 0.095, -1.6], [x + 0.095, -1.6], [x + 0.01, -1.6 + h]], x === 0.84 ? p.shine : p.light, 0.05, 0.03);
    curve(c, 'M.44 -1.74C.36 -1.44 .5 -1.2 .8 -1.14 .72 -1.24 .66 -1.4 .7 -1.66Z', '#FFFDF2', 0.06, 0.05);
    curve(c, 'M1.12 -1.7C1.16 -1.42 1.3 -1.24 1.62 -1.26 1.46 -1.34 1.38 -1.5 1.36 -1.76Z', '#FFFDF2', 0.06, 0.05);
  }
  if (look) {
    // Amansado: sorriso e a faixa do império na testa
    if (!ice) strands(c, [[0.72, -1.62, 0.88, -1.54, 1.04, -1.63]], INK, 0.055);
    poly(c, [[0.28, -2.26], [1.24, -2.24], [1.27, -2.08], [0.27, -2.1]], look.color, 0.05);
  } else {
    // Sobrancelha de pedra, inclinada, e a boca de presas
    curve(c, 'M.38 -2.18L.88 -1.96 1.36 -2.12 1.32 -2.28C1 -2.2 .7 -2.26 .4 -2.34Z', p.light, 0.06, 0.03);
    if (!ice) {
      curve(c, 'M.56 -1.68L1.18 -1.68 1.1 -1.46 .66 -1.46Z', INK, 0);
      curve(c, 'M.68 -1.56L1.1 -1.56 1.06 -1.48 .7 -1.48Z', glow, 0);
      for (const x of [0.66, 0.87, 1.08]) poly(c, [[x - 0.07, -1.69], [x + 0.07, -1.69], [x, -1.56]], p.shine, 0, 0);
      for (const x of [0.77, 0.98]) poly(c, [[x - 0.055, -1.45], [x + 0.055, -1.45], [x, -1.56]], p.shine, 0, 0);
    }
    // Racha acesa da pancada antiga na testa
    strands(c, [[1.08, -2.38, 1.12, -2.3, 1.06, -2.22]], INK, 0.085);
    strands(c, [[1.08, -2.38, 1.12, -2.3, 1.06, -2.22]], glow, 0.036);
  }

  // Ombro da frente, braço e um punho enorme: embaixo, ou no alto quando vai bater
  c.save();
  if (raise) {
    joint(c, -1.14, -2.0, 0.2, glow, core);
    c.translate(-1.2, -1.98);
    c.rotate(0.1);
    c.scale(1.02, -1.02);
    c.translate(1.2, 1.0);
  } else joint(c, -1.12, -1.12, 0.2, glow, core);
  block(c, 'M-1.52 -.94C-1.4 -1.08 -1 -1.1 -.82 -.92 -.68 -.7 -.7 -.3 -.86 -.12 -1.06 .02 -1.4 .02 -1.58 -.12 -1.74 -.36 -1.7 -.74 -1.52 -.94Z', p.base, [
    [p.light, [[-1.8, -1.2], [-0.7, -1.2], [-0.94, -0.74], [-1.48, -0.62], [-1.66, -0.4]]],
    [p.shine, [[-1.48, -0.94], [-1.2, -1.02], [-1.0, -1.0], [-1.2, -0.9], [-1.44, -0.78]]],
    [p.dark, [[-0.98, -0.76], [-0.6, -1], [-0.6, 0.1], [-1.4, 0.1], [-1.06, -0.2]]],
  ]);
  // Dedos
  for (const x of [-1.46, -1.22, -0.98]) {
    curve(c, `M${x - 0.13} -.34C${x - 0.12} -.44 ${x + 0.1} -.44 ${x + 0.12} -.34L${x + 0.1} -.04C${x + 0.06} .04 ${x - 0.08} .04 ${x - 0.11} -.04Z`, p.light, 0.058, 0.04);
  }
  if (look) {
    curve(c, 'M-1.62 -.82C-1.36 -.92 -.96 -.92 -.74 -.8L-.72 -.62C-.96 -.72 -1.38 -.72 -1.66 -.62Z', look.color, 0.055, 0.03);
    dots(c, [[-1.4, -0.77, 0.035], [-1.18, -0.79, 0.035], [-0.96, -0.77, 0.035]], look.light);
  }
  // Rachas acesas no antebraço
  if (!look) for (const [color, w] of [[INK, 0.09], [glow, 0.042]] as const) strands(c, [[-1.6, -0.62, -1.44, -0.66, -1.38, -0.52], [-1.38, -0.52, -1.24, -0.6, -1.14, -0.5], [-0.8, -0.72, -0.94, -0.68, -0.96, -0.54]], color, w);
  c.restore();
  const pad = 'M-1.6 -1.5C-1.6 -1.84 -1.3 -2.06 -.98 -2 -.7 -1.94 -.56 -1.7 -.62 -1.42 -.7 -1.2 -1 -1.1 -1.28 -1.16 -1.46 -1.2 -1.58 -1.32 -1.6 -1.5Z';
  block(c, pad, p.base, [
    [p.light, [[-1.7, -2.2], [-0.5, -2.2], [-0.76, -1.66], [-1.2, -1.54], [-1.56, -1.36]]],
    [p.shine, [[-1.44, -1.78], [-1.16, -1.94], [-0.94, -1.9], [-1.14, -1.76], [-1.42, -1.6]]],
    [p.dark, [[-0.8, -1.6], [-0.5, -1.8], [-0.5, -1], [-1.3, -1], [-0.98, -1.28]]],
  ]);
  strands(c, [[-1.38, -1.42, -1.22, -1.34, -1.2, -1.22], [-1.22, -1.34, -1.1, -1.38, -1.02, -1.34]], p.dark, 0.045);

  if (ice) {
    // Gelo: lascas no ombro e na cabeça, pingentes embaixo do peito
    if (!raise) for (const [x, y, tx, ty, w] of [[-1.36, -1.7, -1.74, -2.12, 0.14], [-1.1, -1.86, -1.28, -2.36, 0.15]] as const) crystal(c, x, y, tx, ty, w);
    curve(c, 'M-1.62 -1.56C-1.62 -1.92 -1.3 -2.12 -.98 -2.06 -.74 -2 -.6 -1.86 -.62 -1.66 -.74 -1.56 -.8 -1.74 -.92 -1.7 -1 -1.54 -1.12 -1.66 -1.2 -1.7 -1.28 -1.56 -1.36 -1.44 -1.44 -1.56 -1.52 -1.44 -1.6 -1.46 -1.62 -1.56Z', '#F6FDFF', 0.06, 0.05);
    // Coroa de cristal
    for (const [x, y, tx, ty, w] of [[0.42, -2.28, 0.2, -2.62, 0.1], [1.1, -2.32, 1.34, -2.62, 0.1], [0.58, -2.36, 0.5, -2.8, 0.12], [0.96, -2.38, 1.06, -2.78, 0.115], [0.77, -2.4, 0.78, -3.0, 0.14]] as const) crystal(c, x, y, tx, ty, w);
    curve(c, 'M.3 -2.24C.5 -2.42 1.06 -2.44 1.26 -2.24L1.24 -2.16C1 -2.3 .56 -2.3 .32 -2.14Z', '#F6FDFF', 0.05, 0.03);
    for (const [x, h] of [[-0.62, 0.2], [-0.42, 0.13], [0.3, 0.16], [0.5, 0.24]] as const) poly(c, [[x - 0.07, -1.02], [x + 0.07, -1.02], [x, -1.0 + h]], p.shine, 0.045, 0.02);
    return;
  }
  // Pedra: manto de musgo caindo do ombro, flores e cogumelos
  curve(c, 'M-1.6 -1.6C-1.58 -1.94 -1.28 -2.12 -.96 -2.06 -.76 -2.02 -.64 -1.9 -.62 -1.74 -.68 -1.66 -.74 -1.7 -.78 -1.58 -.86 -1.46 -.92 -1.62 -1 -1.66 -1.06 -1.54 -1.1 -1.4 -1.18 -1.42 -1.26 -1.46 -1.22 -1.62 -1.3 -1.66 -1.38 -1.6 -1.36 -1.46 -1.44 -1.44 -1.54 -1.44 -1.52 -1.56 -1.6 -1.6Z', MOSS, 0.065, 0.055);
  tufts(c, [[-1.36, -1.86, -0.05, -0.13, 0.06], [-1.1, -1.98, 0, -0.14, 0.06], [-0.84, -1.96, 0.05, -0.12, 0.06]], MOSS, 0.045);
  strands(c, [[-1.42, -1.72, -1.3, -1.86, -1.14, -1.9], [-0.96, -1.76, -0.88, -1.84, -0.76, -1.82]], tone(MOSS, 0.4), 0.036);
  flower(c, -1.22, -1.74, 0.085);
  flower(c, -0.82, -1.86, 0.07);
  curve(c, 'M.3 -2.2C.34 -2.5 .72 -2.56 1 -2.46 1.16 -2.4 1.26 -2.3 1.28 -2.18 1.18 -2.14 1.14 -2.24 1.04 -2.24 .96 -2.12 .86 -2.26 .76 -2.24 .66 -2.1 .56 -2.24 .46 -2.18 .4 -2.08 .32 -2.1 .3 -2.2Z', MOSS, 0.06, 0.04);
  for (const [x, y, k] of [[0.12, -2.03, 1], [-0.03, -2.02, 0.7]] as const) mushroom(c, x, y, k);
  // Trepadeira no peito
  strands(c, [[-0.56, -1.9, -0.66, -1.7, -0.56, -1.56]], MOSS_DARK, 0.05);
  for (const [x, y, r] of [[-0.62, -1.74, 0.5], [-0.55, -1.56, -0.6]] as const) oval(c, x, y, 0.07, 0.04, MOSS, 0.03, r);
}

/** O portal antigo que ele levou nas costas ao levantar do chão. */
function ruin(c: C): void {
  for (const [x, top, tilt] of [[-0.26, -2.86, -0.05], [0.24, -2.7, 0.04]] as const) {
    c.save();
    c.translate(x, -1.9);
    c.rotate(tilt);
    poly(c, [[-0.11, 0], [-0.1, top + 1.98], [0.1, top + 1.98], [0.11, 0]], '#D9CDB2', 0.065, 0.05);
    strands(c, [[-0.03, -0.1, -0.03, -0.4, -0.03, top + 2.06], [0.05, -0.1, 0.05, -0.4, 0.05, top + 2.06]], '#A8987C', 0.028);
    poly(c, [[-0.17, top + 2.0], [-0.16, top + 1.86], [0.16, top + 1.86], [0.17, top + 2.0]], '#EFE5CD', 0.06, 0.03);
    c.restore();
  }
  curve(c, 'M-.52 -2.8L-.48 -3.06 -.1 -3.04 -.02 -2.96 .1 -3 .14 -2.78Z', '#E6DBC0', 0.065, 0.05);
  strands(c, [[-0.36, -2.98, -0.28, -2.88, -0.36, -2.84]], '#A8987C', 0.035);
  // Hera pendurada
  strands(c, [[-0.44, -2.84, -0.5, -2.6, -0.4, -2.4], [0.06, -2.84, 0.14, -2.7, 0.08, -2.56]], MOSS_DARK, 0.05);
  for (const [x, y, r] of [[-0.48, -2.68, 0.5], [-0.42, -2.5, -0.5], [0.13, -2.7, 0.4], [0.07, -2.58, -0.4]] as const) oval(c, x, y, 0.075, 0.045, MOSS, 0.03, r);
}

function crystal(c: C, x: number, y: number, tx: number, ty: number, w: number): void {
  const nx = -(ty - y);
  const ny = tx - x;
  const l = Math.hypot(nx, ny);
  const ax = (nx / l) * w;
  const ay = (ny / l) * w;
  const mx = x + (tx - x) * 0.68;
  const my = y + (ty - y) * 0.68;
  poly(c, [[x + ax, y + ay], [mx + ax * 0.8, my + ay * 0.8], [tx, ty], [mx - ax * 0.8, my - ay * 0.8], [x - ax, y - ay]], '#8FDDFB', 0.06, 0.03);
  poly(c, [[x, y], [mx, my], [tx, ty], [mx - ax * 0.66, my - ay * 0.66], [x - ax * 0.8, y - ay * 0.8]], '#E9FBFF', 0, 0);
}

/** A arvorezinha que cresceu nas costas dele. */
function sapling(c: C, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  rod(c, [[0.04, 0.1], [-0.02, -0.16], [-0.1, -0.34]], '#A8693C', 0.075, 0.05);
  rod(c, [[-0.02, -0.14], [0.14, -0.3]], '#A8693C', 0.05, 0.05);
  curve(c, 'M-.42 -.36C-.5 -.56 -.3 -.7 -.14 -.66 0 -.76 .24 -.7 .28 -.54 .44 -.48 .42 -.28 .26 -.26 .1 -.18 -.02 -.24 -.1 -.26 -.24 -.18 -.4 -.22 -.42 -.36Z', '#4FAE45', 0.06, 0.06);
  strands(c, [[-0.26, -0.5, -0.14, -0.6, 0.0, -0.58], [0.06, -0.54, 0.18, -0.58, 0.26, -0.48]], tone(MOSS, 0.45), 0.04);
  dots(c, [[-0.22, -0.36, 0.045], [0.12, -0.38, 0.045], [0.28, -0.36, 0.035]], '#F2545B');
  c.restore();
}

function flower(c: C, x: number, y: number, r: number): void {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    oval(c, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.5, r * 0.5, INK, 0);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    oval(c, x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.36, r * 0.36, '#FFF6FB', 0);
  }
  oval(c, x, y, r * 0.34, r * 0.34, '#FFC21A', 0);
}

function mushroom(c: C, x: number, y: number, k: number): void {
  rod(c, [[x, y + 0.04], [x, y - 0.1 * k]], '#FFF3DE', 0.055 * k, 0.04);
  curve(c, `M${x - 0.12 * k} ${y - 0.08 * k}C${x - 0.12 * k} ${y - 0.26 * k} ${x + 0.12 * k} ${y - 0.26 * k} ${x + 0.12 * k} ${y - 0.08 * k}Z`, '#E8453C', 0.045, 0.02);
  dots(c, [[x - 0.04 * k, y - 0.15 * k, 0.022 * k], [x + 0.05 * k, y - 0.13 * k, 0.018 * k]], '#FFFFFF');
}

/** Coroa e faixa do Rei Dragão, por cima do dragão. */
export function crown(c: C, look: EmpireLook | null): void {
  c.save();
  c.translate(0.47, -1.34);
  c.rotate(0.12);
  curve(c, 'M-.27 .06L-.35 -.3 -.16 -.15 0 -.4 .16 -.15 .35 -.3 .27 .06C.1 .13 -.1 .13 -.27 .06Z', '#FFC21A', 0.055, 0.03);
  line(c, [[-0.25, 0.0], [0.25, 0.0]], '#E09A10', 0.04);
  dots(c, [[-0.35, -0.3, 0.045], [0, -0.4, 0.05], [0.35, -0.3, 0.045]], '#FFE9A0');
  oval(c, 0, -0.08, 0.05, 0.06, look ? look.color : '#F2545B', 0.025);
  c.restore();
}
