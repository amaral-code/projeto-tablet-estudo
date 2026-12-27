import type { EmpireLook } from '../../config/empires';
import { curve, gleam, ink, inside, line, oval, poly, rod, type C, type Pt } from './brush';
import { INK, paintIcon, type IconId } from './icons';
import { drawSymbol as symbol } from './people';
import { strands } from './textures';

/**
 * As peças do tabuleiro, desenhadas em código. Medidas em células: (0, 0) é o ponto que encosta no chão,
 * y cresce para baixo. Contorno único, cor chapada e uma sombra em bloco, como em docs/ART.md.
 */
export { symbol };
export function icon(c: C, id: IconId, x: number, y: number, size: number): void {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  paintIcon(c, id);
  c.restore();
}

const LINEN = '#FFF6E0';
const LINEN_DARK = '#E3CFA6';
const GOLD = '#FFC21A';
const CLAY = '#E2A763';
const CLAY_DARK = '#BC7D42';
const CLAY_LIGHT = '#F4C98B';

function brick(c: C, x: number, y: number, w: number): void {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.lineWidth = 0.05;
  c.strokeStyle = CLAY_DARK;
  c.lineCap = 'round';
  c.stroke();
}

/** Mastro no pé (x, y), altura e tamanho do pano: a tela de início pinta estas duas à parte, para balançarem. */
export const CASTLE_FLAG = [0, -2.8, 0.62, 0.5] as const;
export const TOWER_FLAG = [0.3, -1.72, 0.86, 0.5] as const;
export function flag(c: C, look: EmpireLook, x: number, y: number, h: number, size: number): void {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - h);
  ink(c, 0.13);
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - h);
  c.lineWidth = 0.05;
  c.strokeStyle = GOLD;
  c.stroke();
  poly(
    c,
    [
      [x + 0.03, y - h],
      [x + size * 1.25, y - h + 0.04],
      [x + size * 1.02, y - h + size * 0.45],
      [x + size * 1.25, y - h + size * 0.88],
      [x + 0.03, y - h + size * 0.88],
    ],
    look.color,
    0.065,
  );
  symbol(c, look, x + size * 0.5, y - h + size * 0.45, size * 0.62, '#fff');
}

/** Posto: base de tijolo de barro com um marco e a bandeira. */
export function post(c: C, look: EmpireLook): void {
  poly(c, [[-0.86, 0.3], [-0.72, -0.2], [0.72, -0.2], [0.86, 0.3]], CLAY);
  poly(c, [[-0.72, -0.2], [0.72, -0.2], [0.66, -0.36], [-0.66, -0.36]], CLAY_LIGHT);
  brick(c, -0.6, 0.06, 0.34);
  brick(c, 0.16, 0.12, 0.4);
  // Marco
  poly(c, [[-0.46, -0.28], [-0.36, -1.12], [0.12, -1.12], [0.22, -0.28]], LINEN);
  poly(c, [[-0.46, -0.28], [-0.36, -1.12], [-0.22, -1.12], [-0.26, -0.28]], LINEN_DARK, 0);
  poly(c, [[-0.46, -0.28], [-0.36, -1.12], [0.12, -1.12], [0.22, -0.28]], 'rgba(0,0,0,0)');
  poly(c, [[-0.38, -1.12], [-0.12, -1.5], [0.14, -1.12]], GOLD);
  symbol(c, look, -0.09, -0.72, 0.36, look.color);
  flag(c, look, 0.5, -0.28, 1.35, 0.62);
}

/** Torre: o posto cresce em pedra, com ameias e vigia. */
export function tower(c: C, look: EmpireLook, flags = true): void {
  poly(c, [[-0.92, 0.34], [-0.8, -0.1], [0.8, -0.1], [0.92, 0.34]], CLAY_DARK);
  poly(c, [[-0.7, 0.06], [-0.54, -1.42], [0.54, -1.42], [0.7, 0.06]], CLAY);
  inside(c, () => c.rect(-0.8, -1.5, 0.42, 1.6), () => poly(c, [[-0.7, 0.06], [-0.54, -1.42], [0.54, -1.42], [0.7, 0.06]], CLAY_DARK, 0));
  poly(c, [[-0.7, 0.06], [-0.54, -1.42], [0.54, -1.42], [0.7, 0.06]], 'rgba(0,0,0,0)');
  // Estandarte
  curve(c, 'M-.24 -1.24 .3 -1.24 .3 -.44 .03 -.26 -.24 -.44Z', look.color, 0.065);
  symbol(c, look, 0.03, -0.84, 0.42, '#fff');
  // Coroa da torre
  poly(
    c,
    [
      [-0.72, -1.36], [-0.72, -1.86], [-0.46, -1.86], [-0.46, -1.68], [-0.14, -1.68], [-0.14, -1.86], [0.14, -1.86],
      [0.14, -1.68], [0.46, -1.68], [0.46, -1.86], [0.72, -1.86], [0.72, -1.36],
    ],
    CLAY_LIGHT,
  );
  brick(c, -0.5, -1.5, 0.26);
  brick(c, 0.12, -1.5, 0.3);
  brick(c, 0.4, -0.2, 0.16);
  brick(c, 0.38, -0.7, 0.14);
  if (flags) flag(c, look, ...TOWER_FLAG);
}

