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
  // Sai no mesmo formato em que entra: dá para clarear uma cor que já foi mudada.
  return `#${mix.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

function outline(c: C, p: Path2D, w: number): void {
  c.lineWidth = w;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke(p);
}

/** Esquerda, topo, direita e base de uma forma. */
export type Reach = readonly [number, number, number, number];
/** Caixa de um desenho em texto (`M`, `L` e `C`), pelos pontos de controle: basta para o degradê. */
export function reachOf(d: string): Reach {
  const n = d.match(/-?(?:\d+\.?\d*|\.\d+)/g)!.map(Number);
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 1 < n.length; i += 2) {
    box[0] = Math.min(box[0], n[i]);
    box[1] = Math.min(box[1], n[i + 1]);
    box[2] = Math.max(box[2], n[i]);
    box[3] = Math.max(box[3], n[i + 1]);
  }
  return box;
}

/**
 * Pinta uma forma com volume. `depth` é a grossura da luz e da sombra. Com a caixa da forma, a cor também passa de
 * clara a escura sem degrau, e a sombra ganha um fio de luz devolvida pelo chão.
 */
export function relief(c: C, p: Path2D, fill: string, w: number, depth: number, box?: Reach): void {
  if (fill.startsWith('#') && depth > 0) {
    c.save();
    c.clip(p);
    c.fillStyle = fill;
    if (box) {
      const g = c.createLinearGradient(box[0], box[1], box[0] + (box[2] - box[0]) * 0.45, box[3]);
      g.addColorStop(0, tone(fill, 0.2));
      g.addColorStop(0.45, fill);
      g.addColorStop(1, tone(fill, -0.16));
      c.fillStyle = g;
    }
    c.fill(p);
    const rim = (dx: number, dy: number, color: string) => {
      const q = new Path2D();
      q.rect(-60, -60, 120, 120);
      q.addPath(p, new DOMMatrix().translate(dx, dy));
      c.fillStyle = color;
      c.fill(q, 'evenodd');
    };
    rim(-depth, -depth * 1.1, tone(fill, -0.26));
    if (box && depth > 0.045) rim(-w * 0.5 - depth * 0.2, -w * 0.5 - depth * 0.2, tone(fill, -0.04));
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
  relief(c, p, fill, w, depth ?? (w ? Math.min(0.085, Math.min(x1 - x0, y1 - y0) * 0.2) : 0), [x0, y0, x1, y1]);
}

export function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string, w = LINE, rot = 0): void {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  relief(c, p, fill, w, w ? Math.min(0.085, Math.min(rx, ry) * 0.36) : 0, [x - rx, y - ry, x + rx, y + ry]);
}

export function curve(c: C, d: string, fill: string | null, w = LINE, depth = w ? 0.06 : 0): void {
  const p = new Path2D(d);
  if (fill) relief(c, p, fill, w, depth, w && depth ? reachOf(d) : undefined);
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
