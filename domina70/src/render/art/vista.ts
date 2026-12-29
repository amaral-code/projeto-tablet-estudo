import { FIELD, JUNGLE } from '../../config/biomes';
import { EMPIRE_LOOKS } from '../../config/empires';
import { HERO_IDS, type HeroId } from '../../config/heroes';
import { ARM_OVER, drawSymbol, heroPart, rower, soldier, type HeroPart } from './people';
import { CASTLE_FLAG, flag, house, raft, shadow, tower, TOWER_FLAG } from './pieces';
import { bush, deco, tree } from './nature';
import { INK } from './icons';
import { tone, type C } from './brush';

/** Nitidez do cenário: acima disto a memória cresce e o olho não vê. */
const SHARP = 2;
/** Sem toque por este tempo, em segundos, o cenário para. */
const REST_SEC = 60;

/**
 * O cenário da tela de início: o herói da pessoa na terra dela, com o castelo, um rival de cada lado e as ilhas ao
 * longe. Tudo é pintado uma vez com os mesmos desenhos do jogo. O que tem vida (herói, tropa, lobo, bandeiras, jangada,
 * fumaça) sai em peças soltas, e quem mexe cada uma é a folha de estilo, devagar: nenhuma conta por quadro.
 */
export class Vista {
  readonly root = document.createElement('div');
  private readonly land = document.createElement('canvas');
  private readonly cast = document.createElement('div');
  private readonly clouds: HTMLCanvasElement[];
  private crew: readonly Figure[] | null = null;
  private over: HTMLElement | null = null;
  private done = '';
  private nap = 0;
  /** A tela parou por falta de toque, ou acordou. */
  onRest: (on: boolean) => void = () => {};

  constructor() {
    for (const kind of ['pointerdown', 'keydown']) window.addEventListener(kind, () => this.wake(), { capture: true, passive: true });
    this.root.className = 'vista';
    this.root.setAttribute('aria-hidden', 'true');
    const rays = document.createElement('i');
    this.land.className = 'land';
    this.clouds = ['far', 'near', 'low'].map((name) => {
      const c = document.createElement('canvas');
      c.className = `cloud ${name}`;
      return c;
    });
    this.cast.className = 'cast';
    this.root.append(rays, ...this.clouds, this.land, this.cast);
    new ResizeObserver(() => this.paint()).observe(this.root);
    // A letra chega depois do primeiro desenho e muda a altura da marca e dos botões.
    void document.fonts.ready.then(() => this.paint());
  }

  /**
   * `crew`: a pessoa e, depois dela, o grupo. `over` é o que está escrito por cima: todos ficam no espaço livre entre a marca (`.logo`),
   * os botões (`.side`) e a faixa de baixo (`.bottom`), e cada placa de `.crew` vai para o pé do seu dono.
   */
  show(crew: readonly Figure[], over: HTMLElement): void {
    this.crew = crew.map(({ hero, outfit, away }) => ({ hero, outfit, away }));
    this.over = over;
    this.wake();
    // Os botões aparecem e respondem primeiro; o cenário vem no quadro seguinte.
    if (this.done) this.paint();
    else requestAnimationFrame(() => setTimeout(() => this.paint()));
  }
  /** Celular esquecido na tela de início: depois de um tempo sem toque tudo para e a bateria descansa. Qualquer toque acorda. */
  private wake(): void {
    clearTimeout(this.nap);
    const { parentElement } = this.root;
    if (parentElement?.classList.contains('rest')) {
      parentElement.classList.remove('rest');
      this.onRest(false);
    }
    if (!this.crew) return;
    this.nap = window.setTimeout(() => {
      parentElement?.classList.add('rest');
      this.onRest(true);
    }, REST_SEC * 1000);
  }
  /** Fora da tela de início a memória do desenho volta na hora. */
  hide(): void {
    this.crew = null;
    this.wake();
    this.done = '';
    this.root.classList.remove('done');
    for (const c of [this.land, ...this.clouds]) c.width = 0;
    this.clear();
  }
  private clear(): void {
    for (const c of this.cast.querySelectorAll('canvas')) c.width = 0;
    this.cast.replaceChildren();
  }

