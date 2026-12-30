import { AUDIO } from '../config/audio';
import { FIELD, JUNGLE, LAVA } from '../config/biomes';
import { TICK_RATE } from '../config/balance';
import { HEROES, RARITIES, type HeroId } from '../config/heroes';
import { powerOf, type PowerIcon } from '../config/powers';
import { isBoss } from '../config/species';
import { bossUnit } from '../sim/boss';
import { chilled, timeLeft, herdAt } from '../sim/disasters';
import { has } from '../sim/relics';
import { share } from '../sim/territory';
import type { Match, SimEvent, Unit } from '../sim/types';
import { heroOf, onRoad } from '../sim/units';
import { siteMaterial, wallMaterial, wear, type Material } from '../sim/wear';
import { Mix } from './mix';
import { LAYERS, quiet, Score, type Layer } from './music';
import { allied } from '../sim/team';
import { beastVoice, heroVoice, SOUNDS, type SoundId } from './synth';
import { hiss, tone, type Out } from './tones';

/** O mesmo som não repete antes disto, em segundos. */
const GAP: Partial<Record<SoundId, number>> = { thud: 0.06, hurt: 0.12, chop: 0.05, pick: 0.05, rustle: 0.05, gain: 0.05, bow: 0.06, claim: 0.3, coin: 0.12, recruit: 0.12, crash: 0.15, alarm: 5, swing: 0.1, zap: 0.12, pop: 0.09, fire: 0.3, bell: 3, tick: 0.04, impact: 0.12, gale: 1.8, lift: 0.3, whistle: 0.3, tsunamiWarn: 4, meteorosWarn: 4, tornadoWarn: 4, nevascaWarn: 4, manadaWarn: 4, stampede: 1.1 };
/** Sons com nota: ficam na escala da música, então não variam de tom. */
const TUNED: ReadonlySet<SoundId> = new Set<SoundId>(['go', 'back', 'gain', 'built', 'claim', 'recruit', 'coin', 'upgrade', 'house', 'wallUp', 'offer', 'relic', 'combo', 'revive', 'bell', 'wave', 'nap', 'feast', 'evolve', 'prize', 'lost', 'buy', 'reveal', 'mission', 'crystal', 'treasure', 'potion', 'friend', 'bossWarn', 'cheer', 'hooray']);
/** Quanto a música abaixa para cada acontecimento aparecer, e por quantos segundos. */
const DUCK: Partial<Record<SoundId, readonly [number, number]>> = {
  claim: [0.7, 0.35], house: [0.4, 1.1], relic: [0.6, 0.5], combo: [0.4, 1], prize: [0.35, 1.2], mission: [0.35, 0.9], reveal: [0.1, 1.6], friend: [0.35, 1.4], treasure: [0.5, 0.8],
  bossWarn: [0.25, 2], bossRise: [0.3, 1.3], bossFall: [0.2, 1.3], tsunamiWarn: [0.35, 1.7], meteorosWarn: [0.35, 1.5], tornadoWarn: [0.35, 1.6], nevascaWarn: [0.35, 1.6], manadaWarn: [0.35, 1.6],
  surge: [0.4, 1.4], skyfall: [0.4, 0.9], twist: [0.4, 1], freeze: [0.4, 0.8], heroDown: [0.25, 1.2], alarm: [0.5, 0.5], cheer: [0.35, 1.2], houseDown: [0.3, 1], wave: [0.3, 4],
};
/** O começo de cada desastre. */
const STRUCK = { tsunami: 'surge', meteoros: 'skyfall', tornado: 'twist', nevasca: 'freeze', manada: 'stampede' } as const;
/** Som que acompanha a voz do herói em alguns poderes, e a altura dele. */
const POWER_SOUND: Partial<Record<PowerIcon, [SoundId, number]>> = {
  bomba: ['crash', 1],
  empurrao: ['crash', 1.15],
  terremoto: ['crash', 0.75],
  foguete: ['crash', 1.3],
  neve: ['pick', 1.3],
  cometa: ['pick', 1.1],
  armadilha: ['pick', 0.8],
  vento: ['dash', 0.7],
  rajada: ['dash', 0.6],
  redemoinho: ['dash', 0.5],
  folhas: ['rustle', 1],
  giro: ['swing', 0.6],
  manada: ['swing', 0.5],
  panela: ['hitStone', 1.5],
  tora: ['hitWood', 0.8],
  machado: ['hitWood', 1.1],
  conserto: ['hitWood', 1.3],
  fogo: ['pop', 0.8],
};
/** Golpe em cada material. */
const STRIKE: Record<Material, SoundId> = { wood: 'hitWood', stone: 'hitStone', tower: 'hitTower', wall: 'hitWall' };
/** Escala de cinco notas que a coleta em sequência vai subindo. */
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
/** Chiado de fundo de cada região: tipo de filtro, frequência, estreiteza e volume. */
const AIR: [BiquadFilterType, number, number, number][] = [
  ['bandpass', 420, 0.6, 0.35],
  ['bandpass', 640, 2.2, 0.75],
  ['bandpass', 1250, 1.6, 0.7],
  ['highpass', 3600, 0.4, 0.14],
  ['lowpass', 150, 0.8, 1.5],
  ['bandpass', 520, 1.1, 0.5],
];

