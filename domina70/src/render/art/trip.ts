import type { EmpireLook } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import { beast, flying, GALLOP, runningWolf } from './beasts';
import { curve, gleam, line, oval, poly, rod, tone, type C, type Pt } from './brush';
import { INK } from './icons';
import { bush, deco, rock, stump, tree } from './nature';
import { bed, BLADES, CATCH, CRAWL, napper, PULL, rider, rower, ROWS, runner, sleeper, STRIDE, swimmer, victor } from './people';
import { flag, foam, house, puff, raft, star, toolSword, tower, zed } from './pieces';
import { fin, shark } from './shark';
import { strands } from './textures';

/**
 * As cenas que passam entre o botão de jogar e a partida. Uma unidade é uma célula do jogo; o chão é a linha zero e o alto é
 * negativo. Tudo é função do tempo: a mesma cena no mesmo segundo é sempre o mesmo desenho, então nada treme.
 */

/** Esquerda, topo, direita e base do que o desenho ocupa. */
type Box = readonly [number, number, number, number];
interface Put {
  /** Tamanho, e o esticado de cada lado. */
  s?: number;
  sx?: number;
  sy?: number;
  /** Giro, em voltas do relógio (radianos). */
  r?: number;
  a?: number;
}

/** Guarda cada desenho já pintado, no tamanho da tela. Some inteiro quando a cena acaba. */
export class Props {
  private readonly made = new Map<string, HTMLCanvasElement>();
  constructor(
    /** Pontos da tela por unidade. */
    readonly k: number,
    readonly look: EmpireLook,
    readonly hero: HeroId,
    readonly outfit: number,
  ) {}
  make({ id, box, fine = 1, paint }: Prop): HTMLCanvasElement {
    let art = this.made.get(id);
    if (art) return art;
    const k = this.k * fine;
    art = document.createElement('canvas');
    art.width = Math.ceil((box[2] - box[0]) * k);
    art.height = Math.ceil((box[3] - box[1]) * k);
    const c = art.getContext('2d')!;
    c.scale(k, k);
    c.translate(-box[0], -box[1]);
    paint(c, this);
    this.made.set(id, art);
    return art;
  }
  /** Quanto as imagens pesam, em bytes. */
  get weight(): number {
    return [...this.made.values()].reduce((n, a) => n + a.width * a.height * 4, 0);
  }
  clear(): void {
    // Tamanho zero devolve a memória na hora, sem esperar o navegador.
    for (const a of this.made.values()) a.width = a.height = 0;
    this.made.clear();
  }
}
export interface Prop {
  id: string;
  box: Box;
  /** Nitidez: 1 é a da tela. Fundo grande e distante usa menos. */
  fine?: number;
  paint: (c: C, p: Props) => void;
}

/** O que a cena usa para pintar um quadro. */
export class Stage {
  constructor(
    readonly c: C,
    readonly props: Props,
    /** Tamanho da tela, em unidades. */
    readonly w: number,
    readonly h: number,
    readonly tall: boolean,
    /** Quanto o chão sobe, em partes da tela, para dar lugar ao aviso de baixo. */
    readonly raise = 0,
  ) {}
  private x = 0;
  private y = 0;
  private zoom = 1;
  /** Ponto da tela, em unidades, onde cai o que a câmera olha. */
  get ax(): number {
    return this.w * (this.tall ? 0.4 : 0.36);
  }
  get ay(): number {
    return this.h * ((this.tall ? 0.64 : 0.76) - this.raise);
  }
  /** `far`: 1 anda junto com o chão; 0 fica parado no horizonte. */
  look(x: number, y = 0, far = 1, zoom = 1): void {
    this.x = x * far;
    this.y = y * far;
    this.zoom = 1 + (zoom - 1) * Math.max(0.35, far);
    const k = this.props.k * this.zoom;
    this.c.setTransform(k, 0, 0, k, (this.ax - this.x * this.zoom) * this.props.k, (this.ay - this.y * this.zoom) * this.props.k);
  }
  /** Os cantos do que aparece agora, em unidades do chão em que se está pintando. */
  get left(): number {
    return this.x - this.ax / this.zoom;
  }
  get right(): number {
    return this.x + (this.w - this.ax) / this.zoom;
  }
  get top(): number {
    return this.y - this.ay / this.zoom;
  }
  get foot(): number {
    return this.y + (this.h - this.ay) / this.zoom;
  }
  put(prop: Prop, x: number, y: number, { s = 1, sx = 1, sy = 1, r = 0, a = 1 }: Put = {}): void {
    const [l, t, rt, b] = prop.box;
    const reach = Math.max(-l, rt, -t, b) * s * 1.45;
    if (x + reach < this.left || x - reach > this.right || a <= 0) return;
    const art = this.props.make(prop);
    const { c } = this;
    c.save();
    c.translate(x, y);
    if (r) c.rotate(r);
    c.scale(s * sx, s * sy);
    if (a < 1) c.globalAlpha = a;
    c.drawImage(art, l, t, rt - l, b - t);
    c.restore();
  }
  /** Céu que cobre a tela, do alto ao horizonte. */
  sky(...stops: string[]): void {
    const { c, props } = this;
    c.setTransform(props.k, 0, 0, props.k, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, this.h * 0.8);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    c.fillStyle = g;
    c.fillRect(0, 0, this.w + 1, this.h + 1);
  }
}

export interface Scene {
  sec: number;
  /** Peças que precisam estar prontas antes de a cortina abrir. */
  cast: readonly Prop[];
  /** Sons, na ordem: segundo, nome no sintetizador e ajustes. Quem toca é a tela. */
  sounds: readonly (readonly [number, string, { vol?: number; pitch?: number }?])[];
  draw(s: Stage, t: number): void;
  /** Onde a cortina redonda abre e fecha: segue o herói. */
  eye(s: Stage, t: number): readonly [number, number];
}

// ---------------------------------------------------------------- contas

type Sounds = Scene['sounds'];
export const inOrder = (list: Sounds): Sounds => [...list].sort((a, b) => a[0] - b[0]);

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
/** De 0 a 1 entre dois instantes, com partida e chegada macias. */
export const ease = (t: number, a: number, b: number): number => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Altura de um pulo entre dois instantes. */
export const hop = (t: number, a: number, b: number, h: number): number => {
  const k = (t - a) / (b - a);
  return k <= 0 || k >= 1 ? 0 : 4 * h * k * (1 - k);
};
/** Quadro de um movimento que se repete. */
export const beat = (t: number, perSec: number, frames: number): number => ((Math.floor(t * perSec) % frames) + frames) % frames;
/** Número repetível entre 0 e 1. */
export const chance = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---------------------------------------------------------------- peças

export const HERO: Box = [-1.05, -2.6, 1.35, 0.14];
export const prop = (id: string, box: Box, paint: Prop['paint'], fine = 1): Prop => ({ id, box, paint, fine });
export const strip = (n: number, make: (i: number) => Prop): Prop[] => Array.from({ length: n }, (_, i) => make(i));

export const RUN = strip(STRIDE, (k) => prop(`run${k}`, HERO, (c, p) => runner(c, p.look, p.hero, p.outfit, k)));
export const WIN = prop('win', HERO, (c, p) => victor(c, p.look, p.hero, p.outfit));
const SWIM = strip(CRAWL, (k) => prop(`swim${k}`, [-1.5, -1.9, 1.45, 0.8], (c, p) => swimmer(c, p.look, p.hero, p.outfit, k)));
const DIVER = prop('dive', [-1.5, -1.9, 1.45, 0.8], (c, p) => swimmer(c, p.look, p.hero, p.outfit, 'dive'));
const RIDE = { hold: 0, sword: 1, up: 2 } as const;
export const RIDER = (['hold', 'sword', 'up'] as const).map((how) => prop(`ride-${how}`, [-1.55, -2.5, 1.35, 0.72], (c, p) => rider(c, p.look, p.hero, p.outfit, how)));
const WINGS = [1.12, 0.62, 0.05, -0.45, -0.6, -0.2, 0.36, 0.86];
export const DRAGON = WINGS.map((w, k) => prop(`drag${k}`, [-1.35, -2.0, 1.2, 0.5], (c, p) => flying(c, 'dragao', p.look, w), 1.5));
const DRAGON_SITS = prop('drag', [-1.35, -1.75, 1.2, 0.14], (c, p) => beast(c, 'dragao', p.look), 1.5);
const WOLF = strip(GALLOP, (k) => prop(`wolf${k}`, [-1.15, -1.6, 1.2, 0.16], (c, p) => runningWolf(c, p.look, k), 1.25));
const WOLF_STANDS = prop('wolf', [-1.15, -1.6, 1.2, 0.14], (c, p) => beast(c, 'lobo', p.look), 1.25);
const ROW = strip(ROWS, (k) => prop(`row${k}`, [-1.35, -2.6, 1.35, 1.0], (c, p) => rower(c, p.look, p.hero, p.outfit, k)));
const FRIGHT = strip(ROWS, (k) => prop(`medo${k}`, [-1.35, -2.6, 1.35, 1.0], (c, p) => rower(c, p.look, p.hero, p.outfit, k, true)));
const RAFT = prop('raft', [-1.1, -0.45, 1.1, 0.55], raft);
const FIN = strip(2, (k) => prop(`fin${k}`, [-1.42, -1.08, 1, 0.42], (c) => fin(c, k)));
const SHARK = strip(2, (k) => prop(`shark${k}`, [-1.8, -1.2, 1.65, 0.92], (c) => shark(c, k === 1), 1.3));
const NAP = strip(2, (k) =>
  prop(`nap${k}`, [-0.95, -1.75, 0.95, 0.95], (c, p) => {
    bed(c, p.look);
    napper(c, p.look, p.hero, p.outfit, k ? 'alegre' : 'sono');
  }, 1.3),
);
export const BED = prop('bed', [-0.95, -1.75, 0.95, 0.95], (c, p) => bed(c, p.look), 1.3);
const YAWN = prop('yawn', HERO, (c, p) => sleeper(c, p.look, p.hero, p.outfit, 'yawn'));
const UP = prop('up', HERO, (c, p) => sleeper(c, p.look, p.hero, p.outfit, 'rest'));
const SLEEPY = strip(STRIDE, (k) => prop(`pj${k}`, HERO, (c, p) => sleeper(c, p.look, p.hero, p.outfit, k)));

