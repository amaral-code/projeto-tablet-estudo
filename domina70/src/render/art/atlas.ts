import type { EmpireLook } from '../../config/empires';
import { BIOMES } from '../../config/biomes';
import type { HeroId } from '../../config/heroes';
import { SPECIES_IDS } from '../../config/species';
import { beast } from './beasts';
import { INK, type IconId } from './icons';
import { RELIC_ICONS, type RelicIconId } from './relicIcons';
import * as N from './nature';
import { hero, merchant, soldier } from './people';
import * as P from './pieces';

/** Pixels por célula dentro do atlas. A tela mostra entre 34 e 110, então 80 fica nítido sem gastar memória. */
export const ART = 80;

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Ponto que encosta no chão, de 0 a 1. */
  ox: number;
  oy: number;
}
export interface Atlas {
  canvas: HTMLCanvasElement;
  frames: Map<string, Frame>;
}

interface Piece {
  name: string;
  /** Caixa em células em volta do ponto de apoio. */
  box: [left: number, top: number, right: number, bottom: number];
  paint: (c: CanvasRenderingContext2D) => void;
}

type Box = Piece['box'];
/** O vão do herói é sempre o mesmo: a cada partida o boneco é repintado nele. */
const HERO_BOX: Box = [-1.05, -2.45, 1.05, 0.12];
const HALO_BOX: Box = [-1.2, -2.6, 1.2, 0.27];
const BEAST_BOX: Box = [-1.35, -1.75, 1.35, 0.12];

export const GLYPHS = '0123456789+-/x!';

