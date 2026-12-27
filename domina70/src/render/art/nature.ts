import { ANCIENT, DESERT, FIELD, JUNGLE, LAVA, SNOW } from '../../config/biomes';
import { NONE, curve, gleam, line, oval, poly, rod, type C, type Pt, tone } from './brush';
import { INK } from './icons';

/** Árvore, pedra, moita, montanha e enfeite de cada região. O número da região vem de `config/biomes.ts`. */
const BARK = '#A8642F';
const BARK_DARK = '#74421F';

function apple(c: C, x: number, y: number, r: number, color = '#E8362F'): void {
  curve(
    c,
    `M${x} ${y - r * 0.7}C${x - r * 0.5} ${y - r * 1.15} ${x - r * 1.15} ${y - r * 0.6} ${x - r} ${y + r * 0.1}C${x - r * 0.9} ${y + r} ${x - r * 0.3} ${y + r * 1.1} ${x} ${y + r * 0.9}C${x + r * 0.3} ${y + r * 1.1} ${x + r * 0.9} ${y + r} ${x + r} ${y + r * 0.1}C${x + r * 1.15} ${y - r * 0.6} ${x + r * 0.5} ${y - r * 1.15} ${x} ${y - r * 0.7}Z`,
    color, 0.05, 0.035,
  );
  line(c, [[x, y - r * 0.7], [x + r * 0.2, y - r * 1.4]], INK, 0.04);
  gleam(c, x - r * 0.45, y - r * 0.2, r * 0.18, r * 0.32, 0.5);
}

export function tree(c: C, biome: number, v: number): void {
  if (biome === DESERT) palm(c, v);
  else if (biome === SNOW) pine(c, v);
  else if (biome === JUNGLE) giantTree(c, v);
  else if (biome === LAVA) burnt(c, v);
  else if (biome === ANCIENT) cycad(c, v);
  else oak(c, v);
}

function oak(c: C, v: number): void {
  const s = v ? -1 : 1;
  curve(c, 'M-.16 .08C-.1 -.2 -.12 -.5 -.1 -.74L.12 -.74C.1 -.5 .12 -.2 .2 .08 .1 .04 -.06 .04 -.16 .08Z', BARK);
  line(c, [[0, -0.1], [0.01, -0.5]], BARK_DARK, 0.045);
  const leaf = (x: number, y: number, r: number, fill: string) => oval(c, x * s, y, r, r * 0.92, fill, 0.07);
  leaf(-0.42, -0.94, 0.4, '#4FA845');
  leaf(0.44, -0.9, 0.38, '#46993F');
  leaf(0.02, -1.26, 0.52, '#62BE50');
  // Miolo sem contorno, para as três copas virarem uma só.
  oval(c, 0, -0.94, 0.4, 0.26, '#58B34A', 0);
  curve(c, `M${-0.3 * s} -1.4C${-0.2 * s} -1.58 ${0.1 * s} -1.62 ${0.24 * s} -1.52`, null, 0);
  for (const [x, y] of [[-0.5, -1], [0.1, -1.36], [0.46, -0.86], [-0.14, -1.02]] as const) curve(c, `M${x * s - 0.08} ${y}C${x * s - 0.03} ${y + 0.07} ${x * s + 0.05} ${y + 0.07} ${x * s + 0.09} ${y}`, null, 0.035);
  gleam(c, -0.18 * s, -1.54, 0.17, 0.07, -0.3 * s, 0.4);
}

