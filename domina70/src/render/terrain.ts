import { ANCIENT, DESERT, FIELD, JUNGLE, LAVA, SNOW } from '../config/biomes';
import { EMPIRE_LOOKS } from '../config/empires';
import { MOUNTAIN, WATER, type Match } from '../sim/types';
import { ICE, MAGMA, SEA, waterKinds } from '../sim/water';

/**
 * O chão do mapa grande, pintado uma vez, ponto a ponto. Primeiro se decide o que é cada ponto (mar, chão, serra, terra de alguém),
 * com a costa e as divisas entortadas para nada sair em linha reta; depois cada um pega a textura da sua região, a luz do relevo
 * e a sombra. A luz vem sempre de cima e da esquerda. Só desenho: as regras continuam na grade.
 */

/** O que há em cada ponto. Serra soma 10 e terra tomada soma o número do dono. */
const DRY = 10;
const PEAK = 20;
const OWNED = 40;
const BORDER = 60;
const FRESH = 80;

/** Lado do azulejo de textura e do sorteio liso. Potência de dois, para se repetir sem emenda. */
const T = 256;
const WRAP = T - 1;

type C = CanvasRenderingContext2D;
type RGB = readonly [number, number, number];
const rgb = (hex: string): RGB => {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Sorteio com semente: o mesmo mapa sai sempre igual. */
function dicer(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let grain: Float32Array | null = null;
/** Manchas lisas de 0 a 1, em três tamanhos somados, que se repetem sem emenda. */
function blots(): Float32Array {
  if (grain) return grain;
  const out = new Float32Array(T * T);
  const next = dicer(77);
  let sum = 0;
  for (const [step, weight] of [[32, 1], [16, 0.45], [8, 0.2]] as const) {
    const n = T / step;
    const grid = Float32Array.from({ length: n * n }, next);
    sum += weight;
    for (let y = 0; y < T; y++) {
      const gy = Math.floor(y / step);
      const v = smooth(0, step, y % step);
      const [r0, r1] = [gy * n, ((gy + 1) % n) * n];
      for (let x = 0; x < T; x++) {
        const gx = Math.floor(x / step);
        const u = smooth(0, step, x % step);
        const g1 = (gx + 1) % n;
        const a = grid[r0 + gx] + (grid[r0 + g1] - grid[r0 + gx]) * u;
        const b = grid[r1 + gx] + (grid[r1 + g1] - grid[r1 + gx]) * u;
        out[y * T + x] += (a + (b - a) * v) * weight;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return (grain = out);
}

/** Lê as manchas entre um ponto e outro: sem isto a luz dos morros sairia pontilhada. */
function read(n: Float32Array, x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = x - ix;
  const r0 = (iy & WRAP) * T;
  const r1 = ((iy + 1) & WRAP) * T;
  const [a, b] = [ix & WRAP, (ix + 1) & WRAP];
  const top = n[r0 + a] + (n[r0 + b] - n[r0 + a]) * u;
  return top + (n[r1 + a] + (n[r1 + b] - n[r1 + a]) * u - top) * (y - iy);
}

/** Um azulejo de textura: `n` enfeites espalhados, cada um repetido na borda oposta para não haver emenda. */
function tile(base: string, k: number, seed: number, paint: (put: (n: number, draw: (c: C, pick: () => number) => void) => void) => void): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = T;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = base;
  c.fillRect(0, 0, T, T);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const next = dicer(seed);
  paint((n, draw) => {
    // De cima para baixo: o de baixo cobre o de cima, como telha.
    const at = Array.from({ length: n }, () => [next() * T, next() * T] as const).sort((a, b) => a[1] - b[1]);
    for (const [x, y] of at) {
      const own = Math.floor(next() * 4294967295);
      const near = k * 2.6;
      for (const ox of x < near ? [0, T] : x > T - near ? [0, -T] : [0]) {
        for (const oy of y < near ? [0, T] : y > T - near ? [0, -T] : [0]) {
          c.save();
          c.translate(x + ox, y + oy);
          c.scale(k, k);
          draw(c, dicer(own));
          c.restore();
        }
      }
    }
  });
  const data = c.getImageData(0, 0, T, T).data;
  canvas.width = 0;
  return data;
}

const stroke = (c: C, color: string, w: number, d: (c: C) => void): void => {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  d(c);
  c.stroke();
};
const oval = (c: C, color: string, x: number, y: number, rx: number, ry: number): void => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};
/** Tufo de capim: três riscos escuros e um claro. */
const tuft = (dark: string, light: string) => (c: C, pick: () => number): void => {
  const s = 0.75 + pick() * 0.5;
  c.scale(s, s);
  stroke(c, dark, 0.13, (c) => {
    c.moveTo(-0.3, -0.24);
    c.quadraticCurveTo(-0.12, -0.12, -0.06, 0.12);
    c.moveTo(0, -0.42);
    c.lineTo(0, 0.12);
    c.moveTo(0.3, -0.24);
    c.quadraticCurveTo(0.12, -0.12, 0.06, 0.12);
  });
  if (pick() > 0.4) stroke(c, light, 0.09, (c) => {
    c.moveTo(-0.1, -0.38);
    c.lineTo(-0.07, -0.02);
  });
};
/** Mancha macia de cor, para o chão não ser liso. */
const patch = (color: string, r: number) => (c: C, pick: () => number): void => {
  const s = r * (0.6 + pick() * 0.8);
  oval(c, color, 0, 0, s, s * (0.45 + pick() * 0.2));
  oval(c, color, s * 0.6, s * 0.2, s * 0.6, s * 0.32);
};
const pebble = (dark: string, body: string, light: string) => (c: C, pick: () => number): void => {
  const s = 0.13 + pick() * 0.16;
  oval(c, dark, s * 0.4, s * 0.45, s * 1.15, s * 0.8);
  oval(c, body, 0, 0, s, s * 0.74);
  oval(c, light, -s * 0.25, -s * 0.25, s * 0.5, s * 0.28);
};
/** Copa vista de cima: sombra, miolo e luz na esquerda. */
const clump = (dark: string, body: string, light: string, r: number) => (c: C, pick: () => number): void => {
  const s = r * (0.7 + pick() * 0.6);
  oval(c, dark, s * 0.16, s * 0.24, s, s * 0.86);
  oval(c, body, 0, 0, s * 0.92, s * 0.78);
  oval(c, light, -s * 0.26, -s * 0.26, s * 0.46, s * 0.32);
};

/** A textura de cada região, na ordem de `config/biomes.ts`. */
function soilTile(b: number, k: number): Uint8ClampedArray {
  if (b === FIELD) return tile('#8CC455', k, 11, (put) => {
    put(34, patch('rgba(104,172,66,.5)', 2));
    put(26, patch('rgba(178,220,104,.5)', 1.7));
    put(230, tuft('#5E9C3C', '#C3E67C'));
    put(34, (c, pick) => {
      const color = ['#FFFDF2', '#FFD84A', '#FF9FC4'][Math.floor(pick() * 3)];
      oval(c, 'rgba(58,96,40,.55)', 0.07, 0.1, 0.2, 0.15);
      for (const [x, y] of [[-0.12, 0], [0.12, 0], [0, -0.12], [0, 0.12]]) oval(c, color, x, y, 0.1, 0.1);
      oval(c, '#E8902A', 0, 0, 0.06, 0.06);
    });
  });
  if (b === DESERT) return tile('#EFCB82', k, 12, (put) => {
    put(24, patch('rgba(222,174,98,.5)', 2.2));
    // Dunas: a crista clara, e a sombra dela logo abaixo.
    put(58, (c, pick) => {
      const s = 1.1 + pick() * 1.1;
      c.scale(s, s);
      c.fillStyle = 'rgba(196,140,72,.5)';
      c.beginPath();
      c.moveTo(-1, 0.05);
      c.quadraticCurveTo(-0.3, -0.34, 0.2, -0.06);
      c.quadraticCurveTo(0.6, 0.12, 1, -0.02);
      c.quadraticCurveTo(0.5, 0.36, 0.1, 0.16);
      c.quadraticCurveTo(-0.4, -0.04, -1, 0.05);
      c.fill();
      stroke(c, '#FFE9B4', 0.1, (c) => {
        c.moveTo(-1, 0.02);
        c.quadraticCurveTo(-0.3, -0.38, 0.2, -0.1);
        c.quadraticCurveTo(0.6, 0.08, 1, -0.05);
      });
    });
    put(54, pebble('#B07C44', '#D9A868', '#FFE6B0'));
  });
  if (b === SNOW) return tile('#EAF2FA', k, 13, (put) => {
    put(30, patch('rgba(190,214,238,.55)', 2.1));
    put(24, patch('rgba(255,255,255,.9)', 1.8));
    put(52, (c, pick) => {
      const s = 0.9 + pick() * 1;
      c.scale(s, s);
      c.fillStyle = 'rgba(150,186,222,.55)';
      c.beginPath();
      c.moveTo(-0.9, 0);
      c.quadraticCurveTo(0, -0.3, 0.9, 0);
      c.quadraticCurveTo(0, 0.3, -0.9, 0);
      c.fill();
      stroke(c, '#FFFFFF', 0.12, (c) => {
        c.moveTo(-0.9, -0.04);
        c.quadraticCurveTo(0, -0.36, 0.9, -0.04);
      });
    });
    put(38, pebble('#8FB2D4', '#D4E4F3', '#FFFFFF'));
  });
  if (b === JUNGLE) return tile('#33702F', k, 14, (put) => {
    put(300, clump('#265A2A', '#458A3C', '#6DB450', 0.92));
    put(60, clump('#265A2A', '#569B42', '#8CCB5C', 0.6));
    put(12, (c) => {
      for (const [x, y] of [[-0.14, 0], [0.14, 0], [0, -0.14], [0, 0.14]]) oval(c, '#FF7FA0', x, y, 0.11, 0.11);
      oval(c, '#FFE27A', 0, 0, 0.07, 0.07);
    });
  });
  if (b === LAVA) return tile('#4A3A50', k, 15, (put) => {
    put(30, patch('rgba(232,84,30,.42)', 0.9));
    // Placas de pedra: o vão entre elas é a rachadura.
    put(230, (c, pick) => {
      const s = 0.75 + pick() * 0.75;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + pick() * 0.5;
        const r = s * (0.78 + pick() * 0.3);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.74] as const;
      });
      const shape = (dx: number, dy: number, z: number) => {
        c.beginPath();
        for (const [x, y] of pts) c.lineTo(x * z + dx, y * z + dy);
        c.closePath();
        c.fill();
      };
      c.fillStyle = '#3A2B42';
      shape(0.1, 0.14, 1);
      c.fillStyle = ['#77637A', '#6D596F', '#826C82'][Math.floor(pick() * 3)];
      shape(0, 0, 0.92);
      c.fillStyle = 'rgba(190,164,184,.35)';
      shape(-s * 0.1, -s * 0.1, 0.55);
    });
    put(20, (c, pick) => {
      const a = pick() * 3;
      stroke(c, '#8E2F1E', 0.24, (c) => {
        c.moveTo(-0.6, -0.2 + a * 0.1);
        c.lineTo(-0.1, 0.05);
        c.lineTo(0.3, -0.2);
        c.lineTo(0.7, 0.1);
      });
      stroke(c, '#FF9A3A', 0.11, (c) => {
        c.moveTo(-0.6, -0.2 + a * 0.1);
        c.lineTo(-0.1, 0.05);
        c.lineTo(0.3, -0.2);
        c.lineTo(0.7, 0.1);
      });
    });
  });
  return tile('#A3A84E', k, 16, (put) => {
    put(26, patch('rgba(164,120,72,.75)', 1.6));
    put(90, clump('#6F7830', '#95A144', '#C2C76A', 0.62));
    put(170, tuft('#66702C', '#D3D684'));
    put(26, pebble('#5F5A34', '#A9A07A', '#DDD5AC'));
  });
}
const sandTile = (k: number): Uint8ClampedArray => tile('#F5DDA0', k, 21, (put) => {
  put(30, patch('rgba(232,196,126,.6)', 1));
  put(120, (c, pick) => oval(c, pick() > 0.5 ? '#D9B26C' : '#FFF1C8', 0, 0, 0.09, 0.07));
  put(16, pebble('#C09656', '#FFF4DC', '#FFFFFF'));
});
/** Serra: laje de pedra em volta dos morros, do tom da região. */
const ROCKS: readonly (readonly [string, string, string])[] = [['#5E4C3C', '#8C7258', '#B49A7A'], ['#8A4528', '#BD6A42', '#E4976A'], ['#7C9CC0', '#A9C4DE', '#E2EEF9'], ['#3C4E38', '#5E7358', '#8CA27E'], ['#1F1526', '#3A2A42', '#65506C'], ['#5C3A2A', '#8A5A45', '#B98566']];
const rockTile = (b: number, k: number): Uint8ClampedArray => {
  const [dark, body, light] = ROCKS[b];
  return tile(body, k, 31 + b, (put) => put(170, clump(dark, body, light, 0.62)));
};
/** Água: a rede de luz que balança no raso. No fundo ela quase some. */
const waterTile = (k: number): Uint8ClampedArray => tile('#808080', k, 41, (put) => {
  put(40, patch('rgba(100,100,100,.35)', 2));
  put(84, (c, pick) => {
    const s = 0.8 + pick() * 0.9;
    c.scale(s, s);
    stroke(c, pick() > 0.35 ? 'rgba(255,255,255,.62)' : 'rgba(30,30,30,.35)', 0.1, (c) => {
      c.moveTo(-0.9, 0);
      c.quadraticCurveTo(-0.45, -0.3, 0, 0);
      c.quadraticCurveTo(0.45, 0.28, 0.9, 0);
    });
  });
});
const iceTile = (k: number): Uint8ClampedArray => tile('#8CCBEA', k, 42, (put) => {
  put(40, patch('rgba(206,236,250,.6)', 1.2));
  put(40, (c, pick) => stroke(c, pick() > 0.5 ? '#FFFFFF' : '#5C9FC8', 0.1, (c) => {
    c.moveTo(-0.7, 0.3);
    c.lineTo(0, 0);
    c.lineTo(0.3, -0.5);
    c.moveTo(0, 0);
    c.lineTo(0.6, 0.2);
  }));
});
const lavaTile = (k: number): Uint8ClampedArray => tile('#F0601E', k, 43, (put) => {
  put(60, patch('rgba(255,190,60,.7)', 0.9));
  put(40, patch('rgba(140,34,22,.55)', 0.7));
  put(30, patch('rgba(255,236,140,.8)', 0.4));
});