/** Desenha todas as peças numa única textura: tudo que se move sai num só lote. */
export function buildAtlas(looks: readonly EmpireLook[]): Atlas {
  const pieces: Piece[] = [
    { name: 'stump', box: [-0.35, -0.4, 0.35, 0.2], paint: N.stump },
    { name: 'rubble', box: [-0.4, -0.2, 0.4, 0.2], paint: N.rubble },
    { name: 'twig', box: [-0.45, -0.35, 0.45, 0.2], paint: N.twig },
    { name: 'flake', box: [-0.12, -0.12, 0.12, 0.12], paint: P.flake },
    { name: 'ember', box: [-0.12, -0.12, 0.12, 0.12], paint: P.ember },
    { name: 'fire', box: [-0.66, -1.1, 0.66, 0.16], paint: (c) => P.fire(c, false) },
    { name: 'fireCool', box: [-0.66, -1.1, 0.66, 0.16], paint: (c) => P.fire(c, true) },
    { name: 'thorn', box: [-0.16, -0.28, 0.16, 0.2], paint: P.thorn },
    { name: 'drop', box: [-0.22, -0.3, 0.22, 0.3], paint: P.drop },
    { name: 'leaf', box: [-0.26, -0.26, 0.28, 0.18], paint: P.leaf },
    { name: 'merchant', box: [-0.98, -1.85, 0.75, 0.12], paint: merchant },
    { name: 'pad', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, 'rgba(255,248,231,.55)', 'rgba(42,22,54,.55)') },
    { name: 'padReady', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, 'rgba(255,214,74,.8)', INK) },
    { name: 'padTame', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, '#FF9BBB', INK) },
    { name: 'padHunt', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, '#FFB268', INK) },
    { name: 'arrow', box: [-0.6, -1.1, 0.6, 0.12], paint: P.arrowDown },
    { name: 'dart', box: [-0.45, -0.2, 0.5, 0.2], paint: P.dart },
    { name: 'puff', box: [-0.5, -0.5, 0.5, 0.5], paint: P.puff },
    { name: 'spark', box: [-0.45, -0.45, 0.45, 0.45], paint: P.spark },
    { name: 'heart', box: [-0.35, -0.35, 0.35, 0.35], paint: P.heart },
    { name: 'shadow', box: [-0.55, -0.25, 0.55, 0.25], paint: P.shadow },
    { name: 'tool-axe', box: [-0.35, -1.1, 0.75, 0.5], paint: P.toolAxe },
    { name: 'tool-sword', box: [-0.4, -1.3, 0.4, 0.45], paint: P.toolSword },
    { name: 'tool-bow', box: [-0.3, -0.95, 0.85, 0.85], paint: P.toolBow },
    { name: 'road', box: [-0.8, -0.72, 0.8, 0.72], paint: (c) => P.roadPatch(c, false) },
    { name: 'roadEdge', box: [-0.8, -0.72, 0.8, 0.72], paint: (c) => P.roadPatch(c, true) },
    { name: 'deck', box: [-0.6, -0.6, 0.6, 0.6], paint: (c) => P.bridgeDeck(c, false) },
    { name: 'deckDown', box: [-0.6, -0.6, 0.6, 0.6], paint: (c) => P.bridgeDeck(c, true) },
    { name: 'raft', box: [-1.1, -0.5, 1.1, 0.55], paint: P.raft },
    { name: 'ram', box: [-1, -1.5, 1.2, 0.35], paint: (c) => P.ram(c, false) },
    { name: 'ramDown', box: [-0.75, -1, 0.75, 1.1], paint: (c) => P.ram(c, true) },
    { name: 'star', box: [-0.26, -0.26, 0.26, 0.26], paint: P.star },
    // Silhueta clara atrás do herói da pessoa. É repintada com ele, a cada partida.
    { name: 'halo', box: HALO_BOX, paint: () => {} },
    { name: 'arrowShot', box: [-0.6, -0.25, 0.6, 0.25], paint: P.arrowShot },
    { name: 'chipWood', box: [-0.2, -0.2, 0.2, 0.2], paint: (c) => P.chip(c, '#D98F52') },
    { name: 'chipStone', box: [-0.2, -0.2, 0.2, 0.2], paint: (c) => P.chip(c, '#EDE8F5') },
    { name: 'chipFood', box: [-0.2, -0.2, 0.2, 0.2], paint: (c) => P.chip(c, '#E4563A') },
    {
      name: 'dot',
      box: [-0.06, -0.06, 0.06, 0.06],
      paint: (c) => {
        c.fillStyle = '#fff';
        c.fillRect(-0.1, -0.1, 0.2, 0.2);
      },
    },
  ];
  for (const id of ['wood', 'stone', 'food', 'coin', 'soldier', 'wolf', 'heart', 'tower', 'skull', 'hammer', 'axe', 'house', 'wall', 'door', 'road', 'bridge', 'ram', 'feast', 'evolve'] satisfies IconId[]) {
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) });
  }
  for (const id of Object.keys(RELIC_ICONS) as RelicIconId[]) {
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) });
  }
  for (const level of [1, 2, 3]) {
    pieces.push({ name: `leaf${level}`, box: [-0.08, -1.2, 2.4, 0.5], paint: (c) => P.doorLeaf(c, level) });
    pieces.push({ name: `crack${level}`, box: [-0.75, -1.2, 0.75, 0.25], paint: (c) => P.crack(c, level) });
    for (const worn of [0, 1, 2, 3]) {
      pieces.push({ name: `wall${level}-${worn}`, box: [-0.6, -1.25, 0.6, 0.5], paint: (c) => P.wall(c, level, worn) });
    }
  }
  BIOMES.forEach((_, b) => {
    for (const v of [0, 1]) {
      pieces.push(
        { name: `tree${b}-${v}`, box: [-1.3, -2.15, 1.3, 0.2], paint: (c) => N.tree(c, b, v) },
        { name: `rock${b}-${v}`, box: [-0.8, -0.8, 0.8, 0.3], paint: (c) => N.rock(c, b, v) },
        { name: `bush${b}-${v}`, box: [-0.95, -1.25, 0.95, 0.2], paint: (c) => N.bush(c, b, v) },
        { name: `deco${b}-${v}`, box: [-0.45, -0.45, 0.45, 0.25], paint: (c) => N.deco(c, b, v) },
      );
    }
    for (const v of [0, 1, 2]) pieces.push({ name: `mesa${b}-${v}`, box: [-1, -1.4, 1, 0.55], paint: (c) => N.mesa(c, b, v) });
    pieces.push({ name: `shore${b}`, box: [-0.5, -1.25, 0.6, 0.2], paint: (c) => N.shore(c, b) });
  });
  for (const id of SPECIES_IDS) pieces.push({ name: `wild-${id}`, box: BEAST_BOX, paint: (c) => beast(c, id, null) });
  looks.forEach((look, i) => {
    for (const id of SPECIES_IDS) pieces.push({ name: `beast${i}-${id}`, box: BEAST_BOX, paint: (c) => beast(c, id, look) });
    pieces.push(
      { name: `hero${i}`, box: HERO_BOX, paint: (c) => hero(c, look, 'novato', 0) },
      { name: `soldier${i}`, box: [-0.65, -1.5, 0.75, 0.12], paint: (c) => soldier(c, look) },
      { name: `post${i}`, box: [-1, -1.75, 1.4, 0.45], paint: (c) => P.post(c, look) },
      { name: `tower${i}`, box: [-1.05, -2.7, 1.1, 0.5], paint: (c) => P.tower(c, look) },
      { name: `house${i}-1`, box: [-1.05, -1.75, 1.6, 0.5], paint: (c) => P.house(c, look, 1) },
      { name: `house${i}-2`, box: [-1.1, -2.4, 1.1, 0.5], paint: (c) => P.house(c, look, 2) },
      { name: `house${i}-3`, box: [-1.3, -3, 1.3, 0.5], paint: (c) => P.house(c, look, 3) },
      { name: `house${i}-4`, box: [-1.5, -2.35, 1.7, 0.5], paint: (c) => P.house(c, look, 4) },
      { name: `house${i}-5`, box: [-1.6, -3.55, 1.6, 0.55], paint: (c) => P.house(c, look, 5) },
      { name: `gate${i}`, box: [-0.45, -1.75, 0.45, 0.5], paint: (c) => P.gate(c, look) },
    );
  });
  for (const ch of GLYPHS) {
    pieces.push({ name: `g${ch}`, box: [-0.36, -0.5, 0.36, 0.5], paint: (c) => glyph(c, ch) });
  }

  // Prateleiras simples: do mais alto para o mais baixo.
  const size = 2048;
  const frames = new Map<string, Frame>();
  const sized = pieces.map((p) => ({
    p,
    w: Math.ceil((p.box[2] - p.box[0]) * ART),
    h: Math.ceil((p.box[3] - p.box[1]) * ART),
  }));
  sized.sort((a, b) => b.h - a.h);
  let x = 2;
  let y = 2;
  let shelf = 0;
  const at: { x: number; y: number }[] = [];
  for (const { w, h } of sized) {
    if (x + w + 2 > size) {
      x = 2;
      y += shelf + 4;
      shelf = 0;
    }
    shelf = Math.max(shelf, h);
    at.push({ x, y });
    x += w + 4;
  }
  // Largura fixa e altura do tamanho que precisar. 4096 cabe em qualquer celular com WebGL dos últimos anos.
  const tall = Math.ceil((y + shelf + 2) / 256) * 256;
  if (tall > 4096) throw new Error(`atlas alto demais: ${tall}`);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = tall;
  const c = canvas.getContext('2d')!;
  sized.forEach(({ p, w, h }, i) => {
    const { x, y } = at[i];
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x - p.box[0] * ART, y - p.box[1] * ART);
    c.scale(ART, ART);
    p.paint(c);
    c.restore();
    frames.set(p.name, { x, y, w, h, ox: -p.box[0] / (p.box[2] - p.box[0]), oy: -p.box[1] / (p.box[3] - p.box[1]) });
  });
  return { canvas, frames };
}

