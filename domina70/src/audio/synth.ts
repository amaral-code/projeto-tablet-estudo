import { AUDIO } from '../config/audio';
import type { HeroId } from '../config/heroes';
import type { SpeciesId } from '../config/species';

/** Onde um som toca: contexto, saída, instante, volume e tom. Serve tanto ao vivo quanto num teste sem alto-falante. */
export interface Out {
  ctx: BaseAudioContext;
  to: AudioNode;
  at: number;
  /** Multiplica todas as frequências. */
  pitch: number;
}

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
  /** Corta os agudos acima disto. */
  dull?: number;
  /** Tremor de tom: ciclos por segundo e profundidade. */
  shake?: [number, number];
}
export function tone(o: Out, n: Tone): void {
  const t = o.at + (n.delay ?? 0);
  const osc = o.ctx.createOscillator();
  osc.type = n.type ?? 'triangle';
  osc.frequency.setValueAtTime(n.f * o.pitch, t);
  if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to * o.pitch, t + n.dur);
  const g = envelope(o, t, n.dur, n.vol, n.attack ?? 0.004);
  let last: AudioNode = osc;
  if (n.dull) last = last.connect(filter(o, 'lowpass', n.dull, 0.7));
  last.connect(g);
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
function envelope(o: Out, t: number, dur: number, vol: number, attack: number): GainNode {
  const g = o.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.01, dur));
  g.connect(o.to);
  return g;
}

type Vowel = 'a' | 'e' | 'o' | 'u';
/** Voz sem palavra: um zumbido que passa por duas "bocas". `v` escolhe a vogal. */
function voice(o: Out, v: Vowel, f: number, to: number, dur: number, vol: number, delay = 0): void {
  const t = o.at + delay;
  const osc = o.ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f * o.pitch, t);
  osc.frequency.exponentialRampToValueAtTime(to * o.pitch, t + dur);
  const g = envelope(o, t, dur, vol, 0.02);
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

/** Pedacinhos caindo depois de uma pancada, cada vez mais fracos. */
function crumbs(o: Out, notes: readonly number[], vol: number): void {
  notes.forEach((f, i) => hiss(o, { f, dur: 0.03, vol: vol * (1 - i * 0.2), q: 2.2, delay: 0.07 + i * 0.045 + Math.random() * 0.02 }));
}
/** Estalos rápidos, como madeira seca ou pedra abrindo. */
function crackle(o: Out, vol: number, n: number, dur: number): void {
  for (let i = 0; i < n; i++) hiss(o, { f: 2400 - (i / n) * 1200, dur: 0.035, vol: vol * (i === 0 ? 1 : 0.55 + Math.random() * 0.3), q: 1.5, delay: (i / n) * dur });
  tone(o, { f: 520, to: 280, dur: dur + 0.05, vol: vol * 0.45 });
  crumbs(o, [1700, 1400, 1900, 1300], vol * 0.3);
}

export type SoundId = keyof typeof SOUNDS;

