import { curve, gleam, line, oval, poly, rod, type C } from './brush';
import { INK } from './icons';
import { strands } from './textures';

/** O que aparece no mundo quando um poder sai, além do desenho do próprio botão em tamanho grande. */
export type PropId = 'bigorna' | 'carta' | 'frasco' | 'gancho' | 'ima' | 'lanca' | 'cogumelo' | 'nuvem';
export const PROP_IDS: readonly PropId[] = ['bigorna', 'carta', 'frasco', 'gancho', 'ima', 'lanca', 'cogumelo', 'nuvem'];

export function prop(c: C, id: PropId): void {
  switch (id) {
    case 'bigorna':
      curve(c, 'M-.46 .5C-.3 .34 -.2 .24 -.2 .04L.24 .04C.24 .24 .34 .34 .5 .5L.5 .66 -.46 .66Z', '#6C7694', 0.08, 0.06);
      curve(c, 'M-.94 -.5C-.7 -.52 -.56 -.52 -.44 -.52L.72 -.52 .72 -.2C.6 -.06 .4 .1 .02 .1 -.3 .1 -.5 -.04 -.58 -.22 -.74 -.26 -.88 -.36 -.94 -.5Z', '#8E99B8', 0.085, 0.09);
      line(c, [[-0.36, -0.4], [0.58, -0.4]], '#DDE3F0', 0.07);
      break;
    case 'carta':
      poly(c, [[-0.56, -0.36], [0.56, -0.36], [0.56, 0.38], [-0.56, 0.38]], '#FFF6E0', 0.08);
      line(c, [[-0.5, -0.3], [0, 0.1], [0.5, -0.3]], INK, 0.06);
      oval(c, 0, 0.1, 0.13, 0.13, '#E8362F', 0.05);
      break;
    case 'frasco':
      curve(c, 'M-.16 -.7L.16 -.7 .16 -.24C.46 -.1 .56 .16 .5 .38 .44 .62 .22 .7 0 .7 -.22 .7 -.44 .62 -.5 .38 -.56 .16 -.46 -.1 -.16 -.24Z', '#DFF6FF', 0.08, 0.05);
      curve(c, 'M-.45 .1C-.2 0 .2 .2 .45 .1 .52 .4 .34 .62 0 .62 -.34 .62 -.52 .4 -.45 .1Z', '#FF8A2B', 0, 0);
      poly(c, [[-0.2, -0.88], [0.2, -0.88], [0.17, -0.66], [-0.17, -0.66]], '#B8713C', 0.06);
      gleam(c, -0.24, 0.0, 0.05, 0.13, 0.4, 0.85);
      break;
    case 'gancho':
      // Apontado para a direita, com o cabo saindo do centro
      rod(c, [[-0.5, 0], [0.1, 0]], '#8E99B8', 0.14, 0.09);
      c.beginPath();
      c.arc(0.12, 0.3, 0.3, -Math.PI / 2, Math.PI * 0.75);
      for (const [w, color] of [[0.3, INK], [0.15, '#C9D2E6']] as const) {
        c.lineWidth = w;
        c.strokeStyle = color;
        c.lineCap = 'round';
        c.stroke();
      }
      break;
    case 'ima':
      for (const [w, a, b] of [[0.46, INK, INK], [0.3, '#E8362F', '#3F8FE0']] as const) {
        for (const [s, color] of [[-1, a], [1, b]] as const) {
          c.beginPath();
          c.moveTo(s * 0.42, -0.6);
          c.lineTo(s * 0.42, 0.06);
          c.quadraticCurveTo(s * 0.42, 0.48, 0, 0.48);
          c.lineWidth = w;
          c.lineCap = 'butt';
          c.strokeStyle = color;
          c.stroke();
        }
      }
      for (const s of [-1, 1]) poly(c, [[s * 0.42 - 0.16, -0.76], [s * 0.42 + 0.16, -0.76], [s * 0.42 + 0.16, -0.5], [s * 0.42 - 0.16, -0.5]], '#EEF3FA', 0.07);
      break;
    case 'lanca':
      rod(c, [[-0.86, 0], [0.4, 0]], '#C98446', 0.1, 0.08);
      poly(c, [[0.95, 0], [0.44, -0.24], [0.52, 0], [0.44, 0.24]], '#EEF3FA', 0.08);
      break;
    case 'cogumelo':
      curve(c, 'M-.2 -.3C-.16 -.1 -.2 .2 -.26 .42L.26 .42C.2 .2 .16 -.1 .2 -.3Z', '#FFF3D6', 0.08, 0.06);
      curve(c, 'M-.66 -.2C-.62 -.7 -.3 -.9 0 -.9 .3 -.9 .62 -.7 .66 -.2 .4 -.1 -.4 -.1 -.66 -.2Z', '#E8433A', 0.085, 0.08);
      for (const [x, y, r] of [[-0.32, -0.46, 0.1], [0.06, -0.66, 0.12], [0.4, -0.42, 0.09]] as const) oval(c, x, y, r, r * 0.9, '#FFFFFF', 0);
      break;
    case 'nuvem':
      curve(c, 'M-.7 .3C-.98 .24 -.98 -.14 -.68 -.18 -.72 -.52 -.3 -.66 -.12 -.44 .04 -.72 .5 -.62 .5 -.26 .84 -.34 1 .1 .74 .28 .6 .42 -.5 .42 -.7 .3Z', '#FFFDF6', 0.085, 0.09);
      break;
  }
}

