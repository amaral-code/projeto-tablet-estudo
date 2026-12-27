import { EMPIRE_LOOKS } from '../config/empires';
import { LAVA, SNOW } from '../config/biomes';
import { MOUNTAIN, WATER, type Match } from '../sim/types';
import { SEA, waterKinds } from '../sim/water';
import { INK, paintIcon, type IconId } from './art/icons';
import { coast } from './coast';
import { DEPTH, pack, paintStorm, ROCK, SOIL, WET } from './miniature';

const FOAM = pack('#D6F6EE');
const SAND = pack('#F3DFA6');

/**
 * O mapa inteiro em tamanho grande, como um mapa ilustrado: margens redondas, praia, serras com picos e listras
 * na terra tomada há pouco. É pintado uma vez, com a partida parada; o minimapa continua sendo o `Miniature`.
 */
export class Chart {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly m: Match,
    fresh: Uint8Array,
    /** Pontos por célula. */
    private readonly k: number,
  ) {
    const { w, h } = m.map;
    canvas.width = w * k;
    canvas.height = h * k;
    this.ctx = canvas.getContext('2d')!;
    this.ground(fresh);
    paintStorm(this.ctx, m, k);
    this.peaks();
  }

  private ground(fresh: Uint8Array): void {
    const { k, m } = this;
    const { w, h, terrain, biome } = m.map;
    const { owner } = m;
    const wets = waterKinds(m.map);
    const { sea } = coast(m.map);
    const image = this.ctx.createImageData(w * k, h * k);
    const px = new Uint32Array(image.data.buffer);
    const paint = EMPIRE_LOOKS.map((l) => pack(l.color));
    const dark = EMPIRE_LOOKS.map((l) => pack(l.dark));
    // Peso das três células de cada eixo: a curva que deixa a margem redonda em vez de em degraus.
    const soft = Array.from({ length: k }, (_, i) => {
      const u = (i + 0.5) / k;
      return [0.5 * (1 - u) * (1 - u), 0.5 + u * (1 - u), 0.5 * u * u];
    });
    const near = new Int32Array(9);
    const mine = new Float32Array(EMPIRE_LOOKS.length);
    const soil = new Float32Array(SOIL.length);
    const deepOf = (d: number) => DEPTH[d < 1.5 ? 0 : d < 4 ? 1 : 2];
    const stripe = (x: number, y: number, c: number) => ((x + y) % k < k * 0.42 ? pale(c) : c);

    for (let cy = 0; cy < h; cy++) {
      for (let cx = 0; cx < w; cx++) {
        const c0 = cy * w + cx;
        let same = true;
        for (let j = 0; j < 9; j++) {
          const x = Math.min(w - 1, Math.max(0, cx + (j % 3) - 1));
          const y = Math.min(h - 1, Math.max(0, cy + Math.floor(j / 3) - 1));
          const c = (near[j] = y * w + x);
          if (terrain[c] !== terrain[c0] || owner[c] !== owner[c0] || biome[c] !== biome[c0] || fresh[c] !== fresh[c0] || wets[c] !== wets[c0]) same = false;
          else if (terrain[c] === WATER && deepOf(sea[c]) !== deepOf(sea[c0])) same = false;
        }
        const at = cy * k * w * k + cx * k;
        if (same) {
          // Miolo de uma mancha: uma cor só, sem fazer conta por ponto.
          const c = terrain[c0] === WATER ? (wets[c0] === SEA ? deepOf(sea[c0]) : WET[wets[c0]]) : terrain[c0] === MOUNTAIN ? ROCK[biome[c0]] : owner[c0] < 0 ? SOIL[biome[c0]] : paint[owner[c0]];
          for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) px[at + y * w * k + x] = fresh[c0] && terrain[c0] !== MOUNTAIN ? stripe(cx * k + x, cy * k + y, c) : c;
          continue;
        }
        for (let y = 0; y < k; y++) {
          for (let x = 0; x < k; x++) {
            mine.fill(0);
            soil.fill(0);
            let wet = 0;
            let rock = 0;
            let deep = 0;
            let salt = 0;
            let kind = 0;
            let top = 0;
            let recent = 0;
            for (let j = 0; j < 9; j++) {
              const q = soft[x][j % 3] * soft[y][(j / 3) | 0];
              const c = near[j];
              if (terrain[c] === WATER) {
                wet += q;
                deep += q * sea[c];
                if (wets[c] === SEA) salt += q;
                if (q > top) {
                  top = q;
                  kind = wets[c];
                }
                continue;
              }
              if (terrain[c] === MOUNTAIN) rock += q;
              soil[biome[c]] += q;
              if (owner[c] >= 0) mine[owner[c]] += q;
              if (fresh[c]) recent += q;
            }
            const i = at + y * w * k + x;
            const land = 1 - wet;
            if (wet > 0.5) {
              px[i] = kind !== SEA ? WET[kind] : wet < 0.6 ? FOAM : deepOf(deep);
              continue;
            }
            let b = 0;
            for (let j = 1; j < soil.length; j++) if (soil[j] > soil[b]) b = j;
            if (salt > 0.36 && b !== SNOW && b !== LAVA) {
              px[i] = SAND;
              continue;
            }
            if (rock > land * 0.5) {
              px[i] = ROCK[b];
              continue;
            }
            // Dono com mais peso neste ponto, contra o segundo colocado ou contra a terra livre.
            let one = 0;
            let two = -1;
            let sum = mine[0];
            for (let j = 1; j < mine.length; j++) {
              sum += mine[j];
              if (mine[j] > mine[one]) {
                two = one;
                one = j;
              } else if (two < 0 || mine[j] > mine[two]) two = j;
            }
            const free = land - sum - rock;
            const rival = Math.max(free, two < 0 ? 0 : mine[two]);
            if (mine[one] <= rival || mine[one] === 0) px[i] = SOIL[b];
            else if (mine[one] - rival < 0.2) px[i] = dark[one];
            else px[i] = recent > land * 0.5 ? stripe(cx * k + x, cy * k + y, paint[one]) : paint[one];
          }
        }
      }
    }
    this.ctx.putImageData(image, 0, 0);
  }

  /**
   * Picos nas serras. Primeiro o contorno de todos, depois o miolo: as linhas de dentro somem e vizinhas viram uma serra só, e
   * não uma fila de marcadores iguais. O meio da serra é mais alto que as pontas.
   */
  private peaks(): void {
    const { k, m, ctx: c } = this;
    const { w, h, terrain, biome } = m.map;
    const rock = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && terrain[y * w + x] === MOUNTAIN;
    const tops: { x: number; y: number; s: number; biome: number }[] = [];
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x++) {
        if (!rock(x, y) || (x + (y % 4 < 2 ? 0 : 2)) % 3 !== 0) continue;
        let mass = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (rock(x + i, y + j)) mass++;
        tops.push({ x: (x + 0.5) * k, y: (y + 1) * k, s: (0.8 + mass * 0.07 + ((x * 7 + y * 13) % 5) * 0.1) * k, biome: biome[y * w + x] });
      }
    }
    const tip = (t: { x: number; y: number; s: number }, from: number, to: number) => {
      c.beginPath();
      c.moveTo(t.x + from * t.s, t.y);
      c.lineTo(t.x, t.y - t.s * 1.15);
      c.lineTo(t.x + to * t.s, t.y);
      c.closePath();
    };
    c.lineJoin = 'round';
    c.lineWidth = k * 0.62;
    c.strokeStyle = INK;
    for (const t of tops) {
      tip(t, -0.78, 0.78);
      c.stroke();
    }
    for (const t of tops) {
      tip(t, -0.78, 0.78);
      c.fillStyle = PEAK[t.biome][0];
      c.fill();
      tip(t, -0.12, 0.78);
      c.fillStyle = PEAK[t.biome][1];
      c.fill();
    }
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

/** Lado claro e lado escuro do pico em cada região, na ordem de `config/biomes.ts`. */
const PEAK: [string, string][] = [
  ['#B89A7C', '#8C7258'],
  ['#E08B5E', '#B4623C'],
  ['#EEF5FC', '#A9C4DE'],
  ['#86A078', '#5E7358'],
  ['#5D4B66', '#3A2A42'],
  ['#B97F68', '#8A5A45'],
];
/** Dois terços do caminho até o branco. */
function pale(c: number): number {
  const up = (v: number) => (v + 510) / 3;
  return ((255 << 24) | (up((c >> 16) & 255) << 16) | (up((c >> 8) & 255) << 8) | up(c & 255)) >>> 0;
}