const WOOD = '#B8713C';
const WOOD_DARK = '#8A4E28';
const WOOD_LIGHT = '#DDA066';
const STONE = '#BDB3D0';
const STONE_DARK = '#8E83A6';
const STONE_LIGHT = '#E6E0F0';

/** Casa do império, do barraco ao castelo. A cor do telhado é a do império. */
export function house(c: C, look: EmpireLook, level: number, flags = true): void {
  if (level === 1) return hut(c, look);
  if (level === 2) return cottage(c, look);
  if (level === 3) return manor(c, look);
  if (level === 4) return fort(c, look);
  castle(c, look, flags);
}

function doorway(c: C, x: number, y: number, w: number, h: number): void {
  curve(c, `M${x - w} ${y}L${x - w} ${y - h * 0.62}C${x - w} ${y - h * 1.08} ${x + w} ${y - h * 1.08} ${x + w} ${y - h * 0.62}L${x + w} ${y}Z`, WOOD_DARK, 0.06);
  line(c, [[x, y - 0.04], [x, y - h * 0.86]], WOOD, 0.035);
  oval(c, x + w * 0.5, y - h * 0.4, 0.04, 0.04, GOLD, 0.03);
}
function windowLit(c: C, x: number, y: number, r: number): void {
  poly(c, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], '#FFD95A', 0.055);
  line(c, [[x, y - r], [x, y + r]], INK, 0.03);
  line(c, [[x - r, y], [x + r, y]], INK, 0.03);
}
function planks(c: C, x0: number, x1: number, y0: number, y1: number, n: number, color: string): void {
  for (let i = 1; i < n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    line(c, [[x0 + 0.05, y], [x1 - 0.05, y]], color, 0.035);
  }
}
function tiles(c: C, look: EmpireLook, x0: number, x1: number, y0: number, y1: number, apex: number, rows: number): void {
  for (let r = 1; r < rows; r++) {
    const k = r / rows;
    const y = y1 + (y0 - y1) * k;
    const a = apex + (x0 - apex) * k;
    const b = apex + (x1 - apex) * k;
    line(c, [[a + 0.06, y], [b - 0.06, y]], look.dark, 0.04);
  }
}

/** Nível 1: barraco de tábuas com telhado de palha remendado. */
function hut(c: C, look: EmpireLook): void {
  oval(c, 0, 0.16, 1, 0.3, '#C99A5B', 0);
  poly(c, [[-0.66, 0.22], [-0.62, -0.56], [0.62, -0.56], [0.66, 0.22]], WOOD_LIGHT);
  planks(c, -0.62, 0.62, -0.56, 0.22, 5, WOOD);
  doorway(c, 0, 0.22, 0.2, 0.56);
  windowLit(c, 0.42, -0.24, 0.1);
  poly(c, [[-0.92, -0.42], [-0.5, -1.18], [0.5, -1.18], [0.92, -0.42]], '#E8C25E');
  for (const x of [-0.6, -0.28, 0.04, 0.36, 0.66]) line(c, [[x, -0.5], [x * 0.62, -1.1]], '#B98A2E', 0.035);
  poly(c, [[-0.2, -0.9], [0.18, -0.94], [0.22, -0.64], [-0.16, -0.62]], look.color, 0.05);
  flag(c, look, 0.72, 0.1, 1.7, 0.56);
}

