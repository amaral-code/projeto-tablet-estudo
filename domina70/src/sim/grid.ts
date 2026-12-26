import type { Unit } from './types';

/** Grade espacial: acha vizinhos sem comparar todos com todos. Refeita uma vez por passo. */
export class SpatialGrid {
  private readonly cols: number;
  private readonly rows: number;
  private readonly head: Int32Array;
  private next = new Int32Array(512);
  private items: Unit[] = [];

  constructor(w: number, h: number, private readonly size = 3) {
    this.cols = Math.ceil(w / size);
    this.rows = Math.ceil(h / size);
    this.head = new Int32Array(this.cols * this.rows);
  }

  rebuild(units: Unit[]): void {
    this.head.fill(-1);
    this.items = units;
    if (this.next.length < units.length) this.next = new Int32Array(units.length * 2);
    // De trás para a frente: a leitura sai na ordem da lista, sempre igual.
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      // Animal com gente em cima não é alvo: quem apanha é o herói.
      if (!u.alive || u.rider >= 0) continue;
      const k = this.key(u.x, u.y);
      this.next[i] = this.head[k];
      this.head[k] = i;
    }
  }

  forNear(x: number, y: number, r: number, visit: (u: Unit, d2: number) => void): void {
    const x0 = this.col(x - r);
    const x1 = this.col(x + r);
    const y0 = this.row(y - r);
    const y1 = this.row(y + r);
    const r2 = r * r;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (let i = this.head[cy * this.cols + cx]; i >= 0; i = this.next[i]) {
          const u = this.items[i];
          if (!u.alive) continue;
          const d2 = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y);
          if (d2 <= r2) visit(u, d2);
        }
      }
    }
  }

  private col(x: number): number {
    return Math.min(this.cols - 1, Math.max(0, Math.floor(x / this.size)));
  }
  private row(y: number): number {
    return Math.min(this.rows - 1, Math.max(0, Math.floor(y / this.size)));
  }
  private key(x: number, y: number): number {
    return this.row(y) * this.cols + this.col(x);
  }
}
