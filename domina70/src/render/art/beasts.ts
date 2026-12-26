import type { EmpireLook } from '../../config/empires';
import type { SpeciesId } from '../../config/species';
import { curve, gleam, line, oval, poly, rod, type C } from './brush';
import { INK } from './icons';

/** Os animais, sempre de lado e olhando para a direita. Domado, ganha coleira ou faixa na cor do império. */
export function beast(c: C, id: SpeciesId, look: EmpireLook | null): void {
  if (id === 'lobo') wolf(c, look);
  else if (id === 'escorpiao') scorpion(c, look);
  else if (id === 'urso') bear(c, look);
  else if (id === 'aranha') spider(c, look);
  else dragon(c, look);
}
const GOLD = '#FFC21A';

function eye(c: C, x: number, y: number, r: number, look: EmpireLook | null): void {
  oval(c, x, y, r, r * 1.35, INK, 0);
  gleam(c, x - r * 0.3, y - r * 0.5, r * 0.36, r * 0.42, 0, 1);
  // Selvagem franze a testa.
  if (!look) line(c, [[x - r * 1.8, y - r * 2.4], [x + r * 1.3, y - r * 1.4]], INK, r * 0.75);
}
function collar(c: C, look: EmpireLook | null, x: number, y: number): void {
  if (!look) return;
  poly(c, [[x - 0.12, y - 0.24], [x + 0.03, y - 0.3], [x + 0.18, y + 0.04], [x + 0.03, y + 0.12]], look.color, 0.055);
  oval(c, x + 0.13, y + 0.13, 0.08, 0.08, GOLD, 0.045);
}

function wolf(c: C, look: EmpireLook | null): void {
  const fur = look ? '#B9C0DA' : '#A0764F';
  const dark = look ? '#868DB0' : '#6E4830';
  const pale = look ? '#FFFFFF' : '#EBD2B0';
  curve(c, 'M-.42 -.5C-.82 -.5 -1 -.84 -.92 -1.08 -.76 -.96 -.54 -.92 -.38 -.7Z', fur);
  curve(c, 'M-.92 -1.08C-1 -.9 -.9 -.74 -.76 -.64 -.76 -.8 -.8 -.96 -.92 -1.08Z', pale, 0.045);
  poly(c, [[-0.36, -0.34], [-0.2, -0.34], [-0.17, 0], [-0.37, 0]], dark, 0.06);
  poly(c, [[0.2, -0.34], [0.36, -0.34], [0.39, 0], [0.19, 0]], dark, 0.06);
  curve(c, 'M-.52 -.42C-.58 -.78 -.3 -.84 0 -.8 .24 -.88 .52 -.76 .48 -.42 .42 -.18 -.44 -.18 -.52 -.42Z', fur, 0.07, 0.08);
  curve(c, 'M-.3 -.28C-.1 -.2 .2 -.2 .36 -.3 .3 -.4 -.2 -.38 -.3 -.28Z', pale, 0);
  poly(c, [[-0.54, -0.4], [-0.35, -0.4], [-0.32, 0.01], [-0.54, 0.01]], fur, 0.06);
  poly(c, [[0.03, -0.36], [0.21, -0.36], [0.22, 0.01], [0.01, 0.01]], fur, 0.06);
  poly(c, [[0.2, -1.04], [0.24, -1.46], [0.46, -1.14]], dark, 0.06);
  curve(c, 'M.12 -.86C.1 -1.16 .32 -1.24 .54 -1.2 .76 -1.16 .82 -1.02 1 -.94 1.06 -.78 .92 -.66 .72 -.64 .52 -.54 .16 -.56 .12 -.86Z', fur, 0.07, 0.07);
  curve(c, 'M.58 -.86C.72 -.94 .88 -.96 1 -.92 1.03 -.78 .92 -.67 .72 -.65 .6 -.61 .48 -.6 .42 -.65 .5 -.74 .52 -.82 .58 -.86Z', pale, 0);
  curve(c, 'M.7 -.74C.8 -.7 .9 -.72 .97 -.78', null, 0.035);
  poly(c, [[0.36, -1.12], [0.48, -1.5], [0.63, -1.14]], fur, 0.06);
  oval(c, 1, -0.91, 0.07, 0.06, INK, 0);
  eye(c, 0.61, -0.99, 0.055, look);
  collar(c, look, 0.22, -0.72);
}

