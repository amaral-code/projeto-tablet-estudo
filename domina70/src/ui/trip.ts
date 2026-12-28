import { EMPIRE_LOOKS } from '../config/empires';
import type { HeroId } from '../config/heroes';
import type { SoundId } from '../audio/synth';
import { t as say } from '../i18n';
import { INK } from '../render/art/icons';
import { Props, SCENES, Stage, type Scene } from '../render/art/trip';
import { el } from './hud';
import './trip.css';

/** Nitidez: mais que isto o olho não vê e o celular sente. */
const SHARP = 2;
/** Pontos pintados por quadro, no máximo: tela enorme pinta menos fino. */
const MOST = 2_400_000;
/** Quanto a cortina redonda leva para abrir e fechar, em segundos. */
const CURTAIN = 0.55;
/** Tempo por quadro para preparar os desenhos antes de abrir, em milissegundos. */
const PREPARE = 12;
/** Quadro mais longo que isto é engasgo: a cena espera em vez de pular. */
const LONGEST = 0.06;

/** Uma cena desenhada, tocando em uma tela só dela. */
export class Trip {
  readonly canvas = document.createElement('canvas');
  private readonly c = this.canvas.getContext('2d', { alpha: false })!;
  private props: Props | null = null;
  private stage: Stage | null = null;
  private frame = 0;
  private last = 0;
  private ready = 0;
  private heard = 0;
  private done: () => void = () => {};
  /** Segundos de cena já passados, e qual ela é. */
  at = 0;
  /** Quanto o chão sobe com a tela em pé, quando há um aviso embaixo. */
  raise = 0;
  scene = 0;
  private film: Scene = SCENES[0];

  constructor(private readonly play: (id: SoundId, o: { vol?: number; pitch?: number }) => void) {
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  get running(): boolean {
    return this.frame !== 0;
  }
  get weight(): number {
    return this.props?.weight ?? 0;
  }

  /** `scene`: o número de uma das cenas de entrada, ou uma cena feita na hora. */
  start(scene: number | Scene, look: number, hero: HeroId, outfit: number, done: () => void): void {
    this.stop();
    this.scene = typeof scene === 'number' ? scene % SCENES.length : -1;
    this.film = typeof scene === 'number' ? SCENES[this.scene] : scene;
    this.done = done;
    this.at = 0;
    this.ready = 0;
    this.heard = 0;
    this.who = [look, hero, outfit];
    this.fit();
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }
  private who: [number, HeroId, number] = [0, 'novato', 0];

  /** Mede a tela. Virar o celular refaz os desenhos no tamanho novo. */
  private fit(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const sharp = Math.min(SHARP, devicePixelRatio || 1, Math.sqrt(MOST / (w * h)));
    this.canvas.width = Math.round(w * sharp);
    this.canvas.height = Math.round(h * sharp);
    const tall = h > w;
    const unit = tall ? Math.min(w / 4.5, h / 6.6) : Math.min(h / 5.4, w / 6.2);
    this.props?.clear();
    this.props = new Props(unit * sharp, EMPIRE_LOOKS[this.who[0]], this.who[1], this.who[2]);
    this.stage = new Stage(this.c, this.props, w / unit, h / unit, tall, tall ? this.raise : 0);
    this.size = `${Math.round(w)}x${Math.round(h)}`;
    this.ready = 0;
  }
  private size = '';

  private readonly step = (now: number): void => {
    this.frame = requestAnimationFrame(this.step);
    const dt = Math.min(LONGEST, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (w && h && this.size !== `${w}x${h}`) this.fit();
    const scene = this.film;
    if (this.ready < scene.cast.length) {
      const until = performance.now() + PREPARE;
      while (this.ready < scene.cast.length && performance.now() < until) this.props!.make(scene.cast[this.ready++]);
      if (this.at === 0) this.dark();
      if (this.ready < scene.cast.length) return;
    } else this.at += dt;
    while (this.heard < scene.sounds.length && scene.sounds[this.heard][0] <= this.at) {
      const [, id, o] = scene.sounds[this.heard++];
      this.play(id as SoundId, o ?? {});
    }
    if (this.at >= scene.sec) {
      this.dark();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.props?.clear();
      return this.done();
    }
    this.draw(this.at);
  };

  /** Pinta um instante da cena. */
  draw(at: number): void {
    const s = this.stage!;
    const scene = this.film;
    scene.draw(s, at);
    const open = Math.min(1, at / CURTAIN, (scene.sec - at) / CURTAIN);
    if (open >= 1) return;
    const [x, y] = scene.eye(s, at);
    const { c } = this;
    // A cortina: tudo escuro, menos um círculo em volta do herói.
    const q = c.getTransform().transformPoint({ x, y });
    c.setTransform(1, 0, 0, 1, 0, 0);
    const far = Math.hypot(this.canvas.width, this.canvas.height);
    c.beginPath();
    c.rect(0, 0, this.canvas.width, this.canvas.height);
    c.arc(q.x, q.y, far * Math.max(0, open) ** 2, 0, Math.PI * 2, true);
    c.fillStyle = INK;
    c.fill();
  }
  private dark(): void {
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.fillStyle = INK;
    this.c.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Para e devolve a memória. Não avisa ninguém. */
  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.props?.clear();
    this.props = this.stage = null;
    this.canvas.width = this.canvas.height = 1;
  }
}

/** A cena em tela cheia, entre o botão de jogar e a apresentação dos rivais. Um toque ou tecla pula. */
export class TripScreen {
  readonly root = el('div', 'trip');
  private readonly trip: Trip;
  private after: () => void = () => {};

  constructor(play: (id: SoundId, o: { vol?: number; pitch?: number }) => void) {
    this.trip = new Trip(play);
    this.root.append(this.trip.canvas, el('h1', ''), el('p', '', say('tripSkip')));
    const skip = (e: Event) => {
      if (!this.isOpen) return;
      // O toque que pula não aperta nada do que vem depois.
      e.stopImmediatePropagation();
      if (e.type === 'keydown') {
        if (!(e as KeyboardEvent).repeat) this.end();
        return;
      }
      e.preventDefault();
      if (e.type === 'click') this.end();
    };
    for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown']) window.addEventListener(ev, skip, { capture: true });
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  /** `after` é chamado quando a cena acaba ou a pessoa pula. */
  open(scene: number | Scene, look: number, hero: HeroId, outfit: number, after: () => void, title = ''): void {
    this.after = after;
    this.root.querySelector('h1')!.textContent = title;
    this.root.querySelector('p')!.textContent = say('tripSkip');
    this.root.classList.add('on');
    this.trip.start(scene, look, hero, outfit, () => this.end());
  }
  end(): void {
    if (!this.isOpen) return;
    this.drop();
    this.after();
  }
  /** Fecha sem avisar ninguém. */
  drop(): void {
    this.root.classList.remove('on');
    this.trip.stop();
  }
}