  private paint(): void {
    const { crew, land } = this;
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (!crew || !w || !h) return;
    const at = (q: string) => this.over!.querySelector(q)!.getBoundingClientRect();
    const [logo, side, menu, bar] = [at('.logo'), at('.modes'), at('.bottom'), at('nav')];
    const plates = [...this.over!.querySelectorAll<HTMLElement>('.seat')];
    const tall = h > w;
    // Em pé, a largura é toda da cena e a coluna de botões fica por cima dela, no alto; deitado, a cena fica entre a marca e a coluna.
    const gap: Gap = tall ? { tall, left: 0, right: w, top: logo.bottom, ledge: side.bottom, foot: menu.top } : { tall, left: logo.right, right: side.left, top: bar.bottom, ledge: bar.bottom, foot: menu.top };
    const spot = spotOf(gap, plates.length);
    // O lugar vazio mostra a sombra de um amigo, e o botão dele cobre a sombra inteira.
    const free = plates.length > crew.length;
    // No celular pequeno as pessoas encolhem, mas o nick continua legível: os lugares se abrem até a beira.
    const apart = Math.max(spot.u, Math.min((gap.right - gap.left) / (plates.length > 3 ? 4.5 : 3.6), plates.length > 2 ? 100 : 84));
    const line = LINES[Math.max(3, plates.length)].map((v) => (v * apart) / spot.u);
    // Nick comprido diminui a letra antes de ser cortado.
    const wide = apart * (plates.length > 3 ? 0.98 : 1.12);
    plates.forEach((p, i) => {
      const up = free && i === crew.length ? spot.u * 1.35 : 0;
      p.style.cssText = `left:${spot.x + line[i] * spot.u}px;top:${spot.y + spot.u * 0.2 - up}px;max-width:${wide}px;--up:${up}px;--fit:${(wide - (plates.length > 3 ? 18 : 32)) / ((p.textContent!.trim().length || 1) * 0.58)}px`;
    });
    const key = `${w}x${h}-${Math.round(spot.x)}-${Math.round(spot.y)}-${Math.round(spot.u)}-${free}-${crew.map((f) => `${f.hero}${f.outfit}${f.away}`).join()}`;
    if (key === this.done) return;
    this.done = key;
    const k = Math.min(SHARP, window.devicePixelRatio || 1);
    land.width = Math.round(w * k);
    land.height = Math.round(h * k);
    const c = land.getContext('2d')!;
    c.scale(k, k);
    scene(c, w, h, spot, crew.length, plates.length, line);
    this.clear();
    people(this.cast, spot, k, crew, line, free);
    for (const cloud of this.clouds) puffs(cloud, k);
    this.root.classList.toggle('tight', spot.u < TINY);
    this.root.classList.add('done');
  }
}

function puffs(canvas: HTMLCanvasElement, k: number): void {
  if (canvas.width === Math.round(220 * k)) return;
  canvas.width = Math.round(220 * k);
  canvas.height = Math.round(92 * k);
  const c = canvas.getContext('2d')!;
  c.scale(k, k);
  const blob = (dy: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y, r] of [[44, 62, 24], [82, 44, 34], [126, 38, 36], [166, 54, 28], [190, 66, 18]] as const) {
      c.moveTo(x + r, y + dy);
      c.arc(x, y + dy, r, 0, Math.PI * 2);
    }
    c.rect(44, 60 + dy, 146, 24);
    c.fill();
  };
  c.beginPath();
  c.rect(0, 0, 220, 84);
  c.clip();
  blob(0, '#CFEAF6');
  blob(-7, '#FFFFFF');
}

/** Pinta uma peça do jogo com o pé em (x, y) e `u` pontos por unidade de desenho. */
function put(c: C, x: number, y: number, u: number, draw: (c: C) => void, flip = false): void {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -u : u, u);
  draw(c);
  c.restore();
}
/** Sombra no chão, embaixo da peça. */
function shade(c: C, x: number, y: number, rx: number): void {
  c.fillStyle = 'rgba(27,16,52,.28)';
  c.beginPath();
  c.ellipse(x, y, rx, rx * 0.26, 0, 0, Math.PI * 2);
  c.fill();
}