function palm(c: C, v: number): void {
  const lean = v === 0 ? 0.12 : -0.14;
  curve(c, `M-.15 .06C-.1 -.4 ${lean - 0.12} -.8 ${lean - 0.09} -1.16L${lean + 0.1} -1.16C${lean + 0.08} -.8 .12 -.4 .17 .06Z`, '#BE7A40');
  for (const y of [-0.08, -0.28, -0.48, -0.68, -0.88]) {
    const x = lean * (-y / 1.16);
    line(c, [[x - 0.08, y], [x + 0.09, y - 0.04]], '#8A4E28', 0.05);
  }
  const leaf = (a: number, len: number, fill: string) => {
    c.save();
    c.translate(lean, -1.18);
    c.rotate(a);
    curve(c, `M0 .02C${len * 0.3} -.28 ${len * 0.75} -.26 ${len} .12 ${len * 0.82} .02 ${len * 0.74} .14 ${len * 0.62} .06 ${len * 0.5} .16 ${len * 0.36} .1 0 .1Z`, fill, 0.06, 0.04);
    line(c, [[0.06, 0.02], [len * 0.7, -0.06]], 'rgba(255,255,255,.35)', 0.025);
    c.restore();
  };
  leaf(Math.PI * 0.86, 0.88, '#2E8B4E');
  leaf(Math.PI * 0.14, 0.88, '#2E8B4E');
  leaf(Math.PI * 1.06, 1, '#3FA85C');
  leaf(-0.06 * Math.PI, 1, '#3FA85C');
  leaf(Math.PI * 1.3, 0.86, '#57C173');
  leaf(-0.32 * Math.PI, 0.86, '#57C173');
  leaf(-0.52 * Math.PI, 0.64, '#7AD88C');
  oval(c, lean - 0.09, -1.06, 0.095, 0.105, '#8A4E28', 0.05);
  oval(c, lean + 0.12, -1.04, 0.095, 0.105, '#9C5C30', 0.05);
}

function pine(c: C, v: number): void {
  const k = v ? 0.94 : 1;
  poly(c, [[-0.12, 0.07], [-0.1, -0.3], [0.1, -0.3], [0.13, 0.07]], BARK_DARK);
  const tier = (y: number, w: number, h: number, fill: string) => {
    curve(c, `M0 ${y - h}L${w} ${y - 0.04}C${w * 0.7} ${y + 0.08} ${w * 0.5} ${y - 0.04} ${w * 0.3} ${y + 0.05} ${w * 0.1} ${y - 0.04} ${-w * 0.1} ${y + 0.08} ${-w * 0.3} ${y} ${-w * 0.5} ${y + 0.08} ${-w * 0.8} ${y + 0.06} ${-w} ${y - 0.04}Z`, fill);
    // Neve em cada andar
    curve(c, `M0 ${y - h}L${w * 0.66} ${y - h * 0.36}C${w * 0.4} ${y - h * 0.22} ${w * 0.3} ${y - h * 0.42} ${w * 0.1} ${y - h * 0.24} ${-w * 0.12} ${y - h * 0.42} ${-w * 0.36} ${y - h * 0.2} ${-w * 0.66} ${y - h * 0.36}Z`, '#FFFFFF', 0.05, 0.04);
  };
  tier(-0.24, 0.72 * k, 0.72, '#2F7F6B');
  tier(-0.66, 0.58 * k, 0.66, '#378F77');
  tier(-1.08, 0.44 * k, 0.72, '#43A387');
}

function giantTree(c: C, v: number): void {
  const s = v ? -1 : 1;
  curve(c, 'M-.36 .1C-.2 0 -.2 -.4 -.16 -.8L.18 -.8C.2 -.4 .22 0 .4 .1 .24 .06 .18 .02 .1 .08 0 .02 -.06 .04 -.14 .08 -.2 .02 -.28 .06 -.36 .1Z', '#8F5A34');
  line(c, [[-0.05, -0.04], [-0.04, -0.6]], '#5E3820', 0.05);
  line(c, [[0.09, -0.1], [0.08, -0.5]], '#5E3820', 0.04);
  curve(c, `M${-0.86 * s} -.84C${-0.98 * s} -1.2 ${-0.6 * s} -1.38 ${-0.4 * s} -1.28 ${-0.3 * s} -1.72 ${0.36 * s} -1.76 ${0.44 * s} -1.32 ${0.8 * s} -1.4 ${1 * s} -1.08 ${0.84 * s} -.84 ${0.5 * s} -.66 ${-0.5 * s} -.66 ${-0.86 * s} -.84Z`, '#2C7D43', 0.075, 0.09);
  curve(c, `M${-0.5 * s} -1.06C${-0.52 * s} -1.26 ${-0.3 * s} -1.3 ${-0.2 * s} -1.22 ${-0.12 * s} -1.5 ${0.26 * s} -1.5 ${0.28 * s} -1.24 ${0.4 * s} -1.2 ${0.34 * s} -1.04 ${0.2 * s} -1.02 ${-0.1 * s} -.96 ${-0.36 * s} -.96 ${-0.5 * s} -1.06Z`, '#4FAE5C', 0);
  // Cipós e flores
  for (const [x, h] of [[-0.54, 0.38], [0.36, 0.44], [0.62, 0.3]] as const) rod(c, [[x * s, -0.78], [x * s + 0.03, -0.78 + h]], '#57B35F', 0.035, 0.045);
  oval(c, -0.52 * s, -0.42, 0.07, 0.07, '#FF7FB0', 0.04);
  oval(c, 0.38 * s, -0.36, 0.07, 0.07, '#FFD95A', 0.04);
}

