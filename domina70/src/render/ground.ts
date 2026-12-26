import Phaser from 'phaser';
import type { EmpireLook } from '../config/empires';
import { LAND, NEUTRAL, WATER, type Match } from '../sim/types';
import { buildSymbolStrip } from './art/atlas';

/** Unidades do mundo do Phaser por célula. */
export const CELL = 64;
/** Água em volta do mapa, para a câmera nunca mostrar o vazio. */
const MARGIN = 14;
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
  private readonly keys: string[];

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
    for (let i = 0; i < w * h; i++) {
      this.data[i * 4 + 2] = m.map.terrain[i] * 100;
      this.data[i * 4 + 3] = 255;
    }
    for (let i = 0; i < w * h; i++) this.paint(i, 255);

    const map = `mapa-${id}`;
    const pal = `paleta-${id}`;
    const sym = `simbolos-${id}`;
    this.keys = [map, pal, sym];
    this.texture = scene.textures.addUint8Array(map, this.data, w, h)!;
    scene.textures.addUint8Array(pal, palette(looks), 32, 4);
    scene.textures.addCanvas(sym, buildSymbolStrip(looks));

    const fw = w + MARGIN * 2;
    const fh = h + MARGIN * 2;
    this.shader = scene.add
      .shader(
        {
          name: 'Territorio',
          fragmentSource: FRAGMENT,
          initialUniforms: { uMap: 0, uPalette: 1, uSymbols: 2, uSize: [w, h], uFull: [fw, fh], uMargin: MARGIN },
          setupUniforms: (set: (name: string, value: unknown) => void) => {
            set('uTime', this.time);
            set('uPixel', 1 / (scene.cameras.main.zoom * CELL));
          },
        },
        (w * CELL) / 2,
        (h * CELL) / 2,
        fw * CELL,
        fh * CELL,
        [map, pal, sym],
      )
      .setDepth(-1000);
  }

  /** A tinta sai do ponto (x, y) e alcança cada célula na sua vez. */
  spread(cells: readonly number[], owner: number, x: number, y: number): void {
    for (const c of cells) {
      const cx = (c % this.w) + 0.5;
      const cy = Math.floor(c / this.w) + 0.5;
      const d = Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y));
      this.waves.set(c, { owner, at: this.time + d / WAVE_SPEED, phase: 0 });
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const [c, wave] of this.waves) {
      if (this.time < wave.at) continue;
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
    }
    if (!this.dirty) return;
    this.dirty = false;
    const gl = this.texture.source[0].glTexture!;
    // Só a textura pequena do mapa sobe para a placa: poucos kilobytes, e só quando algo mudou.
    gl.update(this.data as unknown as HTMLImageElement, this.w, this.h, gl.flipY, gl.wrapS, gl.wrapT, gl.minFilter, gl.magFilter, gl.format);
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
      const votes = new Map<number, number>();
      let best = 0;
      owner = NEUTRAL;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
          const n = ny * this.w + nx;
          if (this.m.map.terrain[n] !== LAND) continue;
          const v = (votes.get(this.shown[n]) ?? 0) + 1;
          votes.set(this.shown[n], v);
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

void WATER;

const FRAGMENT = `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform sampler2D uMap;
uniform sampler2D uPalette;
uniform sampler2D uSymbols;
uniform vec2 uSize;
uniform vec2 uFull;
uniform float uMargin;
uniform float uTime;
uniform float uPixel;
varying vec2 outTexCoord;

vec4 cell(vec2 c) {
  if (c.x < 0.0 || c.y < 0.0 || c.x >= uSize.x || c.y >= uSize.y) return vec4(0.0, 1.0, 100.0 / 255.0, 1.0);
  return texture2D(uMap, vec2((c.x + 0.5) / uSize.x, 1.0 - (c.y + 0.5) / uSize.y));
}
vec3 pal(float owner, float row) {
  return texture2D(uPalette, vec2((owner - 0.5) / 32.0, 1.0 - (row + 0.5) / 4.0)).rgb;
}
float same(float a, float b) { return step(abs(a - b), 0.5); }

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
  vec4 ter = floor(vec4(a.b, b.b, c.b, d.b) * 2.55 + 0.5);
  float water = dot(w, vec4(same(ter.x, 1.0), same(ter.y, 1.0), same(ter.z, 1.0), same(ter.w, 1.0)));

  // Areia com dunas de traço fino.
  vec3 sand = mix(vec3(0.941, 0.835, 0.604), vec3(0.910, 0.788, 0.522), smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(p.x * 0.31 + sin(p.y * 0.23) * 2.0)));
  float dune = sin(p.y * 2.1 + sin(p.x * 0.7) * 1.3 + sin(p.x * 0.23 + p.y * 0.17) * 3.0);
  float gate = smoothstep(0.1, 0.5, sin(p.x * 0.9 + p.y * 0.35) * sin(p.y * 0.61 - p.x * 0.2));
  vec3 color = mix(sand, vec3(0.855, 0.714, 0.443), smoothstep(0.955, 0.985, dune) * gate);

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
    vec3 fill = mix(light, main, 0.42);
    // Símbolo do império repetido como estampa.
    vec2 g = p / 2.6;
    g.x += 0.5 * mod(floor(g.y), 2.0);
    vec2 t = fract(g);
    float mark = texture2D(uSymbols, vec2((owner - 1.0 + t.x) / 32.0, 1.0 - t.y)).a;
    fill = mix(fill, main, mark * 0.55);
    // Beira escura, faixa clara por dentro.
    fill = mix(fill, main, smoothstep(0.62, 0.5, edge) * 0.65);
    fill = mix(dark, fill, smoothstep(0.17 - aa, 0.17 + aa, edge));
    // Frente da onda: tinta fresca.
    float fresh = 1.0 - dot(w, grow);
    fill = mix(fill, vec3(1.0), clamp(fresh * 1.1, 0.0, 0.8));
    color = mix(color, fill, smoothstep(-aa, aa, edge));
  }

  // Margem molhada, espuma e água com ondinhas.
  float aw = uPixel * 1.2;
  color = mix(color, color * vec3(0.80, 0.74, 0.70), smoothstep(0.30 - aw, 0.30 + aw, water));
  float lap = 0.035 * sin(uTime * 1.6 + p.x * 1.3 + p.y * 1.7);
  if (water > 0.42) {
    vec3 sea = vec3(0.247, 0.722, 0.686);
    float ripple = sin(p.y * 2.6 + sin(p.x * 0.8 + uTime * 0.5) * 1.1 + uTime * 0.35);
    float patchy = smoothstep(0.25, 0.6, sin(p.x * 0.8 - p.y * 0.3) * sin(p.y * 0.5 + p.x * 0.27 + 1.0));
    sea = mix(sea, vec3(0.42, 0.82, 0.77), smoothstep(0.94, 0.98, ripple) * patchy);
    float foam = smoothstep(0.66 + lap + aw, 0.66 + lap - aw, water);
    sea = mix(sea, vec3(0.847, 0.961, 0.902), foam);
    color = mix(color, sea, smoothstep(0.5 - aw, 0.5 + aw, water));
    color = mix(vec3(0.165, 0.086, 0.212), color, smoothstep(0.0, 0.035, abs(water - 0.5)));
  }
  gl_FragColor = vec4(color, 1.0);
}
`;
