import { LAND, WATER } from './types';
import { MAGMA } from './water';

/** Quanto a mais custa cada célula de água de jangada, e o tempo de embarcar. */
const RAFT_COST = 1.3;
const BOARD_COST = 4;
/** Por célula de mar aberto da beirada: há tubarão lá. */
const DEEP_COST = 7;
/** Chão livre, beira e miolo de construção. O miolo é sólido: atravessar só quando não há mesmo outro jeito. */
const TOLL = [0, 9, 60] as const;

/** Busca de caminho A* na grade, com 8 direções e sem cortar canto. Reaproveita a memória entre buscas. */
export class PathFinder {
  private readonly g: Float64Array;
  private readonly f: Float64Array;
  private readonly from: Int32Array;
  private readonly stamp: Int32Array;
  private readonly closed: Int32Array;
  private readonly heap: Int32Array;
  private heapSize = 0;
  private run = 0;
  /** Água, montanha e muralha: não passa. A muralha muda durante a partida. */
  readonly blocked: Uint8Array;
  /** Água e gelo: passa quem está de jangada. */
  readonly float: Uint8Array;
  /** Construções (1 beira, 2 miolo): dá para mirar nelas, mas o caminho desvia. */
  readonly building: Uint8Array;
  deep: Uint8Array | null = null;

  constructor(
    private readonly w: number,
    private readonly h: number,
    terrain: Uint8Array,
    water: Uint8Array,
    private readonly nodeAt: Int16Array,
    /** Número da terra firme de cada célula: de uma para outra só se vai de jangada. */
    private readonly land: Uint8Array,
  ) {
    const n = w * h;
    this.blocked = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.blocked[i] = terrain[i] === LAND ? 0 : 1;
    this.float = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.float[i] = terrain[i] === WATER && water[i] !== MAGMA ? 1 : 0;
    this.building = new Uint8Array(n);
    this.g = new Float64Array(n);
    this.f = new Float64Array(n);
    this.from = new Int32Array(n);
    this.stamp = new Int32Array(n);
    this.closed = new Int32Array(n);
    this.heap = new Int32Array(n * 8);
  }

  walkable(x: number, y: number, raft = false): boolean {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return false;
    const c = cy * this.w + cx;
    return this.blocked[c] === 0 || (raft && this.float[c] === 1);
  }

  /** A terra firme de um ponto; 0 na água. */
  landAt(x: number, y: number): number {
    return this.land[Math.floor(y) * this.w + Math.floor(x)];
  }

  /** Linha reta livre de água, montanha, muralha e construção, com folga para o corpo. */
  clear(x0: number, y0: number, x1: number, y1: number, raft = false): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.01) return true;
    const steps = Math.ceil(len / 0.4);
    const ox = (-dy / len) * 0.32;
    const oy = (dx / len) * 0.32;
    for (let i = 1; i <= steps; i++) {
      const x = x0 + (dx * i) / steps;
      const y = y0 + (dy * i) / steps;
      if (!this.walkable(x + ox, y + oy, raft) || !this.walkable(x - ox, y - oy, raft)) return false;
      // Construção no meio obriga a contornar; a do próprio destino, não.
      if (this.building[Math.floor(y) * this.w + Math.floor(x)] && (x - x1) * (x - x1) + (y - y1) * (y - y1) > 5.3) return false;
    }
    return true;
  }

  /** Lista de células do início ao destino, ou null se não há caminho. Com `raft`, a água também conta. */
  find(sx: number, sy: number, tx: number, ty: number, raft = false): number[] | null {
    const { w, h, blocked, float, building, g, f, from, stamp, closed } = this;
    const here = Math.floor(sy) * w + Math.floor(sx);
    const start = raft && float[here] ? here : this.nearestLand(sx, sy);
    const goal = this.nearestLand(tx, ty);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [goal];
    // A pé não se passa de uma terra para outra: responde na hora, sem procurar no mapa inteiro.
    // Mar congelado não tem número de terra: aí procura.
    if (!raft && this.land[start] && this.land[goal] && this.land[start] !== this.land[goal]) return null;
    const run = ++this.run;
    this.heapSize = 0;
    const gx = goal % w;
    const gy = (goal - gx) / w;
    stamp[start] = run;
    g[start] = 0;
    from[start] = -1;
    f[start] = this.guess(start % w, Math.floor(start / w), gx, gy);
    this.push(start);
    while (this.heapSize > 0) {
      const c = this.pop();
      if (closed[c] === run) continue;
      closed[c] = run;
      if (c === goal) {
        const out: number[] = [];
        for (let k = c; k !== -1; k = from[k]) out.push(k);
        return out.reverse();
      }
      const cx = c % w;
      const cy = (c - cx) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          const wet = raft && float[n] === 1;
          if ((blocked[n] && !wet) || closed[n] === run) continue;
          const diagonal = dx !== 0 && dy !== 0;
          if (diagonal) {
            const a = cy * w + nx;
            const b = ny * w + cx;
            if ((blocked[a] && !(raft && float[a])) || (blocked[b] && !(raft && float[b]))) continue;
          }
          const cost =
            g[c] + (diagonal ? 1.41421356 : 1) + (this.nodeAt[n] >= 0 ? 3 : 0) + TOLL[building[n]] + (wet ? RAFT_COST + (float[c] ? 0 : BOARD_COST) + (this.deep && this.deep[n] ? DEEP_COST : 0) : 0);
          if (stamp[n] === run && cost >= g[n]) continue;
          stamp[n] = run;
          g[n] = cost;
          from[n] = c;
          f[n] = cost + this.guess(nx, ny, gx, gy);
          this.push(n);
        }
      }
    }
    return null;
  }

  private nearestLand(x: number, y: number): number {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    for (let r = 0; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && ny >= 0 && nx < this.w && ny < this.h && !this.blocked[ny * this.w + nx]) {
            return ny * this.w + nx;
          }
        }
      }
    }
    return -1;
  }

  private guess(x: number, y: number, gx: number, gy: number): number {
    const dx = Math.abs(x - gx);
    const dy = Math.abs(y - gy);
    return dx > dy ? dx + 0.41421356 * dy : dy + 0.41421356 * dx;
  }

  private push(c: number): void {
    const { heap, f } = this;
    let i = this.heapSize++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[heap[p]] <= f[c]) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = c;
  }

  private pop(): number {
    const { heap, f } = this;
    const top = heap[0];
    const last = heap[--this.heapSize];
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= this.heapSize) break;
      if (k + 1 < this.heapSize && f[heap[k + 1]] < f[heap[k]]) k++;
      if (f[heap[k]] >= f[last]) break;
      heap[i] = heap[k];
      i = k;
    }
    heap[i] = last;
    return top;
  }
}
