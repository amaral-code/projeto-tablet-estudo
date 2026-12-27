import { GAME_NAME } from '../../config/game';
import type { C } from './brush';
import { INK, SYMBOLS } from './icons';

/**
 * A marca: "Terra" em cima, "boom" grande embaixo, numa explosão da cor de quem joga. As medidas da explosão são em
 * centésimos da letra do "boom", a partir do canto de cima e da esquerda da palavra. `style.css` (`.logo`) usa as mesmas.
 */
export const BURST = { d: 'M140 0L168 15L206 3L212 26L259 24L241 45L276 56L249 69L285 89L232 92L242 115L189 109L175 129L138 114L109 134L93 109L53 113L54 93L11 86L34 70L0 56L41 46L28 30L69 27L76 4L115 15Z', w: 285, h: 134, left: -21, top: -27 };

const PAPER = '#fff8e7';
const GOLD = '#ffc21a';
const BLUE = '#2f5bea';
/** "boom" é este tanto maior que "Terra". */
const LOW = 1.38;

/** A marca na tela de início, com a letra e o contorno do CSS. */
export const brandHtml = (): string =>
  `<h1 class="logo" aria-label="${GAME_NAME.full}"><span>${GAME_NAME.top}</span><strong><svg class="blast" viewBox="0 0 ${BURST.w} ${BURST.h}" aria-hidden="true"><path d="${BURST.d}"/></svg>${GAME_NAME.low}<svg class="spark" viewBox="0 0 24 24" aria-hidden="true"><path d="${SYMBOLS.estrela}"/></svg></strong></h1>`;

/** A mesma marca em imagem (loja, link, resultado). `size` é a letra do "Terra"; x é o meio e y o alto. A letra Lalezar já precisa ter chegado. */
export function brand(c: C, x: number, y: number, size: number): void {
  const u = size * LOW;
  const low = 0.74 * size;
  c.save();
  c.translate(x, y + size * 0.92);
  c.rotate(-Math.PI / 60);
  c.translate(0, -size * 0.92);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const burst = new Path2D();
  burst.addPath(new Path2D(BURST.d), new DOMMatrix([u / 100, 0, 0, u / 100, -1.205 * u + (BURST.left * u) / 100, low + (BURST.top * u) / 100]));
  const star = new Path2D();
  star.addPath(new Path2D(SYMBOLS.estrela), new DOMMatrix([(0.36 * u) / 24, 0, 0, (0.36 * u) / 24, 1.065 * u, low - 0.1 * u]));
  // Duas passadas: a sombra dura de tudo, e depois a marca por cima.
  for (const dy of [size * 0.07, 0]) {
    c.save();
    c.translate(0, dy);
    c.strokeStyle = INK;
    c.lineWidth = u * 0.1;
    c.stroke(burst);
    c.fillStyle = dy ? INK : BLUE;
    c.fill(burst);
    for (const [text, font, at, wide, color] of [[GAME_NAME.top, size, 0.5655 * size, 0.16 * size, PAPER], [GAME_NAME.low, u, low + 0.6255 * u, 0.14 * u, GOLD]] as const) {
      c.font = `400 ${font}px Lalezar`;
      c.lineWidth = wide;
      c.strokeText(text, 0, at);
      c.fillStyle = dy ? INK : color;
      c.fillText(text, 0, at);
    }
    c.lineWidth = u * 0.055;
    c.stroke(star);
    c.fillStyle = dy ? INK : GOLD;
    c.fill(star);
    c.restore();
  }
  c.restore();
}