/** Veste os heróis da partida no lugar já reservado para cada império. */
export function paintHeroes(atlas: Atlas, looks: readonly EmpireLook[], cast: readonly { hero: HeroId; outfit: number }[]): void {
  const c = atlas.canvas.getContext('2d')!;
  cast.forEach((e, i) => {
    const f = atlas.frames.get(`hero${i}`)!;
    c.save();
    c.beginPath();
    c.rect(f.x, f.y, f.w, f.h);
    c.clip();
    c.clearRect(f.x, f.y, f.w, f.h);
    c.translate(f.x - HERO_BOX[0] * ART, f.y - HERO_BOX[1] * ART);
    c.scale(ART, ART);
    hero(c, looks[i], e.hero, e.outfit);
    c.restore();
  });
  paintHalo(atlas, looks[0], cast[0]);
}

/** Contorno claro: a silhueta do herói carimbada em volta dela mesma. */
function paintHalo(atlas: Atlas, look: EmpireLook, who: { hero: HeroId; outfit: number }): void {
  const f = atlas.frames.get('halo')!;
  const shape = document.createElement('canvas');
  shape.width = f.w;
  shape.height = f.h;
  const s = shape.getContext('2d')!;
  s.translate(-HALO_BOX[0] * ART, -HALO_BOX[1] * ART);
  s.scale(ART, ART);
  hero(s, look, who.hero, who.outfit);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = '#FFFFFF';
  s.fillRect(0, 0, f.w, f.h);
  const c = atlas.canvas.getContext('2d')!;
  c.save();
  c.beginPath();
  c.rect(f.x, f.y, f.w, f.h);
  c.clip();
  c.clearRect(f.x, f.y, f.w, f.h);
  for (let k = 0; k < 16; k++) c.drawImage(shape, f.x + Math.cos((k / 8) * Math.PI) * 7, f.y + Math.sin((k / 8) * Math.PI) * 7);
  c.restore();
}

