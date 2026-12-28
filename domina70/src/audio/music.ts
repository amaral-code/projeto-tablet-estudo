import { AUDIO } from '../config/audio';
import type { DisasterId } from '../config/disasters';
import { Rng } from '../sim/rng';
import { NONE, SONGS, STEPS, type Section } from './songs';
import { bell, clay, flute, hiss, horn, hz, reed, ring, strings, thumb, tone, voice, whistle, wood, type Out, type Voice } from './tones';

/** Camadas no mesmo relógio. Cada uma tem o seu volume, então entram e saem sem perder o compasso. */
export type Layer = 'calm' | 'drums' | 'tension' | 'boss' | 'storm';
export const LAYERS: readonly Layer[] = ['calm', 'drums', 'tension', 'boss', 'storm'];

/** O que a música precisa saber da partida a cada passo. */
export interface Moment {
  home: boolean;
  /** Tela parada no meio da partida: só o acompanhamento. */
  still: boolean;
  /** Tamanho do território da pessoa, de 0 a 3: o arranjo enche junto. */
  grow: number;
  region: number;
  boss: boolean;
  /** Partida quase decidida: o andamento sobe. */
  fast: boolean;
  /** Último minuto: só o refrão, com o tique-taque. */
  final: boolean;
  /** Luta que não para. */
  fury: boolean;
  storm: DisasterId | null;
  /** Camadas que alguém vai ouvir. As outras nem nascem: é processador que sobra. */
  on: Record<Layer, boolean>;
}
export const quiet = (): Moment => ({
  home: false, still: false, grow: 0, region: 0, boss: false, fast: false, final: false, fury: false, storm: null,
  on: { calm: true, drums: false, tension: false, boss: false, storm: false },
});

// ------------------------------------------------------------ banda

/** Tambores, um caractere por passo: `K` bumbo, `k` bumbo leve, `S` caixa, `s` aro, `h` chocalho, `T` `t` tambores, `C` prato, `w` madeira, `g` `G` triângulo. */
const DRUM: Record<string, (o: Out, vol: number) => void> = {
  K: (o, v) => {
    tone(o, { f: 170, to: 52, dur: 0.26, vol: 0.5 * v, type: 'sine', glide: 0.12 });
    // O estalo da pele é o que o celular consegue tocar.
    tone(o, { f: 620, to: 260, dur: 0.05, vol: 0.3 * v });
  },
  k: (o, v) => tone(o, { f: 380, to: 90, dur: 0.14, vol: 0.32 * v }),
  S: (o, v) => {
    hiss(o, { f: 1900, dur: 0.13, vol: 0.22 * v, q: 0.6 });
    tone(o, { f: 330, to: 210, dur: 0.09, vol: 0.22 * v });
  },
  s: (o, v) => hiss(o, { f: 1500, dur: 0.035, vol: 0.26 * v, q: 1.6 }),
  h: (o, v) => hiss(o, { type: 'highpass', f: 5200, dur: 0.045, vol: 0.1 * v }),
  T: (o, v) => tone(o, { f: 420, to: 150, dur: 0.2, vol: 0.4 * v }),
  t: (o, v) => tone(o, { f: 620, to: 230, dur: 0.16, vol: 0.34 * v }),
  C: (o, v) => {
    hiss(o, { type: 'highpass', f: 3200, dur: 0.9, vol: 0.2 * v });
    tone(o, { f: 170, to: 48, dur: 0.4, vol: 0.45 * v, type: 'sine', glide: 0.16 });
  },
  w: (o, v) => ring(o, { f: 880, ratio: 1.5, index: 0.8, fade: 0.02, dur: 0.07, vol: 0.2 * v }),
  g: (o, v) => ring(o, { f: 3520, ratio: 1.4, index: 0.5, fade: 0.03, dur: 0.05, vol: 0.05 * v }),
  G: (o, v) => ring(o, { f: 3520, ratio: 1.4, index: 0.5, fade: 0.2, dur: 0.32, vol: 0.06 * v }),
};
const hit = (o: Out, row: string, k: number, vol: number): void => DRUM[row[k]]?.(o, vol);