function burnt(c: C, v: number): void {
  const s = v ? -1 : 1;
  curve(c, `M-.2 .08C-.1 -.2 -.12 -.44 ${-0.08 * s} -.7L${-0.5 * s} -1.16 ${-0.4 * s} -1.22 ${-0.02 * s} -.92 ${-0.04 * s} -1.6 ${0.1 * s} -1.6 ${0.12 * s} -.98 ${0.46 * s} -1.36 ${0.56 * s} -1.28 ${0.16 * s} -.66C.12 -.4 .14 -.16 .22 .08 .08 .02 -.06 .03 -.2 .08Z`, '#4B3A48');
  line(c, [[0.02, -0.06], [-0.01, -0.36], [0.04, -0.58]], '#FF8A2B', 0.05);
  line(c, [[0.03 * s, -0.92], [0.04 * s, -1.2]], '#FF8A2B', 0.035);
  // Folhas em brasa
  for (const [x, y, r] of [[-0.48, -1.26, 0.2], [0.04, -1.66, 0.22], [0.54, -1.38, 0.2]] as const) {
    curve(c, `M${x * s} ${y - r * 1.7}C${x * s + r * 0.4} ${y - r} ${x * s + r * 1.2} ${y - r * 0.6} ${x * s + r} ${y + r * 0.3}C${x * s + r * 0.7} ${y + r} ${x * s - r * 0.7} ${y + r} ${x * s - r} ${y + r * 0.3}C${x * s - r * 1.1} ${y - r * 0.4} ${x * s - r * 0.4} ${y - r * 0.6} ${x * s} ${y - r * 1.7}Z`, '#F26A2A', 0.06, 0.05);
    oval(c, x * s, y + r * 0.2, r * 0.42, r * 0.5, '#FFD25A', 0);
  }
}

/** Samambaia-árvore da ilha pré-histórica: tronco em escamas e folhas em arco. */
function cycad(c: C, v: number): void {
  const s = v ? -1 : 1;
  curve(c, `M-.24 .09C-.2 -.3 ${-0.2 + 0.06 * s} -.7 ${-0.13 + 0.08 * s} -1.08L${0.15 + 0.08 * s} -1.08C${0.2 + 0.06 * s} -.7 .22 -.3 .28 .09 .1 .03 -.08 .03 -.24 .09Z`, '#9A6A44');
  for (let k = 0; k < 4; k++) {
    const y = -0.1 - k * 0.24;
    const x = 0.02 * k * s;
    curve(c, `M${x - 0.18} ${y - 0.1}L${x - 0.06} ${y + 0.04}L${x + 0.03} ${y - 0.1}L${x + 0.13} ${y + 0.04}L${x + 0.22} ${y - 0.1}`, null, 0.045);
  }
  const frond = (a: number, len: number, fill: string) => {
    c.save();
    c.translate(0.09 * s, -1.12);
    // As folhas da esquerda são o espelho das da direita: as duas pontas caem.
    const left = Math.cos(a) < -0.01;
    if (left) c.scale(-1, 1);
    c.rotate(left ? Math.PI - a : a);
    curve(c, `M0 .03C${len * 0.3} -.34 ${len * 0.8} -.32 ${len} .2 ${len * 0.9} .1 ${len * 0.86} .2 ${len * 0.78} .1 ${len * 0.7} .2 ${len * 0.62} .06 ${len * 0.5} .14 ${len * 0.42} .02 ${len * 0.28} .1 0 .12Z`, fill, 0.06, 0.045);
    curve(c, `M.08 .02C${len * 0.36} -.2 ${len * 0.72} -.16 ${len * 0.88} .04`, null, 0.03);
    c.restore();
  };
  frond(Math.PI * 0.9, 0.96, '#1F7A6B');
  frond(Math.PI * 0.1, 0.96, '#1F7A6B');
  frond(Math.PI * 1.08, 1.06, '#2B9A80');
  frond(Math.PI * -0.08, 1.06, '#2B9A80');
  frond(Math.PI * 1.26, 0.92, '#3DB890');
  frond(Math.PI * -0.27, 0.92, '#3DB890');
  frond(Math.PI * -0.5, 0.6, '#63D6A4');
  for (const [x, y] of [[-0.1, -1.06], [0.12, -1], [0.27, -1.08]] as const) oval(c, x * s, y, 0.09, 0.1, '#FF9A3D', 0.045);
}