function scorpion(c: C, look: EmpireLook | null): void {
  const shell = look ? '#D9A23B' : '#C2602C';
  const dark = look ? '#9C6A1C' : '#7E351B';
  const pale = look ? '#FFE08A' : '#F0A060';
  // Pernas
  for (const [x, k] of [[-0.34, -0.22], [-0.12, -0.06], [0.1, 0.08], [0.3, 0.24]] as const) rod(c, [[x, -0.3], [x + k * 0.7, -0.44], [x + k * 1.3, 0]], dark, 0.075, 0.055);
  // Cauda que sobe e volta por cima
  const tail = [[-0.52, -0.44, 0.19], [-0.78, -0.66, 0.175], [-0.86, -0.94, 0.16], [-0.72, -1.2, 0.15], [-0.46, -1.34, 0.14]] as const;
  for (const [x, y, r] of tail) oval(c, x, y, r, r, shell, 0.06);
  curve(c, 'M-.44 -1.46C-.2 -1.5 -.02 -1.36 .04 -1.1 -.1 -1.2 -.24 -1.18 -.38 -1.22Z', dark, 0.06);
  // Corpo em placas
  curve(c, 'M-.6 -.38C-.62 -.66 -.3 -.72 0 -.72 .34 -.74 .6 -.62 .58 -.36 .52 -.14 -.52 -.12 -.6 -.38Z', shell, 0.07, 0.08);
  for (const x of [-0.34, -0.12, 0.1]) curve(c, `M${x} -.68C${x + 0.08} -.54 ${x + 0.08} -.34 ${x} -.2`, null, 0.04);
  // Garras
  for (const [dy, near] of [[-0.16, false], [0.02, true]] as const) {
    rod(c, [[0.46, -0.42 + dy], [0.7, -0.6 + dy], [0.84, -0.5 + dy]], dark, 0.09, 0.055);
    curve(c, `M.74 ${-0.5 + dy}C.7 ${-0.78 + dy} .98 ${-0.86 + dy} 1.16 ${-0.68 + dy} 1.06 ${-0.66 + dy} 1 ${-0.6 + dy} .98 ${-0.54 + dy} 1.06 ${-0.52 + dy} 1.12 ${-0.48 + dy} 1.14 ${-0.4 + dy} .96 ${-0.3 + dy} .78 ${-0.34 + dy} .74 ${-0.5 + dy}Z`, near ? shell : dark, 0.06);
  }
  gleam(c, -0.12, -0.62, 0.18, 0.035, 0.05, 0.55);
  oval(c, 0.44, -0.4, 0.08, 0.05, pale, 0);
  eye(c, 0.34, -0.58, 0.055, look);
  eye(c, 0.5, -0.55, 0.05, look);
  if (look) {
    poly(c, [[-0.3, -0.76], [-0.08, -0.8], [-0.02, -0.14], [-0.26, -0.13]], look.color, 0.055);
    oval(c, -0.17, -0.48, 0.085, 0.085, GOLD, 0.045);
  }
}