export const PUFF = prop('puff', [-0.5, -0.5, 0.5, 0.5], puff);
export const STAR = prop('star', [-0.6, -0.6, 0.6, 0.6], star);
const ZED = prop('zed', [-0.32, -0.32, 0.32, 0.32], zed);
const FOAM = prop('foam', [-0.5, -0.3, 0.5, 0.3], foam);
export const SHADE = prop('shade', [-0.6, -0.2, 0.6, 0.2], (c) => oval(c, 0, 0, 0.56, 0.15, 'rgba(42,22,54,.28)', 0));
/** Gota comprida, clara e sem contorno preto: muitas juntas não viram um cacho. A ponta vai para trás. */
const DROP = prop('drop', [-0.12, -0.24, 0.12, 0.14], (c) => {
  curve(c, 'M0 -.22C.03 -.1 .1 -.05 .1 .03 .1 .15 -.1 .15 -.1 .03 -.1 -.05 -.03 -.1 0 -.22Z', '#4FB4D8', 0, 0);
  curve(c, 'M0 -.15C.02 -.07 .07 -.04 .07 .03 .07 .11 -.07 .11 -.07 .03 -.07 -.04 -.02 -.07 0 -.15Z', '#F4FDFF', 0, 0);
});
/** Lâmina de água que sobe no tombo, uma para cada lado. */
const SHEET = prop('sheet', [-0.2, -1.05, 0.75, 0.12], (c) => {
  curve(c, 'M-.14 .06C-.1 -.45 .1 -.9 .44 -.98 .66 -1 .7 -.76 .54 -.72 .44 -.7 .46 -.36 .4 .06Z', '#8FDCEC', 0, 0);
  curve(c, 'M-.04 .06C0 -.34 .14 -.7 .4 -.82 .54 -.86 .56 -.72 .45 -.68 .34 -.64 .3 -.3 .24 .06Z', '#F4FDFF', 0, 0);
});
export const OAK = strip(2, (v) => prop(`oak${v}`, [-1.0, -2.0, 1.0, 0.16], (c) => tree(c, 0, v), 1.4));
const PINE = strip(2, (v) => prop(`pine${v}`, [-0.95, -2.1, 0.95, 0.16], (c) => tree(c, 2, v), 1.3));
const PALM = strip(2, (v) => prop(`palm${v}`, [-1.3, -2.1, 1.3, 0.16], (c) => tree(c, 1, v), 1.5));
const BUSH = strip(2, (v) => prop(`bush${v}`, [-0.75, -0.9, 0.75, 0.2], (c) => bush(c, 0, v), 1.1));
export const TUFT = strip(2, (v) => prop(`tuft${v}`, [-0.4, -0.35, 0.4, 0.22], (c) => deco(c, 0, v), 1.4));
const ROCK = prop('rock', [-0.8, -1.0, 0.8, 0.2], (c) => rock(c, 0, 0));
const STUMP = prop('stump', [-0.6, -0.8, 0.6, 0.22], stump);
const FLAG = prop('flag', [-0.4, -2.2, 1.3, 0.2], (c, p) => flag(c, p.look, 0, 0.08, 1.9, 0.9));
export const HOUSE = prop('house', [-1.8, -3.2, 1.8, 0.8], (c, p) => house(c, p.look, 2), 1.2);
export const TOWER = prop('tower', [-1.1, -3, 1.1, 0.5], (c, p) => tower(c, p.look));
export const CLOUD = prop('cloud', [-1.5, -0.85, 1.5, 0.55], (c) => {
  for (const [dy, f] of [[0, '#CFE8F4'], [-0.1, '#FFFFFF']] as const) for (const [x, y, r] of [[-0.95, 0.12, 0.34], [-0.45, -0.12, 0.5], [0.15, -0.2, 0.55], [0.7, 0, 0.42], [1.05, 0.18, 0.28]] as const) oval(c, x, y + dy, r, r * 0.86, f, 0);
}, 0.8);

/** Bloco de terra com grama em cima. */
const block = (id: string, w: number, h: number): Prop =>
  prop(id, [-w / 2 - 0.12, -h - 0.16, w / 2 + 0.12, 0.12], (c) => {
    poly(c, [[-w / 2, -h], [w / 2, -h], [w / 2, 0.02], [-w / 2, 0.02]], '#B8773F', 0.08, 0.08);
    for (const [x, y, r] of [[-0.24, 0.3, 0.1], [0.2, 0.22, 0.07], [0.12, 0.62, 0.09], [-0.18, 0.78, 0.06]] as const) if (y < h) oval(c, x, -h + y + 0.12, r, r * 0.8, '#8A5230', 0);
    const l = -w / 2 - 0.05;
    const r = w / 2 + 0.05;
    curve(c, `M${l} ${-h - 0.08}L${r} ${-h - 0.08} ${r} ${-h + 0.14}C${r - 0.1} ${-h + 0.3} ${r - 0.2} ${-h + 0.24} ${r - 0.27} ${-h + 0.14} ${r - 0.4} ${-h + 0.34} ${l + 0.45} ${-h + 0.34} ${l + 0.3} ${-h + 0.14} ${l + 0.2} ${-h + 0.26} ${l + 0.06} ${-h + 0.26} ${l} ${-h + 0.14}Z`, '#62BE50', 0.07, 0.05);
  });
const LOW_BLOCK = block('bloco1', 0.95, 0.72);
const HIGH_BLOCK = block('bloco2', 1.05, 1.08);

/** Pico com neve, faces de luz e de sombra. */
function peak(c: C, x: number, w: number, h: number, stone: string, snow = '#FFFFFF', edge = 0.07): void {
  const l = x - w / 2;
  const r = x + w / 2;
  poly(c, [[l, 0.3], [x - w * 0.27, -h * 0.5], [x - w * 0.15, -h * 0.62], [x, -h], [x + w * 0.13, -h * 0.7], [x + w * 0.25, -h * 0.46], [r, 0.3]], stone, 0, 0);
  poly(c, [[x, -h], [x + w * 0.13, -h * 0.7], [x + w * 0.25, -h * 0.46], [r, 0.3], [x + w * 0.08, 0.3], [x - w * 0.03, -h * 0.38], [x + w * 0.05, -h * 0.62]], tone(stone, -0.2), 0, 0);
  poly(c, [[x, -h], [x + w * 0.13, -h * 0.7], [x + w * 0.075, -h * 0.62], [x + w * 0.03, -h * 0.7], [x - w * 0.02, -h * 0.58], [x - w * 0.075, -h * 0.68], [x - w * 0.15, -h * 0.62]], snow, 0, 0);
  poly(c, [[x, -h], [x + w * 0.13, -h * 0.7], [x + w * 0.075, -h * 0.62], [x + w * 0.035, -h * 0.71]], '#D3E2F6', 0, 0);
  if (edge) line(c, [[l, 0.3], [x - w * 0.27, -h * 0.5], [x - w * 0.15, -h * 0.62], [x, -h], [x + w * 0.13, -h * 0.7], [x + w * 0.25, -h * 0.46], [r, 0.3]], INK, edge);
}
export const FAR_RANGE = prop('serra', [-1.2, -3.4, 15.2, 0.3], (c) => {
  for (const [x, w, h] of [[1.2, 4.4, 1.9], [4.4, 5.6, 2.6], [7.8, 5, 2.1], [10.6, 5.4, 2.8], [13, 4, 1.8]] as const) peak(c, x, w, h, '#9DB9E2', '#F2F8FF', 0);
}, 0.7);
/** A serra alta que se vê do penhasco. */
const VIEW_BACK = prop('vista1', [-7, -7, 11, 0.3], (c) => {
  for (const [x, w, h] of [[-5, 6, 3.4], [-1.6, 6.4, 4.6], [6, 7, 5], [9.6, 6, 3.7], [2.1, 7.4, 6.3]] as const) peak(c, x, w, h, '#A9A6DC', '#FFF1E4', 0);
}, 0.6);
const VIEW_MID = prop('vista2', [-7, -5, 11, 0.3], (c) => {
  for (const [x, w, h] of [[-4.6, 5.4, 2.7], [0.4, 5.6, 3.2], [8.8, 5.6, 3.4], [4.8, 6.4, 4.3]] as const) peak(c, x, w, h, '#7480C4', '#FFFFFF', 0.05);
}, 0.7);

