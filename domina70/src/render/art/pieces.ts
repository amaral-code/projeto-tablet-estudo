import type { EmpireLook } from '../../config/empires';
import { ICONS, INK, SYMBOLS, type IconId } from './icons';

/**
 * As peças do tabuleiro, desenhadas em código. Medidas em células: (0, 0) é o ponto que encosta no chão,
 * y cresce para baixo. Contorno único, cor chapada e uma sombra em bloco, como em docs/ART.md.
 */
type C = CanvasRenderingContext2D;
type Pt = readonly [number, number];
const LINE = 0.075;

function ink(c: C, w = LINE): void {
  c.lineWidth = w;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}
function poly(c: C, pts: readonly Pt[], fill: string, w = LINE): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (w) ink(c, w);
}
function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string, w = LINE, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (w) ink(c, w);
}
/** Mancha de sombra em bloco, presa dentro de um contorno. */
function inside(c: C, clip: () => void, paint: () => void): void {
  c.save();
  c.beginPath();
  clip();
  c.clip();
  paint();
  c.restore();
}
function curve(c: C, d: string, fill: string | null, w = LINE): void {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (w) {
    c.lineWidth = w;
    c.strokeStyle = INK;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke(p);
  }
}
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
  for (const [fill, d] of ICONS[id]) {
    const p = new Path2D(d);
    c.fillStyle = fill;
    c.fill(p);
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.lineJoin = 'round';
    c.stroke(p);
  }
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

/** Herói egípcio: lenço listrado, faixa dourada, túnica de linho, capa na cor do império e lança. */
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
  // Lança atrás da mão
  c.beginPath();
  c.moveTo(0.5, -0.02);
  c.lineTo(0.5, -1.42);
  ink(c, 0.15);
  c.beginPath();
  c.moveTo(0.5, -0.04);
  c.lineTo(0.5, -1.4);
  c.lineWidth = 0.065;
  c.strokeStyle = '#C98446';
  c.stroke();
  poly(c, [[0.5, -1.82], [0.64, -1.5], [0.5, -1.36], [0.36, -1.5]], '#F1EDF8');
  oval(c, 0.47, -0.62, 0.1, 0.1, SKIN);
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

/** Trono, estágio 1: a fogueira com o estandarte do império. */
export function camp(c: C, look: EmpireLook): void {
  oval(c, 0, 0.08, 0.92, 0.42, '#D9A25C');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    oval(c, Math.cos(a) * 0.78, 0.08 + Math.sin(a) * 0.33, 0.17, 0.13, i % 2 ? '#C9C2D6' : '#EDE8F5', 0.06);
  }
  poly(c, [[-0.46, 0.22], [-0.38, 0.04], [0.44, -0.14], [0.5, 0.04]], '#9A5A2E', 0.065);
  poly(c, [[0.46, 0.22], [0.38, 0.04], [-0.44, -0.14], [-0.5, 0.04]], '#B8713C', 0.065);
  curve(c, 'M0 -1.16C.12 -.86 .46 -.7 .42 -.3 .4 -.02 .2 .1 0 .1 -.2 .1 -.42 -.04 -.42 -.32 -.42 -.54 -.28 -.62 -.24 -.82 -.12 -.76 -.08 -.7 -.06 -.62 .02 -.76 .06 -.96 0 -1.16Z', '#F07A1F');
  curve(c, 'M.02 -.62C.1 -.44 .26 -.36 .24 -.16 .22 0 .12 .06 0 .06 -.12 .06 -.24 -.02 -.24 -.16 -.24 -.3 -.14 -.32 -.1 -.42 -.02 -.38 .02 -.48 .02 -.62Z', '#FFD95A', 0);
  flag(c, look, 0.78, 0.02, 1.75, 0.74);
}

/** Trono, estágio 2: tenda listrada. */
export function tent(c: C, look: EmpireLook): void {
  oval(c, 0, 0.16, 1.12, 0.42, '#D9A25C');
  poly(c, [[-1.02, 0.2], [0, -1.5], [1.02, 0.2]], LINEN);
  poly(c, [[-1.02, 0.2], [0, -1.5], [-0.62, 0.24]], look.color, 0);
  poly(c, [[0.26, 0.24], [0, -1.5], [0.66, 0.24]], look.color, 0);
  poly(c, [[-1.02, 0.2], [0, -1.5], [1.02, 0.2]], 'rgba(0,0,0,0)');
  poly(c, [[-0.3, 0.26], [0, -0.72], [0.26, 0.26]], '#5A2A4A', 0.065);
  poly(c, [[-0.3, 0.26], [0, -0.72], [-0.12, 0.26]], LINEN_DARK, 0.05);
  oval(c, 0, -1.5, 0.11, 0.11, GOLD, 0.06);
  flag(c, look, 0, -1.56, 0.95, 0.62);
}