function bear(c: C, look: EmpireLook | null): void {
  const fur = look ? '#FFFFFF' : '#EAF1F8';
  const dark = '#B9C9DC';
  oval(c, -0.74, -0.6, 0.12, 0.12, fur, 0.06);
  poly(c, [[-0.42, -0.36], [-0.18, -0.36], [-0.16, 0], [-0.44, 0]], dark, 0.06);
  poly(c, [[0.24, -0.36], [0.46, -0.36], [0.48, 0], [0.22, 0]], dark, 0.06);
  curve(c, 'M-.76 -.5C-.82 -1 -.4 -1.12 0 -1.06 .36 -1.14 .66 -.9 .62 -.5 .54 -.14 -.68 -.12 -.76 -.5Z', fur, 0.075, 0.1);
  poly(c, [[-0.7, -0.44], [-0.42, -0.44], [-0.38, 0.02], [-0.7, 0.02]], fur, 0.06);
  poly(c, [[0, -0.4], [0.26, -0.4], [0.28, 0.02], [0, 0.02]], fur, 0.06);
  for (const x of [-0.62, -0.52, 0.08, 0.18]) line(c, [[x, -0.02], [x, 0.01]], INK, 0.03);
  oval(c, 0.32, -1.32, 0.12, 0.12, fur, 0.06);
  oval(c, 0.32, -1.31, 0.05, 0.05, '#F0B7B0', 0);
  curve(c, 'M.16 -.94C.12 -1.28 .4 -1.4 .64 -1.34 .88 -1.28 .92 -1.12 1.08 -1.02 1.14 -.82 .98 -.7 .76 -.68 .54 -.56 .2 -.62 .16 -.94Z', fur, 0.07, 0.07);
  oval(c, 0.6, -1.4, 0.12, 0.12, fur, 0.06);
  oval(c, 0.6, -1.39, 0.05, 0.05, '#F0B7B0', 0);
  curve(c, 'M.72 -.98C.86 -1.06 1 -1.06 1.09 -1 1.12 -.82 .98 -.71 .78 -.7 .68 -.78 .66 -.9 .72 -.98Z', '#FFFFFF', 0);
  oval(c, 1.05, -1, 0.085, 0.065, INK, 0);
  curve(c, 'M.8 -.8C.9 -.76 1 -.78 1.05 -.86', null, 0.035);
  eye(c, 0.66, -1.1, 0.055, look);
  collar(c, look, 0.26, -0.78);
}

function spider(c: C, look: EmpireLook | null): void {
  const body = look ? '#7A55C8' : '#4A3A5E';
  const dark = look ? '#4A2F8C' : '#2F2340';
  const spot = look ? '#FFD95A' : '#E8362F';
  // Oito pernas: quatro atrás, quatro na frente
  for (const [x, dx, h] of [[-0.12, -0.72, 0.98], [0.02, -0.36, 1.06], [0.16, 0.34, 1.06], [0.28, 0.66, 0.96]] as const)
    rod(c, [[x, -0.46], [x + dx * 0.55, -h], [x + dx * 1.15, -0.1]], dark, 0.06, 0.055);
  oval(c, -0.36, -0.62, 0.5, 0.42, body, 0.07);
  poly(c, [[-0.5, -0.86], [-0.28, -0.86], [-0.36, -0.66], [-0.24, -0.46], [-0.5, -0.46], [-0.4, -0.66]], spot, 0.045);
  for (const [x, dx, h] of [[-0.06, -0.62, 0.72], [0.06, -0.2, 0.8], [0.22, 0.3, 0.8], [0.32, 0.62, 0.7]] as const)
    rod(c, [[x, -0.36], [x + dx * 0.6, -h], [x + dx * 1.2, 0]], body, 0.075, 0.06);
  oval(c, 0.32, -0.54, 0.32, 0.28, body, 0.07);
  // Olhos: dois grandes e dois pequenos
  for (const [x, y, r] of [[0.34, -0.6, 0.095], [0.54, -0.58, 0.085]] as const) {
    oval(c, x, y, r, r * 1.1, '#FFFFFF', 0.035);
    oval(c, x + 0.02, y + 0.01, r * 0.5, r * 0.65, INK, 0);
  }
  oval(c, 0.26, -0.76, 0.035, 0.035, spot, 0);
  oval(c, 0.44, -0.78, 0.035, 0.035, spot, 0);
  for (const x of [0.44, 0.54]) poly(c, [[x - 0.045, -0.36], [x + 0.045, -0.36], [x, -0.22]], '#FFFFFF', 0.035);
  gleam(c, -0.54, -0.86, 0.12, 0.06, -0.5, 0.45);
  if (look) {
    curve(c, 'M-.02 -.86C.1 -.74 .12 -.44 .02 -.26L.14 -.24C.26 -.44 .24 -.76 .12 -.88Z', look.color, 0.05);
    oval(c, 0.16, -0.28, 0.075, 0.075, GOLD, 0.045);
  }
}

