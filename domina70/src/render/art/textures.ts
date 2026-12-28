import { INK } from './icons';
import { curve, reachOf, tone, type C } from './brush';

/**
 * Texturas dos bichos e das roupas, em traços grandes e poucos: no celular um animal tem perto de cem pontos de altura,
 * e textura miúda vira sujeira. Tudo sai da conta, sem sorteio: a mesma peça é sempre igual.
 */

/** Pinta só dentro de um desenho em texto. */
export function within(c: C, d: string, paint: () => void): void {
  c.save();
  c.clip(new Path2D(d));
  paint();
  c.restore();
}

function stroke(c: C, color: string, w: number): void {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
}

/** Tufos de pelo em fileiras desencontradas, e o contorno por cima (`edge` 0 quando é só um pedaço da forma). `lean` é para onde o pelo deita (1 para a esquerda, -1 para a direita). */
export function fur(c: C, d: string, color: string, o: { gap?: number; size?: number; lean?: number; strong?: number; edge?: number } = {}): void {
  const { gap = 0.17, size = 0.085, lean = 1, strong = 1, edge = 0.07 } = o;
  const [x0, y0, x1, y1] = reachOf(d);
  within(c, d, () => {
    let row = 0;
    for (let y = y0 + gap * 0.5; y < y1; y += gap * 0.78, row++) {
      for (let x = x0 + (row % 2) * gap * 0.5; x < x1; x += gap) {
        // Um tufo a cada três: o pelo se entende sem virar chuvisco.
        const n = (row * 2 + Math.round(x / gap)) % 6;
        if (n !== 0 && n !== 3) continue;
        stroke(c, n === 0 ? tone(color, 0.3 * strong) : tone(color, -0.16 * strong), size * 0.44);
        c.beginPath();
        c.moveTo(x + size * 0.5 * lean, y - size * 0.45);
        c.quadraticCurveTo(x, y - size * 0.1, x - size * 0.5 * lean, y + size * 0.45);
        c.stroke();
      }
    }
  });
  if (edge) curve(c, d, null, edge);
}

/** Escamas em meia-lua, uma fileira cobrindo a outra. */
export function scales(c: C, d: string, color: string, o: { gap?: number; strong?: number; edge?: number } = {}): void {
  const { gap = 0.15, strong = 1, edge = 0.07 } = o;
  const [x0, y0, x1, y1] = reachOf(d);
  within(c, d, () => {
    let row = 0;
    for (let y = y0; y < y1; y += gap * 0.62, row++) {
      for (let x = x0 + (row % 2) * gap * 0.5; x < x1 + gap; x += gap) {
        // Escamas em grupos, com pele lisa no meio.
        if ((row * 3 + Math.round(x / gap)) % 5 > 1) continue;
        stroke(c, tone(color, -0.2 * strong), gap * 0.2);
        c.beginPath();
        c.arc(x, y, gap * 0.42, 0.25, Math.PI - 0.25);
        c.stroke();
        if ((row * 3 + Math.round(x / gap)) % 5 !== 0) continue;
        stroke(c, tone(color, 0.32 * strong), gap * 0.15);
        c.beginPath();
        c.arc(x, y - gap * 0.04, gap * 0.24, 0.5, Math.PI - 0.5);
        c.stroke();
      }
    }
  });
  if (edge) curve(c, d, null, edge);
}

/** Pintas soltas: casca de escorpião, gola de dinossauro. Cada uma é `[x, y, raio]`. */
export function dots(c: C, list: readonly (readonly [number, number, number])[], color: string): void {
  c.fillStyle = color;
  for (const [x, y, r] of list) {
    c.beginPath();
    c.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
    c.fill();
  }
}

/** Mechas de cabelo, dobras de pano e nervuras: riscos curvos `[x0, y0, cx, cy, x1, y1]`. */
export function strands(c: C, list: readonly (readonly [number, number, number, number, number, number])[], color: string, w = 0.035): void {
  stroke(c, color, w);
  for (const [x0, y0, cx, cy, x1, y1] of list) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(cx, cy, x1, y1);
    c.stroke();
  }
}

/** Costura: tracinhos de `a` até `b`. */
export function stitches(c: C, a: readonly [number, number], b: readonly [number, number], color: string, w = 0.022): void {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.075));
  stroke(c, color, w);
  for (let i = 0; i < n; i++) {
    const [k0, k1] = [(i + 0.2) / n, (i + 0.7) / n];
    c.beginPath();
    c.moveTo(a[0] + (b[0] - a[0]) * k0, a[1] + (b[1] - a[1]) * k0);
    c.lineTo(a[0] + (b[0] - a[0]) * k1, a[1] + (b[1] - a[1]) * k1);
    c.stroke();
  }
}

/** Contorno repicado: pontinhas de pelo saindo de uma beira, com a tinta por trás. Cada ponta é `[x, y, dx, dy, meia largura]`. */
export function tufts(c: C, list: readonly (readonly [number, number, number, number, number])[], fill: string, w = 0.055): void {
  for (const pass of [0, 1]) {
    for (const [x, y, dx, dy, half] of list) {
      const l = Math.hypot(dx, dy) || 1;
      const [nx, ny] = [(-dy / l) * half, (dx / l) * half];
      c.beginPath();
      c.moveTo(x + nx, y + ny);
      c.quadraticCurveTo(x + nx * 0.5 + dx * 0.55, y + ny * 0.5 + dy * 0.55, x + dx, y + dy);
      c.quadraticCurveTo(x - nx * 0.7 + dx * 0.4, y - ny * 0.7 + dy * 0.4, x - nx, y - ny);
      if (pass === 0) {
        stroke(c, INK, w * 2);
        c.stroke();
      } else {
        c.fillStyle = fill;
        c.fill();
      }
    }
  }
}
