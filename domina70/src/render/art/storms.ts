import { curve, gleam, oval, poly, type C } from './brush';

/** Pedra em chamas, apontada para baixo. O rastro sobe. */
export function meteor(c: C): void {
  curve(c, 'M-.62 -.1C-.9 -.9 -.5 -1.3 -.56 -1.9C-.28 -1.6 -.22 -1.5 -.14 -1.3C-.1 -1.9 .12 -2.2 .1 -2.7C.42 -2.2 .4 -1.8 .42 -1.44C.52 -1.6 .6 -1.7 .62 -1.96C.86 -1.3 .86 -.7 .6 -.06Z', '#F0482C', 0.075, 0);
  curve(c, 'M-.44 -.2C-.6 -.8 -.3 -1.1 -.3 -1.4C-.1 -1.2 -.02 -1.1 .06 -1.5C.24 -1.24 .24 -1.1 .3 -1C.4 -1.1 .44 -1.2 .46 -1.3C.62 -.9 .56 -.5 .42 -.16Z', '#FFC21A', 0, 0);
  poly(c, [[-0.5, -0.42], [-0.08, -0.62], [0.42, -0.5], [0.64, -0.04], [0.46, 0.42], [0, 0.6], [-0.46, 0.44], [-0.66, 0]], '#8A6B7C', 0.075);
  oval(c, -0.2, -0.06, 0.15, 0.12, '#5B4258', 0);
  oval(c, 0.22, 0.2, 0.11, 0.09, '#5B4258', 0);
  oval(c, 0.2, -0.24, 0.08, 0.07, '#5B4258', 0);
  gleam(c, -0.3, -0.34, 0.12, 0.07, -0.5, 0.8);
}

/** Buraco com borda levantada. */
export function crater(c: C): void {
  oval(c, 0, 0, 1.18, 0.74, '#8C7258', 0.07);
  oval(c, 0, 0.03, 0.86, 0.5, '#4A3344', 0.05);
  oval(c, 0.06, 0.12, 0.56, 0.28, '#FF7A2B', 0);
  oval(c, 0.08, 0.15, 0.34, 0.16, '#FFD84F', 0);
  for (const [x, y, r] of [[-1.02, 0.42, 0.13], [1.06, 0.36, 0.16], [0.4, 0.72, 0.12], [-0.7, -0.62, 0.11]] as const) oval(c, x, y, r, r * 0.8, '#A9876B', 0.045);
}

/** Anel de vento do tornado: elipse com riscos claros, inteira de uma cor para poder ser esticada. */
export function gust(c: C): void {
  oval(c, 0, 0, 1, 0.34, '#9A86C9', 0.06);
  oval(c, -0.04, -0.05, 0.84, 0.23, '#C6B8E6', 0);
  oval(c, 0.02, 0, 0.58, 0.13, '#7A66AE', 0);
}