/** Nível 2: casinha de alvenaria com telha. */
function cottage(c: C, look: EmpireLook): void {
  poly(c, [[-0.96, 0.32], [-0.9, 0.08], [0.9, 0.08], [0.96, 0.32]], STONE);
  poly(c, [[-0.76, 0.2], [-0.76, -0.72], [0.76, -0.72], [0.76, 0.2]], LINEN);
  for (const x of [-0.76, 0.66]) poly(c, [[x, 0.2], [x, -0.72], [x + 0.1, -0.72], [x + 0.1, 0.2]], WOOD, 0.045);
  doorway(c, 0, 0.24, 0.22, 0.66);
  windowLit(c, -0.44, -0.28, 0.13);
  windowLit(c, 0.44, -0.28, 0.13);
  poly(c, [[0.44, -1.2], [0.44, -1.74], [0.7, -1.74], [0.7, -1.1]], STONE_DARK, 0.06);
  poly(c, [[-1.02, -0.6], [-0.56, -1.52], [0.56, -1.52], [1.02, -0.6]], look.color);
  tiles(c, look, -1, 1, -0.6, -1.52, 0, 4);
  flag(c, look, -0.3, -1.46, 0.8, 0.5);
}

/** Nível 3: casarão de dois andares. */
function manor(c: C, look: EmpireLook): void {
  poly(c, [[-1.2, 0.36], [-1.12, 0.06], [1.12, 0.06], [1.2, 0.36]], STONE);
  poly(c, [[-0.98, 0.2], [-0.98, -0.66], [0.98, -0.66], [0.98, 0.2]], STONE_LIGHT);
  for (const [x, y] of [[-0.8, 0.02], [-0.62, -0.42], [0.7, 0.04], [0.54, -0.44]] as const) line(c, [[x, y], [x + 0.18, y]], STONE_DARK, 0.04);
  doorway(c, 0, 0.26, 0.26, 0.72);
  windowLit(c, -0.6, -0.2, 0.14);
  windowLit(c, 0.6, -0.2, 0.14);
  poly(c, [[-1.2, -0.54], [-1, -0.88], [1, -0.88], [1.2, -0.54]], look.dark);
  poly(c, [[-0.72, -0.8], [-0.72, -1.4], [0.72, -1.4], [0.72, -0.8]], LINEN);
  windowLit(c, -0.32, -1.1, 0.12);
  windowLit(c, 0.32, -1.1, 0.12);
  poly(c, [[-0.98, -1.3], [-0.42, -2.1], [0.42, -2.1], [0.98, -1.3]], look.color);
  tiles(c, look, -0.96, 0.96, -1.3, -2.1, 0, 4);
  flag(c, look, 0, -2.06, 0.8, 0.56);
}

function battlement(c: C, x0: number, x1: number, y: number, n: number, fill: string): void {
  const w = (x1 - x0) / (n * 2 - 1);
  const pts: Pt[] = [[x0, y + 0.24]];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 2 * w;
    pts.push([x, y - 0.14], [x + w, y - 0.14]);
    if (i < n - 1) pts.push([x + w, y + 0.02], [x + 2 * w, y + 0.02]);
  }
  pts.push([x1, y + 0.24]);
  poly(c, pts, fill, 0.065);
}
function blocks(c: C, spots: readonly Pt[], color: string): void {
  for (const [x, y] of spots) line(c, [[x, y], [x + 0.2, y]], color, 0.045);
}
function turret(c: C, look: EmpireLook, x: number, w: number, top: number, cone: number): void {
  poly(c, [[x - w, 0.26], [x - w * 0.86, top], [x + w * 0.86, top], [x + w, 0.26]], STONE);
  blocks(c, [[x - w * 0.6, -0.1], [x - 0.02, -0.4], [x - w * 0.6, -0.72]], STONE_DARK);
  poly(c, [[x - 0.08, top + 0.62], [x - 0.08, top + 0.36], [x + 0.08, top + 0.36], [x + 0.08, top + 0.62]], '#5A3A66', 0.045);
  battlement(c, x - w * 1.12, x + w * 1.12, top, 3, STONE_LIGHT);
  if (cone > 0) {
    poly(c, [[x - w * 1.16, top - 0.08], [x, top - cone], [x + w * 1.16, top - 0.08]], look.color);
    oval(c, x, top - cone, 0.07, 0.07, GOLD, 0.05);
  }
}

/** Nível 4: fortaleza de pedra. */
function fort(c: C, look: EmpireLook): void {
  poly(c, [[-1.34, 0.38], [-1.26, 0.06], [1.26, 0.06], [1.34, 0.38]], STONE_DARK);
  poly(c, [[-0.7, 0.24], [-0.7, -1.24], [0.7, -1.24], [0.7, 0.24]], STONE_LIGHT);
  blocks(c, [[-0.56, -0.2], [0.34, -0.36], [-0.5, -0.84], [0.3, -0.9]], STONE_DARK);
  battlement(c, -0.8, 0.8, -1.24, 5, STONE);
  doorway(c, 0, 0.28, 0.3, 0.86);
  curve(c, 'M-.2 -1.06 .2 -1.06 .2 -.72 0 -.6 -.2 -.72Z', look.color, 0.055);
  symbol(c, look, 0, -0.86, 0.26, '#fff');
  turret(c, look, -0.92, 0.36, -1.3, 0);
  turret(c, look, 0.92, 0.36, -1.3, 0);
  flag(c, look, -0.92, -1.34, 0.86, 0.5);
  flag(c, look, 0.92, -1.34, 0.86, 0.5);
}

