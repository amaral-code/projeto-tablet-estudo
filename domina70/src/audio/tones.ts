/** As peças de que todo som é feito: tom, tom que vibra outro, chiado, voz e os instrumentos da banda. */

/** Onde um som toca: contexto, saída, instante, volume e tom. Serve tanto ao vivo quanto num teste sem alto-falante. */
export interface Out {
  ctx: BaseAudioContext;
  to: AudioNode;
  at: number;
  /** Multiplica todas as frequências. */
  pitch: number;
  /** Aparelho fraco: menos enfeite em cada som. */
  lite?: boolean;
}
/** Semitons a partir do lá de 220 Hz. Todo som com nota fica na escala de dó, a mesma da música, e nunca briga com ela. */
export const hz = (n: number): number => 220 * Math.pow(2, n / 12);

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Dois segundos de chiado reaproveitados por todo som soprado, batido ou raspado. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noises.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ctx, b);
  }
  return b;
}

interface Tone {
  f: number;
  /** Frequência no fim; sem isto, o tom fica parado. */
  to?: number;
  dur: number;
  vol: number;
  type?: OscillatorType;
  delay?: number;
  attack?: number;
  /** Segundos no volume cheio antes de sumir. */
  hold?: number;
  /** Corta os agudos acima disto. */
  dull?: number;
  /** Onde o corte dos agudos termina: abrindo soa como metal; fechando, como corda dedilhada. */
  open?: number;
  /** Em quantos segundos `to` e `open` chegam. Sem isto, na duração inteira. */
  glide?: number;
  /** Tremor de tom: ciclos por segundo e profundidade em Hz. */
  shake?: [number, number];
}
export function tone(o: Out, n: Tone): void {
  const t = o.at + (n.delay ?? 0);
  const osc = o.ctx.createOscillator();
  osc.type = n.type ?? 'triangle';
  osc.frequency.setValueAtTime(n.f * o.pitch, t);
  if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to * o.pitch, t + (n.glide ?? n.dur));
  const g = envelope(o, t, n.dur, n.vol, n.attack ?? 0.004, n.hold);
  if (n.dull) {
    const f = filter(o, 'lowpass', n.dull, 0.7);
    if (n.open) {
      f.frequency.setValueAtTime(n.dull, t);
      f.frequency.exponentialRampToValueAtTime(n.open, t + (n.glide ?? n.dur));
    }
    osc.connect(f).connect(g);
  } else osc.connect(g);
  if (n.shake) {
    const l = o.ctx.createOscillator();
    const d = o.ctx.createGain();
    l.frequency.value = n.shake[0];
    d.gain.value = n.shake[1];
    l.connect(d).connect(osc.frequency);
    l.start(t);
    l.stop(t + n.dur + 0.05);
  }
  osc.start(t);
  osc.stop(t + n.dur + 0.05);
}

interface Ring {
  f: number;
  /** Quantas vezes mais rápido é o tom que faz o outro vibrar: 1 e 2 soam cheios, 3,5 e 5,4 soam sino e metal. */
  ratio: number;
  /** Força da vibração no começo; ela some em `fade` segundos e sobra o tom limpo. */
  index: number;
  fade: number;
  dur: number;
  vol: number;
  delay?: number;
  attack?: number;
  hold?: number;
}
/** Um tom que faz outro vibrar. Com dois osciladores saem madeira, sino, teclado ou metal: é o som mais rico pelo menor peso. */
export function ring(o: Out, n: Ring): void {
  const t = o.at + (n.delay ?? 0);
  const main = o.ctx.createOscillator();
  const mod = o.ctx.createOscillator();
  const deep = o.ctx.createGain();
  const f = n.f * o.pitch;
  main.frequency.value = f;
  mod.frequency.value = f * n.ratio;
  deep.gain.setValueAtTime(f * n.ratio * n.index, t);
  deep.gain.exponentialRampToValueAtTime(f * n.ratio * n.index * 0.02, t + n.fade);
  mod.connect(deep).connect(main.frequency);
  main.connect(envelope(o, t, n.dur, n.vol, n.attack ?? 0.003, n.hold));
  for (const osc of [main, mod]) {
    osc.start(t);
    osc.stop(t + n.dur + 0.05);
  }
}

interface Hiss {
  dur: number;
  vol: number;
  type?: BiquadFilterType;
  f: number;
  to?: number;
  q?: number;
  delay?: number;
  attack?: number;
}
export function hiss(o: Out, n: Hiss): void {
  const t = o.at + (n.delay ?? 0);
  const src = o.ctx.createBufferSource();
  src.buffer = noiseBuffer(o.ctx);
  src.loop = true;
  const f = filter(o, n.type ?? 'bandpass', n.f * o.pitch, n.q ?? 1);
  f.frequency.setValueAtTime(n.f * o.pitch, t);
  if (n.to) f.frequency.exponentialRampToValueAtTime(n.to * o.pitch, t + n.dur);
  // Faixa estreita deixa passar pouco chiado: compensa para o volume pedido valer.
  const vol = n.vol * ((n.type ?? 'bandpass') === 'bandpass' ? 2 : 1);
  src.connect(f).connect(envelope(o, t, n.dur, vol, n.attack ?? 0.003));
  src.start(t, Math.random() * 1.5);
  src.stop(t + n.dur + 0.05);
}

