import type { EmpireLook } from '../../config/empires';
import type { SpeciesId } from '../../config/species';
import { beast, flying } from './beasts';
import { curve, gleam, line, oval, rod, tone, type C } from './brush';
import { INK } from './icons';
import { strands } from './textures';

/**
 * Como cada bicho atravessa a água. Quem nada ou anda no fundo fica com a parte de baixo escondida; quem não sabe nadar vai em
 * cima de alguma coisa; a aranha pisa na água; quem tem asa voa.
 */
export type Way = 'swim' | 'wade' | 'ride' | 'skim' | 'fly';
interface Afloat {
  way: Way;
  /** Quanto o corpo desce (ou sobe, se negativo), em células do desenho. O rosto de dor acompanha. */
  sink: number;
  /** Onde a água encosta no corpo, da cauda ao peito. */
  from: number;
  to: number;
  paw?: string;
}
export const AFLOAT: Record<SpeciesId, Afloat> = {
  lobo: { way: 'swim', sink: 0.38, from: -0.66, to: 0.5, paw: '#B9C0DA' },
  urso: { way: 'ride', sink: -0.22, from: -0.95, to: 0.95 },
  escorpiao: { way: 'ride', sink: -0.02, from: -1, to: 1 },
  aranha: { way: 'skim', sink: 0, from: 0, to: 0 },
  dragao: { way: 'fly', sink: 0, from: 0, to: 0 },
  tricera: { way: 'wade', sink: 0.24, from: -1.02, to: 0.6 },
  rex: { way: 'wade', sink: 0.34, from: -0.42, to: 0.44 },
  colosso: { way: 'wade', sink: 0.62, from: -1.72, to: 1.6 },
  geleira: { way: 'ride', sink: -0.2, from: -1.6, to: 1.6 },
  brasa: { way: 'fly', sink: 0, from: 0, to: 0 },
  kraken: { way: 'wade', sink: 0.5, from: -2.1, to: 2.1 },
  verme: { way: 'wade', sink: 0.42, from: -1.3, to: 0.62 },
  mamute: { way: 'wade', sink: 0.3, from: -1, to: 0.9 },
  gorila: { way: 'ride', sink: -0.2, from: -0.95, to: 0.95 },
  naja: { way: 'swim', sink: 0.3, from: -1.05, to: 0.9 },
};
/** Quadros de cada um. */
export const SWIM = 4;
/** A batida das asas, do alto para baixo e de volta. */
const BEATS = [1.12, 0.5, -0.5, 0.34] as const;

export function floating(c: C, id: SpeciesId, look: EmpireLook | null, k: number, raise = false): void {
  const a = AFLOAT[id];
  if (a.way === 'fly') return flying(c, id, look, BEATS[k]);
  if (a.way === 'skim') {
    // Anéis onde cada pata toca, abrindo em revezamento.
    for (const [i, x] of [-1.06, -0.86, -0.28, 0.42, 0.88].entries()) {
      const r = 0.13 + ((i + k) % 2) * 0.06;
      c.beginPath();
      c.ellipse(x, 0.01, r, r * 0.36, 0, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(242,253,255,.95)';
      c.lineWidth = 0.035;
      c.stroke();
    }
    return beast(c, id, look);
  }
  if (a.way === 'ride') {
    if (id === 'urso' || id === 'gorila') log(c, k);
    else if (id === 'geleira') floe(c);
    else leaf(c);
    foamLine(c, a.from * 0.96, a.to * 0.96, k, 0.13);
    c.save();
    c.translate(0, a.sink);
    beast(c, id, look);
    c.restore();
    return;
  }
  const at = (k / SWIM) * Math.PI * 2;
  // A sombra do que está embaixo da água
  oval(c, (a.from + a.to) / 2, 0.02, (a.to - a.from) * 0.58, 0.1, 'rgba(14,70,110,.42)', 0);
  c.save();
  c.beginPath();
  c.moveTo(-3, -4);
  c.lineTo(3, -4);
  for (let x = 3; x >= -3; x -= 0.1) c.lineTo(x, swell(x, k));
  c.closePath();
  c.clip();
  c.translate(0, a.sink);
  beast(c, id, look, false, raise);
  c.restore();
  if (a.paw) {
    // As patas da frente se revezam: uma sai da água e a outra empurra.
    for (const s of [0, Math.PI]) {
      const up = Math.sin(at + s);
      if (up <= 0.1) continue;
      const x = a.to - 0.06 + Math.cos(at + s) * 0.16;
      oval(c, x, -0.03 - up * 0.07, 0.115, 0.085, s ? tone(a.paw, -0.2) : a.paw, 0.05);
    }
  }
  foamLine(c, a.from, a.to, k, 0);
  // Respingo na frente do peito
  for (const [i, r] of [0.05, 0.036, 0.03].entries()) oval(c, a.to + 0.1 + i * 0.09, -0.05 - ((i + k) % 3) * 0.045, r, r, '#FFFFFF', 0);
}

/** A linha da água, que sobe e desce de leve. */
const swell = (x: number, k: number): number => Math.sin(x * 7 + (k / SWIM) * Math.PI * 2) * 0.018;

function foamLine(c: C, from: number, to: number, k: number, y: number): void {
  const mid = (from + to) / 2;
  const wide = (to - from) / 2;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = (i / 16) * 2 - 1;
    // As pontas somem para trás, como a água em volta de um casco.
    pts.push([mid + t * wide, y + 0.045 * (1 - t * t) + swell(mid + t * wide, k)]);
  }
  line(c, pts, 'rgba(255,255,255,.95)', 0.06);
  line(c, pts.map(([x, py]) => [x, py + 0.075]), 'rgba(170,232,240,.75)', 0.035);
}

