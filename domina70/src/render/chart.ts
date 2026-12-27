import { EMPIRE_LOOKS } from '../config/empires';
import { LAVA, SNOW } from '../config/biomes';
import { MOUNTAIN, WATER, type Match } from '../sim/types';
import { SEA, waterKinds } from '../sim/water';
import { INK, paintIcon, type IconId } from './art/icons';
import { mesa, tree } from './art/nature';
import { house, post, tower } from './art/pieces';
import { coast } from './coast';
import { DEPTH, pack, paintStorm, ROCK, SOIL, WET } from './miniature';

const FOAM = pack('#D6F6EE');
const SAND = pack('#F3DFA6');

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
  ) {
    const { w, h } = m.map;
    canvas.width = w * k;
    canvas.height = h * k;
    this.ctx = canvas.getContext('2d')!;
    this.ground(fresh);
    this.waves();
    paintStorm(this.ctx, m, k);
    this.things();
    this.rose();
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
    this.relief(px);
    this.ctx.putImageData(image, 0, 0);
  }

  /**
   * Segunda demão, ponto a ponto: manchas claras e escuras como as do chão do jogo, luz na beira de cima, contorno e barranco na
   * beira de baixo, com a sombra dele na água.
   */
  private relief(px: Uint32Array): void {
    const { k } = this;
    const { w, h } = this.m.map;
    const wide = w * k;
    const high = h * k;
    const from = px.slice();
    const sea = new Uint8Array(px.length);
    const dry = new Set<number>([...DEPTH, ...WET, FOAM].map((c) => c >>> 0));
    for (let i = 0; i < px.length; i++) sea[i] = dry.has(from[i]) ? 1 : 0;
    const wall = Math.round(k * 0.7);
    const line = Math.max(1, Math.round(k * 0.16));
    for (let y = 0; y < high; y++) {
      for (let x = 0; x < wide; x++) {
        const i = y * wide + x;
        if (!sea[i]) {
          const u = x / k;
          const v = y / k;
          const big = blot(u * 0.17, v * 0.17);
          const fine = blot(u * 0.55 + 40, v * 0.55);
          let light = 1 + (big > 0.52 ? 0.045 : -0.035) + (fine > 0.68 ? 0.05 : fine < 0.3 ? -0.03 : 0);
          // Beira de cima iluminada.
          if (y >= line * 2 && sea[i - wide * line * 2]) light += 0.12;
          px[i] = shade(from[i], light);
          if ((x >= line && sea[i - line]) || (x + line < wide && sea[i + line]) || (y >= line && sea[i - wide * line])) px[i] = COASTLINE;
          continue;
        }
        // Terra logo acima: aqui aparece a parede dela, e depois a sombra.
        let up = 1;
        while (up <= wall * 2 && up <= y && sea[i - up * wide]) up++;
        if (up > wall * 2 || up > y) continue;
        if (up <= line || (up > wall - line && up <= wall)) px[i] = COASTLINE;
        else if (up <= wall) px[i] = up > wall * 0.6 ? BANK_LOW : BANK;
        else px[i] = shade(from[i], 0.84);
      }
    }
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
        stamp(`serra${b}-${v}`, x + 0.5, y + 1, 1.75, (c) => mesa(c, b, v));
        busy.push({ x: x + 0.5, y, r: 0.8 });
      }
    }
    // Uma árvore a cada tantas da partida: o mapa mostra que há mata, sem tampar a cor de quem manda.
    for (const n of m.nodes) {
      if (n.left <= 0 || n.kind !== 'wood' || !clear(n.x, n.y, 1.7)) continue;
      const b = biome[n.cy * w + n.cx];
      const v = dice(n.cx, n.cy) % 2;
      busy.push({ x: n.x, y: n.y, r: 1.7 });
      stamp(`arvore${b}-${v}`, n.x, n.y + 0.5, 1.7, (c) => tree(c, b, v));
    }
    list.sort((a, b) => a.y - b.y);
    for (const t of list) t.put();
  }

  /** Rosa dos ventos no canto do mar mais vazio. */
  private rose(): void {
    const { k, ctx: c, m } = this;
    const { w, h } = m.map;
    const { sea } = coast(m.map);
    const r = 4.6;
    let best = -1;
    let at = [0, 0];
    for (const [x, y] of [[w - r - 2, h - r - 2], [r + 2, h - r - 2], [r + 2, r + 3], [w - r - 2, r + 3]]) {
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

const COASTLINE = pack(INK);
const BANK = pack('#A9764C');
const BANK_LOW = pack('#7E5236');

/** Sorteio fixo por célula. */
const dice = (x: number, y: number): number => (Math.imul(x * 374761 + y * 668265, 1274126) >>> 9) & 1023;
/** Mancha lisa, de 0 a 1. */
function blot(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = dice(ix, iy);
  const b = dice(ix + 1, iy);
  const c = dice(ix, iy + 1);
  const d = dice(ix + 1, iy + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) / 1023;
}
function shade(c: number, k: number): number {
  const up = (v: number) => Math.min(255, v * k);
  return ((255 << 24) | (up((c >> 16) & 255) << 16) | (up((c >> 8) & 255) << 8) | up(c & 255)) >>> 0;
}
/** Dois terços do caminho até o branco. */
function pale(c: number): number {
  const up = (v: number) => (v + 510) / 3;
  return ((255 << 24) | (up((c >> 16) & 255) << 16) | (up((c >> 8) & 255) << 8) | up(c & 255)) >>> 0;
}