export function stump(c: C): void {
  curve(c, 'M-.19 .08 -.15 -.2 .16 -.2 .21 .08C.1 .04 -.08 .04 -.19 .08Z', BARK, 0.06);
  oval(c, 0, -0.2, 0.16, 0.085, '#F3CE92', 0.055);
  oval(c, 0, -0.2, 0.07, 0.035, '#C98A4B', 0);
}

const ROCKS: readonly (readonly [side: string, top: string, right: string, front: string, small: string, shine: string])[] = [
  ['#9A93A8', '#F1EEF7', '#CFC8DA', '#B5ADC4', '#A9A1BA', '#FFFFFF'],
  ['#B97843', '#FBE0A8', '#E8B878', '#D29A5C', '#C58A50', '#FFF0CC'],
  ['#6FA6D0', '#FFFFFF', '#C2E6F8', '#97CBEA', '#86BCE0', '#FFFFFF'],
  ['#6F7F78', '#8FCB6A', '#A7B8A8', '#8A9A92', '#7F9088', '#B9E88F'],
  ['#3A2C40', '#7C6A84', '#5D4C66', '#4B3B54', '#443449', '#9A88A2'],
  ['#8E6A56', '#E9CFA4', '#C9A27C', '#B08466', '#A0745A', '#F7E4C2'],
];
export function rock(c: C, biome: number, v: number): void {
  const [side, top, right, front, small, shine] = ROCKS[biome];
  c.save();
  c.scale(v === 0 ? 1 : -1, 1);
  curve(c, 'M-.7 .14 -.62 -.34 -.36 -.68 .06 -.74 .38 -.42 .42 .16Z', side);
  poly(c, [[-0.6, -0.34], [-0.36, -0.65], [0.05, -0.71], [-0.02, -0.4], [-0.34, -0.26]], top, 0);
  poly(c, [[0.05, -0.71], [0.36, -0.42], [0.22, -0.2], [-0.02, -0.4]], right, 0);
  poly(c, [[-0.34, -0.26], [-0.02, -0.4], [0.22, -0.2], [0.18, 0.12], [-0.3, 0.1]], front, 0);
  curve(c, 'M.12 .2 .16 -.16 .42 -.36 .7 -.16 .72 .18Z', small);
  poly(c, [[0.19, -0.14], [0.42, -0.32], [0.66, -0.15], [0.42, -0.04]], shine, 0);
  if (biome === LAVA) {
    line(c, [[-0.4, -0.5], [-0.24, -0.22], [-0.32, 0.06]], '#FF8A2B', 0.055);
    line(c, [[0.42, -0.02], [0.36, 0.14]], '#FF8A2B', 0.05);
  } else if (biome === ANCIENT) {
    // Caracol de pedra: um fóssil na face da rocha.
    curve(c, 'M-.02 -.06C-.02 .06 -.2 .06 -.2 -.08 -.2 -.26 .08 -.26 .08 -.06 .08 .02 .04 .08 -.02 .1M-.1 -.08C-.1 -.12 -.04 -.12 -.02 -.06', null, 0.045);
  } else curve(c, 'M-.3 -.62 -.24 -.5M-.1 -.1 .04 .02', null, 0.035);
  gleam(c, -0.36, -0.5, 0.05, 0.09, 0.7);
  c.restore();
}
export function rubble(c: C): void {
  oval(c, -0.16, 0, 0.14, 0.1, '#B5ADC4', 0.055);
  oval(c, 0.14, 0.04, 0.11, 0.08, '#D9D3E4', 0.055);
}