/** Luta: o miolo muda a cada estrofe, e a virada fecha cada quatro compassos. */
const GROOVES = ['K.hKh.ShK.hKh.Sh', 'K.shK.shk.KhS.sh', 'K..KS.hKK..KS.Kh', 'KhshSh.kKhKhSh.s'];
const FILLS = ['K.ttT.ttTTttTTCS', 'S.SSt.ttT.TTKKKK', 'K...S...t.t.TTTT', 'tTtTtTtTSSSSSSSS'];
/** Tema da tela de início: baião, com o bumbo nos passos 0, 3 e 6. */
const BAIAO = 'K.gK.gKgG.sK.gsg';

/** Cada região grande do mapa toca com a sua gente: quem canta, quem acompanha e o tamborzinho de fundo. */
const REGIONS: { lead: Voice; arp: Voice; beat: string }[] = [
  { lead: wood, arp: thumb, beat: 'k..s..G.k.gs..G.' },
  { lead: strings, arp: wood, beat: 'k..t.st.k.s..tt.' },
  { lead: bell, arp: bell, beat: 'h...h.h.h...h.h.' },
  { lead: flute, arp: thumb, beat: 'w..w..w.k.w.w...' },
  { lead: horn, arp: strings, beat: 'k...s...k.k.s...' },
  { lead: clay, arp: wood, beat: 'T..t..T.T..t.t..' },
];
/** Dedilhado: qual nota do acorde em cada passo. */
const ARPS = ['0.1.2.1.0.2.1.2.', '0..1..2.0..1..2.', '..0...1...2...1.', '0.12..1.0.12..2.', '.0.1.2.1.0.1.2.1'];

/** Jeitos de repetir uma estrofe sem repetir: limpa, com eco, enfeitada, em dueto, só metade e com outro instrumento. */
const WAYS = ['plain', 'echo', 'grace', 'duet', 'half', 'guest'] as const;
type Way = (typeof WAYS)[number];
const GUESTS: readonly Voice[] = [wood, flute, bell, reed, strings, clay];

// ------------------------------------------------------------ quem rege

/**
 * Escolhe e toca a música, um passo de cada vez. A ordem das partes sai só da semente: a mesma partida tem a mesma música.
 * Forma: estrofe, outra estrofe, refrão, ponte; e de novo com outras. Nenhuma volta igual à última vez.
 */
export class Score {
  private readonly verses: number[];
  private readonly lastWay = new Map<Section, Way>();
  private turn = -1;
  private k = STEPS;
  private now: Section = SONGS.chorus;
  private way: Way = 'plain';
  private arp = ARPS[0];
  private groove = GROOVES[0];
  private fill = 0;
  private guest: Voice = flute;
  private region = 0;
  private wasBoss = false;
  private wasFinal = false;
  private readonly o: Out;

  constructor(ctx: BaseAudioContext, private readonly outs: Record<Layer, AudioNode>, private readonly seed: number, private readonly home = false) {
    this.verses = new Rng(seed).shuffle(SONGS.verses.map((_, i) => i));
    this.o = { ctx, to: outs.calm, at: 0, pitch: 1 };
  }

  set lite(on: boolean) {
    this.o.lite = on;
  }
  /** Em que parte está: para teste e medida. */
  get place(): string {
    const { now } = this;
    const v = SONGS.verses.indexOf(now);
    const name = this.home ? `inicio${SONGS.home.indexOf(now)}` : now === SONGS.chorus ? 'refrão' : now === SONGS.boss ? 'chefe' : v >= 0 ? `estrofe${v}` : `ponte${SONGS.bridges.indexOf(now)}`;
    return `${name}/${this.way}`;
  }

