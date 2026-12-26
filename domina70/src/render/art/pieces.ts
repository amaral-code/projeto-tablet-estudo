import type { EmpireLook } from '../../config/empires';
import { curve, gleam, ink, inside, line, oval, poly, rod, type C, type Pt } from './brush';
import { INK, SYMBOLS, paintIcon, type IconId } from './icons';

/**
 * As peças do tabuleiro, desenhadas em código. Medidas em células: (0, 0) é o ponto que encosta no chão,
 * y cresce para baixo. Contorno único, cor chapada e uma sombra em bloco, como em docs/ART.md.
 */
export function symbol(c: C, look: EmpireLook, x: number, y: number, size: number, fill: string): void {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.fillStyle = fill;
  c.fill(new Path2D(SYMBOLS[look.symbol]), 'evenodd');
  c.restore();
}
export function icon(c: C, id: IconId, x: number, y: number, size: number): void {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  paintIcon(c, id);
  c.restore();
}

const SKIN = '#A9643A';
const SKIN_DARK = '#87492A';
const LINEN = '#FFF6E0';
const LINEN_DARK = '#E3CFA6';
const GOLD = '#FFC21A';
const CLAY = '#E2A763';
const CLAY_DARK = '#BC7D42';
const CLAY_LIGHT = '#F4C98B';

/** Herói egípcio: lenço listrado, faixa dourada, túnica de linho, capa na cor do império. A ferramenta é outra peça, desenhada na mão. */
export function hero(c: C, look: EmpireLook): void {
  // Capa
  curve(c, 'M-.34 -.86C-.62 -.5 -.66 -.2 -.56 -.04L.5 -.04C.6 -.24 .54 -.56 .34 -.86Z', look.dark);
  // Pernas
  poly(c, [[-0.2, -0.24], [-0.04, -0.24], [-0.05, 0], [-0.23, 0]], SKIN_DARK);
  poly(c, [[0.05, -0.24], [0.21, -0.24], [0.24, 0], [0.06, 0]], SKIN);
  // Túnica
  curve(c, 'M-.27 -.84 .27 -.84 .36 -.18 -.36 -.18Z', LINEN);
  inside(c, () => c.rect(-0.36, -0.86, 0.24, 0.7), () => poly(c, [[-0.24, -0.8], [-0.08, -0.8], [-0.14, -0.22], [-0.32, -0.22]], LINEN_DARK, 0));
  poly(c, [[-0.31, -0.5], [0.31, -0.5], [0.33, -0.37], [-0.33, -0.37]], look.color, 0.05);
  poly(c, [[-0.07, -0.4], [0.07, -0.4], [0.1, -0.16], [-0.1, -0.16]], GOLD, 0.05);
  // Mão de trás
  oval(c, -0.4, -0.5, 0.1, 0.1, SKIN_DARK, 0.06);
  // Lenço por trás da cabeça
  curve(c, 'M-.5 -.78C-.66 -1.1 -.56 -1.78 0 -1.8 .56 -1.78 .62 -1.1 .46 -.78L.28 -.7 -.32 -.7Z', look.color);
  inside(
    c,
    () => {
      c.moveTo(-0.5, -0.78);
      c.bezierCurveTo(-0.66, -1.1, -0.56, -1.78, 0, -1.8);
      c.bezierCurveTo(0.56, -1.78, 0.62, -1.1, 0.46, -0.78);
      c.lineTo(0.28, -0.7);
      c.lineTo(-0.32, -0.7);
    },
    () => {
      c.strokeStyle = GOLD;
      c.lineWidth = 0.07;
      for (const y of [-0.86, -1.04, -1.22]) {
        c.beginPath();
        c.moveTo(-0.7, y + 0.03);
        c.lineTo(-0.36, y);
        c.moveTo(0.36, y);
        c.lineTo(0.7, y + 0.03);
        c.stroke();
      }
    },
  );
  // Rosto
  curve(c, 'M-.35 -1.4C-.38 -1.02 -.24 -.82 .02 -.82 .28 -.82 .4 -1.02 .36 -1.4Z', SKIN);
  poly(c, [[-0.4, -1.52], [0.41, -1.52], [0.4, -1.36], [-0.39, -1.36]], GOLD, 0.055);
  oval(c, 0.4 - 0.4, -1.6, 0.075, 0.09, '#E4563A', 0.045);
  oval(c, -0.12, -1.16, 0.05, 0.075, INK, 0);
  oval(c, 0.18, -1.16, 0.05, 0.075, INK, 0);
}