/** Trono, estágio 3: palácio com dois pilonos. */
export function palace(c: C, look: EmpireLook): void {
  poly(c, [[-1.36, 0.36], [-1.24, -0.02], [1.24, -0.02], [1.36, 0.36]], CLAY_DARK);
  poly(c, [[-0.5, 0.2], [-0.5, -1], [0.5, -1], [0.5, 0.2]], CLAY);
  poly(c, [[-0.56, -0.96], [-0.56, -1.2], [0.56, -1.2], [0.56, -0.96]], GOLD);
  curve(c, 'M-.27 .24 -.27 -.54C-.2 -.76 .2 -.76 .27 -.54L.27 .24Z', '#5A2A4A');
  for (const s of [-1, 1]) {
    const x = s * 0.8;
    poly(c, [[x - 0.5, 0.24], [x - 0.36, -1.6], [x + 0.36, -1.6], [x + 0.5, 0.24]], CLAY);
    poly(c, [[x - 0.5, 0.24], [x - 0.36, -1.6], [x - 0.16, -1.6], [x - 0.24, 0.24]], CLAY_DARK, 0);
    poly(c, [[x - 0.5, 0.24], [x - 0.36, -1.6], [x + 0.36, -1.6], [x + 0.5, 0.24]], 'rgba(0,0,0,0)');
    poly(c, [[x - 0.46, -1.52], [x - 0.5, -1.78], [x + 0.5, -1.78], [x + 0.46, -1.52]], CLAY_LIGHT);
    curve(c, `M${x - 0.2} -1.3 ${x + 0.24} -1.3 ${x + 0.24} -.5 ${x + 0.02} -.34 ${x - 0.2} -.5Z`, look.color, 0.06);
    symbol(c, look, x + 0.02, -0.9, 0.34, '#fff');
  }
  oval(c, 0, -1.08, 0.13, 0.1, '#E4563A', 0.05);
  flag(c, look, 0, -1.2, 1.15, 0.72);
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

/** Pedra calcária em blocos. */
export function rock(c: C, variant: number): void {
  const s = variant === 0 ? 1 : -1;
  c.save();
  c.scale(s, 1);
  poly(c, [[-0.62, 0.12], [-0.56, -0.42], [-0.18, -0.66], [0.22, -0.5], [0.3, 0.14]], '#BDB4CF');
  poly(c, [[-0.56, -0.42], [-0.18, -0.66], [0.22, -0.5], [-0.12, -0.3]], '#F1EDF8', 0.055);
  poly(c, [[0.08, 0.18], [0.12, -0.22], [0.42, -0.36], [0.68, -0.14], [0.64, 0.18]], '#CFC8DD');
  poly(c, [[0.12, -0.22], [0.42, -0.36], [0.68, -0.14], [0.4, -0.06]], '#FFFFFF', 0.055);
  c.restore();
}
export function rubble(c: C): void {
  oval(c, -0.16, 0, 0.14, 0.1, '#CFC8DD', 0.055);
  oval(c, 0.14, 0.04, 0.11, 0.08, '#F1EDF8', 0.055);
}

/** Moita de figos: a comida que não corre. */
export function bush(c: C, variant: number): void {
  curve(c, 'M-.62 .1C-.78 -.2 -.62 -.5 -.36 -.52 -.28 -.86 .22 -.9 .34 -.56 .66 -.56 .78 -.2 .6 .1Z', '#2E8B4E');
  curve(c, 'M-.42 -.12C-.5 -.34 -.36 -.44 -.2 -.44 -.12 -.7 .2 -.7 .28 -.46 .46 -.46 .54 -.28 .44 -.12Z', '#57C173', 0);
  const fruit: Pt[] = variant === 0 ? [[-0.36, -0.14], [0.02, -0.5], [0.38, -0.2], [0.04, -0.12]] : [[-0.3, -0.36], [0.3, -0.42], [-0.06, -0.1], [0.46, -0.08]];
  for (const [x, y] of fruit) {
    oval(c, x, y, 0.13, 0.13, '#E4563A', 0.055);
    oval(c, x - 0.04, y - 0.04, 0.035, 0.035, '#FFC3A8', 0);
  }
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