/** Alguém na fila da frente. `away`: está no grupo, mas saiu do jogo. */
export interface Figure {
  hero: HeroId;
  outfit: number;
  away?: boolean;
}
interface Gap {
  tall: boolean;
  left: number;
  right: number;
  top: number;
  /** Até onde a coluna de botões desce por cima da cena. */
  ledge: number;
  foot: number;
}
/** Abaixo deste tamanho de desenho as pessoas não cabem: fica só a paisagem. */
const TINY = 26;
/** Lugar de cada um na fila, em unidades de desenho a partir do meio, na ordem em que chegam. */
const LINES: Record<number, readonly number[]> = { 3: [0, 1.22, -1.22], 4: [-0.5, 0.68, -1.62, 1.68] };
/** Tamanho dos amigos ao lado da pessoa. */
const MATE = 0.66;
/** Altura guardada para as placas com o nick. */
const PLATE = 46;

/** Onde a cena pisa, o tamanho de uma unidade de desenho e a linha do mar. */
interface Spot {
  tall: boolean;
  x: number;
  y: number;
  u: number;
  sky: number;
  /** Quantas unidades há do pé até a marca (ou as abas): o castelo cabe aí. */
  rise: number;
}

function spotOf({ tall, left, right, top, ledge, foot }: Gap, seats: number): Spot {
  const wide = right - left;
  const by = (room: number) => (room - PLATE) / 2.62;
  // A cabeça de quem está à direita fica embaixo da coluna de botões.
  const under = tall ? (foot - PLATE - ledge) / (seats > 2 ? MATE * 2.3 + 0.2 : 1.42) : Infinity;
  const u = Math.max(TINY - 4, Math.min(wide / (seats > 3 ? 4.45 : 3.75), by(foot - top), under));
  // Sozinho e em pé, a pessoa vai um pouco para a esquerda: o lugar do amigo fica embaixo dos botões.
  const x = (left + right) / 2 - (tall && seats < 3 ? u * 0.2 : 0);
  const y = foot - PLATE - u * 0.2;
  return { tall, x, y, u, sky: y - u * (tall ? 1.75 : 1.7), rise: (y - top) / u };
}

type Box = readonly [number, number, number, number];
/** Peça solta: `box` é o quanto ela ocupa em volta do pé (x, y) e `pivot` o ponto em que ela gira. */
function piece(to: HTMLElement, k: number, name: string, x: number, y: number, u: number, box: Box, pivot: readonly [number, number], paint: (c: C) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const wide = box[2] - box[0];
  const high = box[3] - box[1];
  canvas.className = name;
  canvas.width = Math.ceil(wide * u * k);
  canvas.height = Math.ceil(high * u * k);
  canvas.style.cssText = `left:${x + box[0] * u}px;top:${y + box[1] * u}px;width:${wide * u}px;height:${high * u}px;transform-origin:${(pivot[0] - box[0]) * u}px ${(pivot[1] - box[1]) * u}px`;
  const c = canvas.getContext('2d')!;
  c.scale(u * k, u * k);
  c.translate(-box[0], -box[1]);
  paint(c);
  to.append(canvas);
  return canvas;
}

/** Os dois soldados: lado, frente e tamanho. */
const TROOP = [[-1.4, -0.02, 0.42], [-1.0, 0.1, 0.45]] as const;
/** Os pedaços do herói, de trás para a frente. */
const BODY: readonly (readonly [HeroPart, Box, readonly [number, number]])[] = [
  ['back', [-1.08, -1.75, 1.08, 0.1], [0, -0.8]],
  ['legs', [-0.5, -0.4, 0.5, 0.12], [0, 0]],
  ['body', [-0.72, -1.02, 0.72, 0.06], [0, -0.1]],
  ['left', [-0.76, -0.95, 0.02, -0.12], [-0.27, -0.7]],
  ['right', [0.06, -1.5, 1.12, -0.44], [0.27, -0.7]],
  ['pads', [-0.76, -1.05, 0.76, -0.4], [0, -0.1]],
  ['head', [-1.08, -2.45, 1.08, -0.5], [0.02, -0.82]],
  ['lids', [-0.32, -1.32, 0.42, -0.94], [0, -1.12]],
];

