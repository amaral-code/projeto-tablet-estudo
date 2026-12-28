import { curve, gleam, line, oval, poly, tone, type C } from './brush';
import { INK } from './icons';
import { strands, within } from './textures';

const HIDE = '#5F7FA8';
const DARK = '#3D5779';
const BELLY = '#EAF3F7';

/** Na maior parte do tempo só isto aparece: a barbatana cortando a água, com o vulto embaixo. Nada para a direita. */
export function fin(c: C, k: number): void {
  // O vulto
  oval(c, -0.1, 0.12, 0.98, 0.21, 'rgba(12,44,84,.34)', 0);
  poly(c, [[-0.9, 0.12], [-1.34, -0.04], [-1.22, 0.12], [-1.34, 0.3]], 'rgba(12,44,84,.34)', 0, 0);
  // A ponta do rabo, que balança
  const wag = k ? 0.05 : -0.05;
  curve(c, `M-1.02 .1C-1.04 -.1 ${-1.14 + wag} -.24 ${-1.28 + wag} -.32 ${-1.24 + wag} -.14 -1.2 0 -1.2 .1Z`, HIDE, 0.05, 0.04);
  const shape = 'M-.36 .1C-.24 -.26 -.12 -.62 -.34 -.98 .1 -.86 .38 -.42 .42 .1Z';
  curve(c, shape, HIDE, 0.07, 0.07);
  within(c, shape, () => {
    curve(c, 'M-.36 .1C-.24 -.26 -.12 -.62 -.34 -.98L-.16 -.9C.02 -.6 -.08 -.2 -.14 .1Z', DARK, 0);
    strands(c, [[0.05, -0.62, 0.2, -0.4, 0.27, -0.1]], tone(HIDE, 0.4), 0.04);
  });
  curve(c, shape, null, 0.07);
  // Entalhe de velho brigão
  poly(c, [[-0.2, -0.42], [-0.08, -0.37], [-0.17, -0.28]], '#2E86B4', 0.04, 0);
  // A água abrindo
  const y = k ? 0.1 : 0.12;
  line(c, [[-0.62, y + 0.05], [-0.3, y + 0.02], [0.1, y + 0.05], [0.46, y + 0.01], [0.66, y + 0.06]], 'rgba(255,255,255,.95)', 0.07);
  line(c, [[-0.8, y + 0.16], [-0.3, y + 0.12], [0.3, y + 0.15]], 'rgba(190,238,246,.8)', 0.04);
  for (const [x, r] of [[0.56, 0.055], [0.68, 0.036]] as const) oval(c, x, y - 0.08 - (k ? 0.04 : 0), r, r, '#FFFFFF', 0);
}