/** Distância em pontos até o ponto mais próximo com `on` igual a `want`, em duas passadas. */
function spread(on: Uint8Array, want: number, w: number, h: number): Float32Array {
  const d = new Float32Array(on.length);
  for (let i = 0; i < d.length; i++) d[i] = on[i] === want ? 0 : 1e4;
  for (let y = 0; y < h; y++) {
    for (let x = 0, i = y * w; x < w; x++, i++) {
      let v = d[i];
      if (v === 0) continue;
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + 1.41);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.41);
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1, i = y * w + x; x >= 0; x--, i--) {
      let v = d[i];
      if (v === 0) continue;
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.41);
        if (x > 0) v = Math.min(v, d[i + w - 1] + 1.41);
      }
      d[i] = v;
    }
  }
  return d;
}

/** Que região faz sombra na outra onde as duas se encontram: a mata cobre o campo, o campo cobre a areia. */
const HEIGHT: number[] = [];
HEIGHT[FIELD] = 3;
HEIGHT[DESERT] = 1;
HEIGHT[SNOW] = 4;
HEIGHT[JUNGLE] = 5;
HEIGHT[LAVA] = 0;
HEIGHT[ANCIENT] = 2;
/** Parede do barranco por região: em cima, embaixo. */
const BANKS: readonly (readonly [RGB, RGB])[] = ([['#B07A4C', '#744A30'], ['#CF8F52', '#8E5A34'], ['#A9CBE6', '#6C97BE'], ['#8C6440', '#573A28'], ['#4B3752', '#261A2E'], ['#A06C48', '#66402C']] as const).map(([a, b]) => [rgb(a), rgb(b)] as const);
/** Do raso ao fundo. */
const SEAS: readonly (readonly [number, RGB])[] = [[0, rgb('#9BEBDD')], [0.9, rgb('#5FD6D2')], [2.2, rgb('#35B4CC')], [4.4, rgb('#2090B8')], [8, rgb('#17709E')], [14, rgb('#125A88')]];
/** A mesma escada, já misturada, em dezesseis avos de célula. */
const FATHOMS = 224;
const SEA_AT = new Float32Array(FATHOMS * 3);
for (let i = 0, j = 1; i < FATHOMS; i++) {
  const depth = i / 16;
  while (j < SEAS.length - 1 && SEAS[j][0] < depth) j++;
  const e = smooth(SEAS[j - 1][0], SEAS[j][0], depth);
  for (let q = 0; q < 3; q++) SEA_AT[i * 3 + q] = SEAS[j - 1][1][q] + (SEAS[j][1][q] - SEAS[j - 1][1][q]) * e;
}
const INKED: RGB = rgb('#2A1636');