function filter(o: Out, type: BiquadFilterType, f: number, q: number): BiquadFilterNode {
  const b = o.ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}
function envelope(o: Out, t: number, dur: number, vol: number, attack: number, hold = 0): GainNode {
  const g = o.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
  if (hold > 0) g.gain.setValueAtTime(Math.max(0.0002, vol), t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + hold + 0.01, dur));
  g.connect(o.to);
  return g;
}

export type Vowel = 'a' | 'e' | 'o' | 'u';
/** Voz sem palavra: um zumbido que passa por duas "bocas". `v` escolhe a vogal. `hold` segura a nota, como num coro. */
export function voice(o: Out, v: Vowel, f: number, to: number, dur: number, vol: number, delay = 0, hold = 0): void {
  const t = o.at + delay;
  const osc = o.ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f * o.pitch, t);
  osc.frequency.exponentialRampToValueAtTime(to * o.pitch, t + dur);
  const g = envelope(o, t, dur, vol, hold ? 0.12 : 0.02, hold);
  const [f1, f2] = { a: [820, 1250], e: [480, 1900], o: [480, 880], u: [340, 760] }[v];
  for (const [freq, q, k] of [
    [f1, 5, 2.4],
    [f2, 8, 1.6],
  ]) {
    const b = filter(o, 'bandpass', freq, q);
    const a = o.ctx.createGain();
    a.gain.value = k;
    osc.connect(b).connect(a).connect(g);
  }
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// ------------------------------------------------------------ instrumentos

/** Toca uma nota: onde, frequência, segundos e volume. O mesmo volume soa igual em todos: cada um já traz o seu acerto, medido. */
export type Voice = (o: Out, f: number, len: number, vol: number) => void;

export const wood: Voice = (o, f, len, vol) => ring(o, { f, ratio: 4, index: 1.1, fade: 0.09, dur: 0.5 + len * 0.4, vol: vol * 1.45 });
export const thumb: Voice = (o, f, _len, vol) => ring(o, { f, ratio: 5.4, index: 0.45, fade: 0.14, dur: 0.75, vol: vol * 1.4 });
export const bell: Voice = (o, f, len, vol) => ring(o, { f, ratio: 3.5, index: 0.8, fade: 0.5, dur: 1 + len, vol: vol * 1.1 });
export const strings: Voice = (o, f, len, vol) => {
  tone(o, { f, dur: 0.7, vol: vol * 1.6, type: 'sawtooth', dull: 3800, open: 900, glide: 0.25 });
  // Nota comprida em corda dedilhada se segura repetindo.
  if (len > 0.45) tone(o, { f, dur: 0.5, vol, type: 'sawtooth', dull: 2600, open: 700, glide: 0.18, delay: len / 2 });
};
export const flute: Voice = (o, f, len, vol) => {
  tone(o, { f, dur: len + 0.1, hold: Math.max(0, len - 0.12), attack: 0.045, vol: vol * 0.7, shake: [5.2, f * 0.008] });
  if (!o.lite) hiss(o, { f: f * 2, q: 4, dur: 0.09, vol: vol * 0.35, attack: 0.01 });
};
export const clay: Voice = (o, f, len, vol) => {
  tone(o, { f: f * 0.93, to: f, glide: 0.06, dur: len + 0.12, hold: Math.max(0, len - 0.1), attack: 0.03, vol: vol * 0.55, type: 'sine' });
  tone(o, { f: f * 2, dur: 0.16, vol: vol * 0.25, type: 'sine' });
};
export const horn: Voice = (o, f, len, vol) => {
  for (const k of o.lite ? [1] : [1, 1.005]) tone(o, { f: f * k, dur: len + 0.12, hold: Math.max(0, len - 0.12), attack: 0.03, vol: vol * 0.52, type: 'sawtooth', dull: 700, open: 2400, glide: 0.09 });
};
export const reed: Voice = (o, f, len, vol) => {
  for (const k of o.lite ? [1] : [0.997, 1.004]) tone(o, { f: f * k, dur: len + 0.06, hold: Math.max(0, len - 0.05), attack: 0.02, vol: vol * 0.32, type: 'square', dull: 2200 });
};
export const whistle: Voice = (o, f, len, vol) => tone(o, { f, dur: len + 0.1, hold: Math.max(0, len - 0.1), attack: 0.035, vol: vol * 0.55, type: 'sine', shake: [5.6, f * 0.01] });
