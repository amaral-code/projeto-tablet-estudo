import type { EmpireLook } from '../../config/empires';
import { BONE, collar, eye, tag } from './beasts';
import { curve, gleam, line, oval, poly, tone, type C } from './brush';
import { INK } from './icons';
import { dots, fur, scales, strands, tufts, within } from './textures';

/** As feras: uma por região dura. Mais fortes que o bicho comum e menores que o gigante. */

/** Mamute: franja de pelo até o chão, presas em arco e a tromba enrolada. */
export function mammoth(c: C, look: EmpireLook | null): void {
  const hair = look ? '#C98A5A' : '#8A5434';
  const dark = look ? '#8E5636' : '#56301F';
  const skin = look ? '#E3B08C' : '#A9775A';
  // Rabinho com tufo
  strands(c, [[-0.94, -0.98, -1.16, -0.9, -1.12, -0.58]], INK, 0.13);
  strands(c, [[-0.94, -0.98, -1.16, -0.9, -1.12, -0.58]], dark, 0.065);
  tufts(c, [[-1.12, -0.6, -0.02, 0.2, 0.07]], dark, 0.045);
  // Patas de trás, de coluna
  for (const x of [-0.56, 0.24]) curve(c, `M${x} -.5L${x + 0.32} -.5 ${x + 0.34} .02 ${x - 0.02} .02Z`, dark, 0.065, 0.05);
  const body = 'M-1 -.62C-1.08 -1.14 -.7 -1.34 -.3 -1.28 -.06 -1.5 .34 -1.5 .5 -1.22 .66 -.9 .56 -.5 .36 -.34 .02 -.22 -.7 -.22 -.88 -.34 -.96 -.42 -.99 -.52 -1 -.62Z';
  // Patas da frente com unhas
  for (const x of [-0.84, -0.06]) {
    curve(c, `M${x} -.5L${x + 0.35} -.5 ${x + 0.38} .03 ${x - 0.03} .03Z`, hair, 0.065, 0.06);
    for (const k of [0.07, 0.18, 0.29]) curve(c, `M${x + k - 0.05} .03C${x + k - 0.05} -.09 ${x + k + 0.05} -.09 ${x + k + 0.05} .03Z`, BONE, 0.028, 0);
  }
  curve(c, body, hair, 0.08, 0.11);
  within(c, body, () => curve(c, 'M-1.1 -1.4L.6 -1.6 .5 -1.2C.3 -1.24 .2 -1.08 .04 -1.12 -.1 -1.02 -.24 -1.1 -.4 -1 -.56 -1.08 -.7 -.94 -.86 -.98 -.94 -.9 -1 -.84 -1.1 -.82Z', dark, 0));
  fur(c, body, hair, { gap: 0.2, size: 0.13 });
  // Saia de pelo comprido, em mechas desiguais
  const skirt = 'M-1 -.62C-1.02 -.44 -.98 -.28 -.94 -.12 -.88 -.16 -.84 -.2 -.8 -.26 -.76 -.18 -.72 -.12 -.66 -.06 -.62 -.12 -.58 -.18 -.56 -.24 -.5 -.18 -.44 -.12 -.38 -.09 -.34 -.14 -.3 -.2 -.28 -.25 -.22 -.17 -.16 -.1 -.1 -.06 -.06 -.12 -.02 -.18 0 -.24 .06 -.18 .12 -.12 .2 -.1 .24 -.18 .3 -.3 .44 -.44 .2 -.6 -.6 -.7 -1 -.62Z';
  curve(c, skirt, hair, 0.07, 0.06);
  curve(c, 'M-.96 -.9C-.6 -.9 .1 -.9 .42 -.7L.44 -.4C.1 -.46 -.6 -.5 -.95 -.5Z', hair, 0);
  fur(c, skirt, hair, { gap: 0.2, size: 0.15, lean: 0.4, edge: 0 });
  strands(c, [[-0.84, -0.5, -0.88, -0.36, -0.88, -0.24], [-0.5, -0.46, -0.52, -0.34, -0.49, -0.2], [-0.14, -0.44, -0.16, -0.32, -0.12, -0.18]], tone(hair, 0.36), 0.035);
  collar(c, look, 0.08, -1.36, 0.0, -0.82, 0.4, -0.4, 0.15);
  // Orelha pequena, cabeça com topete e testa alta
  const head = 'M.2 -.9C.12 -1.36 .3 -1.68 .6 -1.68 .9 -1.68 1.04 -1.4 1.02 -1.1 1 -.84 .84 -.66 .64 -.62 .4 -.58 .24 -.68 .2 -.9Z';
  curve(c, head, hair, 0.08, 0.09);
  within(c, head, () => curve(c, 'M.76 -1.44C.96 -1.3 1.1 -1 1.04 -.7L.6 -.5C.7 -.8 .8 -1.1 .76 -1.44Z', skin, 0));
  fur(c, 'M.2 -.9C.12 -1.36 .3 -1.68 .6 -1.68L.66 -1.3 .5 -.62C.36 -.6 .24 -.7 .2 -.9Z', hair, { gap: 0.17, size: 0.1, edge: 0 });
  // Tromba: desce, enrola e tem anéis
  const trunk = 'M.76 -1.02C.98 -1.06 1.1 -.9 1.1 -.68 1.1 -.46 1.02 -.34 1.08 -.24 1.14 -.18 1.2 -.24 1.18 -.34 1.28 -.36 1.34 -.26 1.28 -.14 1.2 -.02 .98 -.02 .9 -.18 .82 -.36 .88 -.5 .84 -.62 .8 -.72 .72 -.86 .76 -1.02Z';
  curve(c, trunk, skin, 0.07, 0.055);
  within(c, trunk, () => strands(c, [[0.8, -0.8, 0.96, -0.72, 1.14, -0.82], [0.82, -0.66, 0.98, -0.58, 1.14, -0.66], [0.84, -0.5, 0.96, -0.44, 1.1, -0.5], [0.84, -0.34, 0.96, -0.3, 1.08, -0.34]], tone(skin, -0.32), 0.035));
  // Orelha
  curve(c, 'M.34 -1.3C.14 -1.28 .06 -1.04 .16 -.84 .3 -.84 .44 -.98 .46 -1.18Z', dark, 0.06, 0.04);
  curve(c, 'M.32 -1.2C.22 -1.16 .18 -1.02 .22 -.92 .3 -.94 .36 -1.04 .37 -1.14Z', skin, 0);
  // Presas: a de trás escura, a da frente em arco grande
  curve(c, 'M.84 -.78C1.02 -.56 1.24 -.56 1.32 -.94 1.3 -.7 1.24 -.4 1.02 -.44 .86 -.48 .76 -.62 .74 -.72Z', '#E0CFA6', 0.05, 0.03);
  curve(c, 'M.62 -.84C.72 -.4 1.12 -.24 1.3 -.66 1.36 -.36 1.14 -.06 .86 -.16 .62 -.24 .48 -.5 .46 -.74Z', BONE, 0.06, 0.05);
  strands(c, [[0.56, -0.66, 0.62, -0.68, 0.68, -0.72], [0.62, -0.52, 0.68, -0.54, 0.73, -0.6]], tone(BONE, -0.3), 0.028);
  // Topete despenteado
  curve(c, 'M.28 -1.46C.22 -1.56 .2 -1.62 .18 -1.7 .28 -1.66 .32 -1.68 .36 -1.7 .36 -1.78 .4 -1.8 .42 -1.84 .5 -1.76 .56 -1.78 .62 -1.76 .7 -1.82 .76 -1.8 .84 -1.8 .84 -1.7 .9 -1.66 .98 -1.6 .94 -1.52 .96 -1.46 .98 -1.36 .86 -1.4 .8 -1.44 .76 -1.5 .74 -1.4 .7 -1.36 .64 -1.32 .6 -1.42 .54 -1.46 .48 -1.48 .42 -1.42 .34 -1.42 .28 -1.46Z', dark, 0.06, 0.05);
  eye(c, 0.74, -1.18, 0.058, look);
  tag(c, look, 0.3, -0.36);
}