interface Purse {
  gold: number;
  owned: readonly string[];
}

/** Todo o som do jogo. Só existe depois do primeiro toque, porque o navegador não deixa antes. */
export class Sound {
  private ctx: AudioContext | null = null;
  private mix!: Mix;
  private airBiome = -1;
  private airNext = 0;
  private score!: Score;
  private stepAt = 0;
  private readonly moment = quiet();
  /** Volume que cada camada pede agora, e até quando ela ainda se ouve sumindo. */
  private readonly want: Record<Layer, number> = { calm: 1, drums: 0, tension: 0, boss: 0, storm: 0 };
  private readonly fades: Record<Layer, number> = { calm: 0, drums: 0, tension: 0, boss: 0, storm: 0 };
  /** Que música toca. Da partida para o início só depois da frase de vitória ou derrota. */
  private song: 'home' | 'match' = 'home';
  private seed = 1;
  /** Já tocou a marca nesta abertura do jogo. */
  private greeted = false;
  /** Até quando a marca ou a frase do fim soa: a música espera. */
  private busyUntil = 0;
  /** Última vez de cada som, à parte para os importantes: o golpe da tropa no mesmo instante não pode calar o da pessoa. */
  private readonly last = new Map<string, number>();
  private readonly lastKey = new Map<string, number>();
  /** Instantes dos últimos sons, em roda: conta quantos há sem criar lista a cada golpe. */
  private readonly busy = new Float64Array(32);
  private busyAt = 0;
  private combo = 0;
  private comboUntil = 0;
  private recruits = 0;
  private fightUntil = 0;
  private fightFrom = 0;
  private warUntil = 0;
  /** Passo do chefe ou desastre que já ganhou o seu silêncio. */
  private breathFor = -1;
  private rowed = -1;
  private strideAt = 0;
  private foot = 1;
  /** Último golpe da tropa em construção, e quantos já soaram: cada um sai num tom. */
  private bandAt = -9;
  private strikes = 0;
  /** Rachadura que cada construção já mostrou. Casa e posto pela posição na lista; muralha pelo número negativo. */
  private worn = new Map<number, number>();
  /** Ouro e peças no último toque: a loja soa pela diferença. */
  private gold = 0;
  private pieces = 0;
  private tense = false;
  private weak = false;
  /** Tela de início esquecida: ninguém está ouvindo. */
  private resting = false;
  /** Com quanta folga as notas são marcadas agora, e a última vez que alguém marcou. */
  private slack: number = AUDIO.aheadSec;
  private ledAt = 0;
  music = true;
  sound = true;

