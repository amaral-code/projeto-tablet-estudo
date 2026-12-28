import Phaser from 'phaser';
import type { EmpireLook } from '../config/empires';
import { DISASTER_COLOR } from '../config/disasters';
import { depthIn, frontOf, levelOf } from '../sim/disasters';
import { LAND, NEUTRAL, WATER, type Disaster, type Match } from '../sim/types';
import { buildSymbolStrip } from './art/atlas';
import { waterKinds } from '../sim/water';
import { coast, FAR } from './coast';

/** Unidades do mundo do Phaser por célula. */
export const CELL = 64;
/** Água em volta do mapa, para a câmera nunca mostrar o vazio, nem deitada e afastada na onda final. */
const MARGIN = 110;
/** Segundos que a tinta leva para nascer numa célula, e células por segundo da frente de onda. */
const GROW_SEC = 0.26;
const WAVE_SPEED = 9;

/**
 * O mapa inteiro num só retângulo. Uma textura guarda, por célula, o dono visível e quanto a tinta
 * já cresceu; o shader mistura as quatro células vizinhas e dá uma borda lisa em qualquer zoom.
 * Só as células que mudam são reescritas.
 */
export class Ground {
  private readonly data: Uint8Array;
  private readonly shader: Phaser.GameObjects.Shader;
  private readonly texture: Phaser.Textures.Texture;
  private readonly w: number;
  private readonly h: number;
  /** Dono pintado de verdade em cada célula de terra (a regra pode estar à frente da onda). */
  private readonly shown: Int8Array;
  private readonly waves = new Map<number, { owner: number; at: number; phase: 0 | 1 }>();
  private dirty = false;
  private time = 0;
  /** De 0 a 1: na onda final a tinta fica forte, para a cor ganhar do chão mesmo vista de longe. */
  flood = 0;
  /** Quanto capricho o chão tem: 0 só as cores, 1 com o desenho de cada região, 2 com manchas finas e água viva. */
  detail = 2;
  private readonly keys: string[];
  /** Desastre da vez: por célula, quando a frente chega e se está na região. Só sobe para a placa quando muda. */
  private readonly front: Uint8Array;
  private readonly frontTexture: Phaser.Textures.Texture;
  private storm: Disaster | null = null;
  /** Tipo, quanto já tomou, força do aviso e quantas células a frente anda. O shader só faz a conta com o tipo acima de 0. */
  private readonly stormAt: [number, number, number, number] = [0, 0, 0, 1];
  private stormColor: [number, number, number] = [1, 1, 1];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly m: Match,
    looks: readonly EmpireLook[],
    id: number,
  ) {
    const { w, h } = m.map;
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
    this.shown = m.owner.slice();
    const kinds = waterKinds(m.map);
    for (let i = 0; i < w * h; i++) {
      // 0 terra, 1 montanha, 2 água, 3 gelo, 4 lava; o resto da conta é a região.
      const t = m.map.terrain[i];
      const cover = t === LAND ? 0 : t === WATER ? 2 + kinds[i] : 1;
      this.data[i * 4 + 2] = (cover * 6 + m.map.biome[i]) * 8 + (this.byFrontier(i) ? 3 : 0);
      this.data[i * 4 + 3] = 255;
    }
    for (let i = 0; i < w * h; i++) this.paint(i, 255);

    const map = `mapa-${id}`;
    const pal = `paleta-${id}`;
    const sym = `simbolos-${id}`;
    const spots = `manchas-${id}`;
    const shores = `margens-${id}`;
    const front = `frente-${id}`;
    this.keys = [map, pal, sym, spots, shores, front];
    this.texture = scene.textures.addUint8Array(map, this.data, w, h)!;
    scene.textures.addUint8Array(pal, palette(looks), 32, 4);
    canvasTexture(scene, sym, buildSymbolStrip(looks));
    const dots = scene.textures.addUint8Array(spots, speckle(), SPECKLE, SPECKLE)!;
    dots.setFilter(Phaser.Textures.FilterMode.LINEAR);
    dots.setWrap(Phaser.Textures.WrapMode.REPEAT);

    const edge = scene.textures.addUint8Array(shores, margins(m), w, h)!;
    edge.setFilter(Phaser.Textures.FilterMode.LINEAR);

    this.front = new Uint8Array(w * h * 4).fill(255);
    this.frontTexture = scene.textures.addUint8Array(front, this.front, w, h)!;
    this.frontTexture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    const fw = w + MARGIN * 2;
    const fh = h + MARGIN * 2;
    this.shader = scene.add
      .shader(
        {
          name: 'Territorio',
          fragmentSource: FRAGMENT,
          initialUniforms: { uMap: 0, uPalette: 1, uSymbols: 2, uSpots: 3, uCoast: 4, uFront: 5, uSize: [w, h], uFull: [fw, fh], uMargin: MARGIN },
          setupUniforms: (set: (name: string, value: unknown) => void) => {
            set('uTime', this.time);
            set('uPixel', 1 / (scene.cameras.main.zoom * CELL));
            set('uFlood', this.flood);
            set('uDetail', this.detail);
            set('uStorm', this.stormAt);
            set('uStormColor', this.stormColor);
          },
        },
        (w * CELL) / 2,
        (h * CELL) / 2,
        fw * CELL,
        fh * CELL,
        [map, pal, sym, spots, shores, front],
      )
      .setDepth(-1000);
  }

  /** Perto da divisa de duas regiões o desenho é ondulado e custa mais; longe dela o shader pula essa conta. */
  private byFrontier(i: number): boolean {
    const { biome } = this.m.map;
    const x = i % this.w;
    const y = Math.floor(i / this.w);
    for (let ny = Math.max(0, y - 2); ny <= Math.min(this.h - 1, y + 2); ny++) {
      for (let nx = Math.max(0, x - 2); nx <= Math.min(this.w - 1, x + 2); nx++) if (biome[ny * this.w + nx] !== biome[i]) return true;
    }
    return false;
  }

  /** A tinta sai do ponto (x, y) e alcança cada célula na sua vez. */
  spread(cells: readonly number[], owner: number, x: number, y: number, now = false): void {
    for (const c of cells) {
      const cx = (c % this.w) + 0.5;
      const cy = Math.floor(c / this.w) + 0.5;
      const d = Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y));
      this.waves.set(c, { owner, at: this.time + (now ? 0 : d / WAVE_SPEED), phase: 0 });
    }
  }

  update(dt: number, ahead = 0): void {
    this.time += dt;
    this.weather(dt, ahead);
    this.waves.forEach((wave, c) => {
      if (this.time < wave.at) return;
      const k = (this.time - wave.at) / GROW_SEC;
      const from = this.shown[c];
      // Primeiro a cor antiga encolhe, depois a nova cresce.
      const shrink = from === NEUTRAL ? 0 : 0.5;
      if (wave.phase === 0 && k >= shrink) {
        this.shown[c] = wave.owner;
        wave.phase = 1;
        this.repaintAround(c);
      }
      const s = wave.phase === 0 ? 1 - k / shrink : Math.min(1, (k - shrink) / (1 - shrink));
      this.data[c * 4 + 1] = Math.max(0, Math.round(s * 255));
      this.dirty = true;
      if (k >= 1) {
        this.waves.delete(c);
        this.repaintAround(c);
      }
    });
    if (!this.dirty) return;
    this.dirty = false;
    // Só a textura pequena do mapa sobe para a placa: poucos kilobytes, e só quando algo mudou.
    this.send(this.texture, this.data);
  }
  private send(texture: Phaser.Textures.Texture, data: Uint8Array): void {
    const gl = texture.source[0].glTexture!;
    gl.update(data as unknown as HTMLImageElement, this.w, this.h, gl.flipY, gl.wrapS, gl.wrapT, gl.minFilter, gl.magFilter, gl.format);
  }

  /** Região avisada, água, neve: o desenho de cada quadro sai de quatro números. */
  private weather(dt: number, ahead: number): void {
    const { m, stormAt } = this;
    const d = m.disaster;
    if (d && d !== this.storm) {
      this.storm = d;
      const f = d.kind === 'tsunami' || d.kind === 'nevasca' ? frontOf(m, d) : null;
      for (let i = 0; i < this.w * this.h; i++) {
        this.front[i * 4] = f && f[i] < 1 ? Math.round(f[i] * 200) : 255;
        // Meio tom bem na beira: é o que deixa o contorno redondo.
        const deep = f ? (f[i] < 1 ? 1 : 0) : 0.5 + depthIn(m, d, (i % this.w) + 0.5, Math.floor(i / this.w) + 0.5);
        this.front[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, deep)) * 255);
      }
      this.send(this.frontTexture, this.front);
      const v = parseInt(DISASTER_COLOR[d.kind].slice(1), 16);
      this.stormColor = [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
      stormAt[0] = d.kind === 'tsunami' ? 1 : d.kind === 'nevasca' ? 2 : 3;
      stormAt[2] = 0;
      stormAt[3] = d.kind === 'tsunami' ? (d.side < 2 ? d.box[3] - d.box[1] : d.box[2] - d.box[0]) : d.radius;
    }
    if (stormAt[0] === 0) return;
    const wet = d !== null && (d.kind === 'tsunami' || d.kind === 'nevasca');
    stormAt[1] = wet ? levelOf(m, d, ahead) : 0;
    // O aviso aparece aos poucos e some quando a água já tomou tudo; nos meteoros fica até o último cair.
    const warn = d !== null && (m.tick < d.from || d.kind === 'meteoros' || d.kind === 'manada' || (d.kind === 'tsunami' && stormAt[1] < 1 && m.tick < d.from + 300));
    stormAt[2] = Math.max(0, Math.min(1, stormAt[2] + (warn ? dt : -dt) * 1.6));
    if (!d && stormAt[2] === 0) {
      stormAt[0] = 0;
      this.storm = null;
    }
  }

  destroy(): void {
    this.shader.destroy();
    for (const k of this.keys) this.scene.textures.remove(k);
  }

  private repaintAround(c: number): void {
    const x = c % this.w;
    const y = Math.floor(c / this.w);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
        const i = ny * this.w + nx;
        if (this.m.map.terrain[i] !== LAND || i === c) this.paint(i, null);
      }
    }
    this.dirty = true;
  }

  /** Água e montanha pegam a cor do vizinho mais presente: a tinta encosta na margem sem fresta. */
  private paint(i: number, strength: number | null): void {
    let owner = this.shown[i];
    if (this.m.map.terrain[i] !== LAND) {
      const x = i % this.w;
      const y = Math.floor(i / this.w);
      VOTES.fill(0);
      let best = 0;
      owner = NEUTRAL;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
          const n = ny * this.w + nx;
          if (this.m.map.terrain[n] !== LAND) continue;
          const v = ++VOTES[this.shown[n] + 1];
          if (v > best) {
            best = v;
            owner = this.shown[n];
          }
        }
      }
      strength = 255;
    }
    this.data[i * 4] = owner + 1;
    if (strength !== null) this.data[i * 4 + 1] = strength;
  }
}