/** Nível 5: castelo com telhados na cor do império e ouro. */
function castle(c: C, look: EmpireLook, flags: boolean): void {
  poly(c, [[-1.46, 0.42], [-1.38, 0.08], [1.38, 0.08], [1.46, 0.42]], STONE_DARK);
  poly(c, [[-0.46, -0.9], [-0.42, -1.96], [0.42, -1.96], [0.46, -0.9]], STONE);
  battlement(c, -0.54, 0.54, -1.96, 4, STONE_LIGHT);
  poly(c, [[-0.56, -2.04], [0, -2.86], [0.56, -2.04]], look.color);
  poly(c, [[-0.86, 0.26], [-0.86, -1.1], [0.86, -1.1], [0.86, 0.26]], STONE_LIGHT);
  blocks(c, [[-0.7, -0.24], [0.48, -0.3], [-0.6, -0.76], [0.4, -0.8]], STONE_DARK);
  battlement(c, -0.94, 0.94, -1.1, 6, GOLD);
  doorway(c, 0, 0.3, 0.32, 0.92);
  windowLit(c, 0, -1.5, 0.13);
  turret(c, look, -1.06, 0.36, -1.36, 0.86);
  turret(c, look, 1.06, 0.36, -1.36, 0.86);
  if (flags) flag(c, look, ...CASTLE_FLAG);
}

/** Pedaço de muralha: 1 tora, 2 pedra, 3 pedra escura com ouro. `worn`: 0 inteira, até 3 quase caindo. */
export function wall(c: C, level: number, worn: number): void {
  if (level === 1) {
    for (const [x, top] of [[-0.34, -0.86], [0, -0.96], [0.34, -0.84]] as const) {
      // Cada degrau de estrago quebra mais uma tora, até sobrarem tocos.
      const y = top + (worn >= 1 && x > 0 ? 0.24 : 0) + (worn >= 2 && x === 0 ? 0.42 : 0) + (worn >= 3 ? 0.2 : 0);
      poly(c, [[x - 0.18, 0.42], [x - 0.18, y], [x, y - 0.22], [x + 0.18, y], [x + 0.18, 0.42]], WOOD, 0.065);
      line(c, [[x - 0.05, 0.2], [x - 0.05, y + 0.12]], WOOD_DARK, 0.035);
    }
    if (worn < 3) poly(c, [[-0.52, -0.16], [0.52, -0.16], [0.52, 0.02], [-0.52, 0.02]], WOOD_LIGHT, 0.05);
    else poly(c, [[-0.52, -0.1], [0.04, -0.02], [0, 0.14], [-0.52, 0.06]], WOOD_LIGHT, 0.05);
    if (worn >= 1) line(c, [[0.3, 0.36], [0.38, 0.16], [0.28, -0.04]], INK, 0.05);
    if (worn >= 2) line(c, [[-0.4, 0.34], [-0.28, 0.12], [-0.4, -0.3], [-0.3, -0.5]], INK, 0.05);
    return;
  }
  const face = level === 2 ? STONE : '#6E5E8C';
  const top = level === 2 ? STONE_LIGHT : '#9384B4';
  const joint = level === 2 ? STONE_DARK : '#4B3D68';
  poly(c, [[-0.52, 0.44], [-0.52, -0.5], [0.52, -0.5], [0.52, 0.44]], face, 0.065, 0.05);
  for (const y of [-0.2, 0.12]) line(c, [[-0.46, y], [0.46, y]], joint, 0.045);
  for (const [x, y] of [[-0.14, -0.46], [0.2, -0.16], [-0.24, -0.16], [0, 0.16]] as const) line(c, [[x, y], [x, y + 0.24]], joint, 0.045);
  poly(c, [[-0.52, -0.46], [-0.52, -0.92], [-0.18, -0.92], [-0.18, -0.74], [0.18, -0.74], [0.18, -0.92], [0.52, -0.92], [0.52, -0.46]], top, 0.065, 0.06);
  if (level === 3) poly(c, [[-0.52, -0.52], [0.52, -0.52], [0.52, -0.4], [-0.52, -0.4]], GOLD, 0.045);
  if (worn >= 1) curve(c, 'M.3 -.7 .18 -.36 .34 -.08', null, 0.055);
  if (worn >= 2) curve(c, 'M-.3 -.7 -.12 -.36 -.26 -.1 .04 .16 -.08 .4', null, 0.065);
  if (worn >= 3) {
    // Um naco caiu: dá para ver o buraco.
    curve(c, 'M.02 -.5 .24 -.58 .5 -.42 .4 -.16 .16 -.1 -.02 -.26Z', '#3B2450', 0.06);
    curve(c, 'M.16 -.1 .3 .16 .2 .38', null, 0.06);
  }
}

