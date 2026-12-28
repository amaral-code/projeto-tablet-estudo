import { ANCIENT, DESERT, FIELD, JUNGLE, LAVA, SNOW } from '../../config/biomes';
import { NONE, curve, gleam, line, oval, poly, rod, type C, type Pt, tone } from './brush';
import { INK } from './icons';
import { strands, tufts, within } from './textures';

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

/**
 * Copa feita de tufos, do fundo para a frente: cada um tem a sombra embaixo, a luz em cima e umas folhas soltas. O contorno
 * é um só, em volta de todos.
 */
type Ball = readonly [x: number, y: number, r: number];
function clumps(c: C, balls: readonly Ball[], color: string, edge = 0.075): void {
  const disc = (x: number, y: number, rx: number, ry: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  };
  for (const [x, y, r] of balls) disc(x, y, r + edge, r * 0.93 + edge, INK);
  balls.forEach(([x, y, r], i) => {
    // Quem está atrás fica um pouco mais escuro: a copa ganha fundo.
    const own = tone(color, -0.13 + (0.2 * i) / balls.length);
    disc(x, y, r, r * 0.93, tone(own, -0.28));
    disc(x - r * 0.07, y - r * 0.12, r * 0.88, r * 0.78, own);
    disc(x - r * 0.24, y - r * 0.36, r * 0.52, r * 0.36, tone(own, 0.2));
    // Folhas soltas: claras em cima, escuras embaixo, cada uma para um lado.
    const u = Math.min(0.075, r * 0.2);
    for (const [dx, dy, a, lit] of [[-0.46, -0.24, -0.7, 1], [-0.1, -0.58, 0.3, 1], [0.34, -0.3, 0.9, 1], [-0.2, 0.22, 0.6, 0], [0.44, 0.3, -0.5, 0]] as const) {
      c.fillStyle = tone(own, lit ? 0.36 : -0.22);
      c.beginPath();
      c.ellipse(x + dx * r, y + dy * r, u, u * 0.5, a + i, 0, Math.PI * 2);
      c.fill();
    }
  });
}
/** Capim no pé: prende a árvore e a pedra no chão. */
function foot(c: C, color: string, spots: readonly (readonly [number, number])[]): void {
  for (const [x, y] of spots) tufts(c, [[x - 0.05, y, -0.07, -0.13, 0.035], [x + 0.05, y, 0.07, -0.12, 0.035], [x, y, 0, -0.18, 0.035]], color, 0.04);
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
  curve(c, 'M-.28 .1C-.14 .02 -.13 -.2 -.12 -.74L.14 -.74C.12 -.3 .16 0 .3 .1 .2 .08 .14 .08 .08 .13 .02 .08 -.06 .07 -.1 .12 -.16 .08 -.22 .08 -.28 .1Z', BARK);
  strands(c, [[-0.04, 0, -0.02, -0.2, -0.04, -0.46], [0.07, -0.04, 0.05, -0.18, 0.07, -0.34]], BARK_DARK, 0.042);
  strands(c, [[-0.08, -0.12, -0.07, -0.26, -0.08, -0.4]], tone(BARK, 0.3), 0.03);
  const at = (list: readonly Ball[]) => list.map(([x, y, r]): Ball => [x * s, y, r]);
  clumps(c, at([[0.12, -1.42, 0.38], [-0.56, -0.98, 0.31], [0.58, -0.96, 0.32], [-0.3, -1.3, 0.36], [0.4, -1.24, 0.34], [-0.24, -0.86, 0.32], [0.26, -0.84, 0.32], [0.02, -1.08, 0.36]]), '#55B048');
  foot(c, '#6FBF4C', v ? [[-0.3, 0.13]] : [[0.32, 0.13], [-0.3, 0.12]]);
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
    // Nervuras da folha
    strands(c, [0.28, 0.44, 0.6].map((k) => [len * k, -0.05, len * (k + 0.04), 0.01, len * (k + 0.02), 0.06] as const), tone(fill, -0.3), 0.026);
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
    // Agulhas
    strands(c, [-0.62, -0.3, 0.02, 0.34, 0.66].map((k) => [w * k * 0.92, y - 0.12 - (1 - Math.abs(k)) * 0.05, w * k, y - 0.06, w * k * 1.08, y - 0.005] as const), tone(fill, -0.32), 0.035);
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
  clumps(c, ([[0.06, -1.5, 0.36], [-0.66, -1.02, 0.31], [0.72, -1.04, 0.32], [-0.36, -1.32, 0.36], [0.44, -1.32, 0.36], [-0.34, -0.9, 0.32], [0.34, -0.9, 0.33], [0, -1.12, 0.38]] as const).map(([x, y, r]): Ball => [x * s, y, r]), '#2F8A49', 0.08);
  // Cipós e flores
  for (const [x, h] of [[-0.54, 0.38], [0.36, 0.44], [0.62, 0.3]] as const) rod(c, [[x * s, -0.78], [x * s + 0.03, -0.78 + h]], '#57B35F', 0.035, 0.045);
  oval(c, -0.52 * s, -0.42, 0.07, 0.07, '#FF7FB0', 0.04);
  oval(c, 0.38 * s, -0.36, 0.07, 0.07, '#FFD95A', 0.04);
  strands(c, [[0.02, -0.02, 0.04, -0.2, 0.02, -0.36]], tone('#8F5A34', 0.28), 0.035);
  foot(c, '#3F9A4E', [[-0.36, 0.14], [0.42, 0.14]]);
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
  // Sombra no pé, lascas claras nas quinas e o que cresce em cada região.
  within(c, 'M-.7 .14 -.62 -.34 -.36 -.68 .06 -.74 .38 -.42 .42 .16Z', () => curve(c, 'M-.8 .02C-.4 -.04 0 .06 .5 -.02L.5 .3 -.8 .3Z', tone(side, -0.2), 0));
  strands(c, [[-0.34, -0.27, -0.16, -0.34, -0.03, -0.4], [-0.58, -0.32, -0.46, -0.28, -0.36, -0.27]], tone(top, 0.5), 0.032);
  strands(c, [[0.08, -0.12, 0.02, -0.04, 0.06, 0.06], [-0.2, -0.16, -0.16, -0.08, -0.22, 0]], tone(front, -0.28), 0.032);
  if (biome === FIELD || biome === JUNGLE) {
    const moss = biome === FIELD ? '#7DB84E' : '#4E9A4A';
    curve(c, 'M-.44 -.6C-.3 -.74 -.02 -.76 .1 -.7 .06 -.6 .02 -.58 -.02 -.5 -.08 -.6 -.14 -.52 -.2 -.46 -.26 -.56 -.36 -.52 -.44 -.6Z', moss, 0.04, 0.03);
    foot(c, moss, [[-0.62, 0.17], [0.06, 0.2]]);
  } else if (biome === SNOW) curve(c, 'M-.48 -.56C-.36 -.78 .1 -.86 .3 -.56 .2 -.56 .16 -.48 .08 -.5 0 -.46 -.06 -.54 -.16 -.5 -.26 -.44 -.36 -.54 -.48 -.56Z', '#FFFFFF', 0.045, 0.03);
  else if (biome === DESERT) for (const y of [-0.16, 0]) strands(c, [[-0.3, y, 0, y + 0.03, 0.2, y - 0.02]], tone(front, -0.18), 0.04);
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
    biome === SNOW ? ['#3C8573', '#5BA890', '#E8362F'] : biome === JUNGLE ? ['#2C7D43', '#57B35F', '#FF9A2B'] : biome === LAVA ? ['#6B3040', '#96475A', '#FFC93A'] : ['#46A848', '#67C46A', '#E8362F'];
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
    clumps(c, [[0, -0.62, 0.32], [-0.46, -0.3, 0.28], [0.48, -0.3, 0.28], [-0.24, -0.48, 0.27], [0.28, -0.46, 0.27], [-0.2, -0.16, 0.25], [0.2, -0.16, 0.25]], base, 0.07);
    if (biome === FIELD) foot(c, light, [[-0.5, 0.12], [0.52, 0.12]]);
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
/** Riscos deitados da parede: altura, começo e fim em partes da largura, e grossura. */
const STRATA = [[-0.42, 0.56, 0.9, 0.04], [-0.14, 0.42, 0.72, 0.045], [-0.02, 0.06, 0.24, 0.045], [0.12, 0.66, 0.94, 0.045], [0.24, 0.1, 0.3, 0.05], [0.3, 0.44, 0.62, 0.045]] as const;
/** O que pende da beira do alto: capim, gelo ou areia. */
function fringe(c: C, biome: number, cap: readonly Pt[], top: string): void {
  // A beira de baixo é a volta do polígono, da direita para a esquerda.
  const rim = cap.slice(3).concat([cap[0]]);
  if (biome === LAVA || rim.length < 2) return;
  const dark = biome === SNOW ? '#D6EEFA' : tone(top, -0.16);
  const drop = biome === DESERT ? 0.07 : 0.13;
  for (let i = 0; i + 1 < rim.length; i++) {
    const [x0, y0] = rim[i];
    const [x1, y1] = rim[i + 1];
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 0.15));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      tufts(c, [[x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0.02, 0.01, drop * (0.7 + ((k * 5 + i * 3) % 4) * 0.2), 0.06]], dark, 0.04);
    }
  }
}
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
    // Camadas da rocha: riscos deitados que acompanham a parede, uma luz na quina e rachaduras.
    const [[lx, ly], [tx, ty], [rx, ry], [bx]] = pts;
    const wide = (y: number, k: number) => {
      const t = (y - ty) / (ly - ty);
      const from = tx + (lx - tx) * t;
      return from + (rx + (bx - rx) * t - from) * k;
    };
    for (const [y, a, b, w] of STRATA) if (y > ry + 0.3) strands(c, [[wide(y, a), y, wide(y, (a + b) / 2), y + 0.035, wide(y, b), y - 0.01]], a < 0.3 ? tone(low, -0.2) : tone(mid, -0.2), w);
    strands(c, [[shade[2][0], shade[2][1], (shade[2][0] + shade[3][0]) / 2 + 0.02, (shade[2][1] + shade[3][1]) / 2, shade[3][0], shade[3][1]]], tone(mid, 0.28), 0.045);
    poly(c, pts, NONE);
    fringe(c, biome, cap, top);
    poly(c, cap, top, biome === LAVA ? undefined : 0, 0.07);
    // Com franja, só o alto leva contorno: embaixo quem termina a forma são os tufos.
    if (biome !== LAVA) line(c, [cap[3], cap[2], cap[1], cap[0]], INK, 0.07);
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