export function bush(c: C, biome: number, v: number): void {
  const fruit: Pt[] = v === 0 ? [[-0.4, -0.2], [0.04, -0.56], [0.42, -0.26], [0.02, -0.14]] : [[-0.34, -0.42], [0.32, -0.46], [-0.06, -0.16], [0.48, -0.14]];
  if (biome === DESERT) {
    // Cacto com frutos
    const s = v ? -1 : 1;
    curve(c, `M${0.18 * s} -.34C${0.5 * s} -.3 ${0.58 * s} -.44 ${0.54 * s} -.72 ${0.5 * s} -.84 ${0.34 * s} -.84 ${0.32 * s} -.7 ${0.34 * s} -.56 ${0.28 * s} -.52 ${0.14 * s} -.52Z`, '#3FA060');
    curve(c, `M${-0.16 * s} -.2C${-0.48 * s} -.16 ${-0.58 * s} -.3 ${-0.54 * s} -.54 ${-0.5 * s} -.66 ${-0.34 * s} -.64 ${-0.34 * s} -.52 ${-0.36 * s} -.4 ${-0.28 * s} -.38 ${-0.14 * s} -.38Z`, '#3FA060');
    curve(c, 'M-.22 .1C-.26 -.3 -.26 -.64 -.2 -.86 -.1 -1.02 .12 -1.02 .2 -.86 .26 -.64 .26 -.3 .22 .1Z', '#4DB56E');
    for (const x of [-0.08, 0.07]) line(c, [[x, 0], [x, -0.84]], '#2E8050', 0.04);
    apple(c, 0, -1.02, 0.13);
    apple(c, 0.44 * s, -0.86, 0.12);
    apple(c, -0.45 * s, -0.66, 0.12);
    return;
  }
  if (biome === ANCIENT) {
    // Ninho de samambaia com ovos pintados
    for (const [a, len, fill] of [[-2.8, 0.74, '#1F7A6B'], [-0.34, 0.74, '#1F7A6B'], [-2.3, 0.9, '#2B9A80'], [-0.84, 0.9, '#2B9A80'], [-1.57, 0.92, '#3DB890']] as const) {
      c.save();
      c.translate(0, -0.06);
      c.rotate(a);
      curve(c, `M0 0C${len * 0.3} -.2 ${len * 0.8} -.2 ${len} .02 ${len * 0.86} .04 ${len * 0.8} .16 ${len * 0.66} .08 ${len * 0.54} .18 ${len * 0.4} .08 ${len * 0.24} .12 0 0Z`, fill, 0.06, 0.05);
      c.restore();
    }
    curve(c, 'M-.56 -.1C-.4 .16 .42 .16 .58 -.1 .4 -.02 -.38 -.02 -.56 -.1Z', '#B98A4E', 0.06);
    const eggs: Pt[] = v === 0 ? [[-0.3, -0.22], [0.3, -0.22], [0, -0.3]] : [[-0.24, -0.24], [0.26, -0.28], [0.02, -0.16]];
    for (const [x, y] of eggs) {
      oval(c, x, y, 0.17, 0.215, '#FFF3D6', 0.055);
      for (const [dx, dy, r] of [[-0.06, -0.06, 0.035], [0.06, 0.02, 0.045], [-0.03, 0.1, 0.03]] as const) oval(c, x + dx, y + dy, r, r, '#E07A4A', 0);
    }
    curve(c, 'M-.58 -.1C-.3 .1 .3 .1 .6 -.1 .5 .2 -.46 .22 -.58 -.1Z', '#D2A463', 0.06);
    line(c, [[-0.34, 0.06], [-0.1, 0.1]], '#8A5F30', 0.035);
    line(c, [[0.08, 0.1], [0.34, 0.04]], '#8A5F30', 0.035);
    return;
  }
  const [base, light, berry] =
    biome === SNOW ? ['#3C8573', '#5BA890', '#E8362F'] : biome === JUNGLE ? ['#2C7D43', '#57B35F', '#FF9A2B'] : biome === LAVA ? ['#6B3040', '#96475A', '#FFC93A'] : ['#3E9E4B', '#67C46A', '#E8362F'];
  poly(c, [[-0.1, 0.12], [-0.08, -0.2], [0.1, -0.2], [0.13, 0.12]], BARK, 0.06);
  if (biome === JUNGLE) {
    // Folhas largas em leque
    for (const [a, len] of [[-2.7, 0.7], [-0.44, 0.7], [-2.2, 0.86], [-0.94, 0.86], [-1.57, 0.9]] as const) {
      c.save();
      c.translate(0, -0.1);
      c.rotate(a);
      curve(c, `M0 0C${len * 0.3} -.26 ${len * 0.8} -.22 ${len} 0 ${len * 0.8} .22 ${len * 0.3} .26 0 0Z`, a === -1.57 ? light : base, 0.06, 0.05);
      line(c, [[0.08, 0], [len * 0.8, 0]], light, 0.035);
      c.restore();
    }
  } else {
    curve(c, 'M-.64 -.02C-.86 -.24 -.72 -.56 -.44 -.56 -.4 -.94 .22 -1.02 .36 -.62 .7 -.66 .84 -.26 .62 -.02 .4 .1 -.42 .1 -.64 -.02Z', base, 0.07, 0.09);
    curve(c, 'M-.42 -.36C-.46 -.6 -.2 -.62 -.1 -.52 0 -.84 .24 -.78 .26 -.58 .2 -.46 -.2 -.3 -.42 -.36Z', light, 0);
  }
  if (biome === SNOW) curve(c, 'M-.6 -.42C-.56 -.58 -.44 -.56 -.42 -.58 -.36 -.92 .2 -1 .34 -.64 .5 -.66 .62 -.58 .66 -.44 .5 -.52 .42 -.4 .28 -.5 .14 -.4 0 -.54 -.14 -.42 -.3 -.52 -.44 -.36 -.6 -.42Z', '#FFFFFF', 0.05, 0.05);
  for (const [x, y] of fruit) apple(c, x, y, 0.15, berry);
}
export function twig(c: C): void {
  curve(c, 'M-.3 .08C-.36 -.1 -.2 -.2 -.08 -.16 -.02 -.28 .18 -.24 .2 -.12 .34 -.1 .34 .04 .28 .08Z', '#9AA86A', 0.06);
}

