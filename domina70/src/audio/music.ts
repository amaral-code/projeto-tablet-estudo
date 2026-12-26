import { AUDIO } from '../config/audio';
import { hiss, tone, type Out } from './synth';

export type Layer = 'calm' | 'drums' | 'tension';
export const LAYERS: readonly Layer[] = ['calm', 'drums', 'tension'];

const A3 = 220;
const note = (n: number) => A3 * Math.pow(2, n / 12);
/** Oito compassos em lá menor. Cada acorde: baixo, terça e quinta, em semitons a partir do lá. */
const CHORDS = [
  [0, 3, 7],
  [-2, 2, 5],
  [-4, 0, 3],
  [-2, 2, 5],
  [0, 3, 7],
  [3, 7, 10],
  [-2, 2, 5],
  [-5, -2, 2],
] as const;
/** Melodia própria, em oitavos: semitons ou pausa. */
const TUNE: readonly (number | null)[][] = [
  [12, null, 15, null, 12, null, 10, 7],
  [10, null, null, 7, 5, null, 7, null],
  [3, null, 7, null, 12, null, 10, null],
  [7, null, 5, null, 2, null, null, null],
  [12, null, 15, 17, 19, null, 15, null],
  [15, null, 12, null, 10, null, 7, 10],
  [14, null, 10, null, 7, null, 5, null],
  [7, null, null, 4, 7, null, null, null],
];

/** Segundos de um oitavo e quantos oitavos tem a volta inteira. */
export const BEAT = 60 / AUDIO.tempo / 2;
export const STEPS = CHORDS.length * 8;

/** Toca o oitavo `step` de cada camada na sua saída. As três seguem o mesmo relógio e por isso combinam. */
export function playStep(ctx: BaseAudioContext, outs: Record<Layer, AudioNode>, step: number, at: number): void {
  const bar = Math.floor(step / 8) % CHORDS.length;
  const k = step % 8;
  const chord = CHORDS[bar];
  const on = (layer: Layer): Out => ({ ctx, to: outs[layer], at, pitch: 1 });

  // Calma: cama grave, dedilhado e a melodia numa caixinha de madeira.
  const calm = on('calm');
  if (k === 0) for (const n of chord) tone(calm, { f: note(n - 12), dur: BEAT * 8.4, vol: 0.09, type: 'triangle', attack: 0.35, dull: 700 });
  const arp = chord[[0, 1, 2, 1, 0, 2, 1, 2][k]] + 12;
  tone(calm, { f: note(arp), dur: 0.35, vol: 0.05, type: 'sine' });
  const n = TUNE[bar][k];
  if (n !== null) {
    tone(calm, { f: note(n), dur: 0.55, vol: 0.13, type: 'sine' });
    tone(calm, { f: note(n) * 3.01, dur: 0.12, vol: 0.035, type: 'sine' });
  }

  // Luta: tambores graves, aro e chocalho.
  const drums = on('drums');
  if (k === 0 || k === 3 || k === 6) tone(drums, { f: 105, to: 48, dur: 0.24, vol: k === 0 ? 0.6 : 0.42, type: 'sine' });
  if (k === 2 || k === 6) {
    tone(drums, { f: 210, to: 150, dur: 0.1, vol: 0.2 });
    hiss(drums, { f: 1700, dur: 0.09, vol: 0.26, q: 0.8 });
  }
  if (bar % 4 === 3 && k > 4) tone(drums, { f: 180 - k * 12, to: 80, dur: 0.16, vol: 0.4, type: 'sine', delay: BEAT / 2 });
  hiss(drums, { type: 'highpass', f: 6500, dur: 0.035, vol: k % 2 ? 0.06 : 0.1 });

  // Fim chegando: baixo que não para e um agudo tremido.
  const tense = on('tension');
  tone(tense, { f: note(chord[0] - 24), dur: BEAT * 0.8, vol: 0.34, type: 'sawtooth', dull: 420 });
  if (k % 4 === 0) tone(tense, { f: note(chord[k === 0 ? 2 : 1] + 12), dur: BEAT * 4, vol: 0.06, type: 'sawtooth', dull: 1700, attack: 0.12, shake: [7, 6] });
  if (k === 7) tone(tense, { f: note(chord[0] + 11), dur: BEAT, vol: 0.05, type: 'square', dull: 1400 });
}