/** Cada som curto do jogo. Volume de 0 a 1 antes do volume geral. */
export const SOUNDS = {
  tap: (o: Out) => tone(o, { f: 520, to: 700, dur: 0.07, vol: 0.22 }),
  // Passos, na ordem das regiões: campo, deserto, neve, mata, vulcão. Depois estrada e água.
  step0: (o: Out) => hiss(o, { f: 850, dur: 0.07, vol: 0.13, q: 0.8 }),
  step1: (o: Out) => hiss(o, { type: 'highpass', f: 2600, dur: 0.09, vol: 0.06, attack: 0.015 }),
  step2: (o: Out) => {
    hiss(o, { f: 1900, dur: 0.05, vol: 0.12, q: 2 });
    hiss(o, { f: 2600, dur: 0.06, vol: 0.09, q: 2, delay: 0.045 });
  },
  step3: (o: Out) => hiss(o, { f: 520, dur: 0.09, vol: 0.17, q: 0.9 }),
  step5: (o: Out) => hiss(o, { f: 700, dur: 0.08, vol: 0.16, q: 0.9 }),
  step4: (o: Out) => {
    tone(o, { f: 130, to: 80, dur: 0.07, vol: 0.16 });
    hiss(o, { f: 1500, dur: 0.03, vol: 0.09, q: 3 });
  },
  stepRoad: (o: Out) => tone(o, { f: 240, to: 170, dur: 0.05, vol: 0.13 }),
  stepRaft: (o: Out) => hiss(o, { f: 700, to: 380, dur: 0.22, vol: 0.13, q: 1.6, attack: 0.05 }),

  chop: (o: Out) => {
    hiss(o, { f: 1500, dur: 0.05, vol: 0.34, q: 1.2 });
    tone(o, { f: 210, to: 120, dur: 0.1, vol: 0.36 });
  },
  pick: (o: Out) => {
    tone(o, { f: 1850, dur: 0.12, vol: 0.12, type: 'sine' });
    tone(o, { f: 2770, dur: 0.07, vol: 0.07, type: 'sine' });
    hiss(o, { f: 2600, dur: 0.04, vol: 0.24, q: 1.5 });
  },
  rustle: (o: Out) => hiss(o, { type: 'highpass', f: 1600, dur: 0.13, vol: 0.26, attack: 0.02 }),
  gain: (o: Out) => {
    tone(o, { f: 523, dur: 0.13, vol: 0.2, type: 'sine' });
    tone(o, { f: 1046, dur: 0.08, vol: 0.07, type: 'sine' });
  },
  swing: (o: Out) => hiss(o, { f: 2600, to: 900, dur: 0.11, vol: 0.24, q: 1.4, attack: 0.02 }),
  // Alto-falante de celular quase não toca abaixo de 400 Hz: todo som importante leva um pedaço acima disso.
  thud: (o: Out) => {
    tone(o, { f: 190, to: 80, dur: 0.11, vol: 0.36 });
    tone(o, { f: 620, to: 380, dur: 0.06, vol: 0.2 });
    hiss(o, { f: 1150, dur: 0.045, vol: 0.27, q: 0.9 });
  },
  hurt: (o: Out) => {
    tone(o, { f: 240, to: 90, dur: 0.15, vol: 0.42, type: 'square', dull: 900 });
    hiss(o, { f: 600, dur: 0.06, vol: 0.26 });
  },
  bow: (o: Out) => {
    tone(o, { f: 330, to: 170, dur: 0.1, vol: 0.18, type: 'sawtooth', dull: 1600 });
    hiss(o, { f: 3200, to: 1500, dur: 0.12, vol: 0.11, q: 2 });
  },
  // Bater em construção: batida (250 a 450 Hz), estalo (1.200 a 2.500 Hz) e pedaços caindo, um jeito por material.
  hitWood: (o: Out) => {
    tone(o, { f: 330, to: 250, dur: 0.1, vol: 0.34 });
    tone(o, { f: 660, to: 470, dur: 0.05, vol: 0.18 });
    hiss(o, { f: 1500, dur: 0.055, vol: 0.46, q: 1.1 });
    crumbs(o, [1900, 1300, 1600], 0.15);
  },
  hitStone: (o: Out) => {
    tone(o, { f: 440, to: 330, dur: 0.09, vol: 0.32 });
    tone(o, { f: 2150, dur: 0.07, vol: 0.09, type: 'sine' });
    hiss(o, { f: 2300, dur: 0.05, vol: 0.5, q: 1.4 });
    crumbs(o, [2500, 2000, 1500, 1800], 0.14);
  },
  hitTower: (o: Out) => {
    tone(o, { f: 380, to: 280, dur: 0.15, vol: 0.26, type: 'square', dull: 1300 });
    hiss(o, { f: 1850, dur: 0.06, vol: 0.48, q: 1.2 });
    crumbs(o, [1700, 1300, 2000, 1200], 0.16);
  },
  hitWall: (o: Out) => {
    tone(o, { f: 290, to: 250, dur: 0.12, vol: 0.34 });
    tone(o, { f: 520, to: 410, dur: 0.07, vol: 0.2 });
    hiss(o, { f: 1300, dur: 0.085, vol: 0.46, q: 0.9 });
    crumbs(o, [1500, 1200, 1700], 0.18);
  },
  // Rachou: em três quartos, metade e um quarto da vida, cada vez mais forte e mais comprido.
  crack1: (o: Out) => crackle(o, 0.42, 4, 0.12),
  crack2: (o: Out) => crackle(o, 0.56, 6, 0.2),
  crack3: (o: Out) => {
    crackle(o, 0.72, 9, 0.3);
    tone(o, { f: 300, to: 120, dur: 0.34, vol: 0.34, type: 'sawtooth', dull: 1500, shake: [17, 26] });
  },
  crash: (o: Out) => {
    hiss(o, { type: 'lowpass', f: 1400, to: 180, dur: 0.55, vol: 0.55, q: 0.6 });
    tone(o, { f: 110, to: 42, dur: 0.4, vol: 0.45 });
  },
  built: (o: Out) => {
    tone(o, { f: 190, to: 110, dur: 0.08, vol: 0.4 });
    [392, 523, 659].forEach((f, i) => tone(o, { f, dur: 0.2, vol: 0.2, delay: 0.07 + i * 0.07 }));
  },
  claim: (o: Out) => {
    tone(o, { f: 420, to: 840, dur: 0.26, vol: 0.2, type: 'sine', attack: 0.03 });
    hiss(o, { f: 900, to: 2600, dur: 0.28, vol: 0.13, attack: 0.05 });
  },
  lost: (o: Out) => [440, 370, 294].forEach((f, i) => tone(o, { f, dur: 0.22, vol: 0.22, delay: i * 0.1 })),
  coin: (o: Out) => {
    tone(o, { f: 1319, dur: 0.07, vol: 0.13, type: 'square', dull: 4200 });
    tone(o, { f: 1760, dur: 0.18, vol: 0.13, type: 'square', dull: 4200, delay: 0.06 });
  },
  recruit: (o: Out) => voice(o, 'o', 210, 270, 0.14, 0.42),
  upgrade: (o: Out) => [523, 659, 784, 1046].forEach((f, i) => tone(o, { f, dur: 0.3, vol: 0.2, delay: i * 0.08 })),
  dash: (o: Out) => {
    hiss(o, { f: 500, to: 2800, dur: 0.2, vol: 0.32, q: 1.1, attack: 0.03 });
    tone(o, { f: 180, to: 360, dur: 0.12, vol: 0.12, type: 'sine' });
  },
  // Três cartas na mesa: harpa curta que sobe e para no ar.
  offer: (o: Out) => [392, 587, 784, 1175].forEach((f, i) => tone(o, { f, dur: 0.7, vol: 0.17, type: 'sine', delay: i * 0.075 })),
  relic: (o: Out) => {
    tone(o, { f: 294, to: 588, dur: 0.16, vol: 0.26 });
    [784, 988, 1175, 1568].forEach((f, i) => tone(o, { f, dur: 0.35, vol: 0.14, type: 'sine', delay: 0.12 + i * 0.05 }));
  },
  combo: (o: Out) => {
    hiss(o, { f: 600, to: 4200, dur: 0.4, vol: 0.2, attack: 0.2 });
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(o, { f, dur: 0.6 - i * 0.05, vol: 0.2, type: 'square', dull: 2600, delay: 0.1 + i * 0.09 }));
    [523, 784, 1046].forEach((f) => tone(o, { f, dur: 0.7, vol: 0.12, delay: 0.62 }));
  },
  zap: (o: Out) => {
    tone(o, { f: 1900, to: 180, dur: 0.14, vol: 0.22, type: 'sawtooth', dull: 3800 });
    hiss(o, { type: 'highpass', f: 2600, dur: 0.12, vol: 0.17 });
    tone(o, { f: 1400, to: 240, dur: 0.1, vol: 0.13, type: 'square', dull: 3000, delay: 0.06 });
  },
  pop: (o: Out) => {
    tone(o, { f: 220, to: 55, dur: 0.2, vol: 0.42 });
    hiss(o, { type: 'lowpass', f: 2600, to: 300, dur: 0.24, vol: 0.34 });
  },
  fire: (o: Out) => hiss(o, { f: 480, to: 1500, dur: 0.42, vol: 0.24, q: 0.7, attack: 0.05 }),
  revive: (o: Out) => {
    tone(o, { f: 196, to: 784, dur: 0.45, vol: 0.22, attack: 0.03 });
    [784, 988, 1318].forEach((f, i) => tone(o, { f, dur: 0.6, vol: 0.15, type: 'sine', delay: 0.3 + i * 0.07 }));
  },
  // Sininho do mercador.
  bell: (o: Out) => {
    for (const delay of [0, 0.19, 0.38]) {
      tone(o, { f: 2093, dur: 0.4, vol: 0.17, type: 'sine', delay });
      tone(o, { f: 3520, dur: 0.22, vol: 0.09, type: 'sine', delay });
    }
  },
  // Onda final: quatro segundos subindo junto com a cor.
  wave: (o: Out) => {
    hiss(o, { f: 300, to: 3400, dur: 3.9, vol: 0.2, q: 0.7, attack: 2.4 });
    [196, 294, 392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(o, { f, dur: 1.1, vol: 0.13 + i * 0.008, delay: i * 0.44, attack: 0.05 }));
  },
  mount: (o: Out) =>
    [0, 0.09, 0.2].forEach((delay) => {
      tone(o, { f: 420, to: 240, dur: 0.06, vol: 0.32, delay });
      hiss(o, { f: 1200, dur: 0.03, vol: 0.2, q: 1.2, delay });
    }),
  // Deitou na cama: três notas de ninar, bem macias.
  nap: (o: Out) => {
    [784, 659, 523].forEach((f, i) => tone(o, { f, dur: 0.42, vol: 0.13, type: 'sine', delay: i * 0.2, attack: 0.03 }));
    hiss(o, { f: 900, to: 600, dur: 0.3, vol: 0.07, q: 0.9, attack: 0.06 });
  },
  splash: (o: Out) => {
    hiss(o, { f: 1400, to: 500, dur: 0.35, vol: 0.34, q: 0.8, attack: 0.01 });
    tone(o, { f: 300, to: 620, dur: 0.12, vol: 0.12, type: 'sine', delay: 0.06 });
  },
  feast: (o: Out) => {
    [392, 494, 587, 784].forEach((f, i) => tone(o, { f, dur: 0.24, vol: 0.18, delay: i * 0.09, type: 'square', dull: 1800 }));
    voice(o, 'e', 220, 330, 0.3, 0.22, 0.34);
  },
  evolve: (o: Out) => {
    tone(o, { f: 220, to: 880, dur: 0.5, vol: 0.2, type: 'sawtooth', dull: 1800 });
    [880, 1108, 1318].forEach((f, i) => tone(o, { f, dur: 0.3, vol: 0.18, type: 'sine', delay: 0.4 + i * 0.06 }));
  },
  // Área marcada perto de você: sobe até a hora do golpe.
  warn: (o: Out) => {
    tone(o, { f: 330, to: 880, dur: 0.48, vol: 0.17, type: 'square', dull: 1700, attack: 0.05 });
    tone(o, { f: 82, to: 120, dur: 0.48, vol: 0.2, attack: 0.05 });
  },
  // Desastre a caminho: duas subidas de sirene, claras no alto-falante do celular.
  siren: (o: Out) =>
    [0, 0.62].forEach((delay) => {
      tone(o, { f: 440, to: 988, dur: 0.5, vol: 0.24, type: 'square', dull: 2200, attack: 0.05, delay });
      tone(o, { f: 220, to: 494, dur: 0.5, vol: 0.14, attack: 0.05, delay });
    }),
  // A onda que chega: água grossa que cresce e estoura.
  surge: (o: Out) => {
    hiss(o, { f: 420, to: 1500, dur: 2.2, vol: 0.4, q: 0.5, attack: 0.9 });
    hiss(o, { type: 'highpass', f: 2600, dur: 1.5, vol: 0.12, attack: 0.7, delay: 0.7 });
    tone(o, { f: 90, to: 48, dur: 1.8, vol: 0.3, attack: 0.5 });
  },
  gale: (o: Out) => {
    hiss(o, { f: 520, to: 1250, dur: 1.2, vol: 0.32, q: 1.5, attack: 0.5 });
    hiss(o, { f: 1250, to: 600, dur: 1.2, vol: 0.28, q: 1.5, attack: 0.4, delay: 1 });
  },
  // Pedra do céu: assobio curto e pancada seca.
  impact: (o: Out) => {
    hiss(o, { f: 1300, to: 420, dur: 0.42, vol: 0.5, q: 0.7 });
    tone(o, { f: 160, to: 45, dur: 0.38, vol: 0.45 });
    tone(o, { f: 620, to: 260, dur: 0.12, vol: 0.28 });
    crumbs(o, [1800, 1400, 1600, 1200], 0.2);
  },
  // Posto arrancado do chão: madeira estala e o vento leva.
  lift: (o: Out) => {
    crackle(o, 0.42, 5, 0.18);
    tone(o, { f: 260, to: 1040, dur: 0.6, vol: 0.2, type: 'sine', attack: 0.05, delay: 0.12 });
    hiss(o, { f: 600, to: 2400, dur: 0.7, vol: 0.2, attack: 0.25, delay: 0.1 });
  },
  // Lingueta da roda e o prêmio.
  tick: (o: Out) => {
    hiss(o, { f: 2300, dur: 0.022, vol: 0.34, q: 1.6 });
    tone(o, { f: 900, to: 620, dur: 0.03, vol: 0.2 });
  },
  prize: (o: Out) => {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(o, { f, dur: 0.32, vol: 0.2, type: 'square', dull: 2600, delay: i * 0.07 }));
    [1046, 1318, 1568].forEach((f) => tone(o, { f, dur: 0.9, vol: 0.11, type: 'sine', delay: 0.46 }));
    for (let i = 0; i < 8; i++) hiss(o, { f: 1700 + (i % 3) * 260, dur: 0.035, vol: 0.15, q: 1.4, delay: 0.5 + i * 0.1 });
  },
  denied: (o: Out) => [0, 0.09].forEach((delay) => tone(o, { f: 440, to: 370, dur: 0.08, vol: 0.24, type: 'square', dull: 1700, delay })),
  alarm: (o: Out) => [0, 0.17].forEach((delay) => tone(o, { f: 660, to: 560, dur: 0.14, vol: 0.2, type: 'square', dull: 2000, delay })),
  heroDown: (o: Out) => {
    tone(o, { f: 420, to: 90, dur: 0.6, vol: 0.32, type: 'sawtooth', dull: 1100 });
    hiss(o, { type: 'lowpass', f: 600, dur: 0.3, vol: 0.3, delay: 0.35 });
  },
  // O estrondo cabe em `AUDIO.fallSec` segundos: depois vêm o silêncio e a comemoração.
  houseDown: (o: Out) => {
    hiss(o, { type: 'lowpass', f: 1500, to: 140, dur: AUDIO.fallSec, vol: 0.62, q: 0.6 });
    hiss(o, { f: 1500, to: 600, dur: 0.5, vol: 0.34, q: 0.7 });
    [0, 0.14, 0.32, 0.52].forEach((delay, i) => {
      tone(o, { f: 150 - i * 14, to: 50, dur: 0.28, vol: 0.36, delay });
      tone(o, { f: 460 - i * 45, to: 260, dur: 0.1, vol: 0.2, delay });
      hiss(o, { f: 1900 - i * 250, dur: 0.07, vol: 0.3, q: 1.1, delay });
    });
  },
  // O bando que derrubou grita junto, bate palma e um clarim responde.
  cheer: (o: Out) => {
    const crowd: [Vowel, number, number][] = [['e', 210, 0], ['a', 265, 0.05], ['e', 330, 0.03], ['a', 178, 0.09], ['e', 395, 0.12], ['o', 236, 0.07]];
    for (const [v, f, delay] of crowd) {
      voice(o, v, f, f * 1.34, 0.42, 0.15, delay);
      voice(o, 'a', f * 1.3, f * 1.12, 0.62, 0.14, delay + 0.4);
    }
    for (let i = 0; i < 7; i++) hiss(o, { f: 1700 + (i % 3) * 260, dur: 0.035, vol: 0.16, q: 1.4, delay: 0.42 + i * 0.105 });
    [523, 659, 784, 1046].forEach((f, i) => tone(o, { f, dur: i === 3 ? 0.6 : 0.16, vol: 0.13, type: 'square', dull: 2600, delay: 0.1 + i * 0.12 }));
  },
  win: (o: Out) => {
    const m: [number, number, number][] = [[523, 0, 0.16], [523, 0.16, 0.16], [523, 0.32, 0.16], [698, 0.48, 0.42], [587, 0.92, 0.16], [698, 1.08, 0.16], [880, 1.24, 0.9]];
    for (const [f, delay, dur] of m) {
      tone(o, { f, dur: dur + 0.12, vol: 0.22, type: 'square', dull: 2400, delay });
      tone(o, { f: f / 2, dur: dur + 0.12, vol: 0.18, delay });
    }
    hiss(o, { type: 'highpass', f: 5000, dur: 0.9, vol: 0.12, delay: 1.24 });
  },
  lose: (o: Out) => {
    const m: [number, number][] = [[440, 0], [415, 0.3], [392, 0.6], [330, 0.95]];
    m.forEach(([f, delay], i) => tone(o, { f, to: i === 3 ? f * 0.94 : undefined, dur: i === 3 ? 1 : 0.34, vol: 0.24, type: 'sawtooth', dull: 1200, delay }));
  },
};