  /** Parte seguinte. Cada uma sorteia com a própria semente: o que aconteceu na partida não muda o que vem depois. */
  private choose(m: Moment): void {
    const n = ++this.turn;
    const rng = new Rng(this.seed + n * 7919);
    if (this.home) this.now = SONGS.home[n % 3 === 2 ? 1 : 0];
    else if (m.boss) this.now = SONGS.boss;
    else if (m.final || n % 4 === 2) this.now = SONGS.chorus;
    else if (n % 4 === 3) this.now = SONGS.bridges[(n >> 2) % SONGS.bridges.length];
    else {
      const i = (n >> 2) * 2 + (n % 4);
      this.now = SONGS.verses[this.verses[i % this.verses.length]];
    }
    const ways = WAYS.filter((w) => w !== this.lastWay.get(this.now));
    // A primeira vez de cada parte é limpa: é quando a pessoa aprende a melodia.
    this.way = this.lastWay.has(this.now) ? ways[rng.int(ways.length)] : 'plain';
    this.lastWay.set(this.now, this.way);
    this.arp = ARPS[rng.int(ARPS.length)];
    this.groove = GROOVES[rng.int(GROOVES.length)];
    this.fill = rng.int(FILLS.length);
    this.guest = GUESTS[rng.int(GUESTS.length)];
    this.k = 0;
  }

  /** Agenda um passo em `at` e devolve quantos segundos ele dura. */
  step(at: number, m: Moment): number {
    // O chefe corta a frase no meio, na primeira batida. O minuto final e a volta ao normal esperam a virada do compasso.
    const cut = this.k % 16 === 0 ? m.boss !== this.wasBoss || m.final !== this.wasFinal : this.k % 4 === 0 && m.boss && !this.wasBoss;
    if (this.k >= STEPS || cut) {
      this.choose(m);
      this.wasBoss = m.boss;
      this.wasFinal = m.final;
    }
    const { k, now, o } = this;
    const beat = 60 / (this.home ? AUDIO.tempo.home : m.boss ? AUDIO.tempo.boss : m.fast ? AUDIO.tempo.fast : AUDIO.tempo.match) / 4;
    const s = k % 16;
    const bar = k >> 4;
    const chord = now.chords[k >> 3];
    if (k % 64 === 0) this.region = m.region;
    o.at = at;
    if (this.home) this.playHome(chord, bar, s, beat);
    else {
      if (m.on.calm) this.calm(m, chord, bar, s, beat);
      if (m.on.drums) this.drums(m, chord, bar, s, beat);
      if (m.on.tension) this.tension(m, chord, s, beat);
      if (m.on.boss) this.bossy(chord, s, beat);
      if (m.on.storm && m.storm) this.stormy(m.storm, chord, s, beat);
    }
    this.k++;
    return beat;
  }

  private on(layer: Layer): Out {
    this.o.to = this.outs[layer];
    return this.o;
  }

  private playHome(chord: readonly number[], bar: number, s: number, beat: number): void {
    const o = this.on('calm');
    const { now, k, turn } = this;
    const half = s % 8;
    hit(o, bar === 7 && s >= 8 ? '........KKtt.TTT' : BAIAO, s, 0.8);
    // Baixo e sanfona no 3 + 3 + 2.
    if (half === 0 || half === 3 || half === 6) tone(o, { f: hz(chord[half === 3 ? 2 : 0] - 12), dur: beat * 2.6, vol: 0.24, type: 'sawtooth', dull: 900, open: 380 });
    if (half === 2 || half === 5 || half === 7) for (const n of chord) reed(o, hz(n + 12), beat * 0.7, 0.06);
    const n = now.tune[k];
    if (n === NONE) return;
    const len = now.long[k] * beat;
    const f = hz(n);
    // Marimba na primeira volta; assobio, sanfona e sino se juntam nas outras.
    wood(o, f, len, 0.24);
    if (turn % 3 === 1) whistle(o, f * 2, len, 0.09);
    if (turn % 3 === 2) flute(o, f, len, 0.13);
    if (turn > 2 && turn % 3 === 0) reed(o, f, len, 0.11);
    // BOOM: a terceira nota do motivo cai junto com o bumbo e ganha a oitava.
    if (half === 6 && now === SONGS.home[0]) bell(o, f, len, 0.07);
  }