const PEAKS: readonly (readonly [top: string, mid: string, low: string])[] = [
  ['#A7D86C', '#B9A28C', '#6E5A55'],
  ['#E09A64', '#C06C44', '#8F4A30'],
  ['#FFFFFF', '#A9C4DE', '#7596B8'],
  ['#7FCB62', '#8C9A92', '#46525A'],
  ['#6E5A74', '#4C3B54', '#33263C'],
  ['#B4C65E', '#B98A6C', '#6F4A45'],
];
/** Montanha que não se atravessa. Três formatos, seis climas. */
export function mesa(c: C, biome: number, v: number): void {
  const [top, mid, low] = PEAKS[biome];
  // Sombra larga no pé: separa a rocha do chão e das árvores, e diz "parede" de longe.
  c.fillStyle = 'rgba(27,16,52,.34)';
  c.beginPath();
  c.ellipse(0.02, 0.39, v === 1 ? 0.9 : 0.97, 0.16, 0, 0, Math.PI * 2);
  c.fill();
  const block = (pts: Pt[], shade: Pt[], cap: Pt[]) => {
    poly(c, pts, mid);
    poly(c, shade, low, 0);
    poly(c, pts, NONE);
    poly(c, cap, top);
    // Beira clara no alto: a pedra ganha volume sem mais desenho.
    line(c, [[cap[0][0] + 0.1, cap[0][1] - 0.02], [cap[1][0] + 0.03, cap[1][1] + 0.09], [cap[2][0] - 0.06, cap[2][1] + 0.09]], tone(top, 0.45), 0.05);
  };
  if (v === 0) {
    block([[-0.84, 0.42], [-0.7, -0.5], [0.66, -0.5], [0.86, 0.42]], [[-0.84, 0.42], [-0.7, -0.5], [-0.34, -0.5], [-0.42, 0.42]], [[-0.76, -0.4], [-0.5, -0.86], [0.42, -0.9], [0.74, -0.42], [0.3, -0.24], [-0.02, -0.34], [-0.32, -0.22]]);
  } else if (v === 1) {
    block([[-0.78, 0.42], [-0.52, -0.96], [0.4, -0.96], [0.78, 0.42]], [[-0.78, 0.42], [-0.52, -0.96], [-0.2, -0.96], [-0.3, 0.42]], [[-0.58, -0.88], [-0.32, -1.28], [0.26, -1.3], [0.48, -0.9], [0.2, -0.68], [0, -0.84], [-0.3, -0.66]]);
  } else {
    block([[-0.9, 0.42], [-0.74, -0.18], [0.1, -0.24], [0.2, 0.42]], [[-0.9, 0.42], [-0.74, -0.18], [-0.5, -0.2], [-0.56, 0.42]], [[-0.78, -0.12], [-0.5, -0.46], [0.02, -0.46], [0.16, -0.16], [-0.3, 0]]);
    block([[-0.1, 0.44], [0.04, -0.6], [0.72, -0.6], [0.9, 0.44]], [[-0.1, 0.44], [0.04, -0.6], [0.26, -0.6], [0.22, 0.44]], [[-0.04, -0.52], [0.2, -0.92], [0.62, -0.92], [0.82, -0.54], [0.4, -0.36]]);
  }
  const x = v === 2 ? 0.5 : 0.24;
  if (biome === LAVA) {
    line(c, [[x, v === 1 ? -0.66 : -0.26], [x - 0.06, -0.04], [x + 0.08, 0.14], [x, 0.36]], '#FF6A1E', 0.1);
    line(c, [[x, v === 1 ? -0.62 : -0.22], [x - 0.06, -0.04], [x + 0.08, 0.14], [x, 0.34]], '#FFD25A', 0.04);
  } else {
    line(c, [[x, 0], [x + 0.26, 0]], low, 0.05);
    line(c, [[x + 0.12, 0.2], [x + 0.32, 0.2]], low, 0.05);
  }
  if (biome === JUNGLE) rod(c, [[-0.16, -0.3], [-0.14, 0.1]], '#57B35F', 0.04, 0.045);
  if (biome === ANCIENT && v < 2) {
    // Costelas presas na encosta
    curve(c, 'M-.5 -.06C-.34 -.14 -.1 -.14 .04 -.04', null, 0.09);
    curve(c, 'M-.5 -.06C-.34 -.14 -.1 -.14 .04 -.04', '#FFF3D6', 0, 0);
    for (const x of [-0.42, -0.27, -0.12]) rod(c, [[x, -0.1], [x - 0.05, 0.08], [x + 0.02, 0.22]], '#FFF3D6', 0.05, 0.035);
  }
}

