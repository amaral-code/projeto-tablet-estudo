import { AUDIO } from '../config/audio';
import { FEEL } from '../config/feel';
import type { Atlas } from './art/atlas';
import { SCALE, type Effects, type Pool } from './fx';
import { CELL } from './ground';

type Img = ReturnType<Pool['take']>;

/** Um pedaço da casa: a mesma imagem, mostrando só a parte dele. Posições em pixels do mapa. */
interface Chunk {
  img: Img;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  floor: number;
  down: boolean;
}
interface Fall {
  frame: string;
  whole: Img | null;
  chunks: Chunk[];
  x: number;
  y: number;
  age: number;
  tint: number;
  dust: number;
}

/**
 * A casa derrubada: encolhe como quem prende o ar, racha em pedaços que rolam para fora e vira poeira, no tempo do som
 * dela. Na regra ela já não existe; isto é só o desenho.
 */
export class Falls {
  private list: Fall[] = [];

  constructor(
    private readonly pool: Pool,
    private readonly atlas: Atlas,
    private readonly fx: Effects,
    private readonly still: boolean,
  ) {}

  start(frame: string, x: number, y: number, depth: number, tint: number): void {
    const whole = this.pool.take(frame).setPosition(x * CELL, (y + 0.35) * CELL).setDepth(depth);
    this.list.push({ frame, whole, chunks: [], x, y, age: 0, tint, dust: 0 });
  }

  update(dt: number): void {
    if (this.list.length === 0) return;
    const { prepSec } = FEEL.fall;
    const end = AUDIO.fallSec + 0.12;
    let gone = false;
    for (const f of this.list) {
      f.age += dt;
      if (f.age >= end) {
        this.fx.burst('puff', f.x, f.y + 0.2, 7, { speed: 2.2, up: 0.9, life: 0.6, from: 1, to: 0.1, spread: 1 });
        this.drop(f);
        gone = true;
        continue;
      }
      if (f.whole) {
        const k = Math.min(1, f.age / prepSec);
        if (this.still) {
          // Menos movimento: a casa só se apaga na poeira.
          f.whole.setAlpha(1 - f.age / end);
        } else {
          const hold = Math.sin((k * Math.PI) / 2);
          f.whole.setScale(SCALE * (1 + 0.1 * hold), SCALE * (1 - 0.16 * hold));
          if (k >= 1) this.shatter(f);
        }
      }
      for (const c of f.chunks) {
        c.vy += FEEL.fall.gravity * CELL * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y >= c.floor) {
          c.y = c.floor;
          // Quica uma vez, baixinho, e levanta poeira onde bateu.
          if (!c.down) this.fx.burst('puff', c.x / CELL, c.floor / CELL, 2, { speed: 1.3, up: 0.6, life: 0.5, from: 0.9, to: 0.1 });
          c.vy = c.down ? 0 : -c.vy * 0.28;
          c.vx *= 0.45;
          c.spin *= 0.3;
          c.down = true;
        }
        c.img.setPosition(c.x, c.y).setAngle(c.img.angle + c.spin * dt).setAlpha(Math.min(1, (end - f.age) / 0.2));
      }
      // Lascas na cor do dono, uma leva a cada tanto, enquanto os pedaços caem.
      f.dust -= dt;
      if (f.dust > 0 || f.age > AUDIO.fallSec * 0.8) continue;
      f.dust = 0.16;
      for (const side of [-1, 1]) this.fx.burst('puff', f.x + side * 1.1, f.y + 0.35, 2, { speed: 1.2, up: 0.5, life: 0.5, from: 1, to: 0.1 });
      if (!f.whole) this.fx.burst('chipStone', f.x, f.y - 0.6, 6, { speed: 3.6, up: 3.6, gravity: 9, life: 0.8, from: 1.7, to: 0.5, tint: f.tint, spread: 0.6 });
    }
    if (gone) this.list = this.list.filter((f) => f.age < end);
  }

  private shatter(f: Fall): void {
    const p = this.atlas.need(f.frame);
    const { cols, rows, out, up } = FEEL.fall;
    const w = p.w / cols;
    const h = p.h / rows;
    const depth = f.whole!.depth;
    this.pool.give(f.whole!);
    f.whole = null;
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        // O apoio da imagem vai para o meio do pedaço: ele gira em volta de si mesmo.
        const cx = (q + 0.5) * w;
        const cy = (r + 0.5) * h;
        const img = this.pool.take(f.frame);
        img.setCrop(q * w, r * h, w, h).setOrigin(cx / p.w, cy / p.h).setDepth(depth + (r * cols + q) * 0.001);
        const side = q - (cols - 1) / 2;
        const high = (rows - 1 - r) / Math.max(1, rows - 1);
        f.chunks.push({
          img,
          x: f.x * CELL + (cx - p.ox * p.w) * SCALE,
          y: (f.y + 0.35) * CELL + (cy - p.oy * p.h) * SCALE,
          vx: (side * out * (0.6 + high) + (Math.random() - 0.5) * 0.8) * CELL,
          vy: -up * (0.3 + high) * CELL * (0.8 + Math.random() * 0.4),
          spin: (side || Math.random() - 0.5) * (120 + high * 160),
          floor: (f.y + 0.3 + r * 0.06 - 0.12) * CELL,
          down: false,
        });
      }
    }
  }

  private drop(f: Fall): void {
    if (f.whole) this.pool.give(f.whole);
    // Sem o recorte, para a próxima vez que a imagem for usada.
    for (const c of f.chunks) this.pool.give(c.img.setCrop());
    f.whole = null;
    f.chunks.length = 0;
  }
  clear(): void {
    for (const f of this.list) this.drop(f);
    this.list.length = 0;
  }
}