  private calm(m: Moment, chord: readonly number[], bar: number, s: number, beat: number): void {
    const o = this.on('calm');
    const { now, k, way } = this;
    const band = REGIONS[this.region];
    const boss = now === SONGS.boss;
    // Cama: muda com o acorde.
    if (k % 8 === 0 && (s === 0 || chord !== now.chords[(k >> 3) - 1])) {
      const len = beat * 14;
      for (let i = o.lite ? 1 : 0; i < 3; i++) tone(o, { f: hz(chord[i] + (i === 0 ? 0 : 12)), dur: len + 0.5, hold: len - 0.5, vol: 0.035, type: 'sawtooth', dull: 900, attack: 0.35 });
    }
    const a = this.arp[s];
    if (a !== '.' && !(o.lite && s % 4 === 2)) band.arp(o, hz(chord[Number(a)] + 12), beat, s % 4 === 0 ? 0.075 : 0.05);
    if (m.still || boss) return;
    if (m.grow > 0) {
      // Já tem terra: entram o baixo e o tambor da região.
      if (s === 0 || s === 6 || s === 8 || s === 14) tone(o, { f: hz(chord[s === 6 ? 2 : 0] - 12), dur: beat * 3, vol: 0.2, type: 'sawtooth', dull: 800, open: 350 });
      hit(o, bar === 7 && s > 11 ? '............ttTT' : band.beat, s, m.grow > 1 ? 0.6 : 0.42);
    }
    // Império grande: um segundo canto comprido por cima.
    if (m.grow > 1 && s === 0 && bar % 4 === 2) horn(o, hz(chord[1] + 12), beat * 14, 0.07);

    const n = now.tune[k];
    if (n === NONE || (way === 'half' && bar % 4 > 1)) return;
    const len = now.long[k] * beat;
    const lead = way === 'guest' ? this.guest : band.lead;
    const f = hz(n);
    lead(o, f, len, 0.2);
    if (m.grow > 2 && now === SONGS.chorus) horn(o, f, len, 0.09);
    if (way === 'echo' && now.long[k] > 2) {
      o.at += beat * 3;
      band.arp(o, f * 2, beat, 0.06);
      o.at -= beat * 3;
    } else if (way === 'grace' && now.long[k] > 3) {
      // Enfeite: um toque na nota de cima, sempre dentro da escala.
      o.at += len - beat;
      lead(o, hz(above(n)), beat, 0.09);
      o.at -= len - beat;
    } else if (way === 'duet') {
      const low = below(n, chord);
      if (low !== NONE) lead(o, hz(low), len, 0.11);
    }
  }

  private drums(m: Moment, chord: readonly number[], bar: number, s: number, beat: number): void {
    const o = this.on('drums');
    const fill = bar === 3 || bar === 7;
    hit(o, fill && s > 7 ? FILLS[(this.fill + (bar >> 2)) % FILLS.length] : this.groove, s, 1);
    if (bar === 0 && s === 0) DRUM.C(o, 0.8);
    if (!m.fury) return;
    // Luta comprida: metais respondem ao tambor.
    if (s === 0 || s === 3 || s === 6) for (const i of [0, 2]) horn(o, hz(chord[i] + 12), beat * (s === 6 ? 3 : 1), 0.12);
  }

