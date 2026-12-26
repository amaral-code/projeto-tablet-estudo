import { ANCIENT, DESERT, FIELD, JUNGLE, SNOW } from '../../config/biomes';
import { EMPIRE_LOOKS } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import { beast } from './beasts';
import { drawSymbol, hero, soldier } from './people';
import { house, raft, shadow, tower } from './pieces';
import { bush, deco, tree } from './nature';
import { INK } from './icons';
import { tone, type C } from './brush';

/** Nitidez do cenário: acima disto a memória cresce e o olho não vê. */
const SHARP = 2;

/**
 * O cenário da tela de início: o herói da pessoa na terra dela, com o castelo, um rival de cada lado e as ilhas ao
 * longe. É pintado uma vez com os mesmos desenhos do jogo e fica parado; só as nuvens passam, devagar, por CSS.
 */
export class Vista {
  readonly root = document.createElement('div');
  private readonly land = document.createElement('canvas');
  private readonly clouds: HTMLCanvasElement[];
  private me: { hero: HeroId; outfit: number } | null = null;
  private over: HTMLElement | null = null;
  private done = '';

  constructor() {
    this.root.className = 'vista';
    this.root.setAttribute('aria-hidden', 'true');
    const rays = document.createElement('i');
    this.land.className = 'land';
    this.clouds = ['far', 'near', 'low'].map((name) => {
      const c = document.createElement('canvas');
      c.className = `cloud ${name}`;
      return c;
    });
    this.root.append(rays, ...this.clouds, this.land);
    new ResizeObserver(() => this.paint()).observe(this.root);
    // A letra chega depois do primeiro desenho e muda a altura da marca e dos botões.
    void document.fonts.ready.then(() => this.paint());
  }

  /** `over` é o que está escrito por cima: o herói fica no espaço livre entre a marca (`.logo`) e os botões (`.bottom`). */
  show(me: { hero: HeroId; outfit: number }, over: HTMLElement): void {
    this.me = { hero: me.hero, outfit: me.outfit };
    this.over = over;
    // Os botões aparecem e respondem primeiro; o cenário vem no quadro seguinte.
    if (this.done) this.paint();
    else requestAnimationFrame(() => setTimeout(() => this.paint()));
  }
  /** Fora da tela de início a memória do desenho volta na hora. */
  hide(): void {
    this.me = null;
    this.done = '';
    this.root.classList.remove('done');
    for (const c of [this.land, ...this.clouds]) c.width = 0;
  }