/** Uma voz por animal. `giant` fica mais grave e longa. */
export function beastVoice(o: Out, id: SpeciesId, giant: boolean): void {
  const b = { ...o, pitch: o.pitch * (giant ? 0.62 : 1) };
  const k = giant ? 1.5 : 1;
  switch (id) {
    case 'lobo':
      tone(b, { f: 330, to: 620, dur: 0.22 * k, vol: 0.2, type: 'triangle', attack: 0.05 });
      tone(b, { f: 620, to: 430, dur: 0.4 * k, vol: 0.2, type: 'triangle', delay: 0.18 * k, attack: 0.03, shake: [6, 14] });
      break;
    case 'escorpiao':
      for (let i = 0; i < 5; i++) hiss(b, { f: 3200 - i * 180, dur: 0.03, vol: 0.28, q: 6, delay: i * 0.055 });
      hiss(b, { type: 'highpass', f: 4000, dur: 0.25 * k, vol: 0.1, delay: 0.26, attack: 0.04 });
      break;
    case 'urso':
      tone(b, { f: 105, to: 78, dur: 0.55 * k, vol: 0.4, type: 'sawtooth', dull: 620, attack: 0.06, shake: [23, 16] });
      hiss(b, { f: 420, to: 250, dur: 0.5 * k, vol: 0.28, q: 1.4, attack: 0.08 });
      break;
    case 'aranha':
      for (let i = 0; i < 8; i++) tone(b, { f: 900 + (i % 3) * 260, to: 700, dur: 0.035, vol: 0.13, type: 'square', dull: 3000, delay: i * 0.038 });
      break;
    case 'dragao':
      tone(b, { f: 190, to: 70, dur: 0.75 * k, vol: 0.34, type: 'sawtooth', dull: 900, attack: 0.05, shake: [31, 24] });
      hiss(b, { f: 900, to: 240, dur: 0.85 * k, vol: 0.4, q: 0.8, attack: 0.08 });
      break;
    case 'tricera':
      // Bufa duas vezes, grave e curto.
      tone(b, { f: 240, to: 165, dur: 0.24 * k, vol: 0.34, type: 'sawtooth', dull: 1100, attack: 0.03, shake: [27, 18] });
      hiss(b, { f: 760, to: 520, dur: 0.2 * k, vol: 0.3, q: 1.1, delay: 0.26 * k, attack: 0.02 });
      tone(b, { f: 200, to: 140, dur: 0.3 * k, vol: 0.32, type: 'sawtooth', dull: 1000, delay: 0.26 * k, attack: 0.03, shake: [24, 16] });
      break;
    case 'rex':
      // Rugido que sobe rasgado e desaba.
      tone(b, { f: 260, to: 560, dur: 0.28 * k, vol: 0.3, type: 'sawtooth', dull: 1700, attack: 0.03, shake: [38, 40] });
      tone(b, { f: 560, to: 120, dur: 0.75 * k, vol: 0.4, type: 'sawtooth', dull: 1500, delay: 0.24 * k, attack: 0.03, shake: [33, 46] });
      hiss(b, { f: 1500, to: 380, dur: 0.95 * k, vol: 0.42, q: 0.8, delay: 0.1, attack: 0.05 });
      break;
    // Chefes: pedra arrastando, gelo estalando e o dragão com dois fôlegos.
    case 'colosso':
      for (let i = 0; i < 4; i++) hiss(b, { f: 900 - i * 90, to: 420, dur: 0.24, vol: 0.5, q: 1.2, delay: i * 0.17, attack: 0.02 });
      tone(b, { f: 250, to: 95, dur: 1.1, vol: 0.42, type: 'sawtooth', dull: 1300, delay: 0.12, attack: 0.05, shake: [19, 26] });
      break;
    case 'geleira':
      for (let i = 0; i < 6; i++) tone(b, { f: 2600 - i * 260, to: 1700 - i * 160, dur: 0.12, vol: 0.2, type: 'triangle', delay: i * 0.06 });
      tone(b, { f: 330, to: 130, dur: 1.05, vol: 0.4, type: 'sawtooth', dull: 1500, delay: 0.2, attack: 0.05, shake: [25, 30] });
      hiss(b, { f: 2400, to: 900, dur: 0.9, vol: 0.26, q: 0.9, delay: 0.2, attack: 0.08 });
      break;
    case 'brasa':
      tone(b, { f: 300, to: 90, dur: 0.7, vol: 0.4, type: 'sawtooth', dull: 1400, attack: 0.04, shake: [31, 34] });
      tone(b, { f: 420, to: 110, dur: 0.95, vol: 0.42, type: 'sawtooth', dull: 1600, delay: 0.6, attack: 0.05, shake: [34, 46] });
      hiss(b, { f: 1500, to: 300, dur: 1.5, vol: 0.42, q: 0.8, delay: 0.1, attack: 0.08 });
      break;
  }
}

