import type Phaser from 'phaser';
import { CELL } from './ground';

/** Anéis abertos ao mesmo tempo. Passou disso, o mais novo toma o lugar do mais velho. */
const MANY = 64;
const POINTS = 10;

/**
 * Anéis que se abrem na água: onde a pá do remo empurra, atrás das jangadas e onde algo cai. Lista de tamanho fixo e
 * nenhum objeto novo por quadro.
 */
export class Wake {
  private readonly x = new Float32Array(MANY);
  private readonly y = new Float32Array(MANY);
  private readonly size = new Float32Array(MANY);
  private readonly age = new Float32Array(MANY).fill(9);
  private readonly life = new Float32Array(MANY).fill(1);
  private next = 0;

  add(x: number, y: number, size: number, life = 1.1): void {
    const i = this.next;
    this.next = (i + 1) % MANY;
    this.x[i] = x;
    this.y[i] = y;
    this.size[i] = size;
    this.age[i] = 0;
    this.life[i] = life;
  }

  draw(g: Phaser.GameObjects.Graphics, dt: number): void {
    for (let i = 0; i < MANY; i++) {
      const k = (this.age[i] += dt) / this.life[i];
      if (k >= 1) continue;
      // Abre rápido e vai parando, cada vez mais fino.
      const r = this.size[i] * (0.25 + 0.75 * (1 - (1 - k) * (1 - k))) * CELL;
      g.lineStyle(CELL * 0.075 * (1 - 0.6 * k), 0xf2fdff, 0.7 * (1 - k));
      g.beginPath();
      for (let a = 0; a <= POINTS * 2; a++) {
        const t = (a / POINTS) * Math.PI;
        const px = this.x[i] * CELL + Math.cos(t) * r;
        const py = this.y[i] * CELL + Math.sin(t) * r * 0.46;
        if (a) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
      g.strokePath();
    }
  }
  clear(): void {
    this.age.fill(9);
  }
}