/** Tudo que se mexe, do fundo para a frente. */
function people(to: HTMLElement, spot: Spot, k: number, crew: readonly Figure[], line: readonly number[], free: boolean): void {
  const { tall, x, y, u, sky } = spot;
  const mine = EMPIRE_LOOKS[0];
  const span = (name: string, left: number, top: number, w: number, h: number) => {
    const b = document.createElement('b');
    b.className = name;
    b.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
    to.append(b);
  };
  // Fumaça do vulcão: três bolas que sobem e somem, uma depois da outra.
  const vx = x + u * (tall ? 1.12 : 2.5);
  const vy = sky + u * 0.07 - u * 0.8;
  for (let i = 0; i < 4; i++) span(`smoke s${i}`, vx - u * 0.15, vy - u * 0.2, u * 0.32, u * 0.32);
  // Brilho do sol na água.
  for (let i = 0; i < 7; i++) span(`glint s${i % 4}`, x + u * (-0.5 + ((i * 0.618) % 1) * 1.7), sky + u * (0.09 + (i % 4) * 0.09), u * (0.1 + (i % 3) * 0.05), 2.5);
  // Um rival passando de jangada, e gaivotas.
  const far = HERO_IDS.find((id) => id === 'pirata' && !crew.some((f) => f.hero === id)) ?? 'pescadora';
  piece(to, k, 'boat', x + u * (tall ? 1.12 : 1.35), sky + u * 0.4, u * 0.2, [-1.3, -2.5, 1.3, 0.75], [0, 0.3], (c) => {
    raft(c);
    c.translate(0, -0.12);
    c.scale(0.92, 0.92);
    rower(c, EMPIRE_LOOKS[4], far, 0);
  });
  for (const i of [0, 1]) piece(to, k, `gull g${i}`, x + u * (i ? 0.2 : -0.5), sky - u * (i ? 0.62 : 0.4), u * (i ? 0.13 : 0.17), [-1.1, -0.6, 1.1, 0.4], [0, 0], gull);
  // Bandeiras do castelo e da torre.
  const pole = (px: number, py: number, s: number, [fx, fy, fh, size]: readonly [number, number, number, number], name: string) =>
    piece(to, k, `flag ${name}`, px, py, s, [fx - 0.12, fy - fh - 0.12, fx + size * 1.25 + 0.12, fy + 0.05], [fx, fy - fh * 0.6], (c) => flag(c, mine, fx, fy, fh, size));
  const home = keep(spot);
  pole(x + u * home.x, y + u * home.y, u * home.s, CASTLE_FLAG, 'f0');
  pole(x + u * (tall ? POST.tall : POST.wide), y - u * 0.5, u * 0.36, TOWER_FLAG, 'f1');
  // A tropa e o lobo fazem companhia enquanto o lugar deles não é de um amigo.
  if (crew.length < 2) {
    TROOP.forEach(([dx, dy, s], i) => {
      piece(to, k, `troop t${i}`, x + u * dx, y + u * dy, u * s, [-0.68, -1.55, 0.74, 0.12], [0, 0], (c) => soldier(c, mine));
    });
  }
  if (free) piece(to, k, 'ghost', x + line[crew.length] * u, y, u * MATE, [-0.95, -2.35, 0.95, 0.12], [0, 0], nobody);
  for (let i = crew.length - 1; i >= 0; i--) doll(to, k, x + line[i] * u, y, i ? u * MATE : u, crew[i], MATE_LOOKS[i]);
}
/** Lugar vazio: um boneco redondo e tracejado, só a forma de uma pessoa. */
function nobody(c: C): void {
  const p = new Path2D('M-.58 0C-.72 -.2 -.74 -.72 -.5 -.9 -1 -1.2 -.96 -2.24 0 -2.24 .96 -2.24 1 -1.2 .5 -.9 .74 -.72 .72 -.2 .58 0Z');
  c.scale(0.9, 0.98);
  c.fillStyle = 'rgba(74, 92, 178, .62)';
  c.fill(p);
  c.lineWidth = 0.075;
  c.lineCap = c.lineJoin = 'round';
  c.setLineDash([0.19, 0.17]);
  c.strokeStyle = '#FFFFFF';
  c.stroke(p);
}
/** A cor de cada um do grupo: a pessoa é sempre a azul. */
const MATE_LOOKS = [0, 3, 2, 4];

