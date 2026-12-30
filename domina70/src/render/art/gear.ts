import type { EmpireLook } from '../../config/empires';
import type { HatId, PantsId, ShoesId } from '../../config/wear';
import { curve, gleam, line, oval, poly, tone, type C, type Pt } from './brush';
import { INK } from './icons';
import { dots, stitches, strands, within } from './textures';

/** As peças do Passe de Estilo, por cima do corpo de `people.ts`: calça e tênis nas pernas, chapéu na cabeça. */
const GOLD = '#FFC21A';

/** Cor da calça, cor do detalhe e o jeito dele. */
const LEGS: Record<PantsId, readonly [cloth: string, mark: string, kind: 'side' | 'cross' | 'spots' | 'glow']> = {
  jeans: ['#3F6FB5', '#A9C8F5', 'side'],
  moletom: ['#3A3350', '#FFFFFF', 'side'],
  xadrez: ['#D8373B', '#FFE08A', 'cross'],
  camuflada: ['#6E8B45', '#3C4F2A', 'spots'],
  gelo: ['#8FE3FF', '#FFFFFF', 'glow'],
  lava: ['#3A2230', '#FF7A2B', 'glow'],
  dourada: [GOLD, '#FFF3B0', 'glow'],
};
export const legColor = (id: PantsId): string => LEGS[id][0];

/** O desenho da calça sobre uma perna já pintada: `path` vai do quadril ao tornozelo. */
export function legMark(c: C, id: PantsId | null, path: readonly Pt[]): void {
  if (!id) return;
  const [cloth, mark, kind] = LEGS[id];
  const at = (k: number): Pt => {
    const n = (path.length - 1) * k;
    const i = Math.min(path.length - 2, Math.floor(n));
    const [a, b] = [path[i], path[i + 1]];
    return [a[0] + (b[0] - a[0]) * (n - i), a[1] + (b[1] - a[1]) * (n - i)];
  };
  if (kind === 'side') return line(c, [0.1, 0.5, 0.9].map((k) => { const [x, y] = at(k); return [x + 0.035, y] as const; }), mark, 0.036);
  if (kind === 'cross') {
    for (const k of [0.3, 0.72]) {
      const [x, y] = at(k);
      line(c, [[x - 0.06, y], [x + 0.06, y]], mark, 0.026);
    }
    return line(c, [at(0.08), at(0.92)], tone(cloth, -0.4), 0.026);
  }
  if (kind === 'spots') return dots(c, [[...at(0.2), 0.036], [at(0.55)[0] + 0.035, at(0.55)[1], 0.03], [at(0.82)[0] - 0.03, at(0.82)[1], 0.034]], mark);
  const [a, b, d] = [at(0.12), at(0.5), at(0.88)];
  line(c, [[a[0] - 0.03, a[1]], [b[0] + 0.035, b[1] - 0.01], [b[0] - 0.03, b[1] + 0.03], [d[0] + 0.02, d[1]]], mark, 0.034);
}

/** Do cinto até as pernas: sem isto a calça ficaria escondida embaixo da túnica. */
export function hips(c: C, id: PantsId): void {
  const [cloth, mark, kind] = LEGS[id];
  const d = 'M-.36 -.42L.37 -.42 .385 -.15C.28 -.115 .14 -.115 .06 -.14L.01 -.2 -.04 -.14C-.12 -.115 -.28 -.115 -.375 -.15Z';
  curve(c, d, cloth, 0.055);
  within(c, d, () => {
    if (kind === 'side') for (const x of [-0.31, 0.325]) line(c, [[x, -0.44], [x, -0.1]], mark, 0.05);
    else if (kind === 'cross') {
      for (const x of [-0.24, -0.08, 0.1, 0.26]) line(c, [[x, -0.44], [x, -0.1]], mark, 0.026);
      line(c, [[-0.4, -0.24], [0.4, -0.24]], tone(cloth, -0.4), 0.036);
    } else if (kind === 'spots') dots(c, [[-0.27, -0.25, 0.055], [-0.1, -0.19, 0.04], [0.13, -0.27, 0.045], [0.3, -0.2, 0.055]], mark);
    else for (const x of [-0.22, 0.24]) line(c, [[x - 0.1, -0.3], [x, -0.2], [x + 0.04, -0.27], [x + 0.12, -0.15]], mark, 0.036);
  });
  line(c, [[0.01, -0.3], [0.01, -0.2]], tone(cloth, -0.45), 0.03);
}