/** Enfeite no chão: não bloqueia nem rende nada. */
export function deco(c: C, biome: number, v: number): void {
  if (biome === FIELD) {
    if (v === 0) {
      for (const [x, y, f] of [[-0.18, 0, '#FFFFFF'], [0.12, -0.1, '#FFD95A'], [0.2, 0.1, '#FF8FBE']] as const) {
        line(c, [[x, y + 0.12], [x, y]], '#3E8E3A', 0.035);
        for (const [dx, dy] of [[-0.05, 0], [0.05, 0], [0, -0.05], [0, 0.05]] as const) oval(c, x + dx, y + dy, 0.045, 0.045, f, 0);
        oval(c, x, y, 0.03, 0.03, '#F29A1B', 0);
      }
    } else for (const [x, l] of [[-0.14, -0.08], [0, 0], [0.14, 0.09]] as const) curve(c, `M${x - 0.05} .12C${x} -.04 ${x + l} -.12 ${x + l * 1.6} -.24 ${x + l + 0.06} -.08 ${x + 0.06} .04 ${x + 0.05} .12Z`, '#57A845', 0);
  } else if (biome === DESERT) {
    if (v === 0) {
      rod(c, [[-0.2, 0.04], [0.2, -0.04]], '#FFF6E0', 0.055, 0.04);
      for (const [x, y] of [[-0.23, 0], [-0.21, 0.09], [0.21, -0.09], [0.24, 0]] as const) oval(c, x, y, 0.05, 0.05, '#FFF6E0', 0);
    } else {
      oval(c, -0.12, 0, 0.1, 0.07, '#CFA05E', 0);
      oval(c, 0.1, 0.05, 0.07, 0.05, '#DDB676', 0);
    }
  } else if (biome === SNOW) {
    if (v === 0) curve(c, 'M-.3 .1C-.26 -.08 -.08 -.12 0 -.06 .1 -.2 .28 -.1 .32 .1Z', '#FFFFFF', 0.045);
    else for (const [x, y, h] of [[-0.1, 0.08, 0.3], [0.08, 0.1, 0.22]] as const) poly(c, [[x - 0.07, y], [x, y - h], [x + 0.07, y]], '#A8DCF5', 0.04);
  } else if (biome === JUNGLE) {
    if (v === 0) {
      poly(c, [[-0.05, 0.1], [-0.04, -0.06], [0.05, -0.06], [0.06, 0.1]], '#FFF3D6', 0.04);
      curve(c, 'M-.2 -.04C-.18 -.3 .2 -.3 .22 -.04Z', '#E8362F', 0.05);
      for (const [x, y] of [[-0.08, -0.12], [0.08, -0.18]] as const) oval(c, x, y, 0.035, 0.03, '#FFFFFF', 0);
    } else for (const a of [-2.5, -2, -1.57, -1.1, -0.6]) line(c, [[0, 0.1], [Math.cos(a) * 0.3, 0.1 + Math.sin(a) * 0.3]], '#2C7D43', 0.055);
  } else if (biome === ANCIENT) {
    if (v === 0) {
      // Pegada de três dedos
      for (const [x, y, r] of [[-0.17, -0.1, -0.5], [0, -0.16, 0], [0.17, -0.1, 0.5]] as const) oval(c, x, y, 0.06, 0.13, 'rgba(94,74,40,.55)', 0, r);
      oval(c, 0, 0.05, 0.13, 0.1, 'rgba(94,74,40,.55)', 0);
    } else for (const a of [-2.6, -2.1, -1.57, -1.05, -0.55]) line(c, [[0, 0.12], [Math.cos(a) * 0.2, 0.06 + Math.sin(a) * 0.26], [Math.cos(a) * 0.36, 0.12 + Math.sin(a) * 0.24]], '#2B9A80', 0.055);
  } else if (v === 0) {
    line(c, [[-0.26, -0.02], [-0.08, 0.05], [0.06, -0.05], [0.28, 0.03]], '#FF7A1E', 0.075);
    line(c, [[-0.24, -0.02], [-0.08, 0.05], [0.06, -0.05], [0.26, 0.03]], '#FFD25A', 0.03);
  } else {
    oval(c, -0.1, 0.02, 0.1, 0.07, '#43344A', 0);
    oval(c, 0.12, -0.03, 0.08, 0.06, '#5A4862', 0);
  }
}