function dragon(c: C, look: EmpireLook | null): void {
  const scale = look ? '#E8543F' : '#8A2F3E';
  const dark = look ? '#A82F2A' : '#571B2C';
  const belly = look ? '#FFD98A' : '#E8A65A';
  // Cauda com chama
  curve(c, 'M-.4 -.52C-.7 -.5 -.94 -.66 -.98 -1 -.84 -.86 -.62 -.86 -.34 -.8Z', scale);
  curve(c, 'M-.98 -.94C-1.16 -1.1 -1.06 -1.32 -.94 -1.46 -.92 -1.3 -.78 -1.24 -.8 -1.06 -.82 -.92 -.9 -.9 -.98 -.94Z', '#FF9A2B', 0.055);
  oval(c, -0.93, -1.06, 0.05, 0.08, '#FFE36A', 0);
  // Asa de trás
  curve(c, 'M-.06 -.8C-.2 -1.2 -.5 -1.4 -.66 -1.42 -.56 -1.24 -.6 -1.12 -.7 -1.02 -.54 -1.02 -.48 -.94 -.46 -.82Z', dark, 0.06);
  poly(c, [[-0.34, -0.34], [-0.16, -0.34], [-0.12, 0], [-0.36, 0]], dark, 0.06);
  poly(c, [[0.2, -0.34], [0.36, -0.34], [0.42, 0], [0.19, 0]], dark, 0.06);
  curve(c, 'M-.54 -.46C-.6 -.86 -.26 -.94 .04 -.88 .34 -.94 .54 -.76 .5 -.44 .42 -.16 -.46 -.16 -.54 -.46Z', scale, 0.07, 0.08);
  curve(c, 'M-.26 -.26C-.08 -.18 .24 -.18 .42 -.32 .4 -.46 .2 -.42 .08 -.4 -.1 -.4 -.22 -.36 -.26 -.26Z', belly, 0);
  poly(c, [[-0.54, -0.42], [-0.32, -0.42], [-0.28, 0.01], [-0.54, 0.01]], scale, 0.06);
  poly(c, [[0.02, -0.38], [0.22, -0.38], [0.24, 0.01], [0, 0.01]], scale, 0.06);
  // Asa da frente
  curve(c, 'M.06 -.78C0 -1.18 -.22 -1.5 -.42 -1.56 -.36 -1.36 -.38 -1.22 -.52 -1.1 -.34 -1.12 -.24 -1.04 -.2 -.92 -.12 -.96 -.04 -.9 .06 -.78Z', '#FF9A5A', 0.06);
  line(c, [[-0.4, -1.5], [0, -0.86]], dark, 0.045);
  // Cabeça, chifres e focinho
  poly(c, [[0.28, -1.18], [0.12, -1.52], [0.44, -1.3]], '#FFF3D6', 0.055);
  curve(c, 'M.16 -.9C.14 -1.22 .36 -1.32 .58 -1.26 .8 -1.22 .84 -1.08 1.02 -1.02 1.1 -.84 .96 -.7 .74 -.68 .52 -.58 .2 -.6 .16 -.9Z', scale, 0.07, 0.07);
  poly(c, [[0.46, -1.24], [0.42, -1.58], [0.64, -1.26]], '#FFF3D6', 0.055);
  curve(c, 'M.62 -.78C.76 -.7 .92 -.72 1.04 -.84', null, 0.04);
  poly(c, [[0.84, -0.76], [0.92, -0.78], [0.89, -0.66]], '#FFFFFF', 0.03);
  oval(c, 0.98, -0.98, 0.035, 0.03, INK, 0);
  eye(c, 0.62, -1.05, 0.06, look);
  if (!look) for (const x of [-0.3, -0.1]) poly(c, [[x, -0.88], [x + 0.08, -1.04], [x + 0.16, -0.88]], '#E8A65A', 0.04);
  collar(c, look, 0.24, -0.76);
}