/** A calça sozinha, de pé, para a vitrine. */
export function trousers(c: C, id: PantsId): void {
  for (const x of [-0.19, 0.2]) {
    poly(c, [[x - 0.13, -0.3], [x + 0.13, -0.3], [x + 0.12, 0.08], [x - 0.12, 0.08]], legColor(id), 0.05);
    legMark(c, id, [[x, -0.12], [x, 0.04]]);
  }
  hips(c, id);
  poly(c, [[-0.37, -0.46], [0.38, -0.46], [0.38, -0.38], [-0.37, -0.38]], tone(legColor(id), -0.35), 0.045, 0.015);
}

/** Cor do tênis, da sola e do detalhe. */
const FEET: Record<ShoesId, readonly [body: string, sole: string, mark: string]> = {
  branco: ['#FFFFFF', '#4FB3FF', '#8E93A8'],
  vermelho: ['#E8362F', '#FFFFFF', '#FFFFFF'],
  galocha: ['#FFC94A', '#D98A1C', '#FFF3B0'],
  cano: ['#3A3350', '#FFFFFF', '#5BE0B0'],
  neon: ['#B6FF3D', '#23202E', '#FF4FA3'],
  foguete: ['#DCE4F4', '#E8362F', '#4FB3FF'],
  dourado: [GOLD, '#FFFFFF', '#B9781C'],
};
export const shoeColor = (id: ShoesId): string => FEET[id][0];
export const soleColor = (id: ShoesId): string => FEET[id][1];

/** Um pé de tênis no lugar da bota: mais gordinho, com sola grossa, língua e listra. */
export function shoe(c: C, id: ShoesId, x0: number, x1: number, toe: number): void {
  const [body, sole, mark] = FEET[id];
  const high = id === 'cano' || id === 'galocha' ? -0.2 : -0.145;
  // O bico aponta para onde o pé aponta.
  const front = toe >= 0 ? x1 + toe + 0.035 : x1 + 0.01;
  const heel = toe >= 0 ? x0 - 0.02 : x0 + toe - 0.03;
  if (id === 'foguete') {
    // Chaminha saindo do calcanhar.
    curve(c, `M${heel + 0.02} -.09C${heel - 0.1} -.12 ${heel - 0.12} -.03 ${heel - 0.2} -.03 ${heel - 0.1} .03 ${heel - 0.04} .03 ${heel + 0.02} 0Z`, '#FF8A2B', 0.03, 0.02);
    oval(c, heel - 0.045, -0.035, 0.035, 0.024, '#FFF3B0', 0);
  }
  poly(c, [[x0 + 0.005, high], [x1 - 0.005, high], [x1 + 0.005, -0.105], [front, -0.055], [front, 0.0], [heel, 0.0]], body, 0.05);
  poly(c, [[heel, -0.03], [front + 0.005, -0.03], [front, 0.025], [heel + 0.005, 0.025]], sole, 0.036, 0.012);
  const mid = (x0 + x1) / 2;
  if (id === 'galocha') return line(c, [[x0 + 0.03, high + 0.03], [x1 - 0.03, high + 0.03]], mark, 0.032);
  line(c, [[mid - 0.045, -0.055], [mid + 0.01, -0.1]], mark, 0.028);
  line(c, [[mid + 0.02, -0.052], [mid + 0.075, -0.095]], mark, 0.028);
  if (id === 'dourado') gleam(c, front - 0.05, -0.06, 0.022, 0.012, 0, 0.95);
}

/** O cabelo que aparece embaixo do chapéu, com volume dos lados. */
const HAIR = 'M-.46 -1.12C-.58 -1.6 -.38 -1.84 .02 -1.84 .42 -1.84 .62 -1.6 .5 -1.12 .47 -1.28 .42 -1.36 .32 -1.37 .1 -1.44 -.08 -1.44 -.28 -1.37 -.38 -1.36 -.43 -1.28 -.46 -1.12Z';
export function mop(c: C, hair: string): void {
  curve(c, HAIR, hair, 0.06);
  within(c, HAIR, () => {
    strands(c, [[-0.24, -1.8, -0.42, -1.6, -0.42, -1.3], [0.28, -1.8, 0.46, -1.6, 0.46, -1.3], [0.0, -1.84, -0.06, -1.62, -0.1, -1.42]], tone(hair, -0.3), 0.034);
    strands(c, [[-0.12, -1.82, -0.27, -1.62, -0.3, -1.42], [0.16, -1.82, 0.28, -1.62, 0.26, -1.42]], tone(hair, 0.42), 0.034);
  });
}