/** O que cada ponto é, ainda com a costa em grade: a curva redonda sai do peso das nove células em volta. */
function sort(m: Match, fresh: Uint8Array, k: number): { what: Uint8Array; bio: Uint8Array } {
  const { w, h, terrain, biome } = m.map;
  const { owner } = m;
  const wets = waterKinds(m.map);
  const what = new Uint8Array(w * k * h * k);
  const bio = new Uint8Array(what.length);
  const soft = Array.from({ length: k }, (_, i) => {
    const u = (i + 0.5) / k;
    return [0.5 * (1 - u) * (1 - u), 0.5 + u * (1 - u), 0.5 * u * u];
  });
  const near = new Int32Array(9);
  const mine = new Float32Array(EMPIRE_LOOKS.length);
  const soil = new Float32Array(6);
  for (let cy = 0; cy < h; cy++) {
    for (let cx = 0; cx < w; cx++) {
      const c0 = cy * w + cx;
      let same = true;
      for (let j = 0; j < 9; j++) {
        const x = Math.min(w - 1, Math.max(0, cx + (j % 3) - 1));
        const y = Math.min(h - 1, Math.max(0, cy + Math.floor(j / 3) - 1));
        const c = (near[j] = y * w + x);
        if (terrain[c] !== terrain[c0] || owner[c] !== owner[c0] || biome[c] !== biome[c0] || fresh[c] !== fresh[c0] || wets[c] !== wets[c0]) same = false;
      }
      const at = cy * k * w * k + cx * k;
      if (same) {
        const c = terrain[c0] === WATER ? wets[c0] : terrain[c0] === MOUNTAIN ? PEAK : owner[c0] < 0 ? DRY : (fresh[c0] ? FRESH : OWNED) + owner[c0];
        for (let y = 0; y < k; y++) {
          what.fill(c, at + y * w * k, at + y * w * k + k);
          bio.fill(biome[c0], at + y * w * k, at + y * w * k + k);
        }
        continue;
      }
      for (let y = 0; y < k; y++) {
        for (let x = 0; x < k; x++) {
          mine.fill(0);
          soil.fill(0);
          let wet = 0;
          let rock = 0;
          let kind = SEA;
          let top = 0;
          let recent = 0;
          for (let j = 0; j < 9; j++) {
            const q = soft[x][j % 3] * soft[y][(j / 3) | 0];
            const c = near[j];
            if (terrain[c] === WATER) {
              wet += q;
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
          let b = 0;
          for (let j = 1; j < soil.length; j++) if (soil[j] > soil[b]) b = j;
          bio[i] = b;
          const land = 1 - wet;
          if (wet > 0.5) {
            what[i] = kind;
            continue;
          }
          if (rock > land * 0.5) {
            what[i] = PEAK;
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
          if (mine[one] <= rival || mine[one] === 0) what[i] = DRY;
          else if (mine[one] - rival < 0.2) what[i] = BORDER + one;
          else what[i] = (recent > land * 0.5 ? FRESH : OWNED) + one;
        }
      }
    }
  }
  return { what, bio };
}

/** Pinta mar, terra, barranco, praia, relevo e território. */
export function paintTerrain(ctx: CanvasRenderingContext2D, m: Match, fresh: Uint8Array, k: number): void {
  const W = m.map.w * k;
  const H = m.map.h * k;
  const N = blots();
  const flat = sort(m, fresh, k);
  // Costa e divisas entortadas: cada ponto olha um pouco para o lado. A divisa de duas regiões entorta mais que a costa.
  const what = new Uint8Array(W * H);
  const bio = new Uint8Array(W * H);
  const [near, fine] = [6 / k, 21 / k];
  for (let y = 0, i = 0; y < H; y++) {
    const [n1, n2, f1, f2] = [((y * near) & WRAP) * T, (((y * near) | 0) + 90 & WRAP) * T, ((y * fine) & WRAP) * T, (((y * fine) | 0) + 140 & WRAP) * T];
    for (let x = 0; x < W; x++, i++) {
      const u = x * near;
      const v = x * fine;
      const bx = N[n1 + (u & WRAP)] - 0.5;
      const by = N[n2 + (u & WRAP)] - 0.5;
      const sx = N[f1 + (v & WRAP)] - 0.5;
      const sy = N[f2 + (v & WRAP)] - 0.5;
      const at = (big: number, small: number) => {
        const px = clamp((x + (bx * big + sx * small) * k) | 0, 0, W - 1);
        const py = clamp((y + (by * big + sy * small) * k) | 0, 0, H - 1);
        return py * W + px;
      };
      const j = at(4.4, 0.9);
      what[i] = flat.what[j];
      const q = at(8.5, 3.4);
      bio[i] = flat.what[q] >= DRY ? flat.bio[q] : flat.bio[j];
    }
  }
  const land = new Uint8Array(W * H);
  for (let i = 0; i < land.length; i++) land[i] = what[i] >= DRY ? 1 : 0;
  const out = spread(land, 1, W, H);
  const inside = spread(land, 0, W, H);

  const soils = new Map<number, Uint8ClampedArray>();
  const rocks = new Map<number, Uint8ClampedArray>();
  const of = (all: Map<number, Uint8ClampedArray>, b: number, make: (b: number, k: number) => Uint8ClampedArray) => {
    let t = all.get(b);
    if (!t) all.set(b, (t = make(b, k)));
    return t;
  };
  const sand = sandTile(k);
  const water = waterTile(k);
  const ice = iceTile(k);
  const lava = lavaTile(k);
  const paint = EMPIRE_LOOKS.map((l) => rgb(l.color));
  const dark = EMPIRE_LOOKS.map((l) => rgb(l.dark));

  const image = ctx.createImageData(W, H);
  const px = image.data;
  const line = Math.max(1, Math.round(k * 0.15));
  const wall = Math.round(k * 0.95);
  const [slope, far] = [Math.round(k * 0.9), 3.1 / k];
  /** Quantos pontos abaixo da última terra desta coluna, e que região era. */
  const drop = new Int32Array(W).fill(1e6);
  const above = new Uint8Array(W);
  let r = 0;
  let g = 0;
  let b = 0;
  const take = (t: Uint8ClampedArray, i: number) => {
    r = t[i];
    g = t[i + 1];
    b = t[i + 2];
  };
  const mix = (c: RGB, a: number) => {
    r += (c[0] - r) * a;
    g += (c[1] - g) * a;
    b += (c[2] - b) * a;
  };
  const WHITE: RGB = [255, 255, 255];

  for (let y = 0, i = 0; y < H; y++) {
    const ty = (y & WRAP) * T;
    const my = ((y * near) & WRAP) * T;
    for (let x = 0; x < W; x++, i++) {
      const t = (ty + (x & WRAP)) * 4;
      const c = what[i];
      const wob = N[my + ((x * near + 60) & WRAP)];
      let light = 1;
      if (land[i]) {
        drop[x] = 0;
        const z = (above[x] = bio[i]);
        const shoreAt = inside[i] / k;
        const beach = z !== SNOW && z !== LAVA && c < OWNED ? 0.35 + wob * 0.95 : 0;
        // Morros largos: a encosta virada para a luz clareia e a outra escurece, em degraus de desenho animado.
        const rise = c >= PEAK && c < OWNED ? 0 : read(N, x * far, y * far) - read(N, (x + slope) * far, (y + slope) * far);
        light = 1 + (smooth(0.012, 0.03, rise) + smooth(0.045, 0.06, rise) * 0.7) * 0.1 - (smooth(0.012, 0.03, -rise) + smooth(0.045, 0.06, -rise) * 0.7) * 0.12;
        if (z === SNOW && light < 1) light = 1 - (1 - light) * 0.55;
        if (c >= PEAK && c < OWNED) take(of(rocks, z, rockTile), t);
        else {
          take(of(soils, z, soilTile), t);
          if (c >= OWNED) {
            // A textura do chão continua por baixo da cor do dono.
            const e = c % 20;
            const lum = (r * 0.3 + g * 0.59 + b * 0.11) / LUM[z];
            const [p, edge] = [c >= FRESH || c < BORDER ? paint[e] : dark[e], c >= BORDER && c < FRESH];
            const force = 1 + clamp((lum - 1) * (edge ? 0.3 : 0.75), -0.22, 0.26);
            r = p[0] * force;
            g = p[1] * force;
            b = p[2] * force;
            if (c >= FRESH && (x + y) % (k * 1.6) < k * 0.6) mix(WHITE, 0.55);
          } else if (shoreAt < beach) {
            take(sand, t);
            if (shoreAt < 0.32) light *= 0.86;
          } else if (shoreAt < beach + 0.22 && beach > 0) light *= 0.84;
          else {
            // A região mais alta projeta uma sombra fina na vizinha e ganha um fio de luz na beira de cima.
            const up = i - W * line * 3 - line * 2;
            if (up >= 0) {
              const o = bio[up];
              if (o !== z && land[up]) light *= HEIGHT[o] > HEIGHT[z] ? 0.72 : 1.12;
            }
          }
        }
        // Terra ao pé da serra fica na sombra dela.
        if (c < PEAK || c >= OWNED) {
          const s = i - W * Math.round(k * 0.5) - Math.round(k * 0.7);
          if (s >= 0 && what[s] === PEAK) light *= 0.74;
        }
        // Beira de cima acesa, beira de baixo apagada.
        if (inside[i] <= line * 2.4) light *= y > line * 3 && !land[i - W * line * 3] ? 1.2 : 1;
        if (inside[i] <= line) {
          [r, g, b] = INKED;
          light = 1;
        }
      } else {
        const d = ++drop[x];
        const s = above[x];
        const at = out[i] / k;
        if (c === MAGMA) take(lava, t);
        else if (c === ICE) take(ice, t);
        else {
          // Do raso ao fundo, com a divisa das faixas ondulada, e a rede de luz mais forte perto da praia.
          const depth = Math.max(0, at + (wob - 0.5) * 2.6 * Math.min(1, at));
          const j = Math.min(FATHOMS - 1, (depth * 16) | 0) * 3;
          r = SEA_AT[j];
          g = SEA_AT[j + 1];
          b = SEA_AT[j + 2];
          light = 1 + ((water[t] - 126) / 128) * (depth < 3 ? 0.34 : 0.2);
          // Espuma: uma linha cheia na margem e duas quebradas mais longe.
          const lap = at + (N[((y * fine) & WRAP) * T + ((x * fine) & WRAP)] - 0.5) * 0.9;
          if (at < 0.34) mix(WHITE, 0.85);
          else if (lap > 0.95 && lap < 1.13) mix(WHITE, wob > 0.42 ? 0.6 : 0.12);
          else if (lap > 2 && lap < 2.13) mix(WHITE, wob > 0.52 ? 0.38 : 0);
        }
        // Barranco: a parede da terra que está logo acima, com camadas de barro.
        const high = c === SEA ? wall : Math.round(wall * 0.6);
        if (d <= high) {
          const q = d / high;
          const [hi, lo] = BANKS[s];
          const seam = N[((d * 40 / k + 30) & WRAP) * T + ((x * fine * 0.8) & WRAP)];
          r = hi[0] + (lo[0] - hi[0]) * q;
          g = hi[1] + (lo[1] - hi[1]) * q;
          b = hi[2] + (lo[2] - hi[2]) * q;
          light = seam > 0.56 ? 1.12 : seam < 0.42 ? 0.86 : 1;
          if (q < 0.3) light *= 0.78;
          if (d <= line || d > high - line) {
            [r, g, b] = INKED;
            light = 1;
          }
        } else {
          // Sombra da terra na água, para baixo e para a direita, sumindo aos poucos.
          const back = i - W * Math.round(k * 1.5) - Math.round(k * 1.1);
          const lee = back >= 0 && x > k * 1.1 ? out[back] / k : 9;
          if (c !== MAGMA) light *= 1 - (c === SEA ? 0.34 : 0.14) * smooth(0.75, 0, lee);
          if (at < line / k && c !== SEA) {
            [r, g, b] = INKED;
            light = 1;
          }
        }
      }
      // Na sombra o vermelho cai mais que o azul: fica fria, e não suja.
      const o = i * 4;
      px[o] = r * (light < 1 ? light - (1 - light) * 0.22 : light);
      px[o + 1] = g * light;
      px[o + 2] = b * (light < 1 ? light + (1 - light) * 0.3 : light);
      px[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}
/** Claridade média de cada chão: a cor do dono clareia e escurece em volta dela. */
const LUM = [172, 204, 240, 112, 104, 156];
