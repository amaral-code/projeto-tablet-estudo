/**
 * O que falta em aparelho parado em versão antiga (iOS 15, WebView anterior ao 99). Sem isto o título abria e "Jogar" não fazia
 * nada: o nome dos rivais usa canto redondo.
 */
type RoundBox = (x: number, y: number, w: number, h: number, r?: number | DOMPointInit | (number | DOMPointInit)[]) => void;

/** Retângulo de cantos redondos com o que todo navegador tem. Só com um raio, que é como o jogo usa. */
export const roundBox: RoundBox = function (this: CanvasPath, x, y, w, h, r = 0) {
  const k = Math.min(typeof r === 'number' ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
  this.moveTo(x + k, y);
  this.arcTo(x + w, y, x + w, y + h, k);
  this.arcTo(x + w, y + h, x, y + h, k);
  this.arcTo(x, y + h, x, y, k);
  this.arcTo(x, y, x + w, y, k);
  this.closePath();
};

for (const kind of [globalThis.CanvasRenderingContext2D, globalThis.Path2D]) {
  const proto = kind?.prototype as { roundRect?: RoundBox } | undefined;
  if (proto && !proto.roundRect) proto.roundRect = roundBox;
}

/** Número de sorteio único. `randomUUID` não existe em navegador antigo nem fora de https. */
export function newId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const hex = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Desiste do pedido depois de tanto tempo. */
export function giveUp(ms: number): AbortSignal {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}
