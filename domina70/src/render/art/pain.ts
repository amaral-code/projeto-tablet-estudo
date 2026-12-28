import type { SpeciesId } from '../../config/species';
import { line, oval, poly, type C } from './brush';
import { INK } from './icons';

/**
 * Cara de dor: olho apertado e boca aberta. Cada uma é uma peça pequena, só do rosto, que aparece por um instante por
 * cima do corpo. Ela é o mesmo desenho inteiro recortado nesta caixa: cabelo, chapéu e pelo casam sem emenda.
 */
type Box = [left: number, top: number, right: number, bottom: number];
export const HERO_FACE: Box = [-0.4, -1.36, 0.46, -0.76];
export const SOLDIER_FACE: Box = [-0.27, -0.88, 0.29, -0.58];
export const BEAST_FACE: Record<SpeciesId, Box> = {
  lobo: [0.44, -1.2, 1.04, -0.56],
  escorpiao: [0.2, -0.74, 0.64, -0.2],
  urso: [0.48, -1.28, 1.14, -0.6],
  aranha: [0.12, -0.78, 0.72, -0.4],
  dragao: [0.46, -1.24, 1.1, -0.58],
  tricera: [0.58, -0.96, 1.1, -0.32],
  rex: [0.56, -1.6, 0.96, -1.2],
  colosso: [0.42, -2.12, 1.32, -1.48],
  geleira: [0.42, -2.12, 1.32, -1.48],
  brasa: [0.8, -2.42, 1.98, -1.5],
  kraken: [-0.9, -2.14, 0.98, -0.52],
  verme: [-0.3, -2.44, 0.18, -1.6],
  mamute: [0.5, -1.32, 0.96, -0.96],
  gorila: [0.68, -1.42, 1.22, -0.8],
  naja: [0.36, -1.68, 1.02, -1.04],
};
/** Onde fica a boca aberta de cada bicho: x, y, meia largura e meia altura. O rex e a aranha já mostram a deles. */
const MOUTH: Partial<Record<SpeciesId, readonly [number, number, number, number]>> = {
  lobo: [0.84, -0.7, 0.11, 0.075],
  escorpiao: [0.45, -0.35, 0.085, 0.06],
  urso: [0.92, -0.76, 0.11, 0.075],
  dragao: [0.86, -0.73, 0.13, 0.085],
  tricera: [0.83, -0.46, 0.1, 0.065],
  colosso: [0.87, -1.6, 0.17, 0.085],
  geleira: [0.87, -1.6, 0.17, 0.085],
  brasa: [1.36, -1.78, 0.2, 0.12],
  gorila: [1, -0.95, 0.15, 0.1],
  naja: [0.78, -1.2, 0.13, 0.08],
};

/** Olho apertado, `>` ou `<`: a ponta fica do lado do nariz. `r` é a meia altura. */
export function squint(c: C, x: number, y: number, r: number, side: 1 | -1, color = INK): void {
  line(c, [[x - side * r * 0.95, y - r * 0.85], [x + side * r * 0.75, y], [x - side * r * 0.95, y + r * 0.85]], color, r * 0.58);
}

/** Boca aberta de quem gritou "ai": dentes em cima e língua embaixo. */
export function scream(c: C, x: number, y: number, w: number, h: number): void {
  oval(c, x, y, w, h, '#7A1626', Math.min(0.045, h * 0.62));
  oval(c, x, y + h * 0.42, w * 0.55, h * 0.34, '#FF7F92', 0);
  poly(c, [[x - w * 0.62, y - h * 0.62], [x + w * 0.62, y - h * 0.62], [x + w * 0.5, y - h * 0.2], [x - w * 0.5, y - h * 0.2]], '#FFFFFF', 0, 0);
}

export function beastScream(c: C, id: SpeciesId): void {
  const at = MOUTH[id];
  if (at) scream(c, ...at);
}