/** O que se vê no raso: coral, e na areia: concha e estrela. Chapados: não parecem obstáculo. */
export function sand(c: C, v: number): void {
  if (v === 0) {
    curve(c, 'M-.16 .08C-.2 -.12 -.08 -.2 0 -.2 .1 -.2 .2 -.1 .16 .08Z', '#FFD0C2', 0.04, 0.03);
    for (const x of [-0.07, 0, 0.07]) line(c, [[x * 0.5, 0.06], [x * 1.3, -0.13]], '#E08A78', 0.028);
  } else {
    const pts: Pt[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 ? 0.08 : 0.2;
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.86]);
    }
    poly(c, pts, '#FF8A5A', 0.04);
  }
}
export function coral(c: C, v: number): void {
  c.globalAlpha = 0.5;
  if (v === 0) for (const [x, y, r, f] of [[-0.18, 0.04, 0.13, '#FF9FB0'], [0.06, -0.06, 0.17, '#FFB487'], [0.24, 0.08, 0.1, '#FF9FB0']] as const) oval(c, x, y, r, r * 0.7, f, 0);
  else for (const [x, l] of [[-0.18, -0.06], [0, 0.03], [0.18, 0.08]] as const) curve(c, `M${x - 0.05} .16C${x} .02 ${x + l - 0.06} -.06 ${x + l} -.24 ${x + l + 0.08} -.08 ${x + 0.07} .02 ${x + 0.05} .16Z`, '#1E8F78', 0);
  c.globalAlpha = 1;
}

/** Beira da água: junco, taboa na selva ou bloco de gelo na neve. */
export function shore(c: C, biome: number): void {
  if (biome === SNOW) {
    curve(c, 'M-.36 .02 -.24 -.16 .1 -.2 .34 -.06 .26 .1 -.2 .12Z', '#FFFFFF', 0.05);
    return;
  }
  const stem = biome === JUNGLE ? '#2F8A48' : '#4FA84A';
  for (const [x, h, l] of [[-0.2, 0.62, -0.08], [0.02, 0.86, 0.02], [0.22, 0.58, 0.1]] as const) {
    rod(c, [[x, 0.05], [x + l * 0.3, -h * 0.5], [x + l, -h]], stem, 0.05, 0.045);
    if (biome === JUNGLE) curve(c, `M${x + l - 0.06} ${-h + 0.1}L${x + l - 0.06} ${-h - 0.18}C${x + l - 0.04} ${-h - 0.26} ${x + l + 0.04} ${-h - 0.26} ${x + l + 0.06} ${-h - 0.18}L${x + l + 0.06} ${-h + 0.1}Z`, '#8A4E28', 0.045, 0.03);
    else curve(c, `M${x + l - 0.17} ${-h - 0.02}C${x + l - 0.12} ${-h - 0.26} ${x + l + 0.12} ${-h - 0.26} ${x + l + 0.17} ${-h - 0.02}Z`, '#9BD46A', 0.05, 0.04);
  }
}