/** Uma pessoa montada em peças, que respira, pisca e acena. */
function doll(to: HTMLElement, k: number, x: number, y: number, u: number, who: Figure, color: number): void {
  const look = EMPIRE_LOOKS[color];
  const doll = document.createElement('div');
  doll.className = who.away ? 'doll away' : 'doll';
  doll.style.cssText = `left:${x}px;top:${y}px`;
  to.append(doll);
  // O tronco e tudo que vai preso nele respiram juntos; as pernas ficam no chão.
  const chest = document.createElement('div');
  chest.className = 'chest';
  const arm = document.createElement('div');
  arm.className = 'arm';
  arm.style.transformOrigin = `${0.29 * u}px ${-0.7 * u}px`;
  const face = document.createElement('div');
  face.className = 'skull';
  face.style.transformOrigin = `0 ${-0.82 * u}px`;
  for (const [part, box, pivot] of BODY) {
    const home = part === 'legs' ? doll : part === 'right' ? arm : part === 'head' || part === 'lids' ? face : chest;
    if (part === 'legs') {
      // A capa fica atrás das pernas.
      const cape = document.createElement('div');
      cape.className = 'chest';
      cape.append(chest.firstChild!);
      doll.append(cape);
    }
    piece(home, k, `p-${part}`, 0, 0, u, box, pivot, (c) => heroPart(c, look, who.hero, who.outfit, part));
    const over = ARM_OVER.includes(who.hero);
    if (part === 'left' && !over) chest.append(arm);
    if (part === 'pads') chest.append(face);
    if (part === 'pads' && over) chest.append(arm);
  }
  doll.append(chest);
}

/** Gaivota de longe: dois arcos. */
function gull(c: C): void {
  const p = new Path2D('M-1 -.1C-.8 -.5 -.3 -.5 0 .1 .3 -.5 .8 -.5 1 -.1');
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 0.3;
  c.stroke(p);
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 0.14;
  c.stroke(p);
}

/** O castelo da pessoa, grande, atrás de todos: lugar e tamanho em unidades de desenho. Em pé, ele sobe pelo céu. */
const keep = ({ tall, rise }: Spot) => ({ x: tall ? -0.45 : -0.95, y: tall ? -0.66 : -0.56, s: Math.min(tall ? 0.95 : 0.74, (rise - 0.62) / 3.45) });
/** A torre fica do outro lado da pessoa. */
const POST = { tall: 0.86, wide: 2.05 };

/** O que não se mexe, num desenho só: o palco redondo com o castelo ao fundo e as terras dos rivais ao longe. */
function scene(c: C, w: number, h: number, spot: Spot, crew: number, seats: number, line: readonly number[]): void {
  const { tall, x, y, u, sky } = spot;
  sea(c, w, h, sky);
  peaks(c, x - u * (tall ? 1.35 : 2.4), sky + u * 0.06, u * 1.1);
  volcano(c, x + u * (tall ? 1.2 : 2.5), sky + u * 0.07, u * 0.8);

  // As terras dos rivais, cada uma da cor do dono.
  hill(c, x - u * (tall ? 1.9 : 3.0), y - u * 0.3, u * 1.3, u * 0.96, 1);
  hill(c, x + u * (tall ? 1.8 : 3.0), y - u * 0.3, u * 1.3, u * 0.9, 3);
  put(c, x - u * (tall ? 1.66 : 2.9), y - u * 1.12, u * 0.32, (d) => house(d, EMPIRE_LOOKS[1], 4));
  put(c, x + u * (tall ? 1.36 : 2.7), y - u * 1.04, u * 0.32, (d) => house(d, EMPIRE_LOOKS[3], 4));

  const k = keep(spot);
  meadow(c, w, h, x, y, u, x + u * k.x);
  const mine = EMPIRE_LOOKS[0];
  // A mata abraça o castelo: o que está mais longe entra primeiro.
  put(c, x + u * (k.x + 1.02), y - u * 0.72, u * 0.62, (d) => tree(d, JUNGLE, 1));
  put(c, x + u * (k.x - 1.0), y - u * 0.7, u * 0.56, (d) => tree(d, FIELD, 0));
  shade(c, x + u * k.x, y + u * (k.y + 0.02), u * 1.28 * k.s);
  put(c, x + u * k.x, y + u * k.y, u * k.s, (d) => house(d, mine, 5, false));
  put(c, x + u * (tall ? POST.tall : POST.wide), y - u * 0.5, u * 0.36, (d) => tower(d, mine, false));
  put(c, x - u * 1.7, y - u * 0.34, u * 0.44, (d) => bush(d, FIELD, 0));
  put(c, x + u * 1.74, y - u * 0.3, u * 0.42, (d) => bush(d, FIELD, 1));
  for (const [dx, dy, v] of [[-1.05, -0.36, 0], [0.62, -0.42, 1], [-1.9, 0.24, 0], [1.95, 0.3, 0], [-0.62, 0.5, 1], [0.66, 0.56, 0], [-1.4, 0.74, 1], [1.4, 0.8, 1]] as const) put(c, x + u * dx, y + u * dy, u * 0.44, (d) => deco(d, FIELD, v));

  // Um pedestal para cada um, da cor dele; o vazio é tracejado e espera um amigo.
  for (let i = seats - 1; i >= 0; i--) stand(c, x + u * line[i], y, u * (i ? 0.5 : 0.7), i < crew ? MATE_LOOKS[i] : -1);
  if (crew < 2) TROOP.forEach(([dx, dy, s]) => put(c, x + u * dx, y + u * dy, u * s, shadow));
}