const LEDGE = { x: 24.6, y: -6.4 };
/** A montanha aonde o dragão chega, com a saliência da bandeira. */
const MOUNT = prop('montanha', [-4.4, -4.6, 7.6, 7.2], (c) => {
  const rim = 'M-4.2 7.2L-3.5 4.7 -2.7 3.9 -2.5 2.1 -1.75 1.5 -1.6 .1 1.35 .1 1.75 -1.3 2.45 -1.9 3.3 -4.3 4.2 -2.5 4.75 -1.9 5.5 .6 6.2 1.7 7.5 7.2Z';
  curve(c, rim, '#8D8FC0', 0.09, 0.12);
  poly(c, [[3.3, -4.3], [4.2, -2.5], [4.75, -1.9], [5.5, 0.6], [6.2, 1.7], [7.5, 7.2], [3.6, 7.2], [3.1, 3.4], [3.9, 0.5], [3.2, -1.8]], '#6F6DA6', 0, 0);
  poly(c, [[3.3, -4.3], [4.2, -2.5], [4.75, -1.9], [4.3, -1.45], [3.9, -2.0], [3.5, -1.2], [3.0, -1.9], [2.5, -1.25], [2.2, -1.7], [2.45, -1.9]], '#FFFFFF', 0.06, 0);
  poly(c, [[3.3, -4.3], [4.2, -2.5], [4.75, -1.9], [4.3, -1.45], [3.9, -2.0]], '#D5E1F5', 0, 0);
  // Rachaduras e degraus de luz
  for (const [x, y, w] of [[-2.2, 2.6, 0.9], [-0.8, 1.4, 1.2], [0.6, 2.7, 0.9], [-2.9, 4.8, 1], [-0.4, 4.3, 1.3], [2.1, 1.1, 0.7], [1.6, 5.2, 1.1]] as const) {
    line(c, [[x, y], [x + w * 0.5, y + 0.1], [x + w, y - 0.03]], tone('#8D8FC0', -0.34), 0.055);
    line(c, [[x + 0.05, y + 0.11], [x + w * 0.5, y + 0.2]], tone('#8D8FC0', 0.4), 0.04);
  }
  // A grama da saliência
  curve(c, 'M-1.72 -.06L1.42 -.06 1.4 .16C1.2 .34 1.02 .3 .9 .18 .6 .42 .2 .4 0 .2 -.3 .42 -.7 .4 -.86 .18 -1.1 .36 -1.6 .36 -1.72 .14Z', '#62BE50', 0.075, 0.05);
}, 0.62);

const CLOCK = prop('relogio', [-0.5, -1.02, 0.5, 0.1], (c) => {
  for (const s of [-1, 1]) {
    rod(c, [[s * 0.2, -0.12], [s * 0.27, 0.02]], '#7A4A68', 0.07, 0.05);
    oval(c, s * 0.21, -0.79, 0.15, 0.11, '#FFC21A', 0.055, s * 0.6);
  }
  rod(c, [[0, -0.8], [0, -0.92]], '#7A4A68', 0.06, 0.05);
  oval(c, 0, -0.42, 0.36, 0.36, '#E8433A', 0.07);
  oval(c, 0, -0.42, 0.25, 0.25, '#FFFFFF', 0.04);
  for (const a of [0, 1, 2, 3]) oval(c, Math.sin((a * Math.PI) / 2) * 0.185, -0.42 - Math.cos((a * Math.PI) / 2) * 0.185, 0.02, 0.02, INK, 0);
  line(c, [[-0.1, -0.5], [0, -0.42], [0.03, -0.58]], INK, 0.045);
  gleam(c, -0.23, -0.6, 0.05, 0.1, 0.7, 0.8);
});
const SCREEN = prop('biombo', [-0.95, -2.05, 0.95, 0.14], (c, p) => {
  for (const [x, dy] of [[-0.6, 0.04], [0, -0.03], [0.6, 0.04]] as const) {
    poly(c, [[x - 0.29, -1.92 + dy], [x + 0.29, -1.92 - dy], [x + 0.29, 0.02 - dy * 0.5], [x - 0.29, 0.02 + dy * 0.5]], '#B8713C', 0.07);
    poly(c, [[x - 0.2, -1.8 + dy], [x + 0.2, -1.8 - dy], [x + 0.2, -0.2], [x - 0.2, -0.2]], x ? '#FFF0CE' : p.look.light, 0.045, 0.03);
    curve(c, `M${x} -1.42L${x + 0.13} -1.24 ${x} -1.06 ${x - 0.13} -1.24Z`, p.look.color, 0.04, 0.03);
    curve(c, `M${x} -.86L${x + 0.1} -.72 ${x} -.58 ${x - 0.1} -.72Z`, '#FFC21A', 0.036, 0.02);
  }
});
/** O pijama pendurado no biombo. */
const NIGHTIE = prop('pijama', [-0.5, -0.14, 0.5, 0.75], (c) => {
  curve(c, 'M-.36 -.06L.36 -.06 .33 .56 .12 .62 -.1 .55 -.34 .6Z', '#8FC4F2', 0.06, 0.05);
  strands(c, [[-0.2, -0.04, -0.18, 0.3, -0.2, 0.54], [0.02, -0.04, 0.02, 0.3, 0, 0.55], [0.21, -0.04, 0.2, 0.3, 0.21, 0.54]], '#FFFFFF', 0.05);
});
const TABLE = prop('criado', [-0.55, -0.85, 0.55, 0.12], (c) => {
  for (const x of [-0.33, 0.33]) poly(c, [[x - 0.07, -0.2], [x + 0.07, -0.2], [x + 0.05, 0.03], [x - 0.05, 0.03]], '#8A5230', 0.055);
  poly(c, [[-0.4, -0.66], [0.4, -0.66], [0.4, -0.16], [-0.4, -0.16]], '#C98446', 0.065);
  line(c, [[-0.32, -0.41], [0.32, -0.41]], '#8A5230', 0.045);
  for (const y of [-0.53, -0.28]) oval(c, 0, y, 0.05, 0.05, '#FFC21A', 0.035);
  poly(c, [[-0.48, -0.76], [0.48, -0.76], [0.46, -0.64], [-0.46, -0.64]], '#E3A465', 0.06);
});
const SWORD = prop('espada', [-0.4, -1.3, 0.4, 0.45], toolSword);
export const SUN = prop('sol', [-1.6, -1.6, 1.6, 1.6], (c) => {
  for (const [r, f] of [[1.5, 'rgba(255,244,190,.22)'], [1.12, 'rgba(255,240,170,.34)'], [0.76, '#FFE98F'], [0.62, '#FFF6CF']] as const) oval(c, 0, 0, r, r, f, 0);
}, 0.6);

// ---------------------------------------------------------------- pedaços de mundo