const portraits = new Map<string, string>();
/** Retrato do herói para a loja e as telas em HTML. */
export function heroPortrait(look: EmpireLook, id: HeroId, outfit: number): string {
  const key = `${look.symbol}-${id}-${outfit}`;
  let src = portraits.get(key);
  if (!src) {
    const k = 110;
    const canvas = document.createElement('canvas');
    canvas.width = (HERO_BOX[2] - HERO_BOX[0]) * k;
    canvas.height = (HERO_BOX[3] - HERO_BOX[1]) * k;
    const c = canvas.getContext('2d')!;
    c.scale(k, k);
    c.translate(-HERO_BOX[0], -HERO_BOX[1]);
    hero(c, look, id, outfit);
    src = canvas.toDataURL();
    portraits.set(key, src);
  }
  return `<img class="portrait" src="${src}" alt="" draggable="false">`;
}

function glyph(c: CanvasRenderingContext2D, ch: string): void {
  c.save();
  c.scale(1 / 80, 1 / 80);
  c.font = '72px Lalezar, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  c.lineWidth = 14;
  c.strokeStyle = INK;
  const t = ch === 'x' ? '×' : ch;
  c.strokeText(t, 0, 24);
  c.fillStyle = '#fff';
  c.fillText(t, 0, 24);
  c.restore();
}

/** Faixa com os símbolos em branco, para o chão repetir a marca de cada império. */
export function buildSymbolStrip(looks: readonly EmpireLook[]): HTMLCanvasElement {
  // Largura fora de potência de 2: sem mipmap, que deixaria um risco na emenda da estampa.
  const cell = 60;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 32;
  canvas.height = cell;
  const c = canvas.getContext('2d')!;
  looks.forEach((look, i) => P.symbol(c, look, cell * (i + 0.5), cell / 2, cell * 0.62, '#fff'));
  return canvas;
}