/** Uma voz por herói, sem palavras: altura, vogais e ritmo próprios. */
export function heroVoice(o: Out, id: HeroId): void {
  switch (id) {
    case 'novato':
      return voice(o, 'e', 260, 350, 0.18, 0.34);
    case 'lenhadora':
      voice(o, 'a', 300, 250, 0.14, 0.32);
      return voice(o, 'o', 250, 380, 0.2, 0.32, 0.15);
    case 'gladiador':
      return voice(o, 'a', 150, 105, 0.34, 0.42);
    case 'arqueira':
      voice(o, 'e', 390, 440, 0.09, 0.28);
      return voice(o, 'a', 470, 390, 0.13, 0.28, 0.1);
    case 'maga':
      return voice(o, 'u', 330, 520, 0.42, 0.32);
    case 'domador':
      voice(o, 'o', 200, 290, 0.12, 0.34);
      return voice(o, 'e', 290, 210, 0.16, 0.34, 0.13);
    case 'demolidor':
      voice(o, 'o', 118, 96, 0.16, 0.42);
      return voice(o, 'o', 128, 88, 0.3, 0.44, 0.17);
    case 'ventania':
      return voice(o, 'a', 360, 560, 0.26, 0.28);
    case 'padeiro':
      voice(o, 'o', 210, 260, 0.12, 0.34);
      return voice(o, 'a', 240, 190, 0.2, 0.34, 0.13);
    case 'pescadora':
      voice(o, 'e', 330, 280, 0.12, 0.3);
      return voice(o, 'a', 300, 420, 0.2, 0.3, 0.13);
    case 'carteiro':
      voice(o, 'e', 270, 340, 0.08, 0.3);
      return voice(o, 'e', 300, 400, 0.11, 0.3, 0.1);
    case 'ferreira':
      return voice(o, 'a', 230, 170, 0.3, 0.36);
    case 'pirata':
      return voice(o, 'a', 170, 240, 0.4, 0.4);
    case 'alquimista':
      voice(o, 'e', 340, 470, 0.09, 0.3);
      voice(o, 'e', 380, 510, 0.09, 0.3, 0.1);
      return voice(o, 'a', 520, 330, 0.16, 0.3, 0.2);
    case 'cavaleira':
      return voice(o, 'a', 290, 400, 0.34, 0.34);
    case 'cogumelo':
      voice(o, 'u', 420, 300, 0.14, 0.3);
      return voice(o, 'o', 310, 460, 0.2, 0.3, 0.15);
    case 'robo':
      voice(o, 'u', 220, 220, 0.09, 0.3);
      voice(o, 'e', 330, 330, 0.09, 0.3, 0.11);
      return voice(o, 'u', 260, 260, 0.14, 0.3, 0.22);
  }
}