export function hat(c: C, look: EmpireLook, id: HatId): void {
  if (id === 'bone') {
    // Boné com a aba para a frente e o botão no alto
    const cap = 'M-.48 -1.4C-.54 -1.98 .56 -1.98 .52 -1.4 .2 -1.48 -.18 -1.48 -.48 -1.4Z';
    curve(c, cap, '#2F7FE0');
    within(c, cap, () => {
      curve(c, 'M-.2 -2C-.3 -1.8 -.3 -1.6 -.26 -1.3L.32 -1.3C.36 -1.6 .34 -1.8 .24 -2Z', '#FFFFFF', 0.03, 0);
    });
    curve(c, cap, null);
    curve(c, 'M-.36 -1.44C0 -1.54 .5 -1.52 .84 -1.36 .9 -1.28 .82 -1.24 .72 -1.26 .4 -1.34 -.04 -1.36 -.36 -1.32Z', '#2F7FE0', 0.06);
    oval(c, 0.02, -1.86, 0.06, 0.045, GOLD, 0.035);
    poly(c, [[0.02, -1.76], [0.07, -1.66], [0.17, -1.65], [0.1, -1.58], [0.12, -1.49], [0.02, -1.53], [-0.08, -1.49], [-0.06, -1.58], [-0.13, -1.65], [-0.03, -1.66]], '#E8362F', 0.034, 0.02);
  } else if (id === 'gorro') {
    const cap = 'M-.48 -1.42C-.5 -1.96 .52 -1.96 .52 -1.42Z';
    curve(c, cap, '#5BB8A6');
    within(c, cap, () => {
      for (const [y, color] of [[-1.62, '#FFFFFF'], [-1.76, '#F0802E']] as const) line(c, [[-0.5, y], [-0.37, y - 0.05], [-0.24, y], [-0.11, y - 0.05], [0.02, y], [0.15, y - 0.05], [0.28, y], [0.41, y - 0.05], [0.54, y]], color, 0.05);
    });
    curve(c, cap, null);
    poly(c, [[-0.52, -1.52], [0.55, -1.52], [0.55, -1.34], [-0.52, -1.34]], '#F0802E', 0.055);
    for (let k = 0; k < 9; k++) line(c, [[-0.43 + k * 0.112, -1.48], [-0.43 + k * 0.112, -1.38]], '#C0601A', 0.028);
    oval(c, 0.02, -1.95, 0.17, 0.16, '#FFFFFF', 0.055);
    strands(c, [[-0.08, -2.0, -0.03, -1.95, -0.07, -1.89], [0.08, -2.02, 0.12, -1.96, 0.09, -1.9], [0.0, -1.9, 0.03, -1.87, 0.06, -1.89]], '#C9D2E6', 0.028);
  } else if (id === 'palha') {
    curve(c, 'M-.8 -1.36C-.5 -1.56 .54 -1.56 .84 -1.36 .56 -1.2 -.52 -1.2 -.8 -1.36Z', '#F2CB6B');
    strands(c, [[-0.7, -1.35, 0.0, -1.22, 0.74, -1.35], [-0.6, -1.42, -0.3, -1.33, 0.02, -1.31]], '#C99A3A', 0.028);
    const top = 'M-.38 -1.42C-.4 -1.92 .44 -1.92 .42 -1.42 .16 -1.34 -.12 -1.34 -.38 -1.42Z';
    curve(c, top, '#F2CB6B');
    within(c, top, () => {
      for (const y of [-1.8, -1.7, -1.6]) strands(c, [[-0.4, y, 0.02, y + 0.08, 0.44, y]], '#D9A94A', 0.026);
    });
    curve(c, top, null);
    poly(c, [[-0.39, -1.53], [0.43, -1.53], [0.43, -1.41], [-0.39, -1.41]], look.color, 0.045);
    line(c, [[0.5, -1.4], [0.72, -1.62]], '#7FA84A', 0.035);
  } else if (id === 'festa') {
    const cone = 'M-.34 -1.44L.06 -2.28 .4 -1.44C.16 -1.35 -.1 -1.35 -.34 -1.44Z';
    curve(c, cone, '#FF4FA3');
    within(c, cone, () => {
      for (const y of [-1.5, -1.76, -2.02]) line(c, [[-0.5, y + 0.12], [0.6, y - 0.14]], '#FFE27A', 0.075);
      dots(c, [[0.0, -1.62, 0.036], [0.2, -1.52, 0.03], [0.08, -1.86, 0.03]], '#5BE0FF');
    });
    curve(c, cone, null);
    for (const [x, y, color] of [[-0.05, -2.33, '#5BE0FF'], [0.17, -2.33, '#FFE27A'], [0.06, -2.25, '#FFFFFF']] as const) oval(c, x, y, 0.085, 0.08, color, 0.04);
  } else if (id === 'cartola') {
    curve(c, 'M-.66 -1.38C-.4 -1.5 .44 -1.5 .7 -1.38 .5 -1.24 -.46 -1.24 -.66 -1.38Z', '#2F2A48');
    curve(c, 'M-.38 -1.4L-.44 -2.16C-.2 -2.26 .26 -2.26 .48 -2.16L.42 -1.4C.18 -1.32 -.14 -1.32 -.38 -1.4Z', '#3A3460');
    curve(c, 'M-.44 -2.16C-.2 -2.26 .26 -2.26 .48 -2.16 .26 -2.08 -.2 -2.08 -.44 -2.16Z', '#544C86', 0.045);
    poly(c, [[-0.4, -1.58], [0.44, -1.58], [0.43, -1.42], [-0.39, -1.42]], look.color, 0.045);
    poly(c, [[0.12, -1.6], [0.3, -1.6], [0.3, -1.4], [0.12, -1.4]], GOLD, 0.036, 0.02);
    gleam(c, -0.28, -1.82, 0.03, 0.15, 0.06, 0.45);
  } else if (id === 'viking') {
    for (const s of [-1, 1]) {
      const x = (v: number) => 0.02 + s * v;
      curve(c, `M${x(0.4)} -1.5C${x(0.72)} -1.46 ${x(0.94)} -1.72 ${x(0.84)} -2.1 ${x(0.74)} -1.88 ${x(0.56)} -1.8 ${x(0.38)} -1.76Z`, '#FFF3D6', 0.06);
      strands(c, [[x(0.62), -1.56, x(0.66), -1.64, x(0.62), -1.72], [x(0.75), -1.66, x(0.78), -1.74, x(0.73), -1.82]], '#C9A27A', 0.034);
    }
    curve(c, 'M-.5 -1.34C-.56 -1.96 .6 -1.96 .54 -1.34 .2 -1.44 -.18 -1.44 -.5 -1.34Z', '#AEB9CF');
    gleam(c, -0.24, -1.66, 0.04, 0.1, 0.4, 0.85);
    poly(c, [[-0.05, -1.87], [0.09, -1.87], [0.09, -1.42], [-0.05, -1.42]], '#D9963F', 0.04, 0.02);
    poly(c, [[-0.51, -1.5], [0.55, -1.5], [0.55, -1.36], [-0.51, -1.36]], '#D9963F', 0.05);
    dots(c, [[-0.38, -1.43, 0.026], [-0.18, -1.43, 0.026], [0.22, -1.43, 0.026], [0.42, -1.43, 0.026]], '#FFF3B0');
  } else if (id === 'astro') {
    // Capacete: o rosto aparece pelo vidro.
    c.save();
    c.fillStyle = 'rgba(190,240,255,.2)';
    c.beginPath();
    c.ellipse(0.02, -1.2, 0.6, 0.6, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 0.17;
    c.beginPath();
    c.ellipse(0.02, -1.2, 0.62, 0.62, 0, Math.PI * 0.8, Math.PI * 2.2);
    c.stroke();
    c.strokeStyle = '#F4F6FC';
    c.lineWidth = 0.085;
    c.stroke();
    poly(c, [[-0.4, -0.8], [0.44, -0.8], [0.48, -0.68], [-0.44, -0.68]], '#F4F6FC', 0.05);
    for (const x of [-0.6, 0.64]) oval(c, x, -1.2, 0.1, 0.17, look.color, 0.055);
    line(c, [[0.64, -1.34], [0.7, -1.76]], INK, 0.07);
    line(c, [[0.64, -1.34], [0.7, -1.76]], '#C9D2E6', 0.03);
    oval(c, 0.7, -1.8, 0.07, 0.07, '#FF4FA3', 0.04);
    strands(c, [[-0.42, -1.2, -0.4, -1.52, -0.14, -1.66]], '#FFFFFF', 0.06);
    gleam(c, 0.0, -1.7, 0.05, 0.025, 0, 0.95);
  } else if (id === 'coroa') {
    curve(c, 'M-.44 -1.42L-.52 -2.0 -.26 -1.76 .02 -2.16 .3 -1.76 .56 -2.0 .48 -1.42C.2 -1.34 -.16 -1.34 -.44 -1.42Z', GOLD);
    strands(c, [[-0.4, -1.5, 0.02, -1.42, 0.44, -1.5]], '#B9781C', 0.034);
    for (const [x, y, r, color] of [[-0.52, -2.02, 0.065, '#FF4FA3'], [0.02, -2.18, 0.08, '#5BE0FF'], [0.56, -2.02, 0.065, '#FF4FA3']] as const) {
      oval(c, x, y, r, r, color, 0.04);
      gleam(c, x - 0.02, y - 0.025, 0.02, 0.016, 0, 0.95);
    }
    poly(c, [[0.02, -1.76], [0.12, -1.62], [0.02, -1.5], [-0.08, -1.62]], '#E8362F', 0.04, 0.02);
    dots(c, [[-0.27, -1.58, 0.04], [0.31, -1.58, 0.04]], '#5BE0B0');
    gleam(c, -0.36, -1.72, 0.022, 0.07, 0.3, 0.9);
  } else {
    // Capuz de dragão, com chifres, olhos e dentinhos na beira
    for (const s of [-1, 1]) {
      const x = (v: number) => 0.02 + s * v;
      curve(c, `M${x(0.2)} -1.82C${x(0.3)} -2.12 ${x(0.5)} -2.26 ${x(0.66)} -2.28 ${x(0.62)} -2.04 ${x(0.56)} -1.82 ${x(0.42)} -1.68Z`, '#FFE8B8', 0.055);
      strands(c, [[x(0.36), -1.92, x(0.44), -1.9, x(0.5), -1.84], [x(0.46), -2.06, x(0.54), -2.04, x(0.58), -1.98]], '#C9A27A', 0.03);
      curve(c, `M${x(0.46)} -1.44C${x(0.72)} -1.6 ${x(0.86)} -1.52 ${x(0.94)} -1.6 ${x(0.9)} -1.32 ${x(0.76)} -1.12 ${x(0.5)} -1.12Z`, '#B3202A', 0.055);
    }
    const hood = 'M-.52 -1.02C-.66 -1.62 -.42 -1.98 .02 -1.98 .46 -1.98 .7 -1.62 .56 -1.02L.42 -1.06C.46 -1.3 .36 -1.4 .02 -1.42 -.32 -1.4 -.42 -1.3 -.38 -1.06Z';
    curve(c, hood, '#D9382F');
    within(c, hood, () => {
      for (const [x, y] of [[-0.42, -1.6], [-0.3, -1.76], [0.34, -1.76], [0.46, -1.6], [-0.48, -1.36], [0.52, -1.36]] as const) strands(c, [[x - 0.06, y, x, y + 0.06, x + 0.06, y]], '#8E1B33', 0.034);
    });
    for (const [x, y, h] of [[-0.16, -1.92, 0.13], [0.02, -1.97, 0.17], [0.2, -1.92, 0.13]] as const) poly(c, [[x - 0.08, y + 0.04], [x, y - h], [x + 0.08, y + 0.04]], '#FFB84D', 0.04, 0.02);
    for (const x of [-0.22, 0.26]) {
      oval(c, x, -1.62, 0.1, 0.105, '#FFE27A', 0.045);
      oval(c, x + 0.01, -1.61, 0.03, 0.075, INK, 0);
    }
    for (const x of [-0.24, -0.07, 0.11, 0.28]) poly(c, [[x - 0.05, -1.42], [x + 0.05, -1.42], [x, -1.31]], '#FFFFFF', 0.03, 0);
    stitches(c, [-0.09, -1.5], [0.13, -1.5], '#8E1B33', 0.03);
  }
}
