import type { EmpireLook } from '../config/empires';
import type { GameMap } from '../sim/types';
import { paintIcon, SYMBOLS, INK, type IconId } from './art/icons';
import { waterKinds } from '../sim/water';

/** Pinta o mapa inteiro pequeno, com a mesma borda lisa do jogo. Serve ao minimapa e ao replay final. */
export class Miniature {
  private readonly image: ImageData;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly rgb: Uint32Array;
  private readonly dark: Uint32Array;
  private readonly water: Uint8Array;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly map: GameMap,
    private readonly k: number,
    private readonly looks: readonly EmpireLook[],
  ) {
    const { w, h } = map;
    this.water = waterKinds(map);
    canvas.width = w * k;
    canvas.height = h * k;
    this.ctx = canvas.getContext('2d')!;
    this.image = this.ctx.createImageData(w * k, h * k);
    this.rgb = Uint32Array.from(looks, (l) => pack(l.color));
    this.dark = Uint32Array.from(looks, (l) => pack(l.dark));
  }

  paint(owner: Int8Array): void {
    const { k } = this;
    const { w, h, terrain, biome } = this.map;
    const px = new Uint32Array(this.image.data.buffer);
    let at = 0;
    for (let y = 0; y < h * k; y++) {
      const qy = (y + 0.5) / k - 0.5;
      const y0 = Math.floor(qy);
      const fy = qy - y0;
      const ya = Math.max(0, y0) * w;
      const yb = Math.min(h - 1, y0 + 1) * w;
      for (let x = 0; x < w * k; x++) {
        const qx = (x + 0.5) / k - 0.5;
        const x0 = Math.floor(qx);
        const fx = qx - x0;
        const xa = Math.max(0, x0);
        const xb = Math.min(w - 1, x0 + 1);
        const c0 = ya + xa;
        const c1 = ya + xb;
        const c2 = yb + xa;
        const c3 = yb + xb;
        const w0 = (1 - fx) * (1 - fy);
        const w1 = fx * (1 - fy);
        const w2 = (1 - fx) * fy;
        const w3 = fx * fy;
        const near = fx < 0.5 ? (fy < 0.5 ? c0 : c2) : fy < 0.5 ? c1 : c3;
        const kind = biome[near];
        const water = (terrain[c0] === 1 ? w0 : 0) + (terrain[c1] === 1 ? w1 : 0) + (terrain[c2] === 1 ? w2 : 0) + (terrain[c3] === 1 ? w3 : 0);
        if (water > 0.5) {
          px[at++] = WET[Math.max(this.water[c0], this.water[c1], this.water[c2], this.water[c3])];
          continue;
        }
        const rock = (terrain[c0] === 2 ? w0 : 0) + (terrain[c1] === 2 ? w1 : 0) + (terrain[c2] === 2 ? w2 : 0) + (terrain[c3] === 2 ? w3 : 0);
        if (rock > 0.5) {
          px[at++] = ROCK[kind];
          continue;
        }
        let best = -1;
        let bestW = 0;
        for (const o of [owner[c0], owner[c1], owner[c2], owner[c3]]) {
          if (o < 0 || o === best) continue;
          const s = (owner[c0] === o ? w0 : 0) + (owner[c1] === o ? w1 : 0) + (owner[c2] === o ? w2 : 0) + (owner[c3] === o ? w3 : 0);
          if (s > bestW) {
            bestW = s;
            best = o;
          }
        }
        // Junto da água a tinta vai até a margem.
        const land = 1 - water - rock;
        if (best >= 0 && bestW > land * 0.5) px[at++] = bestW < land * 0.78 ? this.dark[best] : this.rgb[best];
        else px[at++] = SOIL[kind];
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  /** Símbolo de um império num ponto do mapa, em células. */
  mark(empire: number, x: number, y: number, size: number): void {
    const c = this.ctx;
    const s = (size * this.k) / 24;
    c.save();
    c.translate(x * this.k - 12 * s, y * this.k - 12 * s);
    c.scale(s, s);
    const p = new Path2D(SYMBOLS[this.looks[empire].symbol]);
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.stroke(p);
    c.fillStyle = '#fff';
    c.fill(p, 'evenodd');
    c.restore();
  }

  /** Um ícone do jogo num ponto do mapa. */
  icon(id: IconId, x: number, y: number, size: number): void {
    const c = this.ctx;
    const s = (size * this.k) / 24;
    c.save();
    c.translate(x * this.k - 12 * s, y * this.k - 12 * s);
    c.scale(s, s);
    paintIcon(c, id);
    c.restore();
  }

  dot(x: number, y: number): void {
    const c = this.ctx;
    c.beginPath();
    c.arc(x * this.k, y * this.k, this.k * 1.25, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.lineWidth = this.k * 0.55;
    c.strokeStyle = INK;
    c.stroke();
  }
}

/** #RRGGBB para a ordem de bytes do ImageData (ABGR em máquina comum). */
function pack(hex: string): number {
  const v = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
}
/** Mar, gelo e lava, na ordem de `water.ts`. */
const WET = ['#1C8AB2', '#5BABD8', '#E8501F'].map(pack);
/** Montanha e chão de cada região, na ordem de `config/biomes.ts`. */
const ROCK = ['#8C7258', '#C06C44', '#A9C4DE', '#5E7358', '#3A2A42'].map(pack);
const SOIL = ['#92C660', '#F0D08A', '#E9F1F8', '#549048', '#5E4D5F'].map(pack);
