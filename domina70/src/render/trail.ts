import type Phaser from 'phaser';
import type { Match } from '../sim/types';
import { SCALE, type Pool } from './fx';
import { CELL } from './ground';

/** Distância entre as marcas, até onde o rastro vai a partir do herói, e de quanto em quanto ele procura o caminho. */
const GAP = 0.95;
const REACH = 9;
const THINK_SEC = 0.3;
/** Cor da saída de um desastre, por cima do amarelo da seta. */
export const SAFE = 0x6bff8e;

/**
 * Rastro no chão até o próximo passo, para quem está aprendendo. A seta aponta em linha reta e mandava contra a muralha;
 * o rastro contorna. As marcas são contadas a partir do destino, então ficam paradas no chão enquanto a pessoa anda.
 */
export class Trail {
  private readonly marks: Phaser.GameObjects.Image[] = [];
  /** Pontos do caminho, do destino até o herói: x, y, x, y… */
  private line: number[] = [];
  private from = -1;
  private to = -1;
  private wait = 0;

  constructor(private readonly pool: Pool, private readonly calm: boolean) {}

  update(m: Match, hero: { x: number; y: number; raft?: unknown } | null, goal: { x: number; y: number; flee?: boolean } | null, clock: number, dt: number): void {
    this.wait -= dt;
    if (!hero || !goal) this.line = [];
    else if (this.wait <= 0) {
      this.wait = THINK_SEC;
      const w = m.map.w;
      const a = Math.floor(hero.y) * w + Math.floor(hero.x);
      const b = Math.floor(goal.y) * w + Math.floor(goal.x);
      if (a !== this.from || b !== this.to) {
        this.from = a;
        this.to = b;
        const cells = m.paths.find(hero.x, hero.y, goal.x, goal.y);
        this.line = [];
        // Fugindo não pode faltar rastro: sem caminho a pé, vai em linha reta, de jangada.
        if (!cells && goal.flee) this.line = [goal.x, goal.y, hero.x, hero.y];
        if (cells && cells.length > 2) for (let i = cells.length - 1; i >= 0; i--) this.line.push((cells[i] % w) + 0.5, Math.floor(cells[i] / w) + 0.5);
      }
    }
    let used = 0;
    const flee = goal?.flee === true;
    const big = flee ? 1.6 : 1;
    if (hero && this.line.length) {
      let left = GAP * 1.4;
      for (let i = 2; i < this.line.length; i += 2) {
        const ax = this.line[i - 2];
        const ay = this.line[i - 1];
        const dx = this.line[i] - ax;
        const dy = this.line[i + 1] - ay;
        const len = Math.hypot(dx, dy);
        while (left <= len) {
          const x = ax + (dx * left) / len;
          const y = ay + (dy * left) / len;
          left += GAP;
          const d = Math.hypot(x - hero.x, y - hero.y);
          if (d > REACH || d < 0.9) continue;
          const img = this.marks[used] ?? (this.marks[used] = this.pool.take('arrow').setOrigin(0.5));
          used++;
          // Um brilho corre na direção do destino; a marca em si não sai do lugar.
          const glow = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 5 - d * 1.4);
          const edge = Math.min(1, (d - 0.9) / 0.8, (REACH - d) / 2.5);
          img
            .setPosition(x * CELL, y * CELL)
            .setRotation(Math.atan2(-dy, -dx) - Math.PI / 2)
            .setScale(SCALE * 0.8 * big, SCALE * 0.62 * big)
            .setTint(flee ? SAFE : 0xffffff)
            .setDepth(-2)
            .setAlpha(edge * (flee ? 0.75 + 0.25 * glow : 0.45 + 0.5 * glow));
        }
        left -= len;
      }
    }
    while (this.marks.length > used) this.pool.give(this.marks.pop()!);
  }

  clear(): void {
    this.line = [];
    this.from = this.to = -1;
    while (this.marks.length) this.pool.give(this.marks.pop()!);
  }
}