  /** Chame dentro de um toque da pessoa. */
  unlock(save: Purse): void {
    this.count(save);
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.build(new Ctx({ latencyHint: 'interactive' }));
    }
    if (this.ctx!.state !== 'running' && !document.hidden && (this.sound || this.music)) void this.ctx!.resume();
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.mix = new Mix(ctx, this.sound, this.music);
    if (this.weak) this.mix.lite = true;
    this.compose(0.1);
  }
  /** Começa a música do começo, `after` segundos depois de agora. */
  private compose(after: number): void {
    this.score = new Score(this.ctx!, this.mix.layers, this.seed, this.song === 'home');
    this.score.lite = this.weak;
    this.stepAt = this.ctx!.currentTime + after;
  }

  /** Aparelho fraco: menos vozes, menos enfeite e sem eco. */
  set lite(on: boolean) {
    if (on === this.weak) return;
    this.weak = on;
    if (!this.ctx) return;
    this.mix.lite = on;
    this.score.lite = on;
  }

  /** Liga e desliga cada parte sem estalo. */
  apply(): void {
    if (!this.ctx) return;
    this.mix.to(this.mix.effects.gain, this.sound ? AUDIO.effects : 0, 0.15);
    this.mix.to(this.mix.musicBus.gain, this.music ? AUDIO.music : 0, 0.4);
    // Som e música desligados: o motor de som inteiro para, e a bateria agradece. Espera o volume chegar a zero, senão estala.
    if (this.sound || this.music) this.sleep(document.hidden);
    else setTimeout(() => this.sleep(document.hidden), 500);
  }

  /** Aplicativo escondido fica mudo. */
  sleep(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden || this.resting || !(this.sound || this.music)) void this.ctx.suspend();
    else void this.ctx.resume();
  }
  /** Tela de início esquecida sem toque: a música some devagar e o motor de som para. O próximo toque traz de volta. */
  doze(on: boolean): void {
    if (on === this.resting) return;
    this.resting = on;
    if (!this.ctx) return;
    this.mix.to(this.mix.musicBus.gain, this.music && !on ? AUDIO.music : 0, on ? 2 : 0.4);
    if (on) setTimeout(() => this.resting && this.sleep(document.hidden), 2500);
    else this.sleep(document.hidden);
  }

  /** `delay`: segundos até começar. `k`: tamanho do acontecimento, para os sons que crescem com ele. */
  play(id: SoundId, o: { vol?: number; pan?: number; pitch?: number; key?: boolean; delay?: number; k?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.sound || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const key = o.key === true;
    const last = key ? this.lastKey : this.last;
    if (t - (last.get(id) ?? -9) < (GAP[id] ?? 0.03)) return;
    if (!this.room(t, key)) return;
    last.set(id, t);
    const out = this.out(o.vol ?? 1, o.pan ?? 0, o.pitch ?? 1, key, TUNED.has(id));
    out.at += o.delay ?? 0;
    (SOUNDS[id] as (o: Out, k?: number) => void)(out, o.k);
    const down = DUCK[id];
    if (down) this.mix.duck(down[0], down[1], o.delay);
  }

  /** Toque num botão: o grande chama, voltar desce, trocar de aba estala. Comprar e vestir têm som próprio. */
  press(on: Element): void {
    if (on.closest('.tool, .buy, .shop-act')) return;
    this.play(on.closest('.cta') ? 'go' : on.closest('.back') ? 'back' : on.closest('nav, .switch, .look, .card-hero') ? 'flip' : 'tap', { key: true });
  }

  /** `front`: o que é da pessoa passa por um caminho que nada abaixa. */
  private out(vol: number, pan: number, pitch: number, front = false, tuned = false): Out {
    const ctx = this.ctx!;
    const to = front ? this.mix.front : this.mix.world;
    const g = ctx.createGain();
    g.gain.value = vol;
    if (pan !== 0 && !this.weak && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      g.connect(p).connect(to);
    } else g.connect(to);
    return { ctx, to: g, at: ctx.currentTime, pitch: tuned ? pitch : pitch * (1 + (Math.random() * 2 - 1) * AUDIO.drift), lite: this.weak };
  }

  /** Golpe em construção. O do seu herói sempre soa, com a ferramenta junto; o da tropa entra em fila. */
  private strike(what: Material, own: boolean, tool: string, place: { vol: number; pan: number }): void {
    const t = this.ctx!.currentTime;
    const { bandEverySec, bandVol, pitches } = AUDIO.strikes;
    if (own) {
      this.mine();
      // O arco já soa no tiro.
      if (tool !== 'bow') this.play('swing', { vol: tool === 'axe' ? 0.7 : 0.9, pitch: tool === 'axe' ? 0.8 : 1, key: true });
      this.play(STRIKE[what], { vol: AUDIO.mine, pan: place.pan, key: true });
      return;
    }
    if (place.vol < 0.03 || t - this.bandAt < bandEverySec) return;
    this.bandAt = t;
    this.play(STRIKE[what], { vol: place.vol * bandVol, pan: place.pan, pitch: pitches[this.strikes++ % pitches.length] });
  }
  /** Golpe da mão da pessoa: o resto dá um passo atrás por um instante. */
  private mine(): void {
    if (!this.sound) return;
    this.mix.forward();
    this.mix.duck(AUDIO.duck.hit, 0.1);
  }
  /** Passou de três quartos, metade ou um quarto da vida: racha uma vez, mais forte a cada degrau. */
  private crack(id: number, hp: number, maxHp: number, damage: number, what: Material, place: { vol: number; pan: number }): void {
    const now = wear(hp, maxHp);
    const old = this.worn.get(id) ?? wear(Math.min(maxHp, hp + damage), maxHp);
    this.worn.set(id, now);
    if (now <= old || hp <= 0 || place.vol < 0.03) return;
    this.play(`crack${now}` as SoundId, { vol: place.vol, pan: place.pan, pitch: what === 'wood' ? 1 : what === 'wall' ? 0.8 : 0.9, key: true });
  }

  /** Conta os sons do último quarto de segundo. Som importante passa por cima do limite. */
  private room(t: number, key: boolean): boolean {
    if (!key) {
      let n = 0;
      for (const x of this.busy) if (t - x < 0.25) n++;
      if (n >= AUDIO.voices[this.weak ? 1 : 0]) return false;
    }
    this.busy[this.busyAt++ % this.busy.length] = t;
    return true;
  }

  /** Uma vez por quadro: música, ambiente e passos. `m` nulo é a tela inicial, ou a partida parada. */
  frame(m: Match | null, me: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (!this.greeted) this.greet();
    if (this.music) this.lead(t, m, me);
    else this.stepAt = Math.max(this.stepAt, t + 0.1);
    if (!m) {
      this.mix.to(this.mix.air.gain.gain, 0, 1.2);
      this.airBiome = -1;
      return;
    }
    const h = heroOf(m, me);
    const cell = Math.floor(h.y) * m.map.w + Math.floor(h.x);
    const biome = m.map.biome[cell];
    this.air(t, biome);
    this.storm(m, h);
    this.breathe(m, h);
    const speed = Math.sqrt(h.vx * h.vx + h.vy * h.vy);
    // Remada: o som sai no mesmo instante em que a pá entra na água no desenho.
    if (h.alive && h.raft > 0) {
      const beat = Math.floor(m.tick / (m.cfg.move.raft.rowSec * TICK_RATE));
      if (beat !== this.rowed && speed > 0.35) this.play('stepRaft', { vol: 1.3 });
      this.rowed = beat;
    } else if (h.alive && speed > 1 && m.tick >= this.strideAt) {
      this.strideAt = m.tick + Math.round((h.mount >= 0 ? 0.24 : 1.55 / speed) * TICK_RATE);
      this.foot = -this.foot;
      // Pé esquerdo e direito: lados e tons um pouco diferentes.
      this.play(onRoad(m, h) ? 'stepRoad' : (`step${biome}` as SoundId), { vol: h.mount >= 0 ? 1.8 : 1, pan: this.foot * 0.12, pitch: 1 + this.foot * 0.05 });
    }
  }

  /** Primeiro toque na tela de início: "Terra... BOOM!", e só então a música. */
  private greet(): void {
    this.greeted = true;
    if (this.song !== 'home') return;
    SOUNDS.brand(this.jingle(0.06));
    this.busyUntil = this.stepAt = this.ctx!.currentTime + AUDIO.brandSec;
  }

  /** Rege: diz à música o que está acontecendo e marca as próximas notas. */
  private lead(t: number, m: Match | null, me: number): void {
    // Aparelho que engasgou perde notas em vez de despejar todas juntas.
    if (this.stepAt < t) this.stepAt = t + 0.05;
    // Quem engasga ganha folga para o próximo engasgo não abrir um furo; andando liso, a folga volta aos poucos.
    const gap = t - this.ledAt;
    this.ledAt = t;
    this.slack = Math.min(AUDIO.aheadMaxSec, Math.max(AUDIO.aheadSec, gap * 1.8, this.slack - gap * 0.02));
    if (this.stepAt >= t + this.slack) return;
    const { moment, want, mix } = this;
    moment.home = this.song === 'home';
    moment.still = !moment.home && !m;
    mix.behind(moment.still);
    want.drums = want.tension = want.boss = want.storm = 0;
    if (m) this.watch(t, m, me);
    want.calm = want.boss > 0 ? 0.4 : moment.still ? 0.7 : 1;
    for (const id of LAYERS) {
      const v = want[id];
      mix.to(mix.layers[id].gain, v, v > 0 ? AUDIO.layerIn : AUDIO.layerOut);
      if (v > 0) this.fades[id] = t + AUDIO.layerOut;
      moment.on[id] = t < this.fades[id];
    }
    while (this.stepAt < t + this.slack) this.stepAt += this.score.step(this.stepAt, moment);
  }

  /** O que a partida pede da música agora. */
  private watch(t: number, m: Match, me: number): void {
    const { moment, want } = this;
    const h = heroOf(m, me);
    const mine = share(m, me);
    moment.grow = AUDIO.grow.reduce((n, x) => n + (mine >= x ? 1 : 0), 0);
    moment.region = m.map.biome[Math.floor(h.y) * m.map.w + Math.floor(h.x)];
    moment.final = m.tick > (m.cfg.match.durationSec - 60) * TICK_RATE;
    moment.fast = this.tense || moment.final;
    const fight = t < this.fightUntil;
    moment.fury = fight && t - this.fightFrom > AUDIO.furySec;
    const boss = bossUnit(m);
    moment.boss = boss !== null && (boss.x - h.x) * (boss.x - h.x) + (boss.y - h.y) * (boss.y - h.y) < AUDIO.bossNear * AUDIO.bossNear;
    const d = m.disaster;
    // Longe do desastre a partida segue; dentro dele, ou a caminho, a música avisa.
    moment.storm = d ? d.kind : moment.storm;
    if (d && timeLeft(m, h.x, h.y) !== Infinity) want.storm = m.tick < d.from ? 0.7 : 1;
    want.boss = moment.boss ? 1 : 0;
    want.drums = moment.boss ? 0 : fight ? 0.8 : moment.fast ? 0.8 : 0;
    want.tension = moment.boss ? 0 : moment.fast ? 0.9 : t < this.warUntil ? 0.8 : 0;
  }

  /** A música some um instante antes de o chefe levantar ou de o desastre chegar em você. */
  private breathe(m: Match, h: Unit): void {
    const { boss, disaster } = m;
    const big = boss !== null && m.tick < boss.from;
    const from = big ? boss.from : (disaster?.from ?? -1);
    const sec = big ? AUDIO.breathSec.boss : AUDIO.breathSec.storm;
    if (from === this.breathFor || m.tick >= from || from - m.tick > sec * TICK_RATE) return;
    this.breathFor = from;
    if (big || timeLeft(m, h.x, h.y) !== Infinity) this.mix.duck(AUDIO.duck.breath, sec + 0.25);
  }

  /** Vento e água que duram enquanto o desastre está por perto. */
  private storm(m: Match, h: Unit): void {
    const d = m.disaster;
    if (!d || m.tick < d.from) return;
    if (d.kind === 'tornado') {
      const k = 1 - Math.sqrt((d.x - h.x) * (d.x - h.x) + (d.y - h.y) * (d.y - h.y)) / (AUDIO.hearing * 1.4);
      if (k > 0.05) this.play('gale', { vol: 0.3 + k * 0.9, pan: (d.x - h.x) / 9, key: true });
    } else if (d.kind === 'manada') {
      // Os cascos chegam, passam e vão embora.
      const [x0, y0, x1, y1] = d.box;
      const long = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
      const c = m.cfg.disasters.manada;
      const at = herdAt(m, d);
      if (at > long + c.tail) return;
      const t = Math.min(1, Math.max(0, at - c.tail / 2) / long);
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const k = 1 - Math.sqrt((x - h.x) * (x - h.x) + (y - h.y) * (y - h.y)) / (AUDIO.hearing * 1.4);
      if (k > 0.05) this.play('stampede', { vol: 0.25 + k * 0.85, pan: (x - h.x) / 9, key: true });
    } else if (d.kind === 'nevasca' && chilled(m, h)) this.play('gale', { vol: 0.45, pitch: 1.3 });
  }

  private air(t: number, biome: number): void {
    if (biome !== this.airBiome) {
      this.airBiome = biome;
      const [type, f, q, vol] = AIR[biome];
      const { filter, gain } = this.mix.air;
      filter.type = type;
      this.mix.to(filter.frequency, f, 1.5);
      this.mix.to(filter.Q, q, 1.5);
      this.mix.to(gain.gain, AUDIO.ambience * vol, 2.4);
      this.airNext = t + 1.5;
    }
    if (t < this.airNext || !this.sound) return;
    this.airNext = t + 2.2 + Math.random() * 4;
    const o = this.out(0.5, Math.random() * 1.4 - 0.7, 1);
    if (biome === FIELD) {
      // Passarinho.
      const f = 2100 + Math.random() * 900;
      for (let i = 0; i < 3; i++) tone(o, { f, to: f * 1.25, dur: 0.07, vol: 0.05, type: 'sine', delay: i * 0.11 });
    } else if (biome === JUNGLE) {
      for (let i = 0; i < 9; i++) tone(o, { f: 3900, dur: 0.03, vol: 0.03, type: 'sine', delay: i * 0.05 });
    } else if (biome === LAVA) tone(o, { f: 130, to: 340, dur: 0.16, vol: 0.2, type: 'sine' });
    else hiss(o, { f: AIR[biome][1], to: AIR[biome][1] * 1.7, dur: 1.8, vol: 0.09, q: 5, attack: 0.8 });
  }

  /** Som de cada momento da partida, mais baixo e para o lado conforme a distância. */
  hear(events: readonly SimEvent[], m: Match, me: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    // Terra tomada neste passo: soa uma vez, do tamanho da maior, e depois das marteladas se a obra acabou agora.
    let won = 0;
    let hammered = false;
    const h = heroOf(m, me);
    const place = (x: number, y: number) => {
      const d = Math.sqrt((x - h.x) * (x - h.x) + (y - h.y) * (y - h.y));
      const k = Math.max(0, 1 - d / AUDIO.hearing);
      return { vol: k * k, pan: (x - h.x) / 9 };
    };
    const far = (id: SoundId, x: number, y: number, gain = 1, pitch = 1) => {
      const p = place(x, y);
      if (p.vol > 0.03) this.play(id, { vol: p.vol * gain, pan: p.pan, pitch });
    };
    const site = (id: number) => m.sites[id];
    for (const e of events) {
      switch (e.type) {
        case 'gather': {
          const n = m.nodes[e.node];
          const mine = e.unit === h.id;
          far(n.kind === 'wood' ? 'chop' : n.kind === 'stone' ? 'pick' : 'rustle', n.x, n.y, mine ? 1 : 0.4);
          if (!mine) break;
          const t = ctx.currentTime;
          this.combo = t < this.comboUntil ? Math.min(LADDER.length - 1, this.combo + 1) : 0;
          this.comboUntil = t + AUDIO.comboSec;
          this.play('gain', { pitch: Math.pow(2, LADDER[this.combo] / 12), vol: 0.9 });
          break;
        }
        case 'hit': {
          const u = m.byId.get(e.unit);
          if (!u) break;
          const by = m.byId.get(e.by);
          if (u.id === h.id) {
            this.fight();
            this.play('hurt', { vol: 0.9, key: true });
          } else if (by?.id === h.id) {
            this.fight();
            this.mine();
            this.play('swing', { vol: h.tool === 'sword' ? 1 : 0.5, key: true });
            this.play('thud', { vol: AUDIO.mine, pan: place(u.x, u.y).pan, key: true });
          } else far('thud', u.x, u.y, 0.45, 1.2);
          break;
        }
        case 'arrow':
        case 'shot': {
          const p = e.type === 'shot' ? site(e.site) : (m.byId.get(e.unit) ?? e);
          far('bow', p.x, p.y, e.type === 'arrow' && e.unit === h.id ? 1 : 0.4, e.type === 'shot' ? 0.75 : 1);
          break;
        }
        case 'hitSite': {
          const s = site(e.site);
          const p = place(s.x, s.y);
          const what = siteMaterial(m, s);
          this.strike(what, e.hero && e.by === me, h.tool, p);
          this.crack(s.id, s.hp, s.maxHp, e.damage, what, p);
          if (e.by === me) this.fight();
          if (s.owner === me) {
            this.fight();
            if (s.throne) {
              this.war();
              this.play('alarm', { key: true });
            }
          }
          break;
        }
        case 'hitWall':
        case 'ramHit':
          if (e.type === 'ramHit') far('crash', e.x, e.y, 0.9);
          else {
            const w = m.walls.find((k) => k.id === e.wall);
            if (!w) break;
            const p = place(w.x, w.y);
            const what = wallMaterial(m, w);
            if (w.empire === me) this.war();
            this.strike(what, e.hero && e.by === me, h.tool, p);
            this.crack(-w.id, w.hp, w.maxHp, e.damage, what, p);
          }
          break;
        case 'wallDown':
          far('crash', e.x, e.y, 0.8, 1.2);
          break;
        case 'towerDown':
          far('crash', site(e.site).x, site(e.site).y);
          break;
        case 'postDown':
          far('crash', site(e.site).x, site(e.site).y);
          if (e.empire === me) this.play('lost', { key: true });
          break;
        case 'built':
          if (e.empire === me) {
            this.play('built', { key: true });
            hammered = true;
          } else far('built', site(e.site).x, site(e.site).y, 0.35);
          break;
        case 'claim':
          if (e.empire === me && m.tick > 1 && !e.wave) won = Math.max(won, e.cells.length);
          break;
        case 'recruit':
          if (e.empire === me) this.play('recruit', { key: true, k: this.recruits++ });
          break;
        case 'loot':
          if (e.empire === me) this.play('coin');
          break;
        case 'house':
          if (e.empire === me) this.play('house', { key: true, k: e.level });
          else far('house', e.x, e.y, 0.3);
          break;
        case 'wall':
          if (e.empire === me) this.play('wallUp', { key: true });
          break;
        case 'dash':
          if (e.empire === me) this.play('dash', { key: true });
          else far('dash', e.x, e.y, 0.4);
          if (has(m.empires[e.empire], 'rastro')) far('fire', e.x, e.y, e.empire === me ? 1 : 0.5);
          break;
        case 'offer':
          if (e.empire === me) this.play('offer', { key: true });
          break;
        case 'relic':
          if (e.empire === me) this.play(e.combo ? 'combo' : 'relic', { key: true });
          break;
        case 'bolt':
          far('zap', e.x, e.y, e.empire === me ? 1 : 0.5);
          break;
        case 'blast':
          far('pop', e.x, e.y, e.empire === me ? 0.9 : 0.5, e.fireworks ? 1.25 : 1);
          break;
        case 'chance':
          far('revive', e.x, e.y, e.empire === me ? 1 : 0.5);
          break;
        case 'merchant':
          if (e.open) far('bell', e.x, e.y);
          break;
        case 'orb':
          if (e.empire === me) this.play(e.power ? 'relic' : 'crystal', { key: true });
          break;
        case 'armed':
          if (e.empire === me) this.play('combo', { key: true });
          break;
        case 'trade':
          if (e.empire === me) this.play(e.ware === 'heal' ? 'upgrade' : 'coin', { key: true });
          break;
        case 'wave':
          this.play('wave', { key: true });
          break;
        case 'noTarget':
          if (e.empire === me) this.play('denied', { key: true });
          break;
        case 'warn':
          this.play(`${e.disaster}Warn`, { key: true, vol: timeLeft(m, h.x, h.y) === Infinity ? 0.45 : 1 });
          break;
        case 'strike':
          this.play(STRUCK[e.disaster], { key: true, vol: timeLeft(m, h.x, h.y) === Infinity ? 0.35 : 1 });
          break;
        case 'meteor':
          // Só a que pode cair em cima de você.
          if ((e.x - h.x) * (e.x - h.x) + (e.y - h.y) * (e.y - h.y) < (e.radius + 3) * (e.radius + 3)) this.play('whistle', { pan: place(e.x, e.y).pan });
          break;
        case 'impact':
          far('impact', e.x, e.y, 1.2);
          break;
        case 'swept':
          far('crash', e.x, e.y, 0.8);
          if (e.empire === me) this.play('lost', { key: true });
          break;
        case 'flew':
          far('lift', site(e.from).x, site(e.from).y, 1.2);
          break;
        case 'calm':
          this.play('offer', { vol: 0.6 });
          break;
        case 'gift':
          if (e.empire === me) this.play('upgrade', { key: true });
          break;
        case 'bossWarn':
          this.play('bossWarn', { key: true });
          break;
        case 'bossBorn': {
          const p = place(e.x, e.y);
          // O rugido chega ao mapa inteiro: longe fica mais baixo, mas nunca some. O chão racha primeiro.
          const vol = Math.max(0.6, Math.sqrt(p.vol));
          this.play('bossRise', { key: true, vol, pan: p.pan });
          if (this.sound) {
            const roar = this.out(vol * 1.7, p.pan, 1, true);
            roar.at += 0.28;
            beastVoice(roar, e.boss, true);
          }
          break;
        }
        case 'stomp':
          far('warn', e.spots[0].x, e.spots[0].y, e.special ? 1 : 0.8, e.special ? 0.8 : 1);
          break;
        case 'crash':
          far('impact', e.x, e.y, 1);
          break;
        case 'bossFury': {
          const p = place(e.x, e.y);
          if (this.sound) beastVoice(this.out(Math.max(0.5, Math.sqrt(p.vol)) * 1.7, p.pan, 1.12, true), e.boss, true);
          break;
        }
        case 'bossWeak':
          this.play('bossFall', { key: true, vol: Math.max(0.5, Math.sqrt(place(e.x, e.y).vol)) });
          this.play('offer', { key: true, delay: 1 });
          break;
        case 'bossOver':
          if (e.how === 'tame') this.play(e.empire === me ? 'friend' : 'offer', { key: true, vol: e.empire === me ? 1 : 0.5 });
          else if (e.how === 'hunt') this.play('bossFall', { key: true, vol: Math.max(0.5, Math.sqrt(place(e.x, e.y).vol)) });
          if (e.empire === me && e.how === 'hunt') this.play('prize', { key: true, delay: 0.8 });
          break;
        case 'item':
          if (e.empire === me) this.play('potion', { key: true });
          break;
        case 'fly':
          if (e.empire === me) this.play(e.on ? 'lift' : 'mount', { key: true, vol: 0.8 });
          break;
        case 'breath':
          far('fire', e.x, e.y, e.empire === me ? 0.9 : 0.5);
          break;
        case 'rise':
          if (me >= 0 && allied(m, e.empire, me)) this.play('friend', { key: true, vol: e.empire === me ? 1 : 0.7 });
          break;
        case 'call':
          if (me >= 0 && allied(m, e.empire, me)) this.play('bell', { key: true, vol: 0.9, pitch: 1.3 });
          break;
        case 'ship':
          this.play('bell', { key: true, vol: 0.8, pitch: 0.75 });
          break;
        case 'shipAim':
        case 'shipHit':
          far('crash', e.x, e.y, 0.8, e.type === 'shipAim' ? 1.3 : 1);
          break;
        case 'shipTaken':
        case 'tatuGone':
          if (e.empire === me) this.play('treasure', { key: true });
          break;
        case 'portals':
          if (e.open) this.play('offer', { key: true, vol: 0.5 });
          break;
        case 'gate':
          if (e.empire === me) this.play('lift', { key: true });
          break;
        case 'hoard':
          this.play('bell', { key: true, vol: 0.8 });
          break;
        case 'hoardFree':
          far('crack3', e.x, e.y, 1);
          break;
        case 'rare':
          if (e.empire === me) this.play('treasure', { key: true });
          break;
        case 'spinOpen':
          if (e.empire === me) this.play('offer', { key: true });
          break;
        case 'mount':
          if (e.empire === me) this.play(e.thrown ? 'heroDown' : 'mount', { key: true, vol: e.thrown ? 0.6 : 1 });
          break;
        case 'nap':
          if (e.empire === me && e.on) this.play('nap', { key: true });
          break;
        case 'shark':
          // Barbatana: um aviso grave só para quem está em perigo. O pulo e a mordida todo mundo por perto ouve.
          if (e.stage === 'near') e.empire === me && this.play('alarm', { key: true, pitch: 0.7 });
          else {
            far('splash', e.x, e.y, 1.3, e.stage === 'leap' ? 0.7 : 0.55);
            if (e.stage === 'eat') far('crash', e.x, e.y, 1, 1.2);
          }
          break;
        case 'raft':
          far('splash', e.x, e.y, e.empire === me ? 1 : 0.4);
          break;
        case 'road':
        case 'bridge':
        case 'ram':
          if (e.empire === me) this.play('built', { key: true });
          break;
        case 'feast':
          if (e.empire === me) this.play('feast', { key: true });
          break;
        case 'elite':
          if (e.empire === me) this.play('evolve', { key: true });
          break;
        case 'evolve':
          if (e.empire !== me) break;
          this.play('evolve', { key: true });
          break;
        case 'aim': {
          const reach = Math.max(e.radius, 4) + 2.5;
          const spots = e.marks.length ? e.marks : [e];
          if (e.empire !== me && spots.some((p) => (p.x - h.x) * (p.x - h.x) + (p.y - h.y) * (p.y - h.y) < reach * reach)) this.play('warn', { key: true });
          break;
        }
        case 'power': {
          const p = place(e.x, e.y);
          if (p.vol < 0.05 || !this.sound || !this.room(ctx.currentTime, e.empire === me)) break;
          heroVoice(this.out(Math.max(0.35, p.vol), p.pan, 1), e.hero);
          const extra = POWER_SOUND[powerOf(e.power).icon];
          if (extra) this.play(extra[0], { vol: p.vol, pitch: extra[1] });
          break;
        }
        case 'weak':
        case 'tame': {
          const u = m.byId.get(e.unit);
          if (!u) break;
          const p = place(u.x, u.y);
          if (p.vol > 0.05 && this.sound && this.room(ctx.currentTime, true)) beastVoice(this.out(p.vol, p.pan, e.type === 'tame' ? 1.15 : 1), u.species, u.giant);
          // Bicho comum ganha um agrado; gigante ganha a cena inteira.
          if (e.type === 'tame' && e.empire === me) this.play(u.giant || isBoss(u) ? 'friend' : 'upgrade', { key: true, vol: u.giant ? 1 : 0.8, delay: 0.25 });
          break;
        }
        case 'hunt':
          if (e.empire === me) this.play('coin', { key: true });
          break;
        case 'down':
          if (e.unit === h.id) this.play('heroDown', { key: true });
          break;
        case 'eliminated': {
          const p = place(e.x, e.y);
          const mine = e.empire === me || e.by === me;
          this.play('houseDown', { key: true, vol: mine ? 1 : Math.max(0.25, p.vol) });
          // Na última casa quem comemora é a onda final, que já começou.
          if (!mine || m.wave) break;
          this.mix.hush(AUDIO.fallSec);
          if (e.by === me) this.play('cheer', { key: true, delay: AUDIO.fallSec + AUDIO.hushSec });
          break;
        }
        default:
          break;
      }
    }
    if (won > 0) this.play('claim', { key: true, k: won, delay: hammered ? 0.2 : 0 });
  }

  /** Partida nova ou retomada. A mesma semente traz a mesma música. */
  reset(seed = 1): void {
    this.fightUntil = 0;
    this.warUntil = 0;
    this.breathFor = -1;
    this.strideAt = 0;
    this.tense = false;
    this.combo = 0;
    this.recruits = 0;
    this.worn.clear();
    this.seed = seed;
    this.song = 'match';
    if (this.ctx) this.compose(this.pause(0.5));
  }
  /** De volta à tela de início. */
  home(): void {
    if (this.song === 'home') return;
    this.song = 'home';
    if (this.ctx) this.compose(this.pause(0.5));
  }
  /** Fim da partida: um respiro, a frase da vitória ou da derrota, e o tema do início volta depois dela. */
  finish(won: boolean): void {
    this.song = 'home';
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.mix.duck(0, AUDIO.endSec - 0.5);
    SOUNDS[won ? 'win' : 'lose'](this.jingle(AUDIO.endBreath));
    this.busyUntil = t + AUDIO.endSec;
    this.compose(AUDIO.endSec);
  }
  /** Marca e frase do fim: quem deixou ligada só uma das duas chaves também ouve. */
  private jingle(after: number): Out {
    const { ctx, mix } = this;
    return { ctx: ctx!, to: this.sound ? mix.front : mix.musicBus, at: ctx!.currentTime + after, pitch: 1, lite: this.weak };
  }
  /** Segundos até a música poder começar: a marca ou a frase do fim ainda pode estar soando. */
  private pause(least: number): number {
    return Math.max(least, this.busyUntil - this.ctx!.currentTime);
  }
  /** Segundos que faltam da frase do fim: prêmio e missão tocam depois dela, não por cima. */
  get rest(): number {
    return this.ctx ? Math.max(0, this.busyUntil - 1 - this.ctx.currentTime) : 0;
  }
  setTense(on: boolean): void {
    this.tense = on;
  }
  /** Estão batendo na sua casa ou na sua muralha. */
  private war(): void {
    this.warUntil = this.ctx!.currentTime + AUDIO.warSec;
  }
  private fight(): void {
    const t = this.ctx!.currentTime;
    if (t > this.fightUntil) this.fightFrom = t;
    this.fightUntil = t + AUDIO.fightSec;
  }

  /**
   * O que a pessoa tem na loja mudou desde o último toque dela. Personagem ou roupa nova toca conforme a raridade, o resto
   * que se paga cai no balcão, e trocar de roupa é só o pano.
   */
  bought(save: Purse): void {
    let best = -1;
    for (let i = this.pieces; i < save.owned.length; i++) best = Math.max(best, rank(save.owned[i]));
    if (best >= 0) this.play('reveal', { key: true, k: best });
    else if (save.gold < this.gold) this.play('buy', { key: true });
    else if (save.gold > this.gold) this.play('prize', { key: true });
    else this.play('rustle', { key: true });
    this.count(save);
  }
  private count(save: Purse): void {
    this.gold = save.gold;
    this.pieces = save.owned.length;
  }
}

/** Raridade de uma peça da loja, de 0 a 4: cada roupa extra é de uma raridade, na ordem. */
function rank(piece: string): number {
  const [id, outfit] = piece.split('-');
  return Number(outfit) || (id in HEROES ? RARITIES.indexOf(HEROES[id as HeroId].rarity) : 3);
}

/** Vibração curta, só em aparelho que tem e só se a pessoa deixar. */
export function buzz(on: boolean, pattern: number | number[]): void {
  if (on && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
}