/** Rachadura por cima de casa, torre ou posto. Fica dos lados da porta, onde toda construção tem parede. */
export function crack(c: C, worn: number): void {
  curve(c, 'M.34 -.62 .5 -.36 .36 -.16 .48 .1', null, 0.065);
  if (worn >= 2) {
    curve(c, 'M-.56 -.7 -.36 -.44 -.52 -.2 -.34 .02 -.44 .14', null, 0.07);
    curve(c, 'M.5 -.36 .66 -.28', null, 0.05);
  }
  if (worn >= 3) {
    curve(c, 'M-.46 -1 -.2 -1.06 -.04 -.86 -.16 -.66 -.4 -.66 -.54 -.8Z', '#3B2450', 0.06);
    curve(c, 'M-.16 -.66 -.04 -.44', null, 0.06);
    curve(c, 'M.34 -.62 .2 -.86 .32 -1.02', null, 0.065);
    poly(c, [[0.18, -0.3], [0.62, -0.5], [0.66, -0.4], [0.22, -0.2]], WOOD_LIGHT, 0.05);
  }
}

/** Batente da porta: poste com lanterna e bandeirola do império. */
export function gate(c: C, look: EmpireLook): void {
  poly(c, [[-0.24, 0.44], [-0.2, -1.24], [0.2, -1.24], [0.24, 0.44]], WOOD);
  line(c, [[-0.06, 0.2], [-0.05, -1]], WOOD_DARK, 0.04);
  poly(c, [[-0.32, -1.18], [0, -1.62], [0.32, -1.18]], look.color);
  curve(c, 'M-.18 -.92 .18 -.92 .18 -.4 0 -.26 -.18 -.4Z', look.color, 0.055);
  symbol(c, look, 0, -0.64, 0.26, '#fff');
}

/** Folha da porta, com a dobradiça em x = 0 e abrindo para a direita. A outra é esta mesma, espelhada. */
export function doorLeaf(c: C, level: number): void {
  const face = level === 1 ? WOOD : level === 2 ? '#9A5D34' : '#7A4A68';
  const band = level === 3 ? GOLD : level === 2 ? STONE_DARK : WOOD_LIGHT;
  curve(c, 'M0 .42 0 -.72C.7 -.98 1.5 -1.06 2.3 -1.08L2.3 .42Z', face, 0.065);
  for (const x of [0.46, 0.92, 1.38, 1.84]) line(c, [[x, 0.36], [x, -0.74 - x * 0.1]], WOOD_DARK, 0.04);
  for (const y of [-0.5, 0.12]) poly(c, [[0.02, y], [2.24, y - 0.04], [2.24, y + 0.12], [0.02, y + 0.16]], band, 0.045);
  oval(c, 2.06, -0.2, 0.1, 0.1, GOLD, 0.045);
}

// ---------------------------------------------------------------- ferramentas na mão