/** Chão com barranco: grama em cima, terra embaixo. Vai de `from` a `to` e desce até o fim da tela. */
export function ground(s: Stage, from: number, to: number, grass = '#6CC457', earth = '#B8773F', low = s.foot + 0.3): void {
  const { c } = s;
  const a = Math.max(from, s.left - 0.5);
  const b = Math.min(to, s.right + 0.5);
  if (b <= a) return;
  c.fillStyle = earth;
  c.fillRect(a, 0, b - a, low);
  c.fillStyle = tone(earth, -0.18);
  for (let i = Math.floor(a / 1.3); i <= Math.ceil(b / 1.3); i++) {
    for (let j = 0; j < 4; j++) {
      const x = i * 1.3 + chance(i * 7 + j) * 0.9;
      const y = 0.75 + j * 0.95 + chance(i * 3 + j * 5) * 0.5;
      if (x < from + 0.35 || x > to - 0.35 || y > low - 0.2) continue;
      c.beginPath();
      c.ellipse(x, y, 0.1 + chance(i + j) * 0.12, 0.09, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // A beira da grama, em ondas presas ao chão
  c.beginPath();
  c.moveTo(a, -0.02);
  c.lineTo(b, -0.02);
  c.lineTo(b, 0.3);
  const n = Math.floor((b - (Math.floor(a / 0.5) * 0.5)) / 0.5) + 1;
  for (let i = n; i >= 0; i--) {
    const x = clamp(Math.floor(a / 0.5) * 0.5 + i * 0.5, a, b);
    c.quadraticCurveTo(clamp(x + 0.25, a, b), 0.5, x, 0.3);
  }
  c.closePath();
  c.fillStyle = grass;
  c.fill();
  c.lineWidth = 0.07;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
  c.fillStyle = tone(grass, 0.35);
  c.fillRect(a, 0.03, b - a, 0.06);
  c.strokeStyle = INK;
  c.lineWidth = 0.09;
  c.beginPath();
  if (to < s.right + 0.5) {
    c.moveTo(to, -0.02);
    c.lineTo(to, low);
  }
  if (from > s.left - 0.5) {
    c.moveTo(from, -0.02);
    c.lineTo(from, low);
  }
  c.stroke();
}

/** Uma faixa de ondas: a crista branca anda sozinha, devagar. */
function swell(s: Stage, y: number, from: number, to: number, t: number, step: number, amp: number, color: string): void {
  const { c } = s;
  const a = Math.max(from, s.left - 0.5);
  const b = Math.min(to, s.right + 0.5);
  if (b <= a) return;
  c.beginPath();
  for (let x = a; x < b + 0.15; x += 0.15) c.lineTo(Math.min(x, b), y + Math.sin((x / step) * Math.PI * 2 + t) * amp);
  c.strokeStyle = color;
  c.lineWidth = 0.06;
  c.lineCap = 'round';
  c.stroke();
}
const SEA = '#2F9FC9';
/** O mar atrás dos personagens. */
function seaBack(s: Stage, y: number, from: number, to: number, t: number, colors: readonly [string, string] = ['#5CC6DE', SEA]): void {
  const { c } = s;
  const g = c.createLinearGradient(0, y - 0.75, 0, y + 1.6);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  c.fillStyle = g;
  const a = Math.max(from, s.left - 0.5);
  const b = Math.min(to, s.right + 0.5);
  if (b <= a) return;
  c.fillRect(a, y - 0.75, b - a, s.foot + 1 - y);
  swell(s, y - 0.5, from, to, t * 0.7, 2.3, 0.02, 'rgba(255,255,255,.45)');
}
/** A água na frente: cobre o que está mergulhado, deixando ver o vulto. */
function seaFront(s: Stage, y: number, from: number, to: number, t: number, colors: readonly [string, string] = ['rgba(64,178,212,.72)', 'rgba(24,98,158,.96)']): void {
  const { c } = s;
  const a = Math.max(from, s.left - 0.5);
  const b = Math.min(to, s.right + 0.5);
  if (b <= a) return;
  const g = c.createLinearGradient(0, y, 0, y + 3);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(a, s.foot + 0.5);
  for (let x = a; x < b + 0.15; x += 0.15) c.lineTo(Math.min(x, b), y + Math.sin((x / 1.7) * Math.PI * 2 + t * 1.6) * 0.045);
  c.lineTo(b, s.foot + 0.5);
  c.closePath();
  c.fill();
  swell(s, y, from, to, t * 1.6, 1.7, 0.045, '#FFFFFF');
  swell(s, y + 0.75, from, to, -t, 2.6, 0.05, 'rgba(255,255,255,.35)');
  swell(s, y + 1.7, from, to, t * 0.8, 3.1, 0.06, 'rgba(255,255,255,.2)');
}
/** Água que pula: gotas em leque e a espuma que abre. `size` cresce com o tombo. */
function splash(s: Stage, x: number, y: number, t: number, at: number, size = 1): void {
  const k = (t - at) / 0.8;
  if (k <= 0 || k >= 1) return;
  const rise = Math.sin(Math.min(1, k * 1.5) * Math.PI);
  if (rise > 0.02) for (const side of [-1, 1]) s.put(SHEET, x + side * (0.12 + k * 0.5) * size, y + 0.03, { sx: side * size * (0.7 + k * 0.5), sy: size * rise, a: 0.95 - k * 0.5 });
  for (let i = 0; i < 12; i++) {
    const side = (i / 11) * 2 - 1;
    const up = (1.5 + chance(i) * 1.3) * size;
    const vx = side * 1.35 * size;
    const vy = up - 5.2 * size * k;
    // A gota aponta para onde vai.
    s.put(DROP, x + side * 0.4 * size + vx * k, y - (up * k - 2.6 * size * k * k), { s: (0.55 + chance(i + 9) * 0.75) * size * (1 - k * 0.4), a: 1 - k * k, r: Math.atan2(vx, vy) });
  }
  s.put(FOAM, x, y, { s: size * (0.8 + k * 1.5), a: 1 - k });
}
/** Poeirinha de quem corre ou cai. */
export function dust(s: Stage, x: number, y: number, t: number, at: number, size = 1): void {
  const k = (t - at) / 0.45;
  if (k <= 0 || k >= 1) return;
  for (const side of [-1, 1]) s.put(PUFF, x + side * (0.18 + k * 0.42) * size, y - k * 0.14, { s: (0.34 + k * 0.3) * size, a: 1 - k });
}
/** Uma camada que se repete para os lados. */
export function tiled(s: Stage, p: Prop, y: number, w: number, o?: Put): void {
  for (let i = Math.floor(s.left / w) - 1; i <= Math.ceil(s.right / w); i++) s.put(p, i * w, y, o);
}
export function clouds(s: Stage, x: number, y: number, t: number, top: number): void {
  s.look(x, y, 0.22);
  for (let i = Math.floor((s.left - 2) / 2.7); i <= Math.ceil((s.right + 2) / 2.7); i++) s.put(CLOUD, i * 2.7 + chance(i) * 1.2 + t * 0.05, top - chance(i + 4) * 2.6, { s: 0.55 + chance(i + 8) * 0.55, a: 0.95 });
}

// ---------------------------------------------------------------- cena 1: do chão ao dragão

const SHORE = 11.2;
const WATER = 0.42;
/** A cena abre com ele já correndo: este tanto do caminho ficou para trás. */
const HEAD = 0.95;
const DIVE = { from: 2.57, to: 3.35 };
const LIFT = 5.7;
const LAND = 8.3;
const PACE = 3;
/** Braçadas por segundo. */
const STROKES = 1.15;
/** Onde o dragão pega o herói. */
const MEETS = SHORE + 5.3;

const flyAt = (t: number): number => ease(t, LIFT + 0.35, LAND);
function dragonHeroX(t: number): number {
  const wet = PACE * (DIVE.to + HEAD);
  if (t < DIVE.to) return PACE * (t + HEAD);
  if (t < LIFT) return mix(wet, MEETS, ((t - DIVE.to) / (LIFT - DIVE.to)) ** 0.9);
  return mix(MEETS, LEDGE.x - 0.1, flyAt(t));
}
/** Altura do assento do dragão. */
function dragonY(t: number): number {
  const out = ease(t, LIFT, LIFT + 0.75);
  return mix(WATER + 1.75, WATER - 1.1, out) + (LEDGE.y - WATER + 1.1) * flyAt(t) - Math.sin(clamp((t - LIFT - 0.35) / (LAND - LIFT - 0.35)) * Math.PI) * 0.75;
}
export const SEAT_DRAGON = 1.22;
const DRAGON_SIZE = 1.5;

/** A câmera acompanha o herói e, no voo, sobe com ele. */
function dragonCam(t: number): readonly [number, number, number, number] {
  const up = ease(t, LIFT, LIFT + 1.1);
  const near = ease(t, 6.9, LAND);
  return [dragonHeroX(t) + near * 0.75, mix(0, dragonY(t) + 0.55, up) - near * 1.3, 1, 1 - near * 0.24];
}

const strokeAt = (t: number): number => beat(t - DIVE.to, CRAWL * STROKES, CRAWL);

const sceneDragon: Scene = {
  sec: 9.8,
  cast: [...RUN, ...SWIM, DIVER, SHEET, ...DRAGON, RIDER[0], RIDER[2], DRAGON_SITS, MOUNT, FAR_RANGE, LOW_BLOCK, HIGH_BLOCK, CLOUD, OAK[0], BUSH[0], BUSH[1], TUFT[0], TUFT[1], FLAG, PINE[0], PUFF, DROP, FOAM, SHADE, STAR, SUN],
  sounds: inOrder([
    [1.15, 'dash', { vol: 0.6 }], [2.05, 'step0', { vol: 1.4 }], [DIVE.from, 'dash', { vol: 0.7 }], [DIVE.to - 0.02, 'wave', { vol: 0.5, pitch: 1.5 }],
    [4.0, 'stepRaft'], [4.44, 'stepRaft'], [4.87, 'stepRaft'], [5.31, 'stepRaft'], [LIFT, 'wave', { vol: 0.6, pitch: 1.2 }], [LIFT + 0.05, 'mount'], [6.5, 'swing', { vol: 0.5, pitch: 0.6 }], [7.1, 'swing', { vol: 0.5, pitch: 0.6 }], [7.7, 'swing', { vol: 0.5, pitch: 0.6 }], [LAND + 0.25, 'claim'],
  ]),
  eye(s, t) {
    s.look(...dragonCam(t));
    return t < LIFT ? [dragonHeroX(t), t < DIVE.to ? -0.8 : WATER - 0.5] : [dragonHeroX(t), dragonY(t) - SEAT_DRAGON - 0.5];
  },
  draw(s, t) {
    const x = dragonHeroX(t);
    const [cx, cy, , zoom] = dragonCam(t);
    s.sky('#3FA2E8', '#8FD5F5', '#E4F7F4');
    s.look(cx, cy, 0.05);
    s.put(SUN, s.right - s.w * 0.24, s.top + s.h * 0.17);
    clouds(s, cx, cy, t, -2.9);
    s.look(cx, cy, 0.12);
    tiled(s, FAR_RANGE, -0.45, 13.4);
    s.c.fillStyle = '#7FD3E6';
    s.c.fillRect(s.left - 1, -0.45, s.w + 2, s.foot + 2);
    s.look(cx, cy, 1, zoom);
    seaBack(s, WATER, SHORE, Infinity, t);
    s.put(MOUNT, LEDGE.x, LEDGE.y);
    s.put(FLAG, LEDGE.x + 3.3, LEDGE.y - 4.25, { s: 0.8 });
    s.put(PINE[0], LEDGE.x + 2.02, LEDGE.y - 1.35, { s: 0.75 });

    // Mato e árvores do caminho
    for (let i = -3; i < 6; i++) {
      s.put(OAK[0], i * 1.75 + chance(i) * 0.7 - 0.2, 0.03, { s: 1.15 + chance(i + 3) * 0.4, sx: i % 2 ? -1 : 1 });
      s.put(BUSH[i & 1], i * 1.6 + 0.9, 0.05, { s: 0.8 });
    }
    ground(s, -9, SHORE);
    s.put(LOW_BLOCK, 2.1, 0);
    s.put(HIGH_BLOCK, 7.75, 0);
    for (let i = -3; i < 10; i++) s.put(TUFT[i & 1], i * 1.07 + 0.3, 0.02);

    if (t < DIVE.to) {
      const high = hop(t, 1.15, 2.05, 1.85);
      const off = t > DIVE.from;
      const k = clamp((t - DIVE.from) / (DIVE.to - DIVE.from));
      if (!off) s.put(SHADE, x, 0.02, { s: 1 - Math.min(0.5, high * 0.25), a: 1 - high * 0.3 });
      for (const at of [1.15, 2.05, DIVE.from]) dust(s, PACE * (at + HEAD) - 0.1, 0, t, at);
      if (k > 0.2) {
        // Mergulho: estica o corpo e aponta as mãos para a água.
        s.put(DIVER, x, -0.55 - 4 * 0.75 * k * (1 - k) + k * (WATER + 0.75), { r: mix(-0.55, 0.85, clamp((k - 0.2) / 0.8)) });
      } else {
        // Amassa um pouco ao cair, estica ao subir.
        const land = t > 2.05 ? 1 - clamp((t - 2.05) / 0.16) : 0;
        s.put(RUN[off || high > 0 ? 1 : beat(t, 16, STRIDE)], x, -high - k * 1.6, { r: off ? -0.2 * k * 5 : high > 0 ? 0.05 : 0.09, sx: 1 + land * 0.09, sy: 1 - land * 0.1 });
      }
    } else if (t < LIFT + 0.1) {
      // O vulto do dragão cresce embaixo da água.
      const near = ease(t, 4.7, LIFT);
      if (near > 0) s.put(DRAGON[beat(t, 10, 8)], x, WATER + 3.3 - near * 1.3, { s: DRAGON_SIZE * (0.7 + near * 0.3), a: near });
      // Desliza embaixo da água e sobe para nadar.
      const under = 1 - ease(t, DIVE.to, DIVE.to + 0.5);
      s.put(under > 0.45 ? DIVER : SWIM[strokeAt(t)], x, WATER + under * 0.95 + Math.sin(t * 5) * 0.025, { r: under * 0.45 - (1 - under) * 0.02 });
    }
    if (t >= LIFT + 0.1) {
      const y = dragonY(t);
      const seated = t > LAND;
      const tilt = seated ? 0 : -0.2 * Math.sin(clamp((t - LIFT) / (LAND - LIFT)) * Math.PI);
      const flap = beat(t, 13, 8);
      // Desenho preso ao mesmo giro: o herói acompanha o lombo.
      const lift = seated ? 0 : Math.sin((flap / 8) * Math.PI * 2) * 0.05;
      s.put(seated ? DRAGON_SITS : DRAGON[flap], x, y + lift, { s: DRAGON_SIZE, r: tilt });
      const sx = x + Math.sin(tilt) * SEAT_DRAGON - 0.06;
      s.put(RIDER[t > LAND + 0.2 ? RIDE.up : RIDE.hold], sx, y + lift - Math.cos(tilt) * SEAT_DRAGON, { r: tilt });
      dust(s, x, LEDGE.y, t, LAND, 1.4);
    }
    seaFront(s, WATER, SHORE, Infinity, t);
    if (t > DIVE.to + 0.35 && t < LIFT) {
      // Rastro que se abre atrás, espuma dos pés e um respingo a cada mão que entra.
      const { c } = s;
      const on = clamp((t - DIVE.to - 0.35) / 0.3);
      for (let i = 0; i < 4; i++) {
        const w = (t * 0.9 + i / 4) % 1;
        c.fillStyle = `rgba(255,255,255,${0.6 * (1 - w) * on})`;
        c.beginPath();
        c.ellipse(x - 0.95 - w * 1.6, WATER + 0.05, 0.16 + w * 0.32, 0.035 + w * 0.02, 0, 0, Math.PI * 2);
        c.fill();
      }
      const kick = Math.abs(Math.sin((strokeAt(t) / CRAWL) * Math.PI * 6));
      s.put(FOAM, x - 1.0, WATER + 0.02, { s: 0.7 + kick * 0.35, a: 0.9 * on });
      for (let i = 0; i < 3; i++) {
        const w = (t * 3.4 + i / 3) % 1;
        s.put(DROP, x - 1.0 - w * 0.4 - i * 0.06, WATER - 4 * (0.28 + i * 0.09) * w * (1 - w), { s: 0.55, a: on * (1 - w), r: -0.9 - w });
      }
      s.put(FOAM, x + 0.3, WATER + 0.08, { s: 0.75, a: 0.55 * on });
      const hit = ((t - DIVE.to) * STROKES * 2) % 1;
      if (hit < 0.45) {
        s.put(FOAM, x + CATCH - hit * 0.5, WATER + 0.02, { s: 0.45 + hit * 0.8, a: on * (1 - hit * 2.2) });
        for (const side of [-1, 0.3, 1]) s.put(DROP, x + CATCH + side * hit * 0.55, WATER - 0.9 * hit * (1 - hit * 1.8), { s: 0.55, a: on * (1 - hit * 2), r: side * 0.8 });
      }
    }
    splash(s, PACE * (DIVE.to + HEAD) + 0.45, WATER, t, DIVE.to - 0.12, 1.15);
    splash(s, MEETS, WATER, t, LIFT, 1.9);
    // Nuvens que passam na frente durante o voo
    s.look(cx, cy, 1.35);
    s.put(CLOUD, MEETS * 1.35 + 4.2, -2.4, { s: 1.1, a: 0.85 });
    s.put(CLOUD, MEETS * 1.35 + 8.4, -5.0, { s: 1.3, a: 0.85 });
  },
};

// ---------------------------------------------------------------- cena 2: o lobo e a vista

const CLIFF = 22.0;
const STOP = 5.7;
const TROT = 4.4;
/** No penhasco a câmera olha para a frente, para a vista. */
const wolfCam = (t: number): number => wolfX(t) + 0.2 + ease(t, 4.3, 6.4) * 1.0;
const wolfX = (t: number): number => {
  const slow = 4.1;
  if (t < slow) return TROT * t;
  const k = clamp((t - slow) / (STOP - slow));
  // Freia por igual: metade da velocidade em média.
  return TROT * slow + TROT * (STOP - slow) * (k - (k * k) / 2);
};
const WOLF_END = wolfX(STOP);
const WOLF_SIZE = 1.25;

const sceneWolf: Scene = {
  sec: 8.7,
  cast: [...WOLF, WOLF_STANDS, RIDER[1], RIDER[2], VIEW_BACK, VIEW_MID, OAK[0], OAK[1], PINE[0], PINE[1], BUSH[0], BUSH[1], TUFT[0], TUFT[1], ROCK, STUMP, SUN, CLOUD, PUFF, SHADE],
  sounds: inOrder([
    ...[0.3, 0.62, 0.94, 1.26, 1.58, 2.5, 2.82, 3.14, 3.46, 4.1, 4.45, 4.85].map((q) => [q, 'step3', { vol: 1.3 }] as const),
    [1.7, 'dash', { vol: 0.6 }], [2.42, 'step0', { vol: 1.5 }], [3.5, 'dash', { vol: 0.5 }], [6.3, 'mount'], [6.9, 'claim'],
  ]),
  eye(s, t) {
    s.look(wolfCam(t), 0, 1, 1 - ease(t, 4.3, 6.4) * 0.27);
    return [wolfX(t), -1.2];
  },
  draw(s, t) {
    const x = wolfX(t);
    const cx = wolfCam(t);
    const zoom = 1 - ease(t, 4.3, 6.4) * 0.27;
    const at = (far: number) => s.look(cx, 0, far, zoom);
    // A vista está lá desde o começo: a mata é que esconde.
    s.sky('#4A8FE0', '#9AD0F2', '#FFE7C4', '#FFD3A0');
    const mid = WOLF_END * 0.03 + (s.w / 2 - s.ax);
    at(0.03);
    s.put(SUN, mid + 1.35, -4.3, { s: 1.05 });
    s.put(VIEW_BACK, mid - 1.7, 0.7, { s: 0.74 });
    clouds(s, cx, 0, t, -5);
    at(0.07);
    const base = WOLF_END * 0.07 + (s.w / 2 - s.ax) - 2.0;
    s.put(VIEW_MID, base + 9.4, 1.5, { s: 0.62 });
    s.put(VIEW_MID, base, 1.5, { s: 0.62 });
    s.c.fillStyle = '#7CC98A';
    s.c.fillRect(s.left - 1, 1.45, s.w * 2, s.foot + 2);
    // Vale: lago e colinas, lá embaixo
    at(0.12);
    const { c } = s;
    const mx = WOLF_END * 0.12 + (s.w / 2 - s.ax);
    c.fillStyle = '#7CC98A';
    c.fillRect(s.left - 1, 1.45, s.w * 2, s.foot + 2);
    oval(c, mx + 0.5, 2.2, 1.9, 0.3, '#6FC9E8', 0);
    oval(c, mx + 0.2, 2.13, 1.1, 0.1, '#DDF6FF', 0);
    for (let i = -7; i < 8; i++) oval(c, mx + i * 1.35, 3.25 + chance(i) * 0.35, 1.2, 0.62, i & 1 ? '#5DB572' : '#4FA866', 0);
    for (let i = -14; i < 15; i++) s.put(PINE[i & 1], mx + i * 0.55 + chance(i) * 0.3, 3.3 + chance(i + 5) * 0.8, { s: 0.3 + chance(i + 2) * 0.12 });
    c.fillStyle = '#3F9058';
    c.fillRect(s.left - 1, 3.9, s.w * 2, s.foot + 2);
    for (let i = -14; i < 15; i++) s.put(PINE[i & 1], mx + i * 0.7, 4.5 + chance(i + 3) * 0.6, { s: 0.55 });

    // O fundo da mata: escuro, com troncos, e termina numa beira de copas.
    at(1);
    const end = CLIFF - 4.1;
    c.fillStyle = '#1F6B4A';
    if (s.left < end) c.fillRect(s.left - 0.5, s.top - 1, end - s.left + 0.5, 1 - s.top);
    for (let i = Math.floor(s.left / 1.05) - 1; i * 1.05 < Math.min(end, s.right + 1); i++) {
      const q = i * 1.05 + chance(i) * 0.5;
      c.fillStyle = i & 1 ? '#19593F' : '#2A7D55';
      c.fillRect(q, s.top - 1, 0.24 + chance(i + 1) * 0.2, 1 - s.top);
      oval(c, q, -4.1 - chance(i + 2) * 0.9, 1.1, 0.95, i & 1 ? '#247650' : '#2F8A5B', 0);
      oval(c, q + 0.5, -6.2 - chance(i + 6) * 0.9, 1.3, 1.1, i & 1 ? '#1F6B4A' : '#28805A', 0);
      oval(c, q, -0.15, 0.7, 0.55, i & 1 ? '#2F8A5B' : '#26764E', 0);
    }
    // Feixes de luz entre os troncos
    c.fillStyle = 'rgba(255,246,190,.1)';
    for (let i = 0; i < 5; i++) {
      const q = i * 4.3 + 2;
      if (q > end - 2.6) continue;
      c.beginPath();
      c.moveTo(q + 1.6, -9);
      c.lineTo(q + 2.5, -9);
      c.lineTo(q + 0.9, 0);
      c.lineTo(q - 0.6, 0);
      c.fill();
    }
    for (let y = 0; y < 5; y++) s.put(OAK[y & 1], end + (y & 1 ? 0.15 : -0.35), 0.1 - y * 1.55, { s: 1.7 });
    for (let i = -2; i < 9; i++) {
      const q = i * 2.25 + chance(i) * 0.8;
      if (q < end - 0.6) s.put(OAK[i & 1], q, 0.05, { s: 2 + chance(i + 4) * 0.5 });
    }
    for (let i = -3; i < 16; i++) s.put(BUSH[i & 1], i * 1.35 + 0.5, 0.06, { s: 0.75 + chance(i) * 0.3 });
    ground(s, -9, CLIFF, '#5CB84E', '#9A6236');
    s.put(STUMP, 8.95, 0.05, { s: 1.25 });
    s.put(ROCK, 16.55, 0.06, { s: 0.85 });
    for (let i = -3; i < 20; i++) s.put(TUFT[i & 1], i * 1.1 + 0.2, 0.02);

    const a = hop(t, 1.68, 2.42, 1.35);
    const b = hop(t, 3.42, 4.1, 1.1);
    const still = t >= STOP;
    const speed = clamp((STOP - t) / 1.6);
    const run = still ? 0 : beat(x, 2.6, GALLOP);
    const bob = still ? Math.sin(t * 2.4) * 0.012 : Math.abs(Math.sin(x * 2.6 * (Math.PI / GALLOP) * 2)) * 0.09 * speed;
    const y = -a - b - bob;
    // Sobe de focinho para cima e cai de focinho para baixo.
    const rise = (q: number, z: number) => (t > q && t < z ? (0.5 - (t - q) / (z - q)) * -0.5 : 0);
    const tilt = rise(1.68, 2.42) + rise(3.42, 4.1);
    s.put(SHADE, x, 0.04, { s: 1.7 - (a + b) * 0.5, a: 1 - (a + b) * 0.4 });
    for (const q of [1.68, 2.42, 3.42, 4.1]) dust(s, wolfX(q) - 0.4, 0, t, q, 1.2);
    for (let q = 0.3; q < STOP; q += 0.32) dust(s, wolfX(q) - 0.9, 0, t, q, 0.6);
    s.put(still ? WOLF_STANDS : WOLF[a + b > 0 ? 2 : run], x, y, { s: WOLF_SIZE, r: tilt });
    const up = t > 6.5;
    const seat = 0.8;
    s.put(RIDER[up ? RIDE.up : RIDE.sword], x - 0.2 + Math.sin(tilt) * seat, y - Math.cos(tilt) * seat - (still ? 0 : bob * 0.35), { r: tilt * 0.8 });

    if (t > 5.2) {
      // Pássaros na vista
      s.look(cx, 0, 0.1);
      for (let i = 0; i < 4; i++) {
        const q = cx * 0.1 + (s.w - s.ax) - (t - 5.2) * 0.75 + i * 0.42;
        const w = Math.sin(t * 7 + i) * 0.07;
        line(c, [[q - 0.13, -3.1 - (i % 2) * 0.3 - w], [q, -3.05 - (i % 2) * 0.3], [q + 0.13, -3.1 - (i % 2) * 0.3 - w]] as Pt[], '#3B3560', 0.035);
      }
    }
  },
};

// ---------------------------------------------------------------- cena 3: o despertador

const FLOOR = 0.42;
const RING = 1.9;
const WAKE = 2.5;
const OUT = 3.2;
const DRESS = { in: 5.0, out: 6.35 };
const BED_X = -1.27;
const TABLE_X = 0.08;
const SCREEN_X = 1.38;

const roomHeroX = (t: number): number => {
  if (t < OUT + 0.55) return mix(BED_X, 0.02, ease(t, OUT, OUT + 0.55));
  if (t < DRESS.out) return mix(0.02, SCREEN_X, ease(t, 4.35, DRESS.in));
  if (t < 7.6) return mix(SCREEN_X, 0.15, ease(t, DRESS.out, DRESS.out + 0.5));
  return 0.15 + ((t - 7.6) * 3.4 * Math.min(1, (t - 7.6) / 0.25 + 0.2));
};

/** O quarto fica no meio da tela, em qualquer formato. */
const roomAt = (s: Stage): number => s.ax - s.w / 2 + 0.02;

const sceneBed: Scene = {
  sec: 8.7,
  cast: [...NAP, BED, YAWN, UP, ...SLEEPY, ...RUN, WIN, CLOCK, TABLE, SCREEN, NIGHTIE, SWORD, ZED, PUFF, STAR, SHADE, SUN],
  sounds: inOrder([
    ...[0, 0.14, 0.28, 0.42, 0.72, 0.86, 1.0, 1.14].map((q, i) => [RING + q, 'bell', { vol: 0.4, pitch: i & 1 ? 1.75 : 1.6 }] as const),
    [OUT, 'dash', { vol: 0.5 }], [OUT + 0.55, 'step0', { vol: 1.5 }], [4.5, 'step0'], [4.75, 'step0'], [5.15, 'rustle'], [5.5, 'rustle'], [5.85, 'rustle'], [DRESS.out, 'reveal'], [7.0, 'claim', { vol: 0.8 }], [7.6, 'dash'],
  ]),
  eye(s, t) {
    s.look(roomAt(s), 0);
    if (t < OUT) return [BED_X, -1.4];
    return [roomHeroX(t), FLOOR - 0.8];
  },
  draw(s, t) {
    const { c } = s;
    const day = ease(t, 0.2, 3.4);
    s.look(roomAt(s), 0);
    // Parede de tábuas, que clareia com o dia
    c.fillStyle = '#E8B878';
    c.fillRect(s.left - 1, s.top - 1, s.w + 2, 1 - s.top);
    for (let i = Math.floor(s.left / 0.9) - 1; i * 0.9 < s.right + 1; i++) {
      c.fillStyle = i & 1 ? '#DFA965' : '#EDC084';
      c.fillRect(i * 0.9, s.top - 1, 0.86, 1 - s.top);
      c.fillStyle = 'rgba(138,82,48,.35)';
      for (let j = 0; j < 5; j++) c.fillRect(i * 0.9 + 0.12 + chance(i + j) * 0.3, -1.1 - j * 1.35 - chance(i * 3 + j) * 0.8, 0.34, 0.035);
    }
    // Janela
    const wx = -0.22;
    const wy = -3.05;
    c.save();
    c.beginPath();
    c.rect(wx - 0.72, wy - 0.85, 1.44, 1.7);
    c.clip();
    const g = c.createLinearGradient(0, wy - 0.85, 0, wy + 0.85);
    g.addColorStop(0, '#59B4F0');
    g.addColorStop(1, '#FFE6B0');
    c.fillStyle = g;
    c.fillRect(wx - 1, wy - 1, 2, 2);
    s.put(SUN, wx + 0.18, wy + 0.95 - day * 0.95, { s: 0.42 });
    c.fillStyle = `rgba(28,26,82,${0.86 * (1 - day)})`;
    c.fillRect(wx - 1, wy - 1, 2, 2);
    for (const [x, y] of [[-0.45, -0.5], [0.3, -0.6], [0.5, -0.1], [-0.2, -0.15]] as const) oval(c, wx + x, wy + y, 0.03, 0.03, `rgba(255,255,255,${1 - day})`, 0);
    oval(c, wx - 0.5, wy + 0.95, 0.75, 0.42, '#5DB572', 0);
    oval(c, wx + 0.55, wy + 1.0, 0.8, 0.42, '#4FA866', 0);
    c.restore();
    for (const [x0, y0, x1, y1] of [[-0.72, -0.85, 0.72, -0.85], [-0.72, 0.85, 0.72, 0.85], [-0.72, -0.85, -0.72, 0.85], [0.72, -0.85, 0.72, 0.85], [0, -0.85, 0, 0.85], [-0.72, 0, 0.72, 0]] as const) rod(c, [[wx + x0, wy + y0], [wx + x1, wy + y1]], '#B8713C', x0 === x1 && x0 === 0 ? 0.07 : 0.13, 0.05);
    // Espada pendurada: ele a puxa para trás do biombo.
    const taken = ease(t, DRESS.out - 0.6, DRESS.out - 0.3);
    if (t < DRESS.out - 0.3) {
      line(c, [[SCREEN_X - 0.35, -2.95], [SCREEN_X + 0.35, -2.95]], INK, 0.16);
      line(c, [[SCREEN_X - 0.35, -2.95], [SCREEN_X + 0.35, -2.95]], '#8A5230', 0.08);
      s.put(SWORD, SCREEN_X - 0.4 + taken * 0.3, -3.0 + taken * 1.7, { r: Math.PI / 2 - taken * 1.2 });
    }
    // Chão e tapete
    c.fillStyle = '#A9683A';
    c.fillRect(s.left - 1, -0.02, s.w + 2, s.foot + 2);
    c.fillStyle = 'rgba(74,40,22,.4)';
    for (let j = 1; j < 9; j++) c.fillRect(s.left - 1, j * 0.55, s.w + 2, 0.045);
    line(c, [[s.left - 1, 0], [s.right + 1, 0]], INK, 0.08);
    c.fillStyle = '#C98446';
    c.fillRect(s.left - 1, -0.24, s.w + 2, 0.2);
    line(c, [[s.left - 1, -0.24], [s.right + 1, -0.24]], INK, 0.06);
    oval(c, 0.25, 0.75, 1.75, 0.42, s.props.look.color, 0.07);
    oval(c, 0.25, 0.75, 1.42, 0.3, s.props.look.light, 0.04);

    const asleep = t < OUT;
    s.put(SHADE, BED_X, 0.26, { s: 1.9, sy: 1.1 });
    // A coberta sobe e desce com a respiração.
    const breath = t < RING ? Math.sin(t * 3.2) * 0.008 : 0;
    s.put(asleep ? NAP[t < WAKE ? 0 : 1] : BED, BED_X, -0.72, { s: 1.12, sy: 1 + breath });
    if (t < RING) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.55 + i / 3) % 1;
        s.put(ZED, BED_X + 0.45 + k * 0.5, -1.7 - k * 1.15, { s: 0.5 + k * 0.75, a: Math.min(1, k * 5) * (1 - k) * 1.4 > 1 ? 1 : Math.min(1, k * 5) * (1 - k) * 1.4 });
      }
    }
    s.put(TABLE, TABLE_X, 0.12);
    // O relógio pula no lugar, sem borrar: dois toques e uma pausa.
    const on = t > RING && t < OUT + 0.1;
    const beatAt = (t - RING) % 0.72;
    const ringing = on && beatAt < 0.5;
    s.put(CLOCK, TABLE_X, -0.64 - (ringing ? Math.abs(Math.sin(beatAt * Math.PI * 4)) * 0.13 : 0), { r: ringing ? Math.sin(beatAt * Math.PI * 8) * 0.14 : 0 });
    if (ringing) {
      const k = (beatAt * 2) % 1;
      for (const a of [-2.6, -2.1, -1.05, -0.55]) line(c, [[TABLE_X + Math.cos(a) * (0.62 + k * 0.1), -1.06 + Math.sin(a) * (0.62 + k * 0.1)], [TABLE_X + Math.cos(a) * (0.82 + k * 0.14), -1.06 + Math.sin(a) * (0.82 + k * 0.14)]] as Pt[], '#FFE14A', 0.085);
    }

    const x = roomHeroX(t);
    const behind = t > DRESS.in - 0.45 && t < DRESS.out + 0.1;
    const actor = () => {
      if (asleep || (t > DRESS.in && t < DRESS.out)) return;
      const leap = hop(t, OUT, OUT + 0.55, 1.0) + hop(t, DRESS.out, DRESS.out + 0.5, 0.7);
      const base = t < OUT + 0.55 ? mix(-0.55, FLOOR, ease(t, OUT, OUT + 0.55)) : behind ? 0.02 : t < DRESS.out + 0.5 && t > DRESS.out ? mix(0.02, FLOOR, ease(t, DRESS.out, DRESS.out + 0.5)) : t > 4.35 && t < DRESS.in ? mix(FLOOR, 0.02, ease(t, 4.35, DRESS.in - 0.4)) : FLOOR;
      if (!behind) s.put(SHADE, x, base + 0.02, { a: 1 - leap * 0.5 });
      if (t < DRESS.in) {
        const p = t < OUT + 0.55 ? UP : t < 3.95 ? UP : t < 4.35 ? YAWN : SLEEPY[beat(t, 12, STRIDE)];
        s.put(t > 3.8 && t < 4.35 ? YAWN : p, x, base - leap);
      } else if (t < DRESS.out + 0.5) s.put(WIN, x, base - leap);
      else if (t < 7.6) s.put(WIN, x, base - hop(t, 6.95, 7.3, 0.28));
      else s.put(RUN[beat(t, 16, STRIDE)], x, base, { r: 0.09 });
    };
    if (behind) actor();
    s.put(SHADE, SCREEN_X, 0.12, { s: 1.6 });
    s.put(SCREEN, SCREEN_X, 0.14);
    if (t > 5.3) {
      const k = ease(t, 5.3, 5.55);
      s.put(NIGHTIE, SCREEN_X - 0.52, -1.82 - (1 - k) * 0.6, { a: k });
    }
    // Roupa trocada atrás do biombo: nuvens e estrelas por cima dele.
    if (t > DRESS.in && t < DRESS.out + 0.2) {
      for (let i = 0; i < 6; i++) {
        const k = ((t - DRESS.in) * 1.5 + i / 6) % 1;
        const side = (i % 2 ? 1 : -1) * (0.2 + chance(i) * 0.6);
        s.put(i % 3 ? PUFF : STAR, SCREEN_X + side * (0.6 + k * 0.6), -1.75 - k * 0.85, { s: (i % 3 ? 0.5 : 0.3) + k * 0.35, a: 1 - k, r: i % 3 ? 0 : k * 2 });
      }
    }
    if (!behind) actor();
    dust(s, 0.02, FLOOR, t, OUT + 0.55);
    dust(s, 0.15, FLOOR, t, DRESS.out + 0.5);
    dust(s, 0.2, FLOOR, t, 7.6, 1.2);
    // A noite que vai embora
    c.fillStyle = `rgba(34,24,86,${0.42 * (1 - day)})`;
    c.fillRect(s.left - 1, s.top - 1, s.w + 2, s.h + 3);
  },
};