/** Gorila das costas prateadas, apoiado nos punhos. */
export function gorilla(c: C, look: EmpireLook | null): void {
  const hair = look ? '#5C6FB0' : '#3B3E58';
  const dark = look ? '#38467F' : '#23243A';
  const silver = look ? '#D9E4FF' : '#B4B9CC';
  const skin = look ? '#B08A8F' : '#7A6470';
  // Braço de trás, no chão
  curve(c, 'M.42 -1C.7 -.98 .8 -.7 .78 -.42L.84 -.06C.74 .06 .5 .06 .44 -.04L.42 -.5Z', dark, 0.07, 0.05);
  // Pernas curtas
  curve(c, 'M-.36 -.44L-.02 -.44 .02 0 -.36 .02Z', dark, 0.06, 0.04);
  const thigh = 'M-.86 -.62C-.6 -.8 -.36 -.6 -.38 -.34L-.4 -.12 -.24 -.06 -.24 .03 -.82 .03C-.86 -.14 -.96 -.4 -.86 -.62Z';
  const body = 'M-.82 -.5C-.92 -.92 -.6 -1.18 -.24 -1.28 .16 -1.46 .56 -1.36 .62 -.98 .64 -.7 .4 -.5 .06 -.38 -.3 -.28 -.72 -.28 -.82 -.5Z';
  curve(c, body, hair, 0.08, 0.11);
  within(c, body, () => curve(c, 'M-1 -.4L-1 -1.3 .1 -1.5 .02 -1.2C-.1 -1.1 -.14 -1.16 -.22 -1.04 -.3 -.94 -.38 -1.02 -.46 -.88 -.54 -.78 -.6 -.86 -.66 -.7 -.72 -.6 -.76 -.66 -.8 -.5Z', silver, 0));
  fur(c, body, hair, { gap: 0.18, size: 0.11, strong: 0.8 });
  curve(c, thigh, hair, 0.07, 0.07);
  fur(c, thigh, hair, { gap: 0.17, size: 0.09 });
  for (const x of [-0.52, -0.4, -0.29]) oval(c, x, 0.0, 0.06, 0.045, skin, 0.03);
  collar(c, look, 0.24, -1.42, 0.2, -1.0, 0.62, -0.92, 0.15);
  // Cabeça: crista alta, testa pesada, focinho
  const skull = 'M.36 -1.02C.26 -1.34 .4 -1.72 .7 -1.72 .96 -1.72 1.1 -1.48 1.1 -1.24 1.14 -1 1 -.84 .8 -.82 .58 -.8 .42 -.86 .36 -1.02Z';
  curve(c, skull, hair, 0.075, 0.08);
  fur(c, 'M.36 -1.02C.26 -1.34 .4 -1.72 .7 -1.72L.68 -1.4 .6 -.84C.48 -.86 .4 -.92 .36 -1.02Z', hair, { gap: 0.16, size: 0.085, edge: 0 });
  curve(c, 'M.66 -1.36C.76 -1.46 1 -1.46 1.1 -1.32 1.14 -1.2 1.22 -1.12 1.2 -.98 1.16 -.82 .94 -.78 .78 -.84 .66 -.9 .7 -1.02 .66 -1.12 .62 -1.2 .62 -1.3 .66 -1.36Z', skin, 0.055, 0.05);
  oval(c, 0.44, -1.18, 0.1, 0.12, skin, 0.05);
  oval(c, 0.44, -1.17, 0.045, 0.06, dark, 0);
  // Testa
  curve(c, 'M.62 -1.4C.74 -1.5 1.02 -1.5 1.14 -1.36 1.12 -1.28 1.02 -1.32 .9 -1.33 .78 -1.34 .7 -1.28 .62 -1.4Z', dark, 0.045, 0.02);
  dots(c, [[1.06, -1.13, 0.035], [1.15, -1.12, 0.03]], INK);
  if (look) strands(c, [[0.84, -0.97, 0.98, -0.88, 1.14, -0.98]], INK, 0.045);
  else {
    curve(c, 'M.82 -1.02C.94 -1.06 1.08 -1.05 1.17 -1.01 1.14 -.88 .9 -.84 .82 -1.02Z', '#7A1626', 0.045, 0);
    for (const x of [0.88, 1.08]) poly(c, [[x - 0.035, -1.03], [x + 0.035, -1.035], [x, -0.92]], '#FFFFFF', 0.022, 0);
  }
  eye(c, 0.9, -1.22, 0.05, look);
  // Braço da frente: ombro redondo, antebraço grosso e o punho no chão
  const arm = 'M-.12 -1.18C.16 -1.3 .42 -1.12 .4 -.84 .38 -.66 .32 -.56 .36 -.42L.46 -.1C.4 .06 .02 .08 -.06 -.06L-.1 -.46C-.2 -.7 -.34 -1 -.12 -1.18Z';
  curve(c, arm, hair, 0.075, 0.08);
  fur(c, arm, hair, { gap: 0.17, size: 0.1 });
  strands(c, [[-0.1, -1.06, 0.06, -1.18, 0.24, -1.08]], tone(hair, 0.42), 0.05);
  curve(c, 'M-.06 -.14C.08 -.22 .34 -.22 .46 -.12L.46 .02C.36 .08 .04 .08 -.05 .02Z', skin, 0.055, 0.03);
  for (const x of [0.08, 0.2, 0.33]) line(c, [[x, -0.08], [x, 0.03]], INK, 0.03);
  tag(c, look, 0.42, -0.86);
}

