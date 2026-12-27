import { AUDIO } from '../config/audio';
import { LAYERS, type Layer } from './music';
import { noiseBuffer } from './tones';

/**
 * A mesa de som: por onde tudo passa até o alto-falante. Montada uma vez só; o que nasce e morre são as notas.
 *
 *   a pessoa ─────────────┐
 *   o resto do mapa ─ abaixa ─┴─ efeitos ─┐
 *   camadas ─ filtro ─ abaixa ─ música ───┴─ compressor ─ silêncio ─ teto ─ saída
 */
export class Mix {
  /** Chave "Som": tudo o que não é música. */
  readonly effects: GainNode;
  /** Chave "Música". */
  readonly musicBus: GainNode;
  /** O que a pessoa faz: nada abaixa isto. */
  readonly front: GainNode;
  /** O que acontece em volta. */
  readonly world: GainNode;
  readonly layers: Record<Layer, GainNode>;
  readonly air: { filter: BiquadFilterNode; gain: GainNode };
  private readonly gate: GainNode;
  private readonly duckMusic: GainNode;
  private readonly muffle: BiquadFilterNode;
  private readonly room: ConvolverNode;
  private readonly want = new Map<AudioParam, number>();
  /** Até quando a música está abaixada, e quanto. */
  private low = 1;
  private lowUntil = 0;

  constructor(readonly ctx: BaseAudioContext, sound: boolean, music: boolean) {
    const gain = (v: number, to: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    // Teto macio: por mais coisa junta que aconteça, a saída nunca passa daqui nem estala.
    const roof = ctx.createWaveShaper();
    roof.curve = curve();
    roof.connect(ctx.destination);
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = AUDIO.press.from;
    out.ratio.value = AUDIO.press.ratio;
    out.knee.value = AUDIO.press.knee;
    this.gate = gain(1, gain(AUDIO.master / ROOF, roof));
    out.connect(this.gate);

    this.effects = gain(sound ? AUDIO.effects : 0, out);
    this.front = gain(1, this.effects);
    this.world = gain(1, this.effects);
    this.musicBus = gain(music ? AUDIO.music : 0, out);
    this.duckMusic = gain(1, this.musicBus);
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = OPEN;
    this.muffle.connect(this.duckMusic);
    this.layers = Object.fromEntries(LAYERS.map((id) => [id, gain(id === 'calm' ? 1 : 0, this.muffle)])) as Record<Layer, GainNode>;

    // Sala pequena: dá corpo e lugar. Aparelho fraco fica sem.
    this.room = ctx.createConvolver();
    this.room.buffer = echo(ctx);
    // Depois das chaves: som desligado também não ecoa.
    this.effects.connect(gain(AUDIO.room.effects, this.room));
    this.musicBus.connect(gain(AUDIO.room.music, this.room));
    this.lite = false;

    const filter = ctx.createBiquadFilter();
    this.air = { filter, gain: gain(0, this.effects) };
    filter.connect(this.air.gain);
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(ctx);
    wind.loop = true;
    wind.connect(filter);
    wind.start();
  }

  set lite(on: boolean) {
    this.room.disconnect();
    if (!on) this.room.connect(this.gate);
  }

  /** Leva um botão da mesa até `v`. Só mexe quando muda: chamado a cada quadro, sem isto encheria a lista do navegador. */
  to(p: AudioParam, v: number, sec: number): void {
    if (this.want.get(p) === v) return;
    this.want.set(p, v);
    p.setTargetAtTime(v, this.ctx.currentTime, sec / 3);
  }

  /** Pausa e escolha de carta: a música continua, atrás de uma porta. */
  behind(on: boolean): void {
    this.to(this.muffle.frequency, on ? 700 : OPEN, 0.5);
  }

  /** Abaixa a música por `sec` segundos para algo importante aparecer. Um pedido fraco não solta um forte. */
  duck(depth: number, sec: number, after = 0): void {
    const t = this.ctx.currentTime;
    if (t < this.lowUntil && this.low < depth) return;
    this.low = depth;
    this.lowUntil = t + after + sec;
    const g = this.duckMusic.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(depth, t + after, 0.035);
    g.setTargetAtTime(1, t + after + sec, 0.22);
  }
  /** O golpe da pessoa abre espaço no meio da batalha dos outros. */
  forward(): void {
    const t = this.ctx.currentTime;
    const g = this.world.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(AUDIO.behind, t, 0.01);
    g.setTargetAtTime(1, t + 0.16, 0.08);
  }
  /** Silêncio total, `after` segundos depois de agora: é ele que faz o que vem em seguida parecer grande. */
  hush(after: number, sec = AUDIO.hushSec): void {
    const g = this.gate.gain;
    const t = this.ctx.currentTime + after;
    g.cancelScheduledValues(t - 0.06);
    g.setValueAtTime(1, t - 0.05);
    g.linearRampToValueAtTime(0, t);
    g.setValueAtTime(0, t + sec);
    g.linearRampToValueAtTime(1, t + sec + 0.02);
  }
}

const OPEN = 18000;
/** O sinal entra dividido por isto na curva do teto, que só enxerga de -1 a 1. */
const ROOF = 3;
function curve(): Float32Array<ArrayBuffer> {
  const c = new Float32Array(2049);
  const { roof } = AUDIO;
  // Reto até perto do teto e dobrado dali em diante.
  const from = roof * 0.7;
  for (let i = 0; i < c.length; i++) {
    const x = ((i / (c.length - 1)) * 2 - 1) * ROOF;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a < from ? a : from + (roof - from) * Math.tanh((a - from) / (roof - from)));
  }
  return c;
}

/** Resposta de uma sala pequena: chiado que some depressa e perde o brilho no caminho. */
function echo(ctx: BaseAudioContext): AudioBuffer {
  const { sec } = AUDIO.room;
  const n = Math.floor(ctx.sampleRate * sec);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const fade = (1 - k) * (1 - k) * (1 - k);
      last += ((Math.random() * 2 - 1) * fade - last) * (0.75 - k * 0.6);
      d[i] = last;
    }
  }
  return b;
}