  private tension(m: Moment, chord: readonly number[], s: number, beat: number): void {
    const o = this.on('tension');
    // Baixo que não para, no passo de quem corre.
    if (s % 2 === 0) tone(o, { f: hz(chord[0] - 12), dur: beat * 1.6, vol: s % 8 === 0 ? 0.26 : 0.17, type: 'sawtooth', dull: 1100, open: 420 });
    if (s === 0 || s === 8) tone(o, { f: hz(chord[s ? 2 : 1] + 12), dur: beat * 8, hold: beat * 5, vol: 0.04, type: 'sawtooth', dull: 1900, attack: 0.15, shake: [7, 6] });
    if (!m.final) return;
    // Tique-taque do último minuto.
    if (s % 4 === 0) ring(o, { f: s % 8 === 0 ? 1760 : 1319, ratio: 1.5, index: 0.9, fade: 0.02, dur: 0.08, vol: 0.2 });
  }

  private bossy(chord: readonly number[], s: number, beat: number): void {
    const o = this.on('boss');
    const { now, k } = this;
    hit(o, 'K..KT.K.K.KKT.t.', s, 1.1);
    tone(o, { f: hz(chord[s % 8 === 6 ? 2 : 0] - 12), dur: beat * 1.3, vol: s % 4 === 0 ? 0.24 : 0.13, type: 'sawtooth', dull: 1300, open: 450 });
    if (s === 0 && !o.lite) for (const i of [0, 2]) voice(o, 'o', hz(chord[i]), hz(chord[i]), beat * 15, 0.06, 0, beat * 11);
    const n = now === SONGS.boss ? now.tune[k] : NONE;
    if (n === NONE) return;
    horn(o, hz(n), now.long[k] * beat, 0.25);
    horn(o, hz(n + 12), now.long[k] * beat, 0.12);
  }

  /** Cada desastre tem o seu desenho de notas, em cima do acorde que estiver tocando. */
  private stormy(kind: DisasterId, chord: readonly number[], s: number, beat: number): void {
    const o = this.on('storm');
    // O coração, igual para todos.
    if (s === 0 || s === 2 || s === 8 || s === 10) tone(o, { f: 300, to: 95, dur: 0.16, vol: s % 8 === 0 ? 0.3 : 0.2 });
    if (kind === 'tsunami') tone(o, { f: hz(chord[[0, 1, 2, 1][(s >> 1) % 4]] + (s > 7 ? 12 : 0)), dur: beat * 4, attack: beat, vol: 0.09, type: 'sawtooth', dull: 1200 });
    else if (kind === 'meteoros') {
      if (s % 3 === 0) ring(o, { f: hz(chord[2 - ((s / 3) % 3)] + 36 - (s > 8 ? 12 : 0)), ratio: 1.4, index: 0.6, fade: 0.06, dur: 0.22, vol: 0.08 });
    } else if (kind === 'tornado') tone(o, { f: hz(chord[0] + 12 + [0, 1, 2, 3, 4, 3, 2, 1][s % 8]), dur: beat * 1.1, vol: 0.055, type: 'square', dull: 1700 });
    else if (kind === 'manada') {
      if (s % 4 !== 3) tone(o, { f: hz(chord[0] + (s % 4 === 0 ? 0 : 12)), to: hz(chord[0]), dur: 0.12, vol: 0.16, type: 'triangle' });
    } else if (s % 4 === 0) bell(o, hz(chord[(s >> 2) % 3] + 36), beat * 4, 0.05);
  }
}

/** Vizinha de cima dentro das sete notas da escala. */
function above(n: number): number {
  const in12 = ((n % 12) + 12) % 12;
  return n + (in12 === 2 || in12 === 7 ? 1 : 2);
}
/** Nota do acorde logo abaixo, a pelo menos uma terça: o dueto nunca sai do acorde. */
function below(n: number, chord: readonly number[]): number {
  let best = NONE;
  for (const c of chord) for (let up = -12; up <= 24; up += 12) if (c + up <= n - 3 && c + up > best) best = c + up;
  return best;
}