/** Pedestal redondo, visto de cima e de frente. `id` menor que zero: lugar vazio. */
function stand(c: C, x: number, y: number, r: number, id: number): void {
  const look = EMPIRE_LOOKS[Math.max(0, id)];
  const free = id < 0;
  const flat = 0.32;
  const disc = (dy: number, k: number) => {
    c.beginPath();
    c.ellipse(x, y + dy * r, r * k, r * k * flat, 0, 0, Math.PI * 2);
  };
  c.fillStyle = 'rgba(27,16,52,.25)';
  disc(0.26, 1.1);
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  // A lateral.
  c.beginPath();
  c.ellipse(x, y + r * 0.2, r, r * flat, 0, 0, Math.PI);
  c.ellipse(x, y, r, r * flat, 0, Math.PI, 0, true);
  c.closePath();
  c.fillStyle = free ? '#5B6E9E' : look.dark;
  c.fill();
  c.stroke();
  disc(0, 1);
  c.fillStyle = free ? '#8FA4D6' : '#FFF3DC';
  c.fill();
  c.stroke();
  disc(0, 0.82);
  c.fillStyle = free ? '#7489BF' : look.color;
  c.fill();
  if (free) {
    c.setLineDash([r * 0.16, r * 0.13]);
    c.strokeStyle = '#FFFFFF';
    c.stroke();
    c.setLineDash([]);
    return;
  }
  c.save();
  c.translate(x, y);
  c.scale(1, flat);
  drawSymbol(c, look, 0, 0, r * 0.62, look.light);
  c.restore();
}

function sea(c: C, w: number, h: number, sky: number): void {
  const g = c.createLinearGradient(0, sky, 0, sky + h * 0.16);
  g.addColorStop(0, '#2B9CCB');
  g.addColorStop(1, '#5FD3DC');
  c.fillStyle = g;
  c.fillRect(0, sky, w, h - sky);
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fillRect(0, sky, w, 1.5);
  // Brilho do sol na água, em riscos parados.
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 26; i++) {
    const row = i % 6;
    const at = ((i * 0.618) % 1) * w;
    const long = 5 + ((i * 7) % 11) + row * 2;
    c.lineWidth = 1.4 + row * 0.25;
    c.beginPath();
    c.moveTo(at, sky + 7 + row * h * 0.011);
    c.lineTo(at + long, sky + 7 + row * h * 0.011);
    c.stroke();
  }
}

function shape(c: C, d: string, fill: string, edge = 0): void {
  const p = new Path2D(d);
  c.fillStyle = fill;
  c.fill(p);
  if (!edge) return;
  c.lineWidth = edge;
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(42,22,54,.55)';
  c.stroke(p);
}

/** Serra nevada ao longe. */
function peaks(c: C, x: number, y: number, u: number): void {
  put(c, x, y, u, (d) => {
    shape(d, 'M-1.1 .06C-.7 -.04 .7 -.04 1.1 .06Z', '#F3DFA6');
    shape(d, 'M-1 0-.74-.46-.6-.36-.3-.98-.04-.5.12-.74.44-.24.58-.38 1 0Z', '#9CC0E4', 0.035);
    shape(d, 'M-.3-.98-.04-.5.12-.74.44-.24.58-.38 1 0 .3 0 .06-.3-.06-.16-.2-.44Z', '#7CA3D0');
    shape(d, 'M-.3-.98-.1-.6-.19-.66-.27-.52-.36-.64-.48-.6Z', '#FFFFFF');
    shape(d, 'M.12-.74.3-.46.2-.5.12-.4.03-.48-.02-.52Z', '#FFFFFF');
    shape(d, 'M-.74-.46-.64-.38-.7-.3-.76-.34-.84-.28Z', '#FFFFFF');
  });
}

