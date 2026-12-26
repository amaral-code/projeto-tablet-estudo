import type { EmpireLook } from '../../config/empires';
import { INK, type IconId } from './icons';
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

export const GLYPHS = '0123456789+-/x!';

/** Desenha todas as peças numa única textura: tudo que se move sai num só lote. */
export function buildAtlas(looks: readonly EmpireLook[]): Atlas {
  const pieces: Piece[] = [
    { name: 'palm0', box: [-1.15, -1.95, 1.25, 0.2], paint: (c) => P.palm(c, 0) },
    { name: 'palm1', box: [-1.25, -1.95, 1.15, 0.2], paint: (c) => P.palm(c, 1) },
    { name: 'stump', box: [-0.3, -0.35, 0.3, 0.15], paint: P.stump },
    { name: 'rock0', box: [-0.75, -0.75, 0.8, 0.3], paint: (c) => P.rock(c, 0) },
    { name: 'rock1', box: [-0.8, -0.75, 0.75, 0.3], paint: (c) => P.rock(c, 1) },
    { name: 'rubble', box: [-0.4, -0.2, 0.4, 0.2], paint: P.rubble },
    { name: 'bush0', box: [-0.8, -0.95, 0.8, 0.2], paint: (c) => P.bush(c, 0) },
    { name: 'bush1', box: [-0.8, -0.95, 0.8, 0.2], paint: (c) => P.bush(c, 1) },
    { name: 'twig', box: [-0.45, -0.35, 0.45, 0.2], paint: P.twig },
    { name: 'mesa0', box: [-1, -1, 1, 0.55], paint: (c) => P.mesa(c, 0) },
    { name: 'mesa1', box: [-1, -1.4, 1, 0.55], paint: (c) => P.mesa(c, 1) },
    { name: 'mesa2', box: [-1, -1, 1, 0.55], paint: (c) => P.mesa(c, 2) },
    { name: 'reeds', box: [-0.5, -1.25, 0.6, 0.15], paint: P.reeds },
    { name: 'pebbles', box: [-0.3, -0.2, 0.3, 0.2], paint: P.pebbles },
    { name: 'wild', box: [-1.05, -1.55, 1.15, 0.1], paint: (c) => P.wolf(c, null) },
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
  for (const id of ['wood', 'stone', 'food', 'coin', 'soldier', 'wolf', 'heart', 'tower', 'skull', 'hammer', 'axe', 'house', 'wall', 'door'] satisfies IconId[]) {
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) });
  }
  for (const level of [1, 2, 3]) {
    for (const broken of [false, true]) {
      pieces.push({ name: `wall${level}${broken ? 'b' : ''}`, box: [-0.6, -1.25, 0.6, 0.5], paint: (c) => P.wall(c, level, broken) });
    }
  }
  looks.forEach((look, i) => {
    pieces.push(
      { name: `hero${i}`, box: [-0.8, -1.95, 0.8, 0.1], paint: (c) => P.hero(c, look) },
      { name: `soldier${i}`, box: [-0.6, -1.4, 0.6, 0.1], paint: (c) => P.soldier(c, look) },
      { name: `wolf${i}`, box: [-1.05, -1.55, 1.15, 0.1], paint: (c) => P.wolf(c, look) },
      { name: `post${i}`, box: [-1, -1.75, 1.4, 0.45], paint: (c) => P.post(c, look) },
      { name: `tower${i}`, box: [-1.05, -2.7, 1.1, 0.5], paint: (c) => P.tower(c, look) },
      { name: `house${i}-1`, box: [-1.05, -1.75, 1.6, 0.5], paint: (c) => P.house(c, look, 1) },
      { name: `house${i}-2`, box: [-1.1, -2.4, 1.1, 0.5], paint: (c) => P.house(c, look, 2) },
      { name: `house${i}-3`, box: [-1.3, -3, 1.3, 0.5], paint: (c) => P.house(c, look, 3) },
      { name: `house${i}-4`, box: [-1.5, -2.35, 1.7, 0.5], paint: (c) => P.house(c, look, 4) },
      { name: `house${i}-5`, box: [-1.6, -3.55, 1.6, 0.55], paint: (c) => P.house(c, look, 5) },
      { name: `gate${i}`, box: [-0.45, -1.75, 0.45, 0.5], paint: (c) => P.gate(c, look) },
      { name: `bot${i}`, box: [-0.48, -0.32, 0.48, 0.32], paint: (c) => P.botTag(c, look) },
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