/** Contagem de vizinhos, reaproveitada: uma por dono, com o "ninguém" na frente. */
const VOTES = new Uint8Array(32);

/** Leva um desenho para a placa. O caminho comum do Phaser, `addCanvas`, guardaria uma segunda cópia dele na memória. */
export function canvasTexture(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  scene.textures.create(key, canvas as unknown as HTMLImageElement, canvas.width, canvas.height)!.add('__BASE', 0, 0, 0, canvas.width, canvas.height);
}

/** Troca só um canto da imagem que já está na placa de vídeo, em vez de mandar a folha inteira de novo. */
export function patchTexture(scene: Phaser.Scene, key: string, part: HTMLCanvasElement, x: number, y: number): void {
  const source = scene.textures.get(key).source[0];
  const tex = source.glTexture as unknown as { flipY: boolean; pma: boolean; height: number; format: number } | null;
  const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  if (!tex || !renderer.gl) return;
  const { gl } = renderer;
  renderer.glTextureUnits.bind(tex as never, 0);
  renderer.glWrapper.updateTexturing({ texturing: { flipY: tex.flipY, premultiplyAlpha: tex.pma } } as never);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, tex.flipY ? tex.height - y - part.height : y, tex.format, gl.UNSIGNED_BYTE, part);
}

/** Lado da textura de sorteios. Potência de dois, para poder se repetir. */
const SPECKLE = 256;
/** Sorteios prontos, dois por ponto. O shader lê daqui em vez de fazer a conta: é a parte mais pesada do chão em celular simples. */
function speckle(): Uint8Array {
  const out = new Uint8Array(SPECKLE * SPECKLE * 4).fill(255);
  let s = 20261;
  for (let i = 0; i < out.length; i += 4) {
    for (let k = 0; k < 2; k++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      out[i + k] = s >>> 24;
    }
  }
  return out;
}