/** O cabo passa por (0, 0), que é a mão. */
export function toolAxe(c: C): void {
  rod(c, [[-0.02, 0.36], [0.04, -0.72]], WOOD, 0.085);
  curve(c, 'M-.06 -.5C.02 -.52 .06 -.56 .1 -.62 .2 -.86 .4 -.92 .56 -.84 .62 -.6 .56 -.34 .42 -.2 .32 -.36 .18 -.42 -.04 -.4Z', '#C9D2E6');
  curve(c, 'M.5 -.8C.56 -.6 .52 -.4 .42 -.26 .5 -.36 .6 -.6 .54 -.82Z', '#FFFFFF', 0);
  poly(c, [[-0.12, -0.6], [0.14, -0.64], [0.12, -0.36], [-0.1, -0.36]], '#7C86A3', 0.055);
}
export function toolSword(c: C): void {
  poly(c, [[-0.09, -0.14], [-0.11, -0.94], [0, -1.16], [0.11, -0.94], [0.09, -0.14]], '#E3E9F6', 0.065);
  line(c, [[0, -0.2], [0, -0.92]], '#A9B3CC', 0.045);
  poly(c, [[-0.26, -0.08], [-0.26, -0.2], [0.26, -0.2], [0.26, -0.08]], GOLD, 0.055);
  rod(c, [[0, -0.06], [0, 0.2]], '#8A3B2A', 0.08);
  oval(c, 0, 0.24, 0.08, 0.08, GOLD, 0.05);
}
export function toolBow(c: C): void {
  line(c, [[-0.02, -0.72], [-0.12, 0], [-0.02, 0.62]], '#FFF6E0', 0.035);
  c.beginPath();
  c.moveTo(-0.04, -0.74);
  c.quadraticCurveTo(0.46, -0.4, 0.12, 0);
  c.quadraticCurveTo(0.44, 0.32, -0.04, 0.64);
  ink(c, 0.17);
  c.lineWidth = 0.08;
  c.strokeStyle = '#C98446';
  c.stroke();
  rod(c, [[-0.12, 0], [0.5, 0]], '#F3CE92', 0.04, 0.05);
  poly(c, [[0.46, -0.09], [0.68, 0], [0.46, 0.09]], '#E3E9F6', 0.045);
}
export function arrowShot(c: C): void {
  rod(c, [[-0.38, 0], [0.24, 0]], '#F3CE92', 0.05, 0.055);
  poly(c, [[0.2, -0.12], [0.46, 0], [0.2, 0.12]], '#E3E9F6', 0.055);
  poly(c, [[-0.46, -0.12], [-0.26, -0.03], [-0.26, 0.03], [-0.46, 0.12], [-0.4, 0]], '#E8362F', 0.045);
}
/** Altura da plaquinha com o apelido, em células. */
const NICK_TALL = 0.6;
/** Plaquinha com o símbolo e o apelido de um rival, desenhada na hora porque cada partida tem os seus. `px`: pontos por célula. */
export function nickPlate(name: string, look: EmpireLook, px: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const font = "800 34px 'Cairo Variable', sans-serif";
  c.font = font;
  const text = c.measureText(name).width / 100;
  const wide = text + 0.62;
  canvas.width = Math.ceil((wide + 0.1) * px);
  canvas.height = Math.ceil(NICK_TALL * px);
  c.scale(px, px);
  c.beginPath();
  c.roundRect(0.05, 0.05, wide, NICK_TALL - 0.1, 0.13);
  c.fillStyle = look.dark;
  c.fill();
  c.lineWidth = 0.05;
  c.strokeStyle = INK;
  c.stroke();
  symbol(c, look, 0.29, NICK_TALL / 2, 0.27, '#fff');
  c.scale(1 / 100, 1 / 100);
  c.font = font;
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText(name, 49, NICK_TALL * 50 + 3);
  return canvas;
}

// ---------------------------------------------------------------- terrenos e efeitos

