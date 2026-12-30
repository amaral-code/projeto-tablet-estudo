import type { EmpireLook } from '../../config/empires';
import { curve, gleam, line, oval, poly, rod, tone, type C } from './brush';
import { INK } from './icons';
import { strands } from './textures';

/** Desenhos das surpresas da 0.25: navio pirata, Chama da Vida, portal, Tatu de Ouro e o marco de quem caiu. */

const WOOD = '#A8632F';
const DARK = '#6E3B1F';
const SAIL = '#FFF1D6';

export const SHIP_BOX: [number, number, number, number] = [-2.75, -4.5, 3.15, 0.8];

/** De lado, com a proa para a direita. A bandeira fica da cor de quem o tomou. */
export function ship(c: C, look: EmpireLook | null): void {
  const flag = look ? look.color : '#3A2A4C';
  // Sombra na água
  oval(c, 0.1, 0.26, 2.5, 0.36, 'rgba(14,70,110,.35)', 0);
  // Mastros
  rod(c, [[-0.95, -0.9], [-0.95, -3.5]], WOOD, 0.13);
  rod(c, [[0.75, -0.9], [0.75, -4.1]], WOOD, 0.15);
  rod(c, [[1.9, -0.95], [2.95, -1.65]], WOOD, 0.11);
  // Cordas
  for (const [x, y, u, v] of [[0.75, -3.9, 2.8, -1.6], [0.75, -3.9, -0.95, -3.3], [-0.95, -3.3, -2.2, -1.4]] as const) line(c, [[x, y], [u, v]], DARK, 0.035);
  // Velas cheias de vento, com listras
  const sails = ['M-1.62 -3.12C-1.1 -3.24 -.6 -3.22 -.2 -3.08 .12 -2.5 .1 -1.9 -.16 -1.42 -.6 -1.6 -1.2 -1.6 -1.66 -1.42 -1.4 -2 -1.4 -2.6 -1.62 -3.12Z', 'M-.02 -3.66C.6 -3.82 1.2 -3.8 1.62 -3.62 2.06 -2.9 2.04 -2.1 1.7 -1.44 1.2 -1.66 .5 -1.66 -.08 -1.44 .24 -2.2 .24 -3 -.02 -3.66Z'];
  for (const d of sails) {
    curve(c, d, SAIL, 0.08, 0.1);
    c.save();
    c.clip(new Path2D(d));
    for (const y of [-3.2, -2.55, -1.9]) poly(c, [[-1.8, y - 0.06], [2.3, y - 0.06], [2.3, y + 0.24], [-1.8, y + 0.24]], flag, 0, 0);
    c.restore();
    curve(c, d, null, 0.08);
  }
  // Emblema: gancho e estrela, na vela grande
  oval(c, 0.92, -2.62, 0.42, 0.42, SAIL, 0.06);
  curve(c, 'M.92 -2.92L1 -2.72 1.2 -2.7 1.05 -2.56 1.1 -2.36 .92 -2.47 .74 -2.36 .79 -2.56 .64 -2.7 .84 -2.72Z', '#FFC21A', 0.045, 0.02);
  // Bandeira
  curve(c, 'M.75 -4.12C.4 -4.28 .1 -4.02 -.22 -4.18L-.14 -3.9 -.24 -3.66C.08 -3.56 .4 -3.8 .75 -3.68Z', flag, 0.07, 0.04);
  // Casco
  const hull = 'M-2.5 -1.5L-1.62 -1.4 -1.5 -1.02 1.55 -.98 2.2 -1.3 2.42 -1.02C2.2 -.3 1.86 .1 1.42 .24L-1.7 .24C-2.2 0 -2.5 -.7 -2.5 -1.5Z';
  curve(c, hull, WOOD, 0.09, 0.12);
  c.save();
  c.clip(new Path2D(hull));
  strands(c, [[-2.6, -0.72, 0, -0.62, 2.4, -0.74], [-2.4, -0.36, 0, -0.28, 2.2, -0.38], [-2.2, -0.02, 0, 0.04, 2, -0.04]], DARK, 0.045);
  poly(c, [[-2.6, 0.08], [2.4, 0.08], [2.4, 0.4], [-2.6, 0.4]], tone(DARK, -0.1), 0, 0);
  c.restore();
  curve(c, 'M-2.56 -1.56L-1.6 -1.46 -1.48 -1.12 1.55 -1.08 2.24 -1.4 2.3 -1.22 1.6 -.9 -1.6 -.94 -1.74 -1.28 -2.56 -1.36Z', '#FFC21A', 0.06, 0.03);
  // Janela da popa e canhões
  oval(c, -2.06, -1.06, 0.17, 0.15, '#FFE27A', 0.06);
  for (const x of [-1.05, -0.2, 0.65]) {
    curve(c, `M${x - 0.17} -.7L${x + 0.17} -.7 ${x + 0.17} -.38 ${x - 0.17} -.38Z`, '#4A2334', 0.055, 0);
    rod(c, [[x, -0.52], [x + 0.26, -0.48]], '#7C86A3', 0.17, 0.06);
    oval(c, x + 0.29, -0.48, 0.05, 0.075, INK, 0);
  }
  // Tesouro no convés
  curve(c, 'M-.42 -1.04C-.4 -1.3 -.24 -1.4 0 -1.4 .24 -1.4 .4 -1.3 .42 -1.04Z', '#FFC21A', 0.06, 0.04);
  gleam(c, -0.12, -1.27, 0.07, 0.035);
  // Espuma na linha da água
  line(c, [[-2.3, 0.22], [-1.5, 0.32], [-0.6, 0.26], [0.4, 0.33], [1.3, 0.25], [2, 0.12]], 'rgba(255,255,255,.95)', 0.09);
  line(c, [[-2, 0.42], [-0.8, 0.46], [0.6, 0.45], [1.6, 0.36]], 'rgba(170,232,240,.75)', 0.05);
}