/** O pulo: corpo inteiro, olhando para a direita. `shut`: já fechou a boca, de bochecha cheia. */
export function shark(c: C, shut: boolean): void {
  // Rabo
  curve(c, 'M-1.02 -.02C-1.3 -.2 -1.5 -.56 -1.72 -.7 -1.64 -.36 -1.56 -.1 -1.5 .02 -1.6 .16 -1.66 .4 -1.62 .56 -1.36 .46 -1.16 .28 -.98 .16Z', HIDE, 0.07, 0.06);
  // Barbatana de trás do peito
  curve(c, 'M.1 .3C-.02 .56 -.2 .72 -.42 .8 -.36 .56 -.34 .4 -.3 .24Z', DARK, 0.06, 0.04);
  // Dorsal
  curve(c, 'M-.32 -.42C-.28 -.72 -.34 -.92 -.5 -1.08 -.1 -1.02 .2 -.78 .34 -.44Z', HIDE, 0.07, 0.06);
  strands(c, [[-0.1, -0.84, 0.06, -0.7, 0.16, -0.54]], tone(HIDE, 0.4), 0.04);
  const body = shut
    ? 'M-1.14 .04C-.86 -.38 -.3 -.56 .24 -.54 .84 -.52 1.28 -.3 1.46 -.02 1.42 .2 1.1 .42 .66 .5 .06 .6 -.7 .44 -1.14 .04Z'
    : 'M-1.14 .04C-.86 -.38 -.3 -.56 .24 -.56 .74 -.58 1.2 -.62 1.5 -.44 1.42 -.26 1.12 -.2 .86 -.06 1 .12 1.18 .24 1.2 .4 1 .56 .7 .56 .4 .52 -.1 .5 -.74 .38 -1.14 .04Z';
  curve(c, body, HIDE, 0.075, 0.1);
  within(c, body, () => {
    curve(c, shut ? 'M-1.2 .1C-.6 .24 .2 .12 .7 .14 1.1 .16 1.4 .08 1.6 0L1.6 .8 -1.2 .8Z' : 'M-1.2 .1C-.6 .24 .1 .14 .5 .2 .8 .24 1 .3 1.3 .3L1.3 .8 -1.2 .8Z', BELLY, 0);
    strands(c, [[-0.8, -0.26, -0.2, -0.46, 0.4, -0.46]], tone(HIDE, 0.38), 0.06);
  });
  curve(c, body, null, 0.075);
  // Guelras
  strands(c, [[0.06, -0.24, 0, -0.06, 0.06, 0.12], [0.2, -0.25, 0.14, -0.06, 0.2, 0.13], [0.34, -0.24, 0.29, -0.07, 0.34, 0.1]], tone(HIDE, -0.45), 0.04);
  if (shut) {
    // Boca fechada, sorrindo com um dente de fora, e a bochecha cheia
    curve(c, 'M.7 .2C.94 .3 1.2 .24 1.38 .06', null, 0.055);
    for (const x of [0.86, 1.02, 1.17]) poly(c, [[x - 0.05, 0.245], [x + 0.05, 0.24], [x, 0.34]], '#FFFFFF', 0.03, 0);
    oval(c, 0.68, 0.1, 0.1, 0.07, 'rgba(255,140,150,.55)', 0);
  } else {
    const mouth = 'M.6 -.06C.8 -.24 1.16 -.28 1.42 -.36 1.24 -.2 1.04 -.14 .92 -.04 1 .12 1.12 .24 1.14 .38 .92 .34 .68 .16 .6 -.06Z';
    curve(c, mouth, '#A8283C', 0.055, 0);
    curve(c, 'M.76 .02C.86 .02 .98 .16 1.04 .28 .92 .26 .8 .16 .76 .02Z', '#FF8A9A', 0);
    for (const [x, y] of [[0.78, -0.19], [0.92, -0.235], [1.07, -0.27], [1.22, -0.31]] as const) poly(c, [[x - 0.055, y], [x + 0.055, y - 0.025], [x + 0.025, y + 0.12]], '#FFFFFF', 0.028, 0);
    for (const [x, y] of [[0.72, 0.13], [0.84, 0.23], [0.98, 0.31]] as const) poly(c, [[x - 0.05, y - 0.03], [x + 0.05, y + 0.035], [x + 0.045, y - 0.1]], '#FFFFFF', 0.028, 0);
  }
  // Barbatana do peito
  curve(c, 'M.36 .26C.3 .56 .14 .8 -.1 .94 -.1 .68 -.12 .46 0 .24Z', HIDE, 0.065, 0.05);
  // Olho bravo de desenho animado
  oval(c, 0.62, -0.3, 0.105, 0.115, '#FFFFFF', 0.045);
  oval(c, 0.655, -0.285, 0.05, 0.062, INK, 0);
  gleam(c, 0.64, -0.315, 0.02, 0.024, 0, 1);
  line(c, [[0.47, -0.47], [0.75, -0.37]], INK, 0.07);
  for (const [x, y] of [[1.2, -0.44], [1.3, -0.43]] as const) if (!shut) oval(c, x, y, 0.02, 0.016, INK, 0);
}