/** Terreno marcado: placa tracejada no chão. */
export function pad(c: C, fill: string, edge: string): void {
  c.beginPath();
  c.arc(0, 0, 0.92, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = 0.1;
  c.strokeStyle = edge;
  c.setLineDash([0.34, 0.2]);
  c.lineCap = 'butt';
  c.stroke();
  c.setLineDash([]);
}

export function arrowDown(c: C): void {
  poly(c, [[-0.2, -0.98], [0.2, -0.98], [0.2, -0.5], [0.46, -0.5], [0, 0], [-0.46, -0.5], [-0.2, -0.5]], GOLD, 0.09);
}

export function dart(c: C): void {
  poly(c, [[-0.36, -0.035], [0.16, -0.035], [0.16, -0.12], [0.4, 0], [0.16, 0.12], [0.16, 0.035], [-0.36, 0.035]], '#FFF6E0', 0.055);
}

export function puff(c: C): void {
  oval(c, 0, 0, 0.42, 0.42, '#FFF3D6', 0.07);
  oval(c, 0.1, 0.12, 0.24, 0.22, '#E8D3A4', 0);
}
export function chip(c: C, fill: string): void {
  poly(c, [[-0.13, -0.07], [0.1, -0.1], [0.14, 0.06], [-0.1, 0.1]], fill, 0.05);
}
export function spark(c: C): void {
  poly(c, [[0, -0.42], [0.1, -0.1], [0.42, 0], [0.1, 0.1], [0, 0.42], [-0.1, 0.1], [-0.42, 0], [-0.1, -0.1]], '#FFFFFF', 0);
}
export function heart(c: C): void {
  icon(c, 'heart', 0, 0, 0.56);
}
/** Labareda no chão: três línguas, contorno grosso. `cool` é o fogo do Cometa. */
export function fire(c: C, cool: boolean): void {
  const [out, mid, core] = cool ? ['#8A46D8', '#FF7A2B', '#FFE38A'] : ['#F2502B', '#FF9A2B', '#FFE38A'];
  curve(c, 'M0 -1C.06 -.76 .3 -.7 .36 -.5 .44 -.56 .44 -.64 .44 -.72 .62 -.5 .62 -.18 .46 -.04 .24 .1 -.26 .1 -.46 -.04 -.62 -.2 -.6 -.46 -.42 -.66 -.42 -.56 -.38 -.5 -.3 -.46 -.26 -.66 -.04 -.74 0 -1Z', out, 0.075);
  curve(c, 'M.02 -.68C.08 -.5 .3 -.44 .3 -.22 .3 -.06 .16 .02 0 .02 -.18 .02 -.32 -.06 -.32 -.22 -.3 -.38 -.04 -.44 .02 -.68Z', mid, 0);
  curve(c, 'M.01 -.4C.06 -.3 .17 -.26 .16 -.14 .16 -.04 .08 0 0 0 -.1 0 -.17 -.05 -.17 -.14 -.16 -.25 -.02 -.28 .01 -.4Z', core, 0);
}
export function thorn(c: C): void {
  poly(c, [[-0.09, 0.14], [0, -0.22], [0.09, 0.14]], '#8FD65A', 0.055);
}
export function drop(c: C): void {
  curve(c, 'M0 -.24C.08 -.08 .16 0 .16 .09 .16 .18 .09 .24 0 .24 -.09 .24 -.16 .18 -.16 .09 -.16 0 -.08 -.08 0 -.24Z', '#E23D4B', 0.055);
}
export function leaf(c: C): void {
  curve(c, 'M-.2 .1C-.2 -.12 0 -.22 .22 -.18 .24 .04 .08 .2 -.2 .1Z', '#6FCB5A', 0.05);
}
/** Floco da neve e fagulha do vulcão. */
export function flake(c: C): void {
  oval(c, 0, 0, 0.09, 0.09, '#FFFFFF', 0);
}
export function ember(c: C): void {
  oval(c, 0, 0, 0.09, 0.09, '#FF9A2B', 0);
  oval(c, 0, 0, 0.045, 0.045, '#FFF0A0', 0);
}
export function shadow(c: C): void {
  c.beginPath();
  c.ellipse(0, 0, 0.5, 0.2, 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(42,22,54,.3)';
  c.fill();
}
/** Aro na cor do império embaixo do herói: diz de quem ele é, seja qual for a roupa. */
export function heroRing(c: C, look: EmpireLook): void {
  shadow(c);
  for (const [color, w] of [[INK, 0.17], [look.color, 0.1], [look.light, 0.035]] as const) {
    c.beginPath();
    c.ellipse(0, 0, 0.54, 0.235, 0, 0, Math.PI * 2);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
}

// ---------------------------------------------------------------- estrada, ponte, jangada e aríete

/** Mancha de terra batida. As vizinhas se juntam; a borda escura vai numa camada por baixo. */
export function roadPatch(c: C, edge: boolean): void {
  c.beginPath();
  c.ellipse(0, 0, edge ? 0.74 : 0.66, edge ? 0.66 : 0.58, 0, 0, Math.PI * 2);
  c.fillStyle = edge ? 'rgba(94,58,34,.75)' : '#DDB477';
  c.fill();
  if (edge) return;
  oval(c, -0.2, 0.12, 0.09, 0.06, '#C99B5C', 0);
  oval(c, 0.24, -0.14, 0.11, 0.07, '#EBCB94', 0);
}

/** Uma célula de ponte: três tábuas atravessadas e o corrimão nas bordas. */
export function bridgeDeck(c: C, down: boolean): void {
  if (down) c.rotate(Math.PI / 2);
  poly(c, [[-0.53, -0.56], [0.53, -0.56], [0.53, 0.56], [-0.53, 0.56]], WOOD_DARK, 0, 0);
  for (let k = 0; k < 3; k++) {
    const x = -0.36 + k * 0.36;
    poly(c, [[x - 0.16, -0.54], [x + 0.16, -0.54], [x + 0.16, 0.54], [x - 0.16, 0.54]], k === 1 ? WOOD_LIGHT : WOOD, 0.04, 0);
  }
}

/** Jangada de troncos, vista um pouco de cima. */
export function raft(c: C): void {
  oval(c, 0, 0.14, 1.02, 0.36, 'rgba(255,255,255,.55)', 0);
  for (const y of [-0.2, -0.02, 0.16]) rod(c, [[-0.78, y], [0.78, y]], y === -0.02 ? WOOD_LIGHT : WOOD, 0.17, 0.07);
  for (const x of [-0.46, 0.46]) rod(c, [[x, -0.26], [x, 0.24]], '#FFF6E0', 0.07, 0.045);
}

/** Remo de madeira. O apoio é a mão: cabo para cima, pá para baixo. */
export function oar(c: C): void {
  rod(c, [[0, -0.36], [0, 0.62]], WOOD_LIGHT, 0.085, 0.05);
  rod(c, [[-0.09, -0.36], [0.09, -0.36]], WOOD, 0.07, 0.045);
  curve(c, 'M-.07 .5C-.2 .62 -.19 1 -.12 1.1 -.06 1.16 .06 1.16 .12 1.1 .19 1 .2 .62 .07 .5Z', WOOD, 0.06);
  strands(c, [[-0.06, 0.68, -0.07, 0.86, -0.04, 1.02], [0.06, 0.68, 0.07, 0.86, 0.04, 1.02]], WOOD_DARK, 0.026);
  poly(c, [[-0.075, 0.3], [0.075, 0.3], [0.075, 0.42], [-0.075, 0.42]], '#FFF6E0', 0.035);
  gleam(c, -0.075, 0.74, 0.022, 0.09, 0.1, 0.6);
}
/** Espuma em volta da pá quando ela entra na água. */
export function foam(c: C): void {
  oval(c, 0, 0, 0.36, 0.15, 'rgba(255,255,255,.92)', 0);
  oval(c, 0.02, -0.02, 0.2, 0.07, 'rgba(124,214,226,.95)', 0);
  for (const [x, y, r] of [[-0.33, -0.07, 0.07], [0.34, -0.05, 0.08], [-0.14, -0.13, 0.06], [0.17, 0.12, 0.07]] as const) oval(c, x, y, r, r * 0.8, '#FFFFFF', 0);
}
/** Letra Z do sono. */
export function zed(c: C): void {
  line(c, [[-0.17, -0.19], [0.17, -0.19], [-0.17, 0.19], [0.17, 0.19]], INK, 0.2);
  line(c, [[-0.17, -0.19], [0.17, -0.19], [-0.17, 0.19], [0.17, 0.19]], '#FFFFFF', 0.095);
}

/** Aríete com telhado. De lado, aponta para a direita; de cima, aponta para baixo. */
export function ram(c: C, down: boolean): void {
  if (down) {
    for (const x of [-0.46, 0.46]) for (const y of [-0.62, 0.1]) oval(c, x, y, 0.13, 0.24, WOOD_DARK, 0.07);
    rod(c, [[0, -0.7], [0, 0.62]], WOOD, 0.34);
    poly(c, [[-0.24, 0.46], [0.24, 0.46], [0.16, 0.86], [0, 0.98], [-0.16, 0.86]], '#7C86A3', 0.075);
    poly(c, [[-0.52, -0.86], [0.52, -0.86], [0.52, 0.12], [-0.52, 0.12]], '#C2703A', 0.08);
    line(c, [[0, -0.8], [0, 0.06]], '#8A4E28', 0.06);
    return;
  }
  rod(c, [[-0.86, -0.42], [0.66, -0.42]], WOOD, 0.32);
  poly(c, [[0.54, -0.68], [0.86, -0.66], [1.08, -0.42], [0.86, -0.18], [0.54, -0.16]], '#7C86A3', 0.075);
  for (const x of [-0.5, 0.36]) {
    oval(c, x, -0.02, 0.24, 0.24, WOOD_DARK, 0.075);
    oval(c, x, -0.02, 0.07, 0.07, GOLD, 0.04);
  }
  for (const x of [-0.56, 0.4]) rod(c, [[x, -0.36], [x, -0.98]], WOOD_DARK, 0.08);
  poly(c, [[-0.86, -0.92], [-0.08, -1.36], [0.7, -0.92]], '#C2703A', 0.085);
}

/** Estrela de animal evoluído. */
export function star(c: C): void {
  poly(c, [[0, -0.2], [0.06, -0.07], [0.2, -0.05], [0.1, 0.05], [0.13, 0.19], [0, 0.12], [-0.13, 0.19], [-0.1, 0.05], [-0.2, -0.05], [-0.06, -0.07]], GOLD, 0.05, 0);
}