/** O que segura quem foi pego: gelo nos pés, rede por cima, armadilha ou gosma. O apoio é o chão. */
export type HoldId = 'gelo' | 'rede' | 'armadilha' | 'gelatina' | 'farinha' | 'pedra' | 'cogumelo';
export const HOLD_IDS: readonly HoldId[] = ['gelo', 'rede', 'armadilha', 'gelatina', 'farinha', 'pedra', 'cogumelo'];
export function holder(c: C, id: HoldId): void {
  if (id === 'gelo') {
    for (const [x, h, w, lean] of [[-0.46, 0.5, 0.17, -0.1], [0.5, 0.46, 0.16, 0.1], [-0.16, 0.36, 0.17, -0.03], [0.2, 0.42, 0.18, 0.04]] as const) {
      poly(c, [[x - w, 0.1], [x - w * 0.8 + lean * 0.5, -h * 0.6], [x + lean, -h], [x + w * 0.8 + lean * 0.5, -h * 0.55], [x + w, 0.1]], '#9FE0FF', 0.06);
      line(c, [[x + lean * 0.8 - 0.02, -h * 0.76], [x - w * 0.3, 0.0]], '#F2FCFF', 0.05);
    }
  } else if (id === 'rede') {
    const rim = 'M-.62 .1C-.66 -.5 -.36 -1 0 -1 .36 -1 .66 -.5 .62 .1 .3 .2 -.3 .2 -.62 .1Z';
    curve(c, rim, 'rgba(255,246,224,.16)', 0.06, 0);
    c.save();
    c.clip(new Path2D(rim));
    for (const [w, color] of [[0.075, INK], [0.036, '#FFF3D6']] as const) {
      for (let k = -4; k <= 4; k++) {
        line(c, [[k * 0.24 - 0.6, -1.1], [k * 0.24 + 0.6, 0.3]], color, w);
        line(c, [[k * 0.24 + 0.6, -1.1], [k * 0.24 - 0.6, 0.3]], color, w);
      }
    }
    c.restore();
    for (const x of [-0.56, -0.2, 0.2, 0.56]) oval(c, x, 0.12, 0.08, 0.08, '#8E99B8', 0.045);
  } else if (id === 'armadilha') {
    curve(c, 'M-.7 .02C-.4 -.12 .4 -.12 .7 .02 .5 .24 -.5 .24 -.7 .02Z', '#7C86A3', 0.075, 0.05);
    for (const s of [-1, 1]) for (const k of [0.16, 0.36, 0.56]) poly(c, [[s * k - 0.09, 0.06 - k * 0.1], [s * k + 0.09, 0.06 - k * 0.1], [s * (k - 0.06), -0.36 + k * 0.12]], '#EEF3FA', 0.05, 0.02);
    oval(c, 0, 0.12, 0.11, 0.08, '#FFC21A', 0.05);
  } else if (id === 'gelatina') {
    curve(c, 'M-.72 .1C-.86 -.14 -.62 -.26 -.52 -.24 -.46 -.52 -.2 -.44 -.14 -.3 0 -.5 .26 -.44 .28 -.24 .46 -.42 .66 -.24 .62 -.1 .86 -.02 .78 .16 .5 .28 -.5 .28 -.72 .1Z', '#7BE07A', 0.075, 0.07);
    gleam(c, -0.42, -0.12, 0.1, 0.05, -0.5, 0.8);
    gleam(c, 0.42, -0.14, 0.07, 0.04, -0.4, 0.7);
    oval(c, 0.06, -0.06, 0.07, 0.07, '#C9F7BE', 0.03);
  } else if (id === 'pedra') {
    for (const [x, h, w] of [[-0.5, 0.34, 0.2], [0.52, 0.3, 0.19], [-0.14, 0.24, 0.2], [0.22, 0.28, 0.19]] as const) poly(c, [[x - w, 0.12], [x - w * 0.8, -h * 0.5], [x - w * 0.1, -h], [x + w * 0.8, -h * 0.6], [x + w, 0.12]], '#B58A66', 0.065);
  } else if (id === 'cogumelo') {
    for (const [x, k] of [[-0.48, 0.42], [0.5, 0.38], [0.04, 0.32]] as const) {
      c.save();
      c.translate(x, 0.1 - 0.42 * k);
      c.scale(k, k);
      prop(c, 'cogumelo');
      c.restore();
    }
  } else {
    curve(c, 'M-.7 .14C-.9 0 -.7 -.24 -.5 -.18 -.42 -.42 -.12 -.36 -.06 -.24 .1 -.42 .38 -.36 .38 -.18 .66 -.26 .86 .02 .66 .16 .4 .24 -.5 .24 -.7 .14Z', '#FFFDF6', 0.075, 0.07);
    strands(c, [[-0.4, 0.06, -0.2, 0.0, 0, 0.06]], '#D8CFC0', 0.04);
  }
}