/** Soldado: faixa na cabeça e escudo alto com o símbolo do império. */
export function soldier(c: C, look: EmpireLook): void {
  poly(c, [[-0.16, -0.18], [-0.03, -0.18], [-0.04, 0], [-0.19, 0]], SKIN_DARK, 0.065);
  poly(c, [[0.04, -0.18], [0.17, -0.18], [0.19, 0], [0.05, 0]], SKIN, 0.065);
  curve(c, 'M-.23 -.62 .23 -.62 .29 -.14 -.29 -.14Z', LINEN, 0.065);
  c.beginPath();
  c.moveTo(-0.36, -0.02);
  c.lineTo(-0.36, -1.02);
  ink(c, 0.125);
  c.beginPath();
  c.moveTo(-0.36, -0.03);
  c.lineTo(-0.36, -1);
  c.lineWidth = 0.05;
  c.strokeStyle = '#C98446';
  c.stroke();
  poly(c, [[-0.36, -1.28], [-0.26, -1.05], [-0.36, -0.96], [-0.46, -1.05]], '#F1EDF8', 0.06);
  // Cabeça com faixa
  oval(c, 0, -0.86, 0.3, 0.29, SKIN, 0.065);
  curve(c, 'M-.33 -.9C-.32 -1.3 .32 -1.3 .33 -.9Z', '#3C2A4E', 0.065);
  poly(c, [[-0.33, -1.0], [0.33, -1.0], [0.33, -0.87], [-0.33, -0.87]], look.color, 0.05);
  oval(c, -0.08, -0.77, 0.04, 0.055, INK, 0);
  oval(c, 0.16, -0.77, 0.04, 0.055, INK, 0);
  // Escudo
  curve(c, 'M.02 -.56C.06 -.74 .44 -.74 .48 -.56L.46 -.06 .04 -.06Z', look.color, 0.065);
  symbol(c, look, 0.25, -0.33, 0.27, '#fff');
}

/** Lobo de lado, olhando para a direita. Domado, ganha coleira na cor do império. */
export function wolf(c: C, look: EmpireLook | null): void {
  // Selvagem é pardo; domado fica cinza-claro, com coleira. Dá para separar os dois de longe.
  const fur = look ? '#C3C8DE' : '#9C7350';
  const dark = look ? '#8E94B4' : '#70492F';
  const pale = look ? '#FFFFFF' : '#E8CFAE';
  curve(c, 'M-.42 -.52C-.8 -.56 -.96 -.86 -.88 -1.06 -.74 -.94 -.56 -.88 -.4 -.72Z', fur);
  curve(c, 'M-.88 -1.06C-.96 -.9 -.88 -.76 -.76 -.68 -.76 -.8 -.8 -.94 -.88 -1.06Z', pale, 0.05);
  poly(c, [[-0.36, -0.34], [-0.22, -0.34], [-0.2, 0], [-0.36, 0]], dark, 0.065);
  poly(c, [[0.2, -0.34], [0.34, -0.34], [0.36, 0], [0.2, 0]], dark, 0.065);
  curve(c, 'M-.5 -.42C-.56 -.76 -.3 -.82 0 -.78 .24 -.84 .5 -.74 .46 -.42 .42 -.2 -.44 -.2 -.5 -.42Z', fur);
  curve(c, 'M-.3 -.28C-.1 -.2 .2 -.2 .36 -.3 .3 -.42 -.2 -.4 -.3 -.28Z', pale, 0);
  poly(c, [[-0.52, -0.38], [-0.36, -0.38], [-0.34, 0], [-0.52, 0]], fur, 0.065);
  poly(c, [[0.04, -0.34], [0.2, -0.34], [0.2, 0], [0.03, 0]], fur, 0.065);
  // Cabeça
  poly(c, [[0.2, -1.04], [0.26, -1.42], [0.46, -1.14]], dark, 0.065);
  curve(c, 'M.14 -.86C.12 -1.12 .32 -1.2 .54 -1.16 .74 -1.12 .8 -1 .98 -.92 1.02 -.78 .9 -.68 .72 -.66 .54 -.56 .18 -.58 .14 -.86Z', fur);
  curve(c, 'M.58 -.86C.72 -.92 .86 -.94 .98 -.9 1 -.78 .9 -.68 .72 -.66 .6 -.62 .5 -.62 .44 -.66 .5 -.74 .52 -.82 .58 -.86Z', pale, 0);
  poly(c, [[0.36, -1.1], [0.48, -1.44], [0.62, -1.12]], fur, 0.065);
  oval(c, 0.97, -0.88, 0.07, 0.06, INK, 0);
  oval(c, 0.6, -0.98, 0.045, 0.06, INK, 0);
  if (look) {
    poly(c, [[0.1, -0.84], [0.24, -0.9], [0.4, -0.58], [0.24, -0.5]], look.color, 0.06);
    oval(c, 0.34, -0.5, 0.085, 0.085, GOLD, 0.05);
  }
}

