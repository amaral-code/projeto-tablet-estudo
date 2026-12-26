import { INK } from './icons';

/**
 * Pincéis comuns a todas as peças. O desenho continua de cor chapada e contorno único,
 * mas cada forma ganha volume: luz em cima à esquerda, sombra em bloco embaixo à direita.
 */
export type C = CanvasRenderingContext2D;
export type Pt = readonly [number, number];
export const LINE = 0.07;
export const NONE = 'rgba(0,0,0,0)';

/** Clareia (k > 0) ou escurece (k < 0) uma cor #RRGGBB. A sombra puxa para o roxo do contorno. */
export function tone(hex: string, k: number): string {
  const v = parseInt(hex.slice(1), 16);
  const to = k > 0 ? [255, 250, 225] : [58, 22, 70];
  const a = Math.abs(k);
  const mix = [v >> 16, (v >> 8) & 255, v & 255].map((x, i) => Math.round(x + (to[i] - x) * a));
  return `rgb(${mix.join(',')})`;
}

function outline(c: C, p: Path2D, w: number): void {
  c.lineWidth = w;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke(p);
}

/** Pinta uma forma com volume. `depth` é a grossura da luz e da sombra. */
export function relief(c: C, p: Path2D, fill: string, w: number, depth: number): void {
  if (fill.startsWith('#') && depth > 0) {
    c.save();
    c.clip(p);
    c.fillStyle = fill;
    c.fill(p);
    const rim = (dx: number, dy: number, color: string) => {
      const q = new Path2D();
      q.rect(-60, -60, 120, 120);
      q.addPath(p, new DOMMatrix().translate(dx, dy));
      c.fillStyle = color;
      c.fill(q, 'evenodd');
    };
    rim(-depth, -depth * 1.1, tone(fill, -0.26));
    rim(depth * 0.55, depth * 0.7, tone(fill, 0.42));
    c.restore();
  } else if (fill !== NONE) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (w) outline(c, p, w);
}

export function ink(c: C, w = LINE): void {
  c.lineWidth = w;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}

export function poly(c: C, pts: readonly Pt[], fill: string, w = LINE, depth?: number): void {
  const p = new Path2D();
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  pts.forEach(([x, y], i) => {
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  });
  p.closePath();
  relief(c, p, fill, w, depth ?? (w ? Math.min(0.085, Math.min(x1 - x0, y1 - y0) * 0.2) : 0));
}

export function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string, w = LINE, rot = 0): void {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  relief(c, p, fill, w, w ? Math.min(0.085, Math.min(rx, ry) * 0.36) : 0);
}

export function curve(c: C, d: string, fill: string | null, w = LINE, depth = w ? 0.06 : 0): void {
  const p = new Path2D(d);
  if (fill) relief(c, p, fill, w, depth);
  else if (w) outline(c, p, w);
}

/** Risco colorido, sem contorno. */
export function line(c: C, pts: readonly Pt[], color: string, w: number): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = w;
  c.strokeStyle = color;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}
/** Vara com contorno: cabo, mastro, haste. */
export function rod(c: C, pts: readonly Pt[], color: string, w: number, border = 0.07): void {
  line(c, pts, INK, w + border * 1.7);
  line(c, pts, color, w);
}
/** Brilho: mancha branca pequena que dá vida à peça. */
export function gleam(c: C, x: number, y: number, rx: number, ry: number, rot = -0.5, alpha = 0.75): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = `rgba(255,255,255,${alpha})`;
  c.fill();
}
/** Pinta só dentro de um contorno. */
export function inside(c: C, clip: () => void, paint: () => void): void {
  c.save();
  c.beginPath();
  clip();
  c.clip();
  paint();
  c.restore();
}