/** Naja gigante: corpo enrolado e o capuz aberto com a marca de olho. */
export function cobra(c: C, look: EmpireLook | null): void {
  const hide = look ? '#E3B23C' : '#C9883A';
  const dark = look ? '#9A6A1C' : '#7A3E22';
  const belly = look ? '#FFF1C2' : '#FFE0A0';
  const mark = look ? look.color : '#E8432E';
  // Rabo com ponta para fora
  const tail = 'M-.6 -.3C-.96 -.3 -1.2 -.2 -1.3 -.52 -1.2 -.42 -1 -.52 -.6 -.56Z';
  curve(c, tail, hide, 0.065, 0.05);
  // Voltas do corpo, de baixo para cima
  for (const [y, w, x] of [[-0.18, 0.92, -0.06], [-0.46, 0.74, -0.1], [-0.7, 0.54, -0.1]] as const) {
    const coil = `M${x - w} ${y}C${x - w} ${y - 0.3} ${x + w} ${y - 0.3} ${x + w} ${y}C${x + w} ${y + 0.27} ${x - w} ${y + 0.27} ${x - w} ${y}Z`;
    curve(c, coil, hide, 0.075, 0.08);
    within(c, coil, () => {
      for (let k = -2; k <= 2; k++) curve(c, `M${x + k * w * 0.42 - 0.13} ${y - 0.32}L${x + k * w * 0.42 + 0.13} ${y - 0.32} ${x + k * w * 0.42 + 0.07} ${y + 0.1} ${x + k * w * 0.42 - 0.07} ${y + 0.1}Z`, dark, 0);
      curve(c, `M${x - w} ${y + 0.1}C${x - w * 0.4} ${y + 0.2} ${x + w * 0.4} ${y + 0.2} ${x + w} ${y + 0.1}L${x + w} ${y + 0.4} ${x - w} ${y + 0.4}Z`, belly, 0);
    });
    scales(c, coil, hide, { gap: 0.13, strong: 0.7 });
  }
  // Pescoço
  curve(c, 'M-.32 -.72C-.42 -1 -.2 -1.12 .02 -1.2L.42 -1.06C.3 -.94 .3 -.8 .22 -.66Z', hide, 0.075, 0.06);
  // Capuz aberto, com a barriga em faixas e a marca
  const hood = 'M.18 -.66C-.2 -.72 -.42 -1.02 -.34 -1.32 -.26 -1.56 .02 -1.68 .3 -1.66 .6 -1.66 .82 -1.5 .84 -1.24 .84 -.96 .6 -.72 .18 -.66Z';
  curve(c, hood, dark, 0.075, 0.07);
  curve(c, 'M.2 -.74C-.06 -.8 -.22 -1.02 -.18 -1.28 -.1 -1.48 .1 -1.54 .3 -1.54 .52 -1.54 .68 -1.42 .68 -1.22 .68 -1 .5 -.8 .2 -.74Z', hide, 0);
  const front = 'M.2 -.68C.12 -.9 .12 -1.2 .18 -1.44L.5 -1.44C.54 -1.2 .48 -.92 .34 -.7Z';
  curve(c, front, belly, 0.035, 0);
  within(c, front, () => {
    for (const y of [-0.8, -0.92, -1.04, -1.16]) strands(c, [[0.08, y, 0.3, y + 0.07, 0.56, y]], tone(belly, -0.34), 0.032);
  });
  for (const x of [-0.06, 0.6]) {
    oval(c, x, -1.16, 0.075, 0.11, mark, 0.035);
    oval(c, x, -1.16, 0.03, 0.05, INK, 0);
  }
  collar(c, look, -0.16, -0.94, 0.16, -0.7, 0.56, -0.86, 0.12);
  // Cabeça para a frente
  const head = 'M.02 -1.5C.02 -1.72 .28 -1.8 .5 -1.74 .74 -1.7 .96 -1.6 1.02 -1.44 1.02 -1.28 .82 -1.24 .6 -1.24 .3 -1.2 .04 -1.28 .02 -1.5Z';
  curve(c, 'M.42 -1.3C.62 -1.14 .84 -1.1 .98 -1.22L.94 -1.34Z', belly, 0.05, 0.02);
  curve(c, 'M.5 -1.34C.66 -1.2 .84 -1.2 .96 -1.3Z', '#7A1626', 0, 0);
  curve(c, head, hide, 0.07, 0.07);
  scales(c, 'M.02 -1.5C.02 -1.72 .28 -1.8 .44 -1.74L.4 -1.24C.2 -1.22 .04 -1.3 .02 -1.5Z', hide, { gap: 0.12, edge: 0 });
  curve(c, 'M.12 -1.68C.3 -1.76 .5 -1.72 .66 -1.66 .52 -1.62 .3 -1.62 .12 -1.68Z', dark, 0);
  for (const x of [0.74, 0.88]) curve(c, `M${x - 0.035} -1.28L${x + 0.035} -1.28C${x + 0.03} -1.2 ${x + 0.01} -1.14 ${x - 0.03} -1.08 ${x - 0.03} -1.16 ${x - 0.04} -1.22 ${x - 0.035} -1.28Z`, '#FFFFFF', 0.028, 0);
  // Língua bifurcada
  if (!look) {
    strands(c, [[0.98, -1.28, 1.1, -1.2, 1.18, -1.24], [1.18, -1.24, 1.24, -1.24, 1.28, -1.3], [1.18, -1.24, 1.24, -1.2, 1.28, -1.16]], INK, 0.075);
    strands(c, [[0.98, -1.28, 1.1, -1.2, 1.18, -1.24], [1.18, -1.24, 1.24, -1.24, 1.28, -1.3], [1.18, -1.24, 1.24, -1.2, 1.28, -1.16]], '#FF5A6E', 0.034);
  }
  dots(c, [[0.93, -1.47, 0.026]], INK);
  gleam(c, 0.34, -1.72, 0.08, 0.025, 0.1, 0.55);
  eye(c, 0.66, -1.5, 0.058, look, look ? '#4FA8FF' : '#B8F04A');
  tag(c, look, 0.22, -0.68);
}