/** Chama da Vida, num braseiro de pedra. Dois quadros. */
export function flame(c: C, k: number): void {
  oval(c, 0, 0.04, 0.62, 0.2, 'rgba(42,22,54,.25)', 0);
  curve(c, 'M-.5 -.42L.5 -.42 .34 -.06 .2 .06 -.2 .06 -.34 -.06Z', '#97A1BD', 0.075, 0.06);
  curve(c, 'M-.6 -.56L.6 -.56 .54 -.36 -.54 -.36Z', '#D5DBEA', 0.07, 0.04);
  const s = k ? 1 : -1;
  c.save();
  c.translate(0, -0.52);
  c.scale(s, k ? 1.06 : 1);
  curve(c, 'M-.46 -.02C-.62 -.5 -.3 -.72 -.24 -1.1 -.02 -.96 .06 -.78 .06 -.6 .2 -.76 .22 -.96 .16 -1.32 .56 -.98 .66 -.4 .42 -.02 .2 .1 -.24 .1 -.46 -.02Z', '#36C7E8', 0.075, 0.07);
  curve(c, 'M-.26 -.03C-.34 -.32 -.14 -.46 -.06 -.68 .12 -.52 .1 -.42 .12 -.34 .2 -.42 .22 -.5 .2 -.62 .38 -.4 .38 -.16 .24 -.03 .1 .03 -.14 .03 -.26 -.03Z', '#C9F7FF', 0, 0);
  c.restore();
  // Coração no meio: esta chama devolve a vida
  curve(c, 'M0 -.56C-.28 -.74 -.2 -.96 -.02 -.86L0 -.83 .02 -.86C.2 -.96 .28 -.74 0 -.56Z', '#FF5D8F', 0.05, 0.02);
}

/** Base de pedra do portal, vista de cima. O redemoinho por cima é desenhado na hora. */
export function portal(c: C, color: string): void {
  oval(c, 0, 0.1, 1.2, 0.86, 'rgba(42,22,54,.22)', 0);
  oval(c, 0, 0, 1.12, 0.8, '#8A93AF', 0.08);
  oval(c, 0, -0.04, 0.84, 0.57, '#2A1B4A', 0.06);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    oval(c, Math.cos(a) * 0.98, Math.sin(a) * 0.69 - 0.02, 0.13, 0.1, i % 2 ? color : '#D5DBEA', 0.045);
  }
}