/** Tronco boiando: a casca roda debaixo das patas do urso. */
function log(c: C, k: number): void {
  rod(c, [[-0.86, -0.06], [0.84, -0.06]], '#A8632F', 0.36, 0.07);
  const roll = (k / SWIM) * 0.11;
  for (const y of [-0.2, -0.09, 0.02]) strands(c, [[-0.8, y + roll, -0.1, y + roll + 0.02, 0.62, y + roll]], '#7A4420', 0.028);
  strands(c, [[-0.76, -0.2, 0, -0.22, 0.6, -0.2]], '#D08A4E', 0.04);
  oval(c, 0.86, -0.06, 0.13, 0.2, '#F3CE92', 0.06);
  oval(c, 0.86, -0.06, 0.07, 0.115, '#D9A566', 0);
  oval(c, 0.86, -0.06, 0.028, 0.045, '#A8632F', 0);
  // Um galho com folha
  rod(c, [[-0.62, -0.18], [-0.74, -0.4]], '#A8632F', 0.07, 0.045);
  curve(c, 'M-.74 -.4C-.94 -.42 -1 -.58 -.92 -.66 -.78 -.66 -.7 -.54 -.74 -.4Z', '#5DB04A', 0.045, 0.03);
}
/** Folha gigante, com a ponta virada para cima. */
function leaf(c: C): void {
  curve(c, 'M-1.08 -.02C-.8 -.24 .5 -.26 .96 -.1 1.1 -.14 1.2 -.26 1.24 -.38 1.3 -.12 1.16 .06 .9 .12 .4 .26 -.76 .24 -1.08 -.02Z', '#4FA544', 0.065, 0.05);
  strands(c, [[-0.98, -0.01, 0.1, 0.06, 1.12, -0.12]], '#A6DC74', 0.04);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) strands(c, [[x, 0.03, x + 0.08, -0.06, x + 0.2, -0.13], [x, 0.03, x + 0.1, 0.09, x + 0.2, 0.15]], '#2F7A35', 0.026);
}
/** Placa de gelo. */
function floe(c: C): void {
  curve(c, 'M-1.66 -.12L-1.3 -.3 1.24 -.32 1.66 -.14 1.5 .1 1.1 .2 .3 .16 -.5 .24 -1.3 .16Z', '#8FD3F0', 0.07, 0);
  curve(c, 'M-1.6 -.14L-1.28 -.27 1.22 -.29 1.58 -.15 1.1 -.02 .2 -.06 -.6 .02 -1.24 -.03Z', '#EAFBFF', 0, 0);
  strands(c, [[-0.9, -0.2, -0.7, -0.12, -0.8, -0.03], [0.8, -0.24, 0.9, -0.14, 0.76, -0.06]], '#9CD8EE', 0.03);
  gleam(c, -1.2, -0.16, 0.12, 0.03, 0, 0.9);
  line(c, [[-1.3, 0.16], [-0.5, 0.24], [0.3, 0.16], [1.1, 0.2]], INK, 0.02);
}