/** Vulcão aceso do outro lado. A fumaça é da folha de estilo. */
function volcano(c: C, x: number, y: number, u: number): void {
  put(c, x, y, u, (d) => {
    shape(d, 'M-1.1 .06C-.7 -.04 .7 -.04 1.1 .06Z', '#6B5566');
    shape(d, 'M-1 0C-.6-.14-.36-.5-.24-.94L.24-.94C.36-.5 .6-.14 1 0Z', '#8A6A8C', 0.04);
    shape(d, 'M.04-.94 .24-.94C.36-.5 .6-.14 1 0L.3 0C.2-.3 .1-.6 .04-.94Z', '#6E5072');
    shape(d, 'M-.24-.94C-.14-1 .14-1 .24-.94 .2-.82 .1-.86 .08-.7 .06-.5 .16-.4 .1-.2 .04-.34-.04-.46-.04-.66-.06-.84-.2-.8-.24-.94Z', '#FF7A2B');
    shape(d, 'M-.16-.94C-.08-.97 .08-.97 .16-.94 .1-.86 .02-.86 .02-.7 0-.84-.1-.86-.16-.94Z', '#FFD25A');
  });
}

/** Morro na cor de um rival, com a marca dele. */
function hill(c: C, x: number, y: number, rx: number, ry: number, id: number): void {
  const look = EMPIRE_LOOKS[id];
  c.save();
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * 2);
  const g = c.createLinearGradient(0, y - ry, 0, y);
  g.addColorStop(0, tone(look.color, 0.24));
  g.addColorStop(1, tone(look.color, -0.12));
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  stamps(c, x - rx, y - ry, rx * 2, ry, rx * 0.3, id, 0.2);
  c.restore();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
}

/** A marca do império repetida no chão, como no mapa. */
function stamps(c: C, x: number, y: number, w: number, h: number, gap: number, id: number, alpha: number): void {
  c.globalAlpha = alpha;
  let row = 0;
  for (let py = y + gap * 0.5; py < y + h + gap; py += gap * 0.72) {
    for (let px = x + (row % 2 ? gap * 0.5 : 0); px < x + w + gap; px += gap) drawSymbol(c, EMPIRE_LOOKS[id], px, py, gap * 0.34, '#FFFFFF');
    row++;
  }
  c.globalAlpha = 1;
}

/** O prado da frente, com a estrada que desce do castelo até o palco. */
function meadow(c: C, w: number, h: number, x: number, y: number, u: number, gate: number): void {
  const edge = (dy: number, bend: number) => {
    c.beginPath();
    c.moveTo(-8, y + dy + bend * 0.7);
    c.bezierCurveTo(w * 0.2, y + dy - bend * 0.2, x - u * 0.7, y + dy - bend, x, y + dy - bend * 0.9);
    c.bezierCurveTo(x + u * 0.8, y + dy - bend * 0.8, w * 0.8, y + dy + bend * 0.1, w + 8, y + dy + bend * 0.5);
    c.lineTo(w + 8, h + 8);
    c.lineTo(-8, h + 8);
    c.closePath();
  };
  const layer = (dy: number, bend: number, top: string, low: string, line: number) => {
    edge(dy, bend);
    const g = c.createLinearGradient(0, y + dy - bend, 0, y + dy + u);
    g.addColorStop(0, top);
    g.addColorStop(1, low);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = line > 3 ? INK : 'rgba(255,255,255,.35)';
    c.stroke();
  };
  layer(-u * 0.74, u * 0.22, '#B7EC6B', '#6CC24E', 3.5);
  // A estrada: larga na frente, estreita no portão.
  const road = (grow: number, color: string) => {
    c.beginPath();
    c.moveTo(gate - u * (0.17 + grow), y - u * 0.66);
    c.bezierCurveTo(gate - u * (0.3 + grow), y - u * 0.4, x - u * (0.5 + grow), y - u * 0.3, x - u * (0.6 + grow), y);
    c.lineTo(x + u * (0.6 + grow), y);
    c.bezierCurveTo(x + u * (0.42 + grow), y - u * 0.3, gate + u * (0.34 + grow), y - u * 0.4, gate + u * (0.17 + grow), y - u * 0.66);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  road(0.04, '#C98F55');
  road(0, '#F6D9A0');
  layer(-u * 0.12, u * 0.1, '#8FDB58', '#3FA552', 2.5);
  layer(u * 0.62, u * 0.06, '#4DB45A', '#1F7A55', 2);
}