function brick(c: C, x: number, y: number, w: number): void {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.lineWidth = 0.05;
  c.strokeStyle = CLAY_DARK;
  c.lineCap = 'round';
  c.stroke();
}

function flag(c: C, look: EmpireLook, x: number, y: number, h: number, size: number): void {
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
export function tower(c: C, look: EmpireLook): void {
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
  flag(c, look, 0.3, -1.72, 0.86, 0.5);
}

const WOOD = '#B8713C';
const WOOD_DARK = '#8A4E28';
const WOOD_LIGHT = '#DDA066';
const STONE = '#BDB3D0';
const STONE_DARK = '#8E83A6';
const STONE_LIGHT = '#E6E0F0';

/** Casa do império, do barraco ao castelo. A cor do telhado é a do império. */
export function house(c: C, look: EmpireLook, level: number): void {
  if (level === 1) return hut(c, look);
  if (level === 2) return cottage(c, look);
  if (level === 3) return manor(c, look);
  if (level === 4) return fort(c, look);
  castle(c, look);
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
function castle(c: C, look: EmpireLook): void {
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
  flag(c, look, 0, -2.8, 0.62, 0.5);
}

/** Pedaço de muralha: 1 tora, 2 pedra, 3 pedra escura com ouro. `broken` mostra as rachaduras. */
export function wall(c: C, level: number, broken: boolean): void {
  if (level === 1) {
    for (const [x, top] of [[-0.34, -0.86], [0, -0.96], [0.34, -0.84]] as const) {
      const y = broken ? top + (x === 0 ? 0.36 : 0.16) : top;
      poly(c, [[x - 0.18, 0.42], [x - 0.18, y], [x, y - 0.22], [x + 0.18, y], [x + 0.18, 0.42]], WOOD, 0.065);
      line(c, [[x - 0.05, 0.2], [x - 0.05, y + 0.12]], WOOD_DARK, 0.035);
    }
    poly(c, [[-0.52, -0.16], [0.52, -0.16], [0.52, 0.02], [-0.52, 0.02]], WOOD_LIGHT, 0.05);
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
  if (broken) {
    curve(c, 'M-.3 -.7 -.12 -.36 -.26 -.1 .04 .16 -.08 .4', null, 0.06);
    curve(c, 'M.3 -.6 .18 -.3 .36 -.06', null, 0.05);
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
/** Etiqueta BOT que fica em cima da cabeça do herói. */
export function botTag(c: C, look: EmpireLook): void {
  curve(c, 'M-.42 -.17C-.42 -.24 -.38 -.26 -.34 -.26L.34 -.26C.38 -.26 .42 -.24 .42 -.17L.42 .17C.42 .24 .38 .26 .34 .26L-.34 .26C-.38 .26 -.42 .24 -.42 .17Z', look.dark, 0.05, 0);
  c.save();
  c.scale(1 / 100, 1 / 100);
  c.font = "800 34px 'Cairo Variable', sans-serif";
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText('BOT', 0, 3);
  c.restore();
}

// ---------------------------------------------------------------- natureza

/** Palmeira: tronco curvo e copa em leque. */
export function palm(c: C, variant: number): void {
  const lean = variant === 0 ? 0.12 : -0.14;
  curve(c, `M-.13 .06C-.1 -.4 ${lean - 0.12} -.8 ${lean - 0.08} -1.16L${lean + 0.1} -1.16C${lean + 0.08} -.8 .12 -.4 .15 .06Z`, '#B8713C');
  c.strokeStyle = '#8A4E28';
  c.lineWidth = 0.05;
  for (const y of [-0.12, -0.36, -0.6, -0.84]) {
    const x = lean * (-y / 1.16);
    c.beginPath();
    c.moveTo(x - 0.07, y);
    c.lineTo(x + 0.09, y - 0.03);
    c.stroke();
  }
  const leaf = (a: number, len: number, fill: string) => {
    c.save();
    c.translate(lean, -1.18);
    c.rotate(a);
    curve(c, `M0 .02C${len * 0.3} -.26 ${len * 0.75} -.24 ${len} .1 ${len * 0.7} .06 ${len * 0.35} .16 0 .1Z`, fill, 0.065);
    c.restore();
  };
  leaf(Math.PI * 0.86, 0.86, '#2E8B4E');
  leaf(Math.PI * 0.14, 0.86, '#2E8B4E');
  leaf(Math.PI * 1.06, 0.98, '#3FA85C');
  leaf(-0.06 * Math.PI, 0.98, '#3FA85C');
  leaf(Math.PI * 1.3, 0.84, '#57C173');
  leaf(-0.32 * Math.PI, 0.84, '#57C173');
  leaf(-0.52 * Math.PI, 0.62, '#7AD88C');
  oval(c, lean - 0.08, -1.06, 0.09, 0.1, '#D9762B', 0.05);
  oval(c, lean + 0.12, -1.04, 0.09, 0.1, '#D9762B', 0.05);
}
export function stump(c: C): void {
  curve(c, 'M-.17 .06 -.14 -.2 .15 -.2 .19 .06Z', '#B8713C', 0.065);
  oval(c, 0, -0.2, 0.15, 0.08, '#F3CE92', 0.055);
}

/** Pedra em facetas: topo claro, frente média, lado escuro e uns cristais. */
export function rock(c: C, variant: number): void {
  c.save();
  c.scale(variant === 0 ? 1 : -1, 1);
  curve(c, 'M-.7 .14 -.62 -.34 -.36 -.68 .06 -.74 .38 -.42 .42 .16Z', '#A79DBD');
  poly(c, [[-0.6, -0.34], [-0.36, -0.65], [0.05, -0.71], [-0.02, -0.4], [-0.34, -0.26]], '#F6F3FC', 0);
  poly(c, [[0.05, -0.71], [0.36, -0.42], [0.22, -0.2], [-0.02, -0.4]], '#D8D0E7', 0);
  poly(c, [[-0.34, -0.26], [-0.02, -0.4], [0.22, -0.2], [0.18, 0.12], [-0.3, 0.1]], '#C3B9D6', 0);
  curve(c, 'M.12 .2 .16 -.16 .42 -.36 .7 -.16 .72 .18Z', '#B7ADCB');
  poly(c, [[0.19, -0.14], [0.42, -0.32], [0.66, -0.15], [0.42, -0.04]], '#FFFFFF', 0);
  curve(c, 'M-.3 -.62 -.24 -.5M-.1 -.1 .04 .02', null, 0.035);
  gleam(c, -0.36, -0.5, 0.05, 0.09, 0.7);
  c.restore();
}
export function rubble(c: C): void {
  oval(c, -0.16, 0, 0.14, 0.1, '#CFC8DD', 0.055);
  oval(c, 0.14, 0.04, 0.11, 0.08, '#F1EDF8', 0.055);
}

/** Macieira baixa: a comida que não corre. */
export function bush(c: C, variant: number): void {
  poly(c, [[-0.1, 0.12], [-0.08, -0.2], [0.1, -0.2], [0.13, 0.12]], WOOD, 0.06);
  curve(c, 'M-.64 -.02C-.86 -.24 -.72 -.56 -.44 -.56 -.4 -.94 .22 -1.02 .36 -.62 .7 -.66 .84 -.26 .62 -.02 .4 .1 -.42 .1 -.64 -.02Z', '#3E9E4B', 0.07, 0.09);
  curve(c, 'M-.42 -.36C-.46 -.6 -.2 -.62 -.1 -.52 0 -.84 .24 -.78 .26 -.58 .2 -.46 -.2 -.3 -.42 -.36Z', '#67C46A', 0);
  const fruit: Pt[] = variant === 0 ? [[-0.4, -0.2], [0.04, -0.56], [0.42, -0.26], [0.02, -0.14]] : [[-0.34, -0.42], [0.32, -0.46], [-0.06, -0.16], [0.48, -0.14]];
  for (const [x, y] of fruit) apple(c, x, y, 0.15);
}
export function apple(c: C, x: number, y: number, r: number): void {
  curve(
    c,
    `M${x} ${y - r * 0.7}C${x - r * 0.5} ${y - r * 1.15} ${x - r * 1.15} ${y - r * 0.6} ${x - r} ${y + r * 0.1}C${x - r * 0.9} ${y + r} ${x - r * 0.3} ${y + r * 1.1} ${x} ${y + r * 0.9}C${x + r * 0.3} ${y + r * 1.1} ${x + r * 0.9} ${y + r} ${x + r} ${y + r * 0.1}C${x + r * 1.15} ${y - r * 0.6} ${x + r * 0.5} ${y - r * 1.15} ${x} ${y - r * 0.7}Z`,
    '#E8362F', 0.05, 0.035,
  );
  line(c, [[x, y - r * 0.7], [x + r * 0.2, y - r * 1.4]], INK, 0.04);
  gleam(c, x - r * 0.45, y - r * 0.2, r * 0.18, r * 0.32, 0.5);
}
export function twig(c: C): void {
  curve(c, 'M-.3 .08C-.36 -.1 -.2 -.2 -.08 -.16 -.02 -.28 .18 -.24 .2 -.12 .34 -.1 .34 .04 .28 .08Z', '#7FAE62', 0.06);
}

/** Mesa de pedra: a montanha que não se atravessa. Três formatos. */
export function mesa(c: C, variant: number): void {
  const top = '#D98A5A';
  const mid = '#B4603F';
  const low = '#8C4530';
  if (variant === 0) {
    poly(c, [[-0.84, 0.42], [-0.7, -0.5], [0.66, -0.5], [0.86, 0.42]], mid);
    poly(c, [[-0.84, 0.42], [-0.7, -0.5], [-0.34, -0.5], [-0.42, 0.42]], low, 0);
    poly(c, [[-0.84, 0.42], [-0.7, -0.5], [0.66, -0.5], [0.86, 0.42]], 'rgba(0,0,0,0)');
    poly(c, [[-0.76, -0.44], [-0.5, -0.84], [0.42, -0.88], [0.74, -0.46], [0.3, -0.3], [-0.32, -0.32]], top);
  } else if (variant === 1) {
    poly(c, [[-0.78, 0.42], [-0.52, -0.96], [0.4, -0.96], [0.78, 0.42]], mid);
    poly(c, [[-0.78, 0.42], [-0.52, -0.96], [-0.2, -0.96], [-0.3, 0.42]], low, 0);
    poly(c, [[-0.78, 0.42], [-0.52, -0.96], [0.4, -0.96], [0.78, 0.42]], 'rgba(0,0,0,0)');
    poly(c, [[-0.58, -0.92], [-0.32, -1.24], [0.26, -1.26], [0.48, -0.94], [0.12, -0.8]], top);
    brick(c, 0.1, -0.3, 0.32);
  } else {
    poly(c, [[-0.9, 0.42], [-0.74, -0.18], [0.1, -0.24], [0.2, 0.42]], mid);
    poly(c, [[-0.78, -0.14], [-0.5, -0.44], [0.02, -0.44], [0.16, -0.2], [-0.3, -0.06]], top);
    poly(c, [[-0.1, 0.44], [0.04, -0.6], [0.72, -0.6], [0.9, 0.44]], mid);
    poly(c, [[-0.1, 0.44], [0.04, -0.6], [0.26, -0.6], [0.22, 0.44]], low, 0);
    poly(c, [[-0.1, 0.44], [0.04, -0.6], [0.72, -0.6], [0.9, 0.44]], 'rgba(0,0,0,0)');
    poly(c, [[-0.02, -0.56], [0.2, -0.88], [0.62, -0.88], [0.8, -0.58], [0.4, -0.44]], top);
  }
}

/** Papiro na beira do rio. */
export function reeds(c: C): void {
  for (const [x, h, l] of [[-0.2, 0.62, -0.08], [0.02, 0.86, 0.02], [0.22, 0.58, 0.1]] as const) {
    c.beginPath();
    c.moveTo(x, 0.05);
    c.quadraticCurveTo(x, -h * 0.5, x + l, -h);
    ink(c, 0.12);
    c.lineWidth = 0.05;
    c.strokeStyle = '#4FA84A';
    c.stroke();
    curve(c, `M${x + l - 0.17} ${-h - 0.02}C${x + l - 0.12} ${-h - 0.26} ${x + l + 0.12} ${-h - 0.26} ${x + l + 0.17} ${-h - 0.02}Z`, '#9BD46A', 0.055);
  }
}

export function pebbles(c: C): void {
  oval(c, -0.12, 0, 0.09, 0.06, '#D3B277', 0);
  oval(c, 0.1, 0.05, 0.06, 0.04, '#D3B277', 0);
  oval(c, 0.02, -0.08, 0.05, 0.035, '#D3B277', 0);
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
export function shadow(c: C): void {
  c.beginPath();
  c.ellipse(0, 0, 0.5, 0.2, 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(42,22,54,.3)';
  c.fill();
}