// ---------------------------------------------------------------- cena 4: a jangada e o tubarão

const BEACH = 14.7;
const OFF = 5.35;
const raftX = (t: number): number => {
  // Rema calmo, vê a barbatana e acelera.
  const calm = 1.9 * Math.min(t, 2.1);
  const hurry = 2.85 * Math.max(0, Math.min(t, OFF) - 2.1);
  return calm + hurry;
};
const RAFT_END = raftX(OFF);
const JUMP = 0.75;
const HOME = BEACH + 4.3;
const beachX = (t: number): number => {
  if (t < OFF) return raftX(t);
  if (t < OFF + JUMP) return mix(RAFT_END, BEACH + 0.9, (t - OFF) / JUMP);
  return Math.min(HOME - 1.5, BEACH + 0.9 + (t - OFF - JUMP) * PACE);
};
const ARRIVE = OFF + JUMP + (HOME - 1.5 - BEACH - 0.9) / PACE;
const BITE = { from: 3.35, to: 4.35 };
/** Quadro da remada em que o susto o pega. */
const FROZEN = 7;
const DUSK: readonly [string, string] = ['#FFB98A', '#2E8FBE'];

/** Quando a barbatana aparece, a câmera abre espaço atrás da jangada. */
const raftCam = (t: number): number => beachX(t) + 0.3 - (ease(t, 0.8, 1.7) - ease(t, 4.4, 5.3)) * 1.05 + ease(t, ARRIVE - 0.8, ARRIVE) * 0.5;

