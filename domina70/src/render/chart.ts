import { EMPIRE_LOOKS } from '../config/empires';
import { MOUNTAIN, type Match } from '../sim/types';
import { INK, paintIcon, type IconId } from './art/icons';
import { mesa, tree } from './art/nature';
import { house, post, tower } from './art/pieces';
import { coast } from './coast';
import { paintStorm } from './miniature';
import { paintTerrain } from './terrain';

/**
 * O mapa inteiro em tamanho grande, como uma maquete: a terra tem altura sobre o mar, e as casas, as torres, as árvores e
 * as serras são os desenhos do próprio jogo, em pequeno. Listras na terra tomada há pouco. É pintado uma vez, com a partida parada; o minimapa continua sendo o `Miniature`.
 */
export class Chart {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly m: Match,
    fresh: Uint8Array,
    /** Pontos por célula. */
    private readonly k: number,
    /** Mapa ainda sem ninguém: a mata aparece inteira, porque não há cor de dono para tampar. */
    private readonly wild = false,
  ) {
    const { w, h } = m.map;
    canvas.width = w * k;
    canvas.height = h * k;
    this.ctx = canvas.getContext('2d')!;
    paintTerrain(this.ctx, m, fresh, k);
    this.waves();
    paintStorm(this.ctx, m, k);
    this.things();
    this.rose();
  }

  /** Risquinhos de onda no mar aberto, espalhados sem fila. */
  private waves(): void {
    const { k, m, ctx: c } = this;
    const { w, h } = m.map;
    const { sea } = coast(m.map);
    c.lineCap = 'round';
    c.lineWidth = k * 0.2;
    c.strokeStyle = 'rgba(214,246,238,.5)';
    for (let y = 2; y < h - 1; y += 4) {
      for (let x = 2 + ((y >> 2) % 2) * 3; x < w - 3; x += 7) {
        const d = dice(x, y);
        const cx = x + (d % 3);
        const cy = y + ((d >> 3) % 3);
        if (sea[Math.min(h - 1, cy) * w + cx] < 3 || d % 5 === 0) continue;
        const s = k * (0.8 + (d % 4) * 0.12);
        c.beginPath();
        c.moveTo(cx * k - s, cy * k);
        c.quadraticCurveTo(cx * k - s * 0.5, cy * k - s * 0.55, cx * k, cy * k);
        c.quadraticCurveTo(cx * k + s * 0.5, cy * k - s * 0.55, cx * k + s, cy * k);
        c.stroke();
      }
    }
  }

  /** Um desenho do jogo com o pé no ponto, `size` vezes o tamanho de uma célula. */
  private stand(x: number, y: number, size: number, draw: (c: CanvasRenderingContext2D) => void): void {
    const c = this.ctx;
    c.save();
    c.translate(x * this.k, y * this.k);
    c.scale(size * this.k, size * this.k);
    draw(c);
    c.restore();
  }

  /** Serra, árvore, torre e casa, de cima para baixo: quem está na frente cobre quem está atrás. */
  private things(): void {
    const { m } = this;
    const { w, h, terrain, biome } = m.map;
    const list: { y: number; put: () => void }[] = [];
    // Sombras num quadro à parte, juntas numa só: onde duas se cruzam não fica mais escuro.
    const dusk = document.createElement('canvas');
    dusk.width = this.canvas.width;
    dusk.height = this.canvas.height;
    const shade = dusk.getContext('2d')!;
    // Cada desenho sai uma vez só e depois é copiado: são dezenas de árvores iguais.
    const stamps = new Map<string, HTMLCanvasElement>();
    const stamp = (name: string, x: number, y: number, size: number, draw: (c: CanvasRenderingContext2D) => void) => {
      const u = size * this.k;
      let s = stamps.get(name);
      if (!s) {
        s = document.createElement('canvas');
        s.width = Math.ceil(u * 3);
        s.height = Math.ceil(u * 3);
        const c = s.getContext('2d')!;
        c.translate(u * 1.5, u * 2.3);
        c.scale(u, u);
        draw(c);
        stamps.set(name, s);
      }
      const at = s;
      // A mesma silhueta, deitada para o lado de lá da luz.
      shade.setTransform(1, 0, -0.62, -0.34, x * this.k, (y - 0.12) * this.k);
      shade.drawImage(at, -u * 1.5, -u * 2.3);
      list.push({ y, put: () => this.ctx.drawImage(at, x * this.k - u * 1.5, y * this.k - u * 2.3) });
    };
    const busy: { x: number; y: number; r: number }[] = [];
    const clear = (x: number, y: number, r: number) => busy.every((b) => (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > (b.r + r) * (b.r + r));
    for (const s of m.sites) {
      if (s.owner < 0 || s.level < 1 || s.kind === 'corner') continue;
      const look = EMPIRE_LOOKS[s.owner];
      if (s.throne) {
        const size = m.empires[s.owner].house > 2 ? 2.3 : 2.9;
        busy.push({ x: s.x, y: s.y - 2, r: 5 });
        list.push({ y: s.y + 1.4, put: () => this.stand(s.x, s.y + 1.4, size, (c) => house(c, look, m.empires[s.owner].house)) });
      } else {
        const high = s.level > 1;
        busy.push({ x: s.x, y: s.y - 0.8, r: 1.6 });
        stamp(`${high ? 'torre' : 'posto'}${s.owner}`, s.x, s.y + 0.7, high ? 1.45 : 1.3, (c) => (high ? tower(c, look) : post(c, look)));
      }
    }
    const rock = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && terrain[y * w + x] === MOUNTAIN;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x++) {
        if (!rock(x, y) || (x + (y % 4 < 2 ? 0 : 1)) % 2 !== 0) continue;
        const b = biome[y * w + x];
        const v = dice(x, y) % 3;
        // Uma alta aqui, uma baixa ali: serra, e não fila de pedras iguais.
        const size = [1.6, 2.05, 2.5][dice(y, x) % 3];
        const off = ((dice(x + 5, y) % 5) - 2) * 0.12;
        stamp(`serra${b}-${v}-${size}`, x + 0.5 + off, y + 1, size, (c) => mesa(c, b, v));
        busy.push({ x: x + 0.5, y, r: 0.8 });
      }
    }
    // Uma árvore a cada tantas da partida: o mapa mostra que há mata, sem tampar a cor de quem manda.
    for (const n of m.nodes) {
      if (n.left <= 0 || n.kind !== 'wood' || !clear(n.x, n.y, this.wild ? 0.95 : 1.7)) continue;
      const b = biome[n.cy * w + n.cx];
      const v = dice(n.cx, n.cy) % 2;
      const size = [1.6, 1.85, 2.1][dice(n.cy, n.cx) % 3];
      busy.push({ x: n.x, y: n.y, r: this.wild ? 0.95 : 1.7 });
      stamp(`arvore${b}-${v}-${size}`, n.x, n.y + 0.5, size, (c) => tree(c, b, v));
    }
    shade.setTransform(1, 0, 0, 1, 0, 0);
    shade.globalCompositeOperation = 'source-in';
    shade.fillStyle = INK;
    shade.fillRect(0, 0, dusk.width, dusk.height);
    this.ctx.globalAlpha = 0.34;
    this.ctx.drawImage(dusk, 0, 0);
    this.ctx.globalAlpha = 1;
    dusk.width = 0;
    list.sort((a, b) => a.y - b.y);
    for (const t of list) t.put();
  }

  /** Rosa dos ventos no canto do mar mais vazio. */
  private rose(): void {
    const { k, ctx: c, m } = this;
    const { w, h } = m.map;
    const { sea } = coast(m.map);
    const r = 4.6;
    // No voo de chegada o mapa passa um pouco da tela: a rosa fica mais para dentro.
    const gap = r + 2 + (this.wild ? w * 0.1 : 0);
    let best = -1;
    let at = [0, 0];
    for (const [x, y] of [[w - gap, h - r - 2], [gap, h - r - 2], [gap, r + 3], [w - gap, r + 3]]) {
      const d = sea[Math.floor(y) * w + Math.floor(x)];
      if (d > best) {
        best = d;
        at = [x, y];
      }
    }
    if (best < 4) return;
    c.save();
    c.translate(at[0] * k, at[1] * k);
    c.scale(k * r, k * r);
    c.lineJoin = 'round';
    c.beginPath();
    c.arc(0, 0, 0.66, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,248,231,.16)';
    c.fill();
    c.lineWidth = 0.07;
    c.strokeStyle = 'rgba(255,248,231,.75)';
    c.stroke();
    for (const [turn, long, main] of [[0.125, 0.52, false], [0.375, 0.52, false], [0.625, 0.52, false], [0.875, 0.52, false], [0.25, 0.86, true], [0.5, 0.86, true], [0.75, 0.86, true], [0, 1, true]] as const) {
      c.save();
      c.rotate(turn * Math.PI * 2);
      c.beginPath();
      c.moveTo(0, -long);
      c.lineTo(0.15, -0.15);
      c.lineTo(0, 0);
      c.lineTo(-0.15, -0.15);
      c.closePath();
      c.lineWidth = 0.09;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = turn === 0 ? '#E8453C' : main ? '#FFF8E7' : '#FFC21A';
      c.fill();
      c.beginPath();
      c.moveTo(0, -long);
      c.lineTo(0.15, -0.15);
      c.lineTo(0, 0);
      c.closePath();
      c.fillStyle = 'rgba(42,22,54,.26)';
      c.fill();
      c.restore();
    }
    c.restore();
  }

  /** Um ícone do jogo num ponto do mapa, em células. */
  icon(id: IconId, x: number, y: number, size: number): void {
    const c = this.ctx;
    const s = (size * this.k) / 24;
    c.save();
    c.translate(x * this.k - 12 * s, y * this.k - 12 * s);
    c.scale(s, s);
    paintIcon(c, id);
    c.restore();
  }
}

/** Sorteio fixo por célula. */
const dice = (x: number, y: number): number => (Math.imul(x * 374761 + y * 668265, 1274126) >>> 9) & 1023;