/** Por célula: se é água, a distância até a terra e a distância até a água. Lida com filtro liso, dá a curva da costa numa leitura só. */
function margins(m: Match): Uint8Array {
  const { w, h, terrain } = m.map;
  const { sea, inland } = coast(m.map);
  const out = new Uint8Array(w * h * 4).fill(255);
  for (let i = 0; i < w * h; i++) {
    out[i * 4] = terrain[i] === WATER ? 255 : 0;
    out[i * 4 + 1] = Math.round((sea[i] / FAR) * 255);
    out[i * 4 + 2] = Math.round((inland[i] / FAR) * 255);
  }
  return out;
}

function palette(looks: readonly EmpireLook[]): Uint8Array {
  const out = new Uint8Array(32 * 4 * 4).fill(255);
  const put = (row: number, col: number, hex: string) => {
    const v = parseInt(hex.slice(1), 16);
    out.set([v >> 16, (v >> 8) & 255, v & 255, 255], (row * 32 + col) * 4);
  };
  looks.forEach((l, i) => {
    put(0, i, l.color);
    put(1, i, l.dark);
    put(2, i, l.light);
  });
  return out;
}

const FRAGMENT = `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform sampler2D uMap;
uniform sampler2D uPalette;
uniform sampler2D uSymbols;
uniform sampler2D uSpots;
uniform sampler2D uCoast;
uniform sampler2D uFront;
uniform vec4 uStorm;
uniform vec3 uStormColor;
uniform vec2 uSize;
uniform vec2 uFull;
uniform float uMargin;
uniform float uTime;
uniform float uPixel;
uniform float uFlood;
uniform float uDetail;
varying vec2 outTexCoord;

// 1 perto da divisa de duas regiões.
float frontier(float b) { return step(0.15, b * 31.875 - floor(b * 31.875 + 0.5)); }
// Fora do mapa é sempre água, com o clima da beirada mais próxima.
vec4 cell(vec2 c) {
  vec2 k = clamp(c, vec2(0.0), uSize - 1.0);
  vec4 t = texture2D(uMap, vec2((k.x + 0.5) / uSize.x, 1.0 - (k.y + 0.5) / uSize.y));
  if (k == c) return t;
  float code = floor(t.b * 31.875 + 0.5);
  return vec4(0.0, 1.0, (12.0 + mod(code, 6.0) + frontier(t.b) * 0.375) / 31.875, 1.0);
}
vec3 pal(float owner, float row) {
  return texture2D(uPalette, vec2((owner - 0.5) / 32.0, 1.0 - (row + 0.5) / 4.0)).rgb;
}
float same(float a, float b) { return step(abs(a - b), 0.5); }
// Dois sorteios lisos por ponto, lidos de uma textura que se repete.
vec2 noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(uSpots, (i + f + 0.5) / 256.0).rg;
}
float noise(vec2 p) { return noise2(p).r; }
// Margem: x se é água, y distância até a terra, z distância até a água, em células.
vec3 shore(vec2 p) { return texture2D(uCoast, vec2(p.x / uSize.x, 1.0 - p.y / uSize.y)).rgb * vec3(1.0, 8.0, 8.0); }

// Enfeite miúdo: um por quadrado, fora do centro, em metade deles. Devolve onde o ponto está em volta dele e dois sorteios.
vec4 speck(vec2 p) {
  vec2 g = floor(p * 0.72);
  vec2 pick = noise2(g * 3.0 + 17.0);
  return vec4((p * 0.72 - g - 0.5 - (pick - 0.5) * 0.5) / 0.72, pick);
}
// Tufo de três folhas, e uma flor de vez em quando.
vec3 grass(vec3 c, vec2 p, vec3 dark, vec3 light) {
  if (uDetail < 1.5) return c;
  vec4 s = speck(p);
  if (s.z < 0.40) return c;
  if (s.z > 0.93) {
    // Quatro pétalas em cruz, com a sombra embaixo.
    vec2 q = abs(s.xy);
    float petal = min(length(q - vec2(0.075, 0.0)), length(q - vec2(0.0, 0.075))) - 0.055;
    c = mix(c, dark, smoothstep(0.02, 0.0, length((s.xy - vec2(0.0, 0.06)) * vec2(1.0, 1.4)) - 0.13) * 0.55);
    c = mix(c, s.w > 0.5 ? vec3(1.0, 0.975, 0.930) : vec3(0.985, 0.690, 0.810), smoothstep(0.015, 0.0, petal));
    float d = length(s.xy);
    return mix(c, vec3(1.0, 0.760, 0.150), smoothstep(0.015, 0.0, d - 0.045));
  }
  float t = clamp((0.13 - s.y) / 0.34, 0.0, 1.0);
  float thick = 0.042 * (1.0 - t);
  float bend = 0.17 * t * (0.6 + 0.4 * t);
  float blade = min(abs(s.x), min(abs(s.x - bend) + 0.004, abs(s.x + bend) + 0.004)) - thick;
  float on = step(-0.21, s.y) * step(s.y, 0.13);
  c = mix(c, s.w > 0.62 ? light : dark, smoothstep(0.018, 0.0, blade) * on * 0.85);
  return c;
}
// Pedrinha chata com a luz em cima.
vec3 pebble(vec3 c, vec2 p, vec3 dark, vec3 light) {
  if (uDetail < 1.5) return c;
  vec4 s = speck(p);
  if (s.z < 0.62) return c;
  float size = 0.07 + s.w * 0.07;
  c = mix(c, dark, smoothstep(0.02, 0.0, length(s.xy * vec2(1.0, 1.45)) - size) * 0.85);
  return mix(c, light, smoothstep(0.02, 0.0, length((s.xy + vec2(0.012, 0.028)) * vec2(1.0, 1.6)) - size * 0.72) * 0.9);
}

// Mancha com beirada: o capim (ou a areia, ou a neve) de cima avança em pontas sobre o de baixo e faz uma sombra fina.
// x é a mancha, y é a sombra, z é o fio de luz na beira.
vec3 patches(vec2 p, float seed, float teeth) {
  float tri = abs(fract(p.x * 2.3 + 0.35 * sin(p.y * 3.1)) * 2.0 - 1.0);
  vec2 q = p - vec2(0.0, tri * teeth);
  float n = noise(q * 0.42 + seed);
  float up = noise((q - vec2(0.0, 0.20)) * 0.42 + seed);
  float down = noise((q + vec2(0.0, 0.13)) * 0.42 + seed);
  float s = smoothstep(0.492, 0.508, n);
  return vec3(s, s * smoothstep(0.508, 0.492, up), (1.0 - s) * smoothstep(0.492, 0.508, down));
}
// Risquinhos bem claros, só para o chão não ser uma chapa.
float ticks(vec2 p) {
  vec2 g = floor(p * vec2(2.6, 3.4));
  vec2 pick = noise2(g * 5.0 + 41.0);
  vec2 q = p * vec2(2.6, 3.4) - g - 0.5 - (pick - 0.5) * 0.5;
  return step(0.60, pick.x) * smoothstep(0.10, 0.05, abs(q.y + q.x * q.x * 1.6 - 0.05)) * smoothstep(0.30, 0.24, abs(q.x));
}

// O chão de cada região: duas cores em manchas e um desenho próprio.
vec3 soil(float b, vec2 p) {
  float spots = smoothstep(0.46, 0.54, noise(p * 0.42 + b * 7.0));
  if (uDetail < 0.5) {
    if (b < 0.5) return mix(vec3(0.596, 0.800, 0.400), vec3(0.541, 0.757, 0.357), spots);
    if (b < 1.5) return mix(vec3(0.949, 0.831, 0.573), vec3(0.918, 0.784, 0.498), spots);
    if (b < 2.5) return mix(vec3(0.941, 0.965, 0.988), vec3(0.863, 0.918, 0.961), spots);
    if (b < 3.5) return mix(vec3(0.357, 0.600, 0.318), vec3(0.302, 0.533, 0.278), spots);
    if (b > 4.5) return mix(vec3(0.678, 0.694, 0.353), vec3(0.612, 0.627, 0.298), spots);
    return mix(vec3(0.396, 0.329, 0.396), vec3(0.341, 0.278, 0.345), spots);
  }
  // Em qualidade média a mancha é lisa; na alta ela ganha beirada, sombra e risquinhos.
  bool rich = uDetail > 1.5;
  float teeth = b < 0.5 || (b > 2.5 && b < 3.5) || b > 4.5 ? 0.17 : 0.03;
  vec3 s = rich ? patches(p, b * 7.0, teeth) : vec3(spots, 0.0, 0.0);
  float tick = rich ? ticks(p) : 0.0;
  if (b < 0.5) {
    vec3 c = mix(vec3(0.596, 0.800, 0.400), vec3(0.541, 0.757, 0.357), s.x);
    c = mix(c, vec3(0.408, 0.643, 0.286), s.y * 0.55);
    c = mix(c, vec3(0.700, 0.880, 0.490), s.z * 0.45 + tick * 0.42);
    return grass(c, p, vec3(0.408, 0.643, 0.286), vec3(0.700, 0.880, 0.490));
  }
  if (b < 1.5) {
    vec3 c = mix(vec3(0.949, 0.831, 0.573), vec3(0.918, 0.784, 0.498), s.x);
    c = mix(c, vec3(0.835, 0.678, 0.400), s.y * 0.55);
    c = mix(c, vec3(0.985, 0.900, 0.690), s.z * 0.45 + tick * 0.5);
    float dune = sin(p.y * 2.1 + sin(p.x * 0.7) * 1.3 + sin(p.x * 0.23 + p.y * 0.17) * 3.0);
    c = mix(c, vec3(0.835, 0.678, 0.400), smoothstep(0.93, 0.97, dune) * smoothstep(0.42, 0.62, noise(p * 0.6)));
    return pebble(c, p, vec3(0.780, 0.600, 0.380), vec3(0.985, 0.900, 0.690));
  }
  if (b < 2.5) {
    vec3 c = mix(vec3(0.941, 0.965, 0.988), vec3(0.863, 0.918, 0.961), s.x);
    c = mix(c, vec3(0.740, 0.835, 0.922), s.y * 0.55);
    c = mix(c, vec3(1.0), s.z * 0.45 + tick * 0.6);
    c = mix(c, vec3(0.773, 0.859, 0.929), smoothstep(0.93, 0.97, sin(p.y * 1.7 + sin(p.x * 0.5) * 2.0)) * smoothstep(0.5, 0.65, noise(p * 0.5 + 9.0)));
    return pebble(c, p, vec3(0.690, 0.800, 0.900), vec3(1.0));
  }
  if (b < 3.5) {
    vec3 c = mix(vec3(0.357, 0.600, 0.318), vec3(0.302, 0.533, 0.278), s.x);
    c = mix(c, vec3(0.200, 0.408, 0.200), s.y * 0.55);
    c = mix(c, vec3(0.455, 0.710, 0.380), s.z * 0.45 + tick * 0.35);
    c = mix(c, vec3(0.545, 0.427, 0.290), smoothstep(0.70, 0.74, noise(p * 0.33 + 21.0)) * 0.75);
    return grass(c, p, vec3(0.200, 0.408, 0.200), vec3(0.455, 0.710, 0.380));
  }
  if (b > 4.5) {
    // Musgo antigo com barro à mostra.
    vec3 c = mix(vec3(0.678, 0.694, 0.353), vec3(0.612, 0.627, 0.298), s.x);
    c = mix(c, vec3(0.455, 0.478, 0.200), s.y * 0.55);
    c = mix(c, vec3(0.800, 0.808, 0.470), s.z * 0.45 + tick * 0.4);
    c = mix(c, vec3(0.690, 0.545, 0.353), smoothstep(0.66, 0.70, noise(p * 0.36 + 13.0)) * 0.8);
    return grass(c, p, vec3(0.455, 0.478, 0.200), vec3(0.800, 0.808, 0.470));
  }
  vec3 c = mix(vec3(0.396, 0.329, 0.396), vec3(0.341, 0.278, 0.345), s.x);
  c = mix(c, vec3(0.235, 0.180, 0.255), s.y * 0.55);
  c = mix(c, vec3(0.500, 0.420, 0.490), s.z * 0.45 + tick * 0.3);
  // Rachaduras acesas, só em algumas manchas.
  float crack = abs(noise(p * 0.95 + 31.0) - 0.5);
  float hot = smoothstep(0.56, 0.68, noise(p * 0.21 + 4.0));
  c = mix(c, vec3(0.255, 0.196, 0.271), smoothstep(0.050, 0.030, crack));
  c = pebble(c, p, vec3(0.235, 0.180, 0.255), vec3(0.500, 0.420, 0.490));
  return mix(c, vec3(0.98, 0.50, 0.16) * (0.92 + 0.08 * sin(uTime * 2.0 + p.x)), smoothstep(0.026, 0.012, crack) * hot);
}

void main() {
  // Posição em células, y para baixo.
  vec2 p = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uFull - uMargin;
  vec2 q = p - 0.5;
  vec2 i = floor(q);
  vec2 f = q - i;
  vec4 a = cell(i);
  vec4 b = cell(i + vec2(1.0, 0.0));
  vec4 c = cell(i + vec2(0.0, 1.0));
  vec4 d = cell(i + vec2(1.0, 1.0));
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  vec4 own = floor(vec4(a.r, b.r, c.r, d.r) * 255.0 + 0.5);
  vec4 grow = vec4(a.g, b.g, c.g, d.g);
  vec4 code = floor(vec4(a.b, b.b, c.b, d.b) * 31.875 + 0.5);
  vec4 ter = floor(code / 6.0 + 0.01);
  float water = dot(w, step(1.5, ter));
  float kind = max(max(ter.x, ter.y), max(ter.z, ter.w));

  // Região: a divisa é ondulada e dissolve em cima de um passo de célula.
  float home = cell(floor(p)).b;
  if (frontier(home) > 0.5) {
    vec2 bend = noise2(p * 0.8) - 0.5;
    vec2 far = noise2(p * 2.7 + 11.0) - 0.5;
    home = cell(floor(p + bend * 2.6 + far * 0.9)).b;
  }
  float biome = mod(floor(home * 31.875 + 0.5), 6.0);
  vec3 color = soil(biome, p);
  // Praia: areia em volta de toda água que não é gelo nem lava, com a borda mordida pelo vento.
  vec3 edgeAt = uDetail > 0.5 && kind < 2.5 ? shore(p) : vec3(0.0, 8.0, 8.0);
  if (uDetail > 0.5 && edgeAt.z < 1.6) {
    float width = (biome > 0.5 && biome < 1.5 ? 0.9 : 1.12) + (noise(p * 1.3 + 5.0) - 0.5) * 0.7;
    vec3 sand = biome > 3.5 && biome < 4.5 ? vec3(0.455, 0.392, 0.447) : biome > 1.5 && biome < 2.5 ? vec3(0.835, 0.914, 0.973) : vec3(0.961, 0.867, 0.639);
    color = mix(color, color * 0.86, smoothstep(width + 0.16, width + 0.10, edgeAt.z) * 0.8);
    color = mix(color, sand, smoothstep(width + 0.03, width - 0.03, edgeAt.z));
  }

  // Dono com mais peso entre as quatro células em volta.
  vec4 weight = w * grow * step(0.5, own);
  float best = 0.0;
  float second = 0.0;
  float owner = 0.0;
  float total = 0.0;
  for (int k = 0; k < 4; k++) {
    float o = k == 0 ? own.x : k == 1 ? own.y : k == 2 ? own.z : own.w;
    if (o < 0.5) continue;
    vec4 eq = vec4(same(own.x, o), same(own.y, o), same(own.z, o), same(own.w, o));
    float s = dot(weight, eq);
    if (o == owner) continue;
    if (s > best) { second = best; best = s; owner = o; }
    else if (s > second) second = s;
  }
  total = dot(weight, vec4(1.0));
  float edge = best - max(second, 1.0 - total);
  float aa = uPixel * 2.4;
  if (owner > 0.5 && edge > -aa) {
    vec3 main = pal(owner, 0.0);
    vec3 dark = pal(owner, 1.0);
    vec3 light = pal(owner, 2.0);
    // A terra continua aparecendo por baixo: a cor do império é uma tinta, nunca uma chapa que parece água.
    // O claro e o escuro do chão viram claro e escuro da cor do império. Só misturar as duas cores dava cinza: azul com areia, por exemplo.
    float lum = dot(color, vec3(0.3, 0.59, 0.11));
    vec3 tint = mix(main, light, clamp(lum * 1.55 - 0.72, 0.0, 0.72));
    vec3 fill = mix(mix(color, vec3(lum), 0.5), mix(tint, main, uFlood * 0.7), 0.60 + uFlood * 0.3);
    fill = clamp(mix(vec3(dot(fill, vec3(0.3, 0.59, 0.11))), fill, 1.2), 0.0, 1.0);
    // Símbolo do império repetido como estampa.
    vec2 g = p / 3.2;
    g.x += 0.5 * mod(floor(g.y), 2.0);
    vec2 t = fract(g);
    float mark = texture2D(uSymbols, vec2((owner - 1.0 + t.x) / 32.0, 1.0 - t.y)).a;
    fill = mix(fill, main, mark * 0.28);
    // Beira escura, faixa cheia por dentro.
    fill = mix(fill, main, smoothstep(0.98, 0.60, edge) * 0.92);
    // Fio claro logo depois da beira: lê como cerca pintada. Só a faixa azul e sinuosa parecia um riacho.
    fill = mix(fill, light, smoothstep(0.21, 0.21 + aa, edge) * (1.0 - smoothstep(0.35 - aa, 0.35 + aa, edge)) * 0.8);
    fill = mix(dark, fill, smoothstep(0.21 - aa, 0.21 + aa, edge));
    // Frente da onda: tinta fresca.
    float fresh = 1.0 - dot(w, grow);
    fill = mix(fill, vec3(1.0), clamp(fresh * 1.1, 0.0, 0.8));
    color = mix(color, fill, smoothstep(-aa, aa, edge));
  }

  // Margem molhada, espuma e ondas. No vulcão é lava, na neve é água gelada com placas.
  float aw = uPixel * 1.2;
  bool lava = kind > 3.5;
  bool ice = kind > 2.5 && kind < 3.5;
  color = mix(color, color * (lava ? vec3(0.62, 0.42, 0.42) : biome > 1.5 && biome < 2.5 ? vec3(0.74, 0.86, 0.95) : vec3(0.80, 0.74, 0.70)), smoothstep(0.28 - aw, 0.28 + aw, water));
  // Barranco: na costa virada para baixo, a terra mostra a parede e a água começa mais embaixo.
  float bank = 0.0;
  if (uDetail > 0.5 && water > 0.42) {
    float above = shore(p - vec2(0.0, lava ? 0.24 : 0.36)).x;
    if (above < water) {
      bank = water;
      water = min(water, max(above, 0.0));
    }
  }
  float lap = 0.045 * sin(uTime * 1.6 + p.x * 1.3 + p.y * 1.7);
  if (bank > 0.5 && water < 0.58) {
    vec3 wall = ice || (biome > 1.5 && biome < 2.5) ? vec3(0.500, 0.690, 0.840) : biome > 3.5 && biome < 4.5 ? vec3(0.262, 0.196, 0.290) : biome > 0.5 && biome < 1.5 ? vec3(0.790, 0.560, 0.330) : vec3(0.612, 0.427, 0.290);
    // Listras de barro, mais escuro perto da água.
    wall *= 0.90 + 0.14 * step(0.5, noise(vec2(p.x * 2.6, p.y * 5.0)));
    color = mix(wall, wall * 0.72, smoothstep(0.24, 0.40, water));
    color = mix(vec3(0.165, 0.086, 0.212), color, smoothstep(0.0, 0.035, bank - 0.5));
  }
  if (water > 0.42) {
    vec3 deep = lava ? vec3(0.91, 0.31, 0.12) : ice ? vec3(0.357, 0.671, 0.847) : vec3(0.110, 0.541, 0.698);
    vec3 crest = lava ? vec3(1.0, 0.74, 0.22) : ice ? vec3(0.62, 0.84, 0.94) : vec3(0.32, 0.74, 0.82);
    vec3 rim = lava ? vec3(1.0, 0.86, 0.40) : vec3(0.93, 0.985, 0.98);
    float slow = uTime * (lava ? 0.16 : 0.4);
    // Raso claro perto da praia, fundo escuro longe: três faixas de borda ondulada.
    if (!lava && !ice && uDetail > 0.5) {
      float far = edgeAt.y + (noise(p * 0.7 + 3.0) - 0.5) * 1.6;
      deep = mix(vec3(0.310, 0.776, 0.788), vec3(0.165, 0.616, 0.745), smoothstep(1.55, 1.75, far));
      deep = mix(deep, vec3(0.106, 0.482, 0.659), smoothstep(4.2, 4.6, far));
      crest = mix(vec3(0.62, 0.91, 0.90), vec3(0.30, 0.68, 0.80), smoothstep(1.0, 4.5, far));
    }
    vec3 sea = mix(deep, deep * 0.94, smoothstep(0.45, 0.55, noise(p * 0.5 + slow * 0.3)));
    if (uDetail > 0.5) {
      float ripple = sin(p.y * 3.2 + sin(p.x * 1.1 + slow) * 1.2 + slow * 1.4);
      float patchy = uDetail > 1.5 ? smoothstep(0.52, 0.60, noise(p * 0.75 + vec2(slow * 0.4, 0.0))) : 0.6;
      sea = mix(sea, crest, smoothstep(0.86, 0.94, ripple) * patchy);
    }
    if (!lava && !ice && uDetail > 0.5) {
      // Ondas de espuma que vêm do fundo, uma atrás da outra, e somem ao encostar na praia.
      float bent = edgeAt.y + (noise(p * 0.55 + 9.0) - 0.5) * 1.3;
      float roll = fract(bent * 0.42 + uTime * 0.13);
      float body = smoothstep(0.30, 0.50, roll) * step(roll, 0.52);
      float near = smoothstep(3.4, 1.0, edgeAt.y) * smoothstep(0.25, 0.75, edgeAt.y);
      float broken = smoothstep(0.36, 0.50, noise(p * 0.9 + vec2(uTime * 0.05, 4.0)));
      sea = mix(sea, crest, body * near * broken * 0.75);
      sea = mix(sea, rim, smoothstep(0.035, 0.020, abs(roll - 0.5)) * near * broken * 0.9);
      // Lá no fundo, pontos de sol que acendem e apagam devagar.
      if (uDetail > 1.5) {
        vec2 spot = floor(p * 1.4);
        vec2 pick = noise2(spot * 3.7 + 0.5);
        vec2 off = fract(p * 1.4) - 0.5 - (pick - 0.5) * 0.5;
        float lit = max(0.0, sin(uTime * 0.9 + pick.x * 40.0)) * step(0.60, pick.y) * smoothstep(2.0, 3.5, edgeAt.y);
        sea = mix(sea, rim, smoothstep(0.16, 0.10, abs(off.x) + abs(off.y) * 2.6) * lit * 0.8);
      }
    }
    if (lava && uDetail > 0.5) sea = mix(sea, vec3(0.42, 0.14, 0.16), smoothstep(0.66, 0.70, noise(p * 1.1 + vec2(0.0, slow * 0.5))));
    if (ice) {
      float slab = noise(floor(p * 0.55) * 3.1 + 5.0);
      vec2 r = fract(p * 0.55) - 0.5;
      sea = mix(sea, vec3(0.92, 0.97, 1.0), step(0.72, slab) * smoothstep(0.36, 0.33, length(r * vec2(1.0, 1.25)) + (noise(p * 2.7 + 11.0) - 0.5) * 0.2) * step(0.97, water));
    }
    // Duas linhas de espuma acompanham a margem.
    float foam = smoothstep(0.66 + lap + aw, 0.66 + lap - aw, water);
    if (uDetail > 1.5) foam = max(foam, smoothstep(0.05, 0.03, abs(water - 0.86 - lap)) * step(0.5, noise(p * 2.2 + 3.0)) * 0.7);
    sea = mix(sea, rim, foam);
    color = mix(color, sea, smoothstep(0.5 - aw, 0.5 + aw, water));
    color = mix(vec3(0.165, 0.086, 0.212), color, smoothstep(0.0, 0.035, abs(water - 0.5)));
  }
  // Desastre: a região avisada em listras que andam, a água que sobe e a neve que congela o mar.
  if (uStorm.x > 0.5 && p.x > 0.0 && p.y > 0.0 && p.x < uSize.x && p.y < uSize.y) {
    vec2 zone = texture2D(uFront, vec2(p.x / uSize.x, 1.0 - p.y / uSize.y)).rg;
    float when = zone.r * 1.275 + (noise(p * 0.9 + uTime * 0.12) - 0.5) * 0.9 / uStorm.w;
    // Distância até a frente, em células: positiva onde ela já passou.
    float past = (uStorm.y * 1.03 - when) * uStorm.w;
    float ink = smoothstep(0.0, 0.10, abs(past));
    if (uStorm.x < 1.5) {
      if (past > 0.0 && zone.g > 0.2 && uStorm.y > 0.0) {
        float slow = uTime * 0.5;
        vec3 deep = mix(vec3(0.180, 0.690, 0.800), vec3(0.120, 0.560, 0.740), smoothstep(0.42, 0.58, noise(p * 0.45 + slow * 0.4)));
        float ripple = sin(p.y * 2.7 + sin(p.x * 0.9 + slow) * 1.4 + slow * 2.2);
        vec3 flow = mix(deep, vec3(0.62, 0.91, 0.94), smoothstep(0.84, 0.94, ripple) * smoothstep(0.44, 0.56, noise(p * 0.7 + vec2(slow * 0.5, 0.0))));
        // A cor da terra tomada continua aparecendo no fundo.
        flow = mix(flow, color, 0.24 * step(water, 0.5));
        float foam = smoothstep(0.62, 0.46, past + 0.12 * sin(p.x * 3.1 + p.y * 2.3 + uTime * 1.4));
        foam = max(foam, smoothstep(0.12, 0.06, abs(past - 1.15)) * step(0.45, noise(p * 1.9 + 7.0)));
        flow = mix(flow, vec3(0.95, 0.99, 1.0), foam);
        color = mix(mix(vec3(0.165, 0.086, 0.212), flow, ink), color, smoothstep(0.45, 0.25, zone.g));
      }
    } else if (uStorm.x < 2.5 && uStorm.y > 0.0 && past > 0.0) {
      float in1 = smoothstep(0.0, 1.4, past);
      if (water > 0.5 && !lava) {
        // Mar congelado: placas claras com rachaduras.
        vec3 slab = mix(vec3(0.760, 0.905, 0.972), vec3(0.885, 0.962, 0.992), smoothstep(0.44, 0.56, noise(p * 0.55 + 2.0)));
        float split = abs(noise(p * 0.85 + 17.0) - 0.5);
        slab = mix(slab, vec3(0.45, 0.70, 0.86), smoothstep(0.030, 0.016, split));
        slab = mix(slab, vec3(1.0), smoothstep(0.90, 0.97, sin((p.x - p.y) * 1.3)) * 0.55 * step(0.5, noise(p * 0.4 + 5.0)));
        color = mix(vec3(0.165, 0.086, 0.212), slab, smoothstep(0.0, 0.035, abs(water - 0.5)) * ink);
      } else {
        float drift = smoothstep(0.40, 0.62, noise(p * 0.8 + vec2(-uTime * 0.5, 0.0)));
        color = mix(color, mix(vec3(0.840, 0.915, 0.975), vec3(0.965, 0.985, 1.0), drift), (0.52 + 0.26 * drift) * in1);
      }
    }
    if (uStorm.z > 0.0 && (uStorm.y <= 0.0 || past < 0.0)) {
      float in2 = smoothstep(0.46, 0.54, zone.g);
      float band = step(0.5, fract((p.x + p.y) / 1.9 - uTime * 0.22));
      // Uma listra clara e uma escura: assim o aviso azul aparece também sobre o mar e sobre o território azul.
      vec3 warn = band > 0.5 ? mix(color, mix(uStormColor, vec3(1.0), 0.28), 0.56) : color * vec3(0.80, 0.76, 0.82);
      color = mix(color, warn, in2 * uStorm.z);
      float rim = abs(zone.g - 0.5);
      color = mix(color, vec3(0.165, 0.086, 0.212), smoothstep(0.34, 0.28, rim) * uStorm.z * step(0.02, zone.g));
      color = mix(color, uStormColor, smoothstep(0.22, 0.17, rim) * uStorm.z);
    }
  }
  gl_FragColor = vec4(color, 1.0);
}
`;