  private paint(): void {
    const { me, land } = this;
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (!me || !w || !h) return;
    const logo = this.over!.querySelector('.logo')!.getBoundingClientRect();
    const menu = this.over!.querySelector('.bottom')!.getBoundingClientRect();
    const tall = h > w;
    // Em pé o vão é de cima a baixo; deitado, de lado a lado.
    const gap: Gap = tall ? { tall, from: logo.bottom, to: menu.top } : { tall, from: logo.right, to: menu.left };
    const key = `${w}x${h}-${Math.round(gap.from / 6)}-${Math.round(gap.to / 6)}-${me.hero}-${me.outfit}`;
    if (key === this.done) return;
    this.done = key;
    const k = Math.min(SHARP, window.devicePixelRatio || 1);
    land.width = Math.round(w * k);
    land.height = Math.round(h * k);
    const c = land.getContext('2d')!;
    c.scale(k, k);
    scene(c, w, h, gap, me);
    for (const cloud of this.clouds) puffs(cloud, k);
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

interface Gap {
  tall: boolean;
  from: number;
  to: number;
}

function scene(c: C, w: number, h: number, { tall, from, to }: Gap, me: { hero: HeroId; outfit: number }): void {
  const room = to - from;
  const u = tall ? Math.min(w * 0.31, room / 2.12) : Math.min(h * 0.27, w * 0.125, room / 2.3);
  const x = tall ? w * 0.5 : from + room * 0.47;
  const y = tall ? to - u * 0.14 : h * 0.9;
  const sky = tall ? y - u * 1.75 : y - u * 1.7;

  sea(c, w, h, sky);
  peaks(c, x - u * (tall ? 1.05 : 2.1), sky + u * 0.06, u * 0.95);
  volcano(c, x + u * (tall ? 1.12 : 2.5), sky + u * 0.07, u * 0.8);
  // Uma ilhota no meio do caminho e alguém remando.
  c.fillStyle = '#F3DFA6';
  c.beginPath();
  c.ellipse(x + u * 0.16, sky + u * 0.3, u * 0.3, u * 0.07, 0, 0, Math.PI * 2);
  c.fill();
  put(c, x + u * 0.12, sky + u * 0.3, u * 0.3, (d) => tree(d, DESERT, 0));
  put(c, x + u * 0.62, sky + u * 0.42, u * 0.17, raft);

  // As terras dos rivais, cada uma da cor do dono.
  hill(c, x - u * (tall ? 1.72 : 2.75), y - u * 0.18, u * 1.5, u * 1.08, 1);
  hill(c, x + u * (tall ? 1.72 : 2.85), y - u * 0.16, u * 1.5, u * 1.0, 3);
  put(c, x - u * (tall ? 1.62 : 2.6), y - u * 1.1, u * 0.36, (d) => house(d, EMPIRE_LOOKS[1], 4));
  put(c, x + u * (tall ? 1.32 : 2.7), y - u * 0.98, u * 0.36, (d) => house(d, EMPIRE_LOOKS[3], 4));
  put(c, x + u * (tall ? 0.96 : 2.14), y - u * 0.88, u * 0.3, (d) => tree(d, SNOW, 0));

  field(c, w, h, x, y, u);
  const mine = EMPIRE_LOOKS[0];
  // O castelo e a mata em volta: o que está mais longe entra primeiro.
  put(c, x + u * 1.5, y - u * 0.5, u * 0.5, (d) => tree(d, JUNGLE, 1));
  put(c, x - u * 1.62, y - u * 0.44, u * 0.5, (d) => tree(d, ANCIENT, 0));
  shade(c, x - u * 0.86, y - u * 0.24, u * 0.74);
  put(c, x - u * 0.86, y - u * 0.26, u * 0.56, (d) => house(d, mine, 5));
  shade(c, x + u * 1.02, y - u * 0.3, u * 0.42);
  put(c, x + u * 1.02, y - u * 0.36, u * 0.42, (d) => tower(d, mine));
  put(c, x - u * 1.52, y + u * 0.06, u * 0.44, (d) => bush(d, FIELD, 0));
  put(c, x + u * 1.62, y + u * 0.02, u * 0.44, (d) => bush(d, FIELD, 1));
  for (const [dx, dy, s] of [[-0.62, 0.02, 0.44], [0.56, -0.14, 0.42]] as const) {
    put(c, x + u * dx, y + u * dy, u * s, shadow);
    put(c, x + u * dx, y + u * dy, u * s, (d) => soldier(d, mine));
  }
  for (const [dx, dy, v] of [[-0.98, 0.18, 0], [1.44, 0.2, 0], [0.3, 0.2, 1], [-1.3, 0.3, 1]] as const) put(c, x + u * dx, y + u * dy, u * 0.44, (d) => deco(d, FIELD, v));
  shade(c, x + u * 0.98, y + u * 0.12, u * 0.5);
  put(c, x + u * 0.98, y + u * 0.13, u * 0.6, (d) => beast(d, 'lobo', mine));
  shade(c, x, y + u * 0.02, u * 0.52);
  put(c, x, y, u, (d) => hero(d, mine, me.hero, me.outfit));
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

/** Vulcão aceso do outro lado, com a fumaça subindo. */
function volcano(c: C, x: number, y: number, u: number): void {
  put(c, x, y, u, (d) => {
    d.globalAlpha = 0.85;
    for (const [px, py, r] of [[0.02, -1.06, 0.14], [0.14, -1.24, 0.19], [0.34, -1.4, 0.23], [0.62, -1.5, 0.2]] as const) {
      d.fillStyle = '#F1E4EE';
      d.beginPath();
      d.arc(px, py, r, 0, Math.PI * 2);
      d.fill();
    }
    d.globalAlpha = 1;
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

/** O gramado da frente e, por cima dele, a terra que já é da pessoa: vai até embaixo dos botões. */
function field(c: C, w: number, h: number, x: number, y: number, u: number): void {
  const top = y - u * 0.78;
  const edge = (dy: number, bend: number) => {
    c.beginPath();
    c.moveTo(-8, y + dy + bend * 0.7);
    c.bezierCurveTo(w * 0.2, y + dy - bend * 0.2, x - u * 0.7, y + dy - bend, x, y + dy - bend * 0.9);
    c.bezierCurveTo(x + u * 0.8, y + dy - bend * 0.8, w * 0.8, y + dy + bend * 0.1, w + 8, y + dy + bend * 0.5);
    c.lineTo(w + 8, h + 8);
    c.lineTo(-8, h + 8);
    c.closePath();
  };
  edge(-u * 0.6, u * 0.2);
  const grass = c.createLinearGradient(0, top, 0, y);
  grass.addColorStop(0, '#A6DE6E');
  grass.addColorStop(1, '#62B44C');
  c.fillStyle = grass;
  c.fill();
  c.lineWidth = 3.5;
  c.strokeStyle = INK;
  c.stroke();
  edge(-u * 0.14, u * 0.12);
  const blue = c.createLinearGradient(0, y - u * 0.3, 0, h);
  blue.addColorStop(0, '#5C86FA');
  blue.addColorStop(0.35, '#2F5BEA');
  blue.addColorStop(1, '#1B2F96');
  c.fillStyle = blue;
  c.fill();
  c.save();
  c.clip();
  stamps(c, 0, y - u * 0.3, w, h - y + u * 0.3, u * 0.62, 0, 0.13);
  c.restore();
  c.lineWidth = 7;
  c.strokeStyle = '#1B2F96';
  c.stroke();
  c.lineWidth = 2.5;
  c.strokeStyle = '#9DB8FF';
  c.stroke();
}
