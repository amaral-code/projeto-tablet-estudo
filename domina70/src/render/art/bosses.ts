import type { EmpireLook } from '../../config/empires';
import type { BossId } from '../../config/species';
import { curve, gleam, line, oval, poly, tone, type C } from './brush';
import { INK } from './icons';
import { dots, strands, tufts, within } from './textures';

/**
 * Os chefes secretos, de lado e olhando para a direita, como os animais. O Colosso e o Titã são o mesmo corpo de blocos:
 * um é pedra com musgo, o outro é gelo com cristais. O Rei Dragão sai do dragão de `beasts.ts`, com coroa e manto.
 */
export const BOSS_BOX: [number, number, number, number] = [-1.75, -2.55, 1.75, 0.14];

interface Block {
  base: string;
  dark: string;
  light: string;
  glow: string;
  /** O que cresce em cima: musgo ou cristal. */
  top: string;
}
const STONE: Block = { base: '#9A93AC', dark: '#6A6382', light: '#C9C2D8', glow: '#FFB02E', top: '#5DB64F' };
const ICE: Block = { base: '#8CCBF0', dark: '#4F8FC8', light: '#D9F4FF', glow: '#5B4BFF', top: '#E9FAFF' };

export function golem(c: C, id: BossId, look: EmpireLook | null): void {
  const p = id === 'geleira' ? ICE : STONE;
  const ice = id === 'geleira';
  const glow = look ? look.light : p.glow;
  // Braço e perna de trás
  curve(c, 'M.62 -1.62C.98 -1.6 1.16 -1.3 1.1 -.98L.8 -.9C.7 -1.16 .6 -1.3 .5 -1.36Z', p.dark, 0.075);
  curve(c, 'M.74 -.96C.98 -1.08 1.28 -.98 1.32 -.68 1.34 -.42 1.12 -.26 .92 -.32 .7 -.38 .62 -.74 .74 -.96Z', p.dark, 0.075, 0.08);
  curve(c, 'M.16 -.62L.62 -.62 .7 -.06C.6 .04 .2 .04 .12 -.06Z', p.dark, 0.075);
  // Perna da frente
  const leg = 'M-.62 -.66L-.08 -.66 -.02 -.06C-.1 .06 -.62 .06 -.7 -.06Z';
  curve(c, leg, p.base, 0.08, 0.08);
  crack(c, [[-0.5, -0.44, -0.4, -0.32, -0.46, -0.18], [-0.22, -0.3, -0.16, -0.2, -0.2, -0.1]], p.dark);
  line(c, [[-0.64, -0.03], [-0.06, -0.03]], p.dark, 0.05);
  // Tronco: um bloco só, largo em cima
  const body = 'M-.98 -1.5C-.9 -1.98 -.3 -2.08 .1 -2 .62 -1.98 .9 -1.7 .84 -1.24 .78 -.72 .4 -.5 -.08 -.5 -.6 -.5 -1.04 -.86 -.98 -1.5Z';
  curve(c, body, p.base, 0.085, 0.12);
  within(c, body, () => {
    // Faces do bloco: luz em cima, sombra embaixo
    poly(c, [[-1, -2.1], [0.9, -2.1], [0.5, -1.72], [-0.6, -1.66], [-0.86, -1.36]], p.light, 0, 0);
    poly(c, [[-1, -0.9], [-0.5, -0.76], [0.2, -0.72], [0.9, -1], [0.7, -0.4], [-0.9, -0.4]], tone(p.base, -0.18), 0, 0);
    crack(c, [[-0.7, -1.3, -0.52, -1.16, -0.6, -0.92], [-0.52, -1.16, -0.38, -1.14, -0.3, -1.02], [0.44, -1.78, 0.36, -1.6, 0.5, -1.46], [0.62, -1.1, 0.5, -0.98, 0.56, -0.8]], p.dark);
    if (ice) for (const [x, y] of [[-0.3, -1.8], [0.2, -1.56], [-0.7, -1.62]] as const) strands(c, [[x, y, x + 0.1, y + 0.08, x + 0.24, y + 0.06]], '#FFFFFF', 0.045);
  });
  curve(c, body, null, 0.085);
  // Coração aceso no peito, com veios
  strands(c, [[0.1, -1.1, 0.28, -1.0, 0.34, -0.84], [-0.02, -1.0, -0.12, -0.86, -0.06, -0.7], [-0.1, -1.18, -0.3, -1.22, -0.36, -1.36]], glow, 0.05);
  oval(c, 0.02, -1.14, 0.2, 0.2, INK, 0);
  oval(c, 0.02, -1.14, 0.15, 0.15, glow, 0);
  oval(c, 0.02, -1.14, 0.075, 0.075, '#FFFDF0', 0);
  // Cabeça enterrada nos ombros
  const head = 'M.18 -1.78C.2 -2.22 .52 -2.32 .84 -2.26 1.16 -2.2 1.24 -1.94 1.16 -1.66 1.04 -1.46 .3 -1.46 .18 -1.78Z';
  curve(c, head, p.base, 0.08, 0.08);
  within(c, head, () => poly(c, [[0.1, -2.4], [1.3, -2.4], [1.1, -2.06], [0.36, -2.04]], p.light, 0, 0));
  curve(c, head, null, 0.08);
  // Testa pesada e olhos acesos
  for (const [x, r] of [[0.68, 0.1], [1.0, 0.085]] as const) {
    oval(c, x, -1.86, r * 1.25, r * 1.1, INK, 0);
    oval(c, x, -1.85, r * 0.8, r * 0.72, glow, 0);
    gleam(c, x - 0.02, -1.875, r * 0.32, r * 0.28, 0, 1);
  }
  if (look) strands(c, [[0.66, -1.62, 0.82, -1.55, 0.98, -1.63]], INK, 0.05);
  else {
    line(c, [[0.5, -2.02], [0.82, -1.93]], INK, 0.085);
    line(c, [[1.14, -2.0], [0.92, -1.93]], INK, 0.085);
    poly(c, [[0.6, -1.68], [1.06, -1.68], [1.0, -1.57], [0.68, -1.57]], INK, 0, 0);
    for (const x of [0.68, 0.82, 0.95]) poly(c, [[x - 0.05, -1.68], [x + 0.05, -1.68], [x, -1.615]], p.light, 0, 0);
  }
  // O que cresce nos ombros e na cabeça
  if (ice) {
    for (const [x, y, h, lean] of [[-0.78, -1.72, 0.62, -0.24], [-0.5, -1.92, 0.76, -0.08], [-0.2, -1.98, 0.5, 0.1], [0.5, -2.2, 0.36, -0.08], [0.78, -2.24, 0.44, 0.06]] as const) {
      curve(c, `M${x - 0.15} ${y + 0.08}L${x + lean} ${y - h} ${x + 0.16} ${y + 0.06}Z`, p.top, 0.06, 0.03);
      line(c, [[x + lean * 0.8, y - h * 0.72], [x - 0.02, y - 0.02]], p.base, 0.045);
    }
  } else {
    const moss = 'M-.96 -1.56C-.94 -2.02 -.36 -2.16 .1 -2.04 .06 -1.9 -.04 -1.92 -.12 -1.8 -.2 -1.94 -.34 -1.86 -.4 -1.7 -.52 -1.82 -.62 -1.72 -.7 -1.54 -.8 -1.64 -.9 -1.6 -.96 -1.56Z';
    curve(c, moss, p.top, 0.06, 0.05);
    tufts(c, [[-0.7, -1.86, -0.05, -0.16, 0.07], [-0.44, -2.02, 0, -0.18, 0.07], [-0.14, -2.06, 0.06, -0.16, 0.07]], p.top, 0.045);
    dots(c, [[-0.62, -1.78, 0.03], [-0.3, -1.94, 0.028]], '#FFE08A');
    curve(c, 'M.42 -2.2C.5 -2.4 .96 -2.42 1.04 -2.2 .94 -2.12 .84 -2.18 .74 -2.1 .64 -2.18 .52 -2.12 .42 -2.2Z', p.top, 0.055, 0.03);
  }
  // Braço da frente, com punho enorme
  const arm = 'M-1.02 -1.6C-1.34 -1.5 -1.52 -1.16 -1.44 -.8L-1.06 -.76C-1.04 -1.02 -.86 -1.2 -.66 -1.26Z';
  curve(c, arm, p.base, 0.08, 0.08);
  if (look) poly(c, [[-1.5, -1.12], [-0.98, -0.98], [-1.04, -0.8], [-1.5, -0.92]], look.color, 0.055);
  const fist = 'M-1.52 -.84C-1.4 -1 -1 -1 -.88 -.8 -.72 -.52 -.8 -.18 -1.06 -.1 -1.36 -.04 -1.62 -.22 -1.64 -.5 -1.64 -.66 -1.6 -.76 -1.52 -.84Z';
  curve(c, fist, p.base, 0.085, 0.1);
  within(c, fist, () => poly(c, [[-1.7, -1.1], [-0.8, -1.1], [-0.94, -0.74], [-1.5, -0.66]], p.light, 0, 0));
  curve(c, fist, null, 0.085);
  crack(c, [[-1.3, -0.36, -1.28, -0.24, -1.32, -0.14], [-1.1, -0.36, -1.08, -0.26, -1.1, -0.14], [-1.5, -0.42, -1.48, -0.32, -1.5, -0.22]], p.dark);
}

function crack(c: C, list: readonly (readonly [number, number, number, number, number, number])[], color: string): void {
  strands(c, list, color, 0.045);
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
