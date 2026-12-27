import type Phaser from 'phaser';
import type { Pool } from './fx';
import { CELL } from './ground';

/** Lado de um bloco, e quanto se desenha além da beira da tela, em células. */
const SIDE = 6;
const MARGIN = 2.5;
/** Abaixo desta altura é coisa deitada no chão: flor, areia, estrada. */
const FLAT = -800;

/** Uma peça parada do mapa. Só tem imagem enquanto o bloco dela está perto da câmera. */
export interface Prop {
  frame: string;
  x: number;
  y: number;
  scale: number;
  depth: number;
  /** Miudeza: de longe vira pontinho e some. */
  trim: boolean;
  img: Phaser.GameObjects.Image | null;
}

/**
 * Árvores, pedras, enfeites, estradas e pontes. O mapa é dividido em blocos: os que estão longe da câmera
 * não têm imagem nenhuma, e as imagens que sobram vestem o bloco que acabou de entrar.
 */
export class Scenery {
  private blocks: Prop[][] = [];
  private shown: Uint8Array = new Uint8Array(0);
  private cols = 0;
  private rows = 0;
  private w = 0;
  /** O que o desastre fez com cada célula: enfeite de chão debaixo d'água não aparece. */
  private tide: Uint8Array = new Uint8Array(0);

  private bare = false;

  constructor(private readonly pool: Pool) {}

  open(w: number, h: number, tide: Uint8Array): void {
    this.w = w;
    this.tide = tide;
    this.bare = false;
    this.cols = Math.ceil(w / SIDE);
    this.rows = Math.ceil(h / SIDE);
    this.blocks = Array.from({ length: this.cols * this.rows }, () => []);
    this.shown = new Uint8Array(this.cols * this.rows);
  }

  add(frame: string, x: number, y: number, scale: number, depth: number, trim = false): Prop {
    const p: Prop = { frame, x, y, scale, depth, trim, img: null };
    const col = Math.min(this.cols - 1, Math.max(0, Math.floor(x / SIDE)));
    const row = Math.min(this.rows - 1, Math.max(0, Math.floor(y / SIDE)));
    const b = row * this.cols + col;
    this.blocks[b].push(p);
    if (this.shown[b]) this.show(p);
    return p;
  }
  /** Troca o desenho, com ou sem imagem na tela. */
  dress(p: Prop, frame: string): void {
    p.frame = frame;
    if (p.img) this.pool.dress(p.img, frame);
  }

  private show(p: Prop): void {
    if (this.bare && p.trim) return;
    p.img = this.pool.take(p.frame).setPosition(p.x * CELL, p.y * CELL).setScale(p.scale).setDepth(p.depth);
    if (p.depth < FLAT && this.tide[Math.floor(p.y) * this.w + Math.floor(p.x)]) p.img.setVisible(false);
  }
  private toggle(p: Prop, on: boolean): void {
    if (on) this.show(p);
    else if (p.img) {
      this.pool.give(p.img);
      p.img = null;
    }
  }
  /** A água ou o gelo cobriu ou soltou estas células. */
  soak(cells: readonly number[]): void {
    const blocks = new Set<number>();
    for (const c of cells) blocks.add(Math.floor(Math.floor(c / this.w) / SIDE) * this.cols + Math.floor((c % this.w) / SIDE));
    for (const b of blocks) {
      if (!this.shown[b]) continue;
      for (const p of this.blocks[b]) if (p.depth < FLAT) p.img?.setVisible(!this.tide[Math.floor(p.y) * this.w + Math.floor(p.x)]);
    }
  }

  /** Mostra os blocos que a câmera alcança e solta os outros. Só trabalha quando algum entra ou sai. */
  update(view: Phaser.Geom.Rectangle, far: boolean): void {
    if (far !== this.bare) {
      this.bare = far;
      this.blocks.forEach((list, b) => {
        if (this.shown[b]) for (const p of list) if (p.trim) this.toggle(p, !far);
      });
    }
    const x0 = Math.floor((view.x / CELL - MARGIN) / SIDE);
    const x1 = Math.floor((view.right / CELL + MARGIN) / SIDE);
    const y0 = Math.floor((view.y / CELL - MARGIN) / SIDE);
    const y1 = Math.floor((view.bottom / CELL + MARGIN) / SIDE);
    // Primeiro solta, depois veste: as imagens de quem saiu servem para quem entrou.
    for (let k = 0; k < 2; k++) {
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const b = row * this.cols + col;
          const near = col >= x0 && col <= x1 && row >= y0 && row <= y1 ? 1 : 0;
          if (near === this.shown[b] || near !== k) continue;
          this.shown[b] = near;
          for (const p of this.blocks[b]) {
            this.toggle(p, near === 1);
          }
        }
      }
    }
  }

  clear(): void {
    for (const list of this.blocks) for (const p of list) if (p.img) this.pool.give(p.img);
    this.blocks = [];
  }
}