const sceneRaft: Scene = {
  sec: 8.6,
  cast: [...ROW, FRIGHT[FROZEN], SHEET, RAFT, ...FIN, ...SHARK, ...RUN, WIN, HOUSE, TOWER, PALM[0], PALM[1], FAR_RANGE, CLOUD, SUN, FOAM, DROP, PUFF, SHADE, STAR],
  sounds: inOrder([
    [0.4, 'stepRaft'], [1.3, 'stepRaft'], [2.0, 'bossWarn', { vol: 0.45 }], [2.5, 'stepRaft'], [3.0, 'stepRaft'], [BITE.from, 'wave', { vol: 0.5, pitch: 1.5 }], [BITE.to - 0.1, 'wave', { vol: 0.55, pitch: 1.3 }], [3.8, 'swing', { vol: 0.7, pitch: 0.7 }],
    [4.7, 'stepRaft'], [OFF, 'dash', { vol: 0.7 }], [OFF + JUMP, 'step1', { vol: 1.6 }], [6.4, 'step1'], [6.7, 'step1'], [ARRIVE + 0.15, 'claim'],
  ]),
  eye(s, t) {
    s.look(raftCam(t), 0);
    return [beachX(t), -0.7];
  },
  draw(s, t) {
    const x = beachX(t);
    const cx = raftCam(t);
    const { c } = s;
    s.sky('#5B6FD0', '#E58FB0', '#FFC07A', '#FFE3A6');
    s.look(cx, 0, 0.03);
    s.put(SUN, s.left + s.w * 0.7, -1.7, { s: 1.5 });
    clouds(s, cx, 0, t, -2.7);
    s.look(cx, 0, 0.1);
    tiled(s, FAR_RANGE, -0.5, 13.4);
    s.look(cx, 0, 1);
    seaBack(s, 0.05, -Infinity, Infinity, t, DUSK);
    // O brilho do sol na água
    c.fillStyle = 'rgba(255,238,170,.5)';
    for (let i = 0; i < 6; i++) c.fillRect(s.left + s.w * 0.7 - 0.55 + i * 0.07 + Math.sin(t * 2 + i) * 0.06, -0.6 + i * 0.12, 1.1 - i * 0.13, 0.05);

    const bob = Math.sin(t * 2.6) * 0.05;
    const rx = Math.min(raftX(t), RAFT_END);
    if (t < OFF + 1.6) {
      const drift = t > OFF ? -(t - OFF) * 0.35 : 0;
      s.put(RAFT, rx + drift, 0.12 + bob, { s: 1.14, r: Math.sin(t * 2.6 + 0.8) * 0.025 });
      if (t < OFF) {
        const speed = t < 2.1 ? 1.05 : 2;
        const turn = (t < 2.1 ? t * speed : 2.1 * 1.05 + (t - 2.1) * speed) % 1;
        const k = Math.floor(turn * ROWS);
        // O susto: para de remar, dá um pulinho e volta a remar mais depressa.
        const shock = t > BITE.from + 0.12 && t < BITE.to - 0.05;
        s.put(shock ? FRIGHT[FROZEN] : ROW[k], rx, 0.02 + bob - hop(t, BITE.from + 0.12, BITE.from + 0.5, 0.22), { r: shock ? 0.06 : 0 });
        if (turn < PULL && !shock) s.put(FOAM, rx + BLADES[k][0], BLADES[k][1] + bob + 0.02, { s: 0.85 });
      }
    }
    // A barbatana chega por trás, o tubarão pula, erra e cai na água.
    const swimX = raftX(t) - mix(4.4, 2.0, ease(t, 0.9, 2.6));
    if (t > 0.9 && t < BITE.from) s.put(FIN[beat(t, 6, 2)], swimX, 0.32, { s: 1.05 });
    if (t >= BITE.from && t < BITE.to) {
      const k = (t - BITE.from) / (BITE.to - BITE.from);
      const from = raftX(BITE.from) - 2.0;
      const lx = mix(from, raftX(BITE.to) - 1.75, k);
      s.put(SHARK[k > 0.62 ? 1 : 0], lx, 0.7 - 4 * 1.75 * k * (1 - k), { s: 1.08, r: mix(-0.75, 0.85, k) });
    }
    const after = raftX(BITE.to) - 1.75;
    if (t > BITE.to + 0.5 && t < 7) s.put(FIN[beat(t, 4, 2)], after - (t - BITE.to) * 0.5, 0.34, { s: 0.95, sx: -1, a: 1 - ease(t, 6, 7) });
    // Água da frente, até a areia
    seaFront(s, 0.5, -Infinity, Infinity, t, ['rgba(74,170,206,.72)', 'rgba(22,88,150,.97)']);
    // A praia sobe devagar da água
    const beach = 'M-.55 .5C.1 .16 .6 .02 1.2 0L14 0 14 9 -4.6 9C-3.4 4 -1.7 1.25 -.55 .5Z';
    c.save();
    c.translate(BEACH, 0);
    curve(c, beach, '#F2D79A', 0.08, 0);
    c.restore();
    line(c, [[BEACH - 0.95, 0.52], [BEACH - 0.3, 0.42]], '#FFFFFF', 0.09);
    for (let i = 0; i < 22; i++) oval(c, BEACH + 0.8 + i * 0.6, 0.5 + chance(i) * 2.4, 0.06, 0.04, '#D9B26E', 0);
    s.put(PALM[0], BEACH + 1.7, 0.05, { s: 1.5 });
    s.put(TOWER, HOME + 1.95, 0.02, { s: 1.15 });
    s.put(HOUSE, HOME + 0.35, 0.02, { s: 1.05 });
    s.put(PALM[1], HOME + 3.4, 0.05, { s: 1.6 });
    splash(s, raftX(BITE.from) - 2.0, 0.5, t, BITE.from - 0.02, 1.5);
    splash(s, after, 0.5, t, BITE.to - 0.04, 1.7);

    if (t >= OFF) {
      const k = clamp((t - OFF) / JUMP);
      const y = mix(0.05, 0.02, k) - hop(t, OFF, OFF + JUMP, 1.15);
      s.put(SHADE, x, 0.06, { a: k < 1 ? k : 1 });
      dust(s, BEACH + 0.9, 0.02, t, OFF + JUMP, 1.1);
      if (t < ARRIVE) s.put(RUN[k < 1 ? 1 : beat(t, 16, STRIDE)], x, y, { r: 0.08 });
      else s.put(WIN, x, y - hop(t, ARRIVE + 0.15, ARRIVE + 0.55, 0.35));
    }
  },
};

/** As cenas, na ordem em que passam. */
export const SCENES: readonly Scene[] = [sceneDragon, sceneWolf, sceneBed, sceneRaft];