export const TATU_BOX: [number, number, number, number] = [-0.95, -1.05, 0.95, 0.16];
/** Tatu de Ouro correndo para a direita (0 e 1) ou enrolado de cansaço (2). */
export function tatu(c: C, k: number): void {
  const gold = '#FFC21A';
  const deep = '#E08A1E';
  oval(c, 0, 0.03, 0.66, 0.13, 'rgba(42,22,54,.22)', 0);
  const s = k === 0 ? 0.1 : -0.1;
  for (const [x, d] of [[-0.42, s], [0.3, -s], [-0.2, -s], [0.5, s]] as const) rod(c, [[x, -0.22], [x + d, -0.03]], deep, 0.13, 0.06);
  // Rabo e focinho
  rod(c, [[-0.62, -0.28], [-0.82, -0.2], [-0.9, -0.34]], deep, 0.08, 0.055);
  curve(c, 'M.48 -.62C.76 -.66 .92 -.4 .9 -.24 .8 -.14 .56 -.14 .44 -.24Z', '#FFE0A8', 0.065, 0.04);
  oval(c, 0.9, -0.27, 0.05, 0.045, INK, 0);
  curve(c, 'M.46 -.6L.44 -.88 .62 -.66Z', '#FFE0A8', 0.055, 0.02);
  // Casca em gomos
  const shell = 'M-.72 -.2C-.8 -.74 -.36 -.98 0 -.96 .38 -.94 .6 -.66 .58 -.2 .2 -.12 -.4 -.12 -.72 -.2Z';
  curve(c, shell, gold, 0.08, 0.09);
  c.save();
  c.clip(new Path2D(shell));
  for (const x of [-0.42, -0.14, 0.14, 0.4]) curve(c, `M${x} -1C${x - 0.14} -.7 ${x - 0.14} -.4 ${x - 0.02} -.1`, null, 0.045);
  gleam(c, -0.3, -0.74, 0.16, 0.06, -0.4, 0.85);
  c.restore();
  if (k === 2) {
    // Olho fechado e gota de suor
    line(c, [[0.62, -0.42], [0.74, -0.4]], INK, 0.05);
    oval(c, 0.8, -0.76, 0.06, 0.09, '#7FD8F2', 0.035);
  } else {
    oval(c, 0.68, -0.44, 0.075, 0.09, '#FFFFFF', 0.04);
    oval(c, 0.7, -0.43, 0.035, 0.05, INK, 0);
  }
}

/** Onde o parceiro caiu: um escudo fincado no chão com um coração. */
export function mark(c: C, look: EmpireLook): void {
  oval(c, 0, 0.03, 0.5, 0.15, 'rgba(42,22,54,.25)', 0);
  curve(c, 'M-.44 -.98C-.2 -1.02 .2 -1.02 .44 -.98 .48 -.5 .3 -.14 0 .04 -.3 -.14 -.48 -.5 -.44 -.98Z', look.color, 0.08, 0.08);
  curve(c, 'M0 -.28C-.4 -.54 -.3 -.86 -.03 -.72L0 -.68 .03 -.72C.3 -.86 .4 -.54 0 -.28Z', '#FFF6E0', 0.05, 0.02);
}

export const WINGS_BOX: [number, number, number, number] = [-2.4, -1.6, 2.4, 0.42];
/** As duas asas abertas do dragão, vistas de frente. */
export function wings(c: C, skin: string, bone: string): void {
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    curve(c, 'M.12 .1C.4 -.55 .95 -1.12 1.7 -1.2 1.98 -.95 2.2 -.5 2.28 .02 2 -.14 1.78 -.12 1.62 .06 1.5 -.12 1.24 -.08 1.12 .16 .96 .02 .72 .06 .62 .3 .44 .2 .24 .2 .12 .1Z', skin, 0.09, 0.09);
    for (const [x, y] of [[1.62, 0.02], [1.12, 0.1], [0.64, 0.22]] as const) line(c, [[1.66, -1.12], [x, y]], bone, 0.06);
    rod(c, [[0.12, 0.05], [0.72, -0.72], [1.68, -1.16]], bone, 0.13, 0.07);
    curve(c, 'M1.62 -1.2L1.76 -1.48 1.84 -1.12Z', '#FFF3D6', 0.055, 0.02);
    c.restore();
  }
}
/** Luz redonda e macia, para somar por cima do chão à noite. */
export function lamp(c: C): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(255,214,140,.95)');
  g.addColorStop(0.35, 'rgba(255,190,110,.5)');
  g.addColorStop(1, 'rgba(255,170,90,0)');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
}
