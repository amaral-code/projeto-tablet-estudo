import type { EmpireLook } from '../config/empires';
import { DISASTER_COLOR } from '../config/disasters';
import { frontOf, inside, levelOf } from '../sim/disasters';
import type { GameMap, Match } from '../sim/types';
import { paintIcon, SYMBOLS, INK, type IconId } from './art/icons';
import { SEA, waterKinds } from '../sim/water';
import { coast } from './coast';

/** Pinta o mapa inteiro pequeno, com a mesma borda lisa do jogo. Serve ao minimapa e ao replay final. */
export class Miniature {
  private readonly image: ImageData;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly rgb: Uint32Array;
  private readonly dark: Uint32Array;
  private readonly water: Uint8Array;
  private readonly px: Uint32Array;
  private readonly soil: Uint32Array;
  /** 1 onde nenhum dono pinta: água e montanha. */
  private readonly still: Uint8Array;
  private readonly land: Float32Array;
  /** O dono que cada célula tinha na última pintura, e quais linhas do mapa mudaram desde lá. */
  private readonly seen: Int8Array;
  private readonly stale: Uint8Array;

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
    this.px = new Uint32Array(this.image.data.buffer);
    this.soil = new Uint32Array(this.px.length);
    this.still = new Uint8Array(this.px.length);
    this.land = new Float32Array(this.px.length);
    this.seen = new Int8Array(w * h).fill(127);
    this.stale = new Uint8Array(h);
    this.lay();
  }

  /** O que nunca muda, feito uma vez: água, montanha e a cor do chão de cada ponto. */
  private lay(): void {
    const { k, still, soil } = this;
    const { w, h, terrain, biome } = this.map;
    const { sea } = coast(this.map);
    let at = 0;
    for (let y = 0; y < h * k; y++) {
      const qy = (y + 0.5) / k - 0.5;
      const y0 = Math.floor(qy);
      const fy = qy - y0;
      const ya = Math.max(0, y0) * w;
      const yb = Math.min(h - 1, y0 + 1) * w;
      for (let x = 0; x < w * k; x++, at++) {
        const qx = (x + 0.5) / k - 0.5;
        const x0 = Math.floor(qx);
        const fx = qx - x0;
        const xa = Math.max(0, x0);
        const xb = Math.min(w - 1, x0 + 1);
        const c0 = ya + xa;
        const c1 = ya + xb;
        const c2 = yb + xa;
        const c3 = yb + xb;
        const part = (kind: number) =>
          (terrain[c0] === kind ? (1 - fx) * (1 - fy) : 0) + (terrain[c1] === kind ? fx * (1 - fy) : 0) + (terrain[c2] === kind ? (1 - fx) * fy : 0) + (terrain[c3] === kind ? fx * fy : 0);
        const kind = biome[fx < 0.5 ? (fy < 0.5 ? c0 : c2) : fy < 0.5 ? c1 : c3];
        const water = part(1);
        const rock = part(2);
        still[at] = water > 0.5 || rock > 0.5 ? 1 : 0;
        const wet = Math.max(this.water[c0], this.water[c1], this.water[c2], this.water[c3]);
        // O mar clareia perto da praia, em três faixas, como no jogo.
        const deep = sea[c0] * (1 - fx) * (1 - fy) + sea[c1] * fx * (1 - fy) + sea[c2] * (1 - fx) * fy + sea[c3] * fx * fy;
        soil[at] = water > 0.5 ? (wet === SEA ? DEPTH[deep < 1.5 ? 0 : deep < 4 ? 1 : 2] : WET[wet]) : rock > 0.5 ? ROCK[kind] : SOIL[kind];
        // Junto da água a tinta vai até a margem.
        this.land[at] = 1 - water - rock;
      }
    }
  }

  /** Só refaz as linhas em que a terra mudou de dono: quase sempre, nenhuma. */
  paint(owner: Int8Array): void {
    const { k, px, still, soil, land, seen, stale } = this;
    const { w, h } = this.map;
    for (let y = 0, c = 0; y < h; y++) {
      let changed = 0;
      for (let x = 0; x < w; x++, c++) {
        if (seen[c] === owner[c]) continue;
        seen[c] = owner[c]!;
        changed = 1;
      }
      stale[y] = changed;
    }
    for (let y = 0; y < h * k; y++) {
      const qy = (y + 0.5) / k - 0.5;
      const y0 = Math.floor(qy);
      const ra = Math.max(0, y0);
      const rb = Math.min(h - 1, y0 + 1);
      if (!stale[ra] && !stale[rb]) continue;
      let at = y * w * k;
      const fy = qy - y0;
      const ya = ra * w;
      const yb = rb * w;
      for (let x = 0; x < w * k; x++, at++) {
        if (still[at]) {
          px[at] = soil[at];
          continue;
        }
        const qx = (x + 0.5) / k - 0.5;
        const x0 = Math.floor(qx);
        const xa = Math.max(0, x0);
        const xb = Math.min(w - 1, x0 + 1);
        const o0 = owner[ya + xa];
        const o1 = owner[ya + xb];
        const o2 = owner[yb + xa];
        const o3 = owner[yb + xb];
        if (o0 === o1 && o0 === o2 && o0 === o3) {
          px[at] = o0 < 0 ? soil[at] : land[at] < 1 / 0.78 ? this.rgb[o0] : this.dark[o0];
          continue;
        }
        const fx = qx - x0;
        const w0 = (1 - fx) * (1 - fy);
        const w1 = fx * (1 - fy);
        const w2 = (1 - fx) * fy;
        const w3 = fx * fy;
        // Quanto cada dono pesa neste ponto; o que se repete já foi contado no primeiro.
        const s0 = o0 < 0 ? 0 : w0 + (o1 === o0 ? w1 : 0) + (o2 === o0 ? w2 : 0) + (o3 === o0 ? w3 : 0);
        const s1 = o1 < 0 ? 0 : w1 + (o0 === o1 ? w0 : 0) + (o2 === o1 ? w2 : 0) + (o3 === o1 ? w3 : 0);
        const s2 = o2 < 0 ? 0 : w2 + (o0 === o2 ? w0 : 0) + (o1 === o2 ? w1 : 0) + (o3 === o2 ? w3 : 0);
        const s3 = o3 < 0 ? 0 : w3 + (o0 === o3 ? w0 : 0) + (o1 === o3 ? w1 : 0) + (o2 === o3 ? w2 : 0);
        const top = Math.max(s0, s1, s2, s3);
        const best = s0 === top ? o0 : s1 === top ? o1 : s2 === top ? o2 : o3;
        if (top > land[at] * 0.5) px[at] = top < land[at] * 0.78 ? this.dark[best] : this.rgb[best];
        else px[at] = soil[at];
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  /** Região do desastre: listras no aviso, água ou neve onde já chegou, e o ícone no meio. */
  storm(m: Match, size: number): void {
    paintStorm(this.ctx, m, this.k);
    const d = m.disaster;
    if (d) this.icon(`d-${d.kind}`, Math.min(m.map.w - size / 2, Math.max(size / 2, d.x)), Math.min(m.map.h - size / 2, Math.max(size / 2, d.y)), size);
  }

  /** Pontinho de cristal, para o mapa pequeno. */
  gem(x: number, y: number, fill: string, r = 1.7): void {
    const c = this.ctx;
    const s = r * this.k;
    c.beginPath();
    c.moveTo(x * this.k, y * this.k - s * 1.25);
    c.lineTo(x * this.k + s, y * this.k);
    c.lineTo(x * this.k, y * this.k + s * 1.25);
    c.lineTo(x * this.k - s, y * this.k);
    c.closePath();
    c.lineWidth = this.k * 0.9;
    c.strokeStyle = '#fff';
    c.stroke();
    c.fillStyle = fill;
    c.fill();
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

/** Serve aos dois mapas. Pinta por trechos de linha: poucos retângulos por vez. */
export function paintStorm(c: CanvasRenderingContext2D, m: Match, k: number): void {
  const d = m.disaster;
  if (!d) return;
  const { w, h } = m.map;
  const f = d.kind === 'tsunami' || d.kind === 'nevasca' ? frontOf(m, d) : null;
  const level = f && m.tick >= d.from ? levelOf(m, d) : 0;
  // 0 fora, 1 só avisado, 2 já tomado.
  const look = (x: number, y: number) => {
    if (f) return f[y * w + x] >= 1 ? 0 : f[y * w + x] < level ? 2 : m.tick < d.from + 300 ? 1 : 0;
    return inside(m, d, x + 0.5, y + 0.5) ? 1 : 0;
  };
  c.save();
  for (let y = 0; y < h; y++) {
    let from = 0;
    let was = look(0, y);
    for (let x = 1; x <= w; x++) {
      const now = x < w ? look(x, y) : -1;
      if (now === was) continue;
      if (was > 0) {
        c.globalAlpha = was === 2 ? 0.82 : y % 4 < 2 ? 0.8 : 0.45;
        c.fillStyle = was === 2 && d.kind === 'tsunami' ? '#2A9DBE' : DISASTER_COLOR[d.kind];
        c.fillRect(from * k, y * k, (x - from) * k, k);
      }
      from = x;
      was = now;
    }
  }
  c.restore();
}

/** #RRGGBB para a ordem de bytes do ImageData (ABGR em máquina comum). */
export function pack(hex: string): number {
  const v = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
}
/** Mar, gelo e lava, na ordem de `water.ts`. */
export const WET = ['#1C8AB2', '#5BABD8', '#E8501F'].map(pack);
/** Raso, meio e fundo. */
export const DEPTH = ['#4FC6C9', '#2A9DBE', '#1B7BA8'].map(pack);
/** Montanha e chão de cada região, na ordem de `config/biomes.ts`. */
export const ROCK = ['#8C7258', '#C06C44', '#A9C4DE', '#5E7358', '#3A2A42', '#8A5A45'].map(pack);
export const SOIL = ['#92C660', '#F0D08A', '#E9F1F8', '#549048', '#5E4D5F', '#A9AE57'].map(pack);
