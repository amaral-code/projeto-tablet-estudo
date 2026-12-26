import Phaser from 'phaser';
import { ART, type Atlas } from './art/atlas';
import { CELL } from './ground';

export const SCALE = CELL / ART;
const TOP = 1e6;
/** Imagens livres que continuam na lista de desenho, para as que vão e voltam o tempo todo. O resto sai dela. */
const SPARE = 40;

/** Imagens reaproveitadas: criar e destruir durante a partida causaria engasgos. */
export class Pool {
  private readonly free: Phaser.GameObjects.Image[] = [];
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly key: string,
    private readonly atlas: Atlas,
  ) {}

  take(frame: string): Phaser.GameObjects.Image {
    const img = this.free.pop() ?? this.scene.add.image(0, 0, this.key, frame);
    if (!img.displayList) img.addToDisplayList();
    img.setActive(true).setVisible(true).setAlpha(1).setAngle(0).setFlipX(false).clearTint();
    img.setTintMode(Phaser.TintModes.MULTIPLY);
    return this.dress(img, frame).setScale(SCALE);
  }
  /** Troca o desenho e acerta o ponto de apoio. */
  dress(img: Phaser.GameObjects.Image, frame: string): Phaser.GameObjects.Image {
    const f = this.atlas.frames.get(frame);
    if (!f) throw new Error(`peça inexistente: ${frame}`);
    return img.setFrame(frame).setOrigin(f.ox, f.oy);
  }
  give(img: Phaser.GameObjects.Image): void {
    img.setActive(false).setVisible(false);
    if (this.free.length > SPARE) img.removeFromDisplayList();
    this.free.push(img);
  }
}

/** Número curto feito com os algarismos do atlas, para não criar uma textura por texto. */
export class Label {
  private readonly parts: Phaser.GameObjects.Image[] = [];
  private text = '';
  constructor(private readonly pool: Pool) {}

  set(text: string, x: number, y: number, size: number, depth: number, alpha = 1, tint = 0xffffff): void {
    if (text !== this.text) {
      this.text = text;
      while (this.parts.length > text.length) this.pool.give(this.parts.pop()!);
      for (let i = 0; i < text.length; i++) {
        if (i < this.parts.length) this.pool.dress(this.parts[i], `g${text[i]}`);
        else this.parts.push(this.pool.take(`g${text[i]}`));
      }
    }
    const step = size * CELL * 0.46;
    let cx = x - ((text.length - 1) * step) / 2;
    for (const p of this.parts) {
      p.setPosition(cx, y).setScale(SCALE * size).setDepth(depth).setAlpha(alpha).setTint(tint);
      cx += step;
    }
  }
  clear(): void {
    for (const p of this.parts) this.pool.give(p);
    this.parts.length = 0;
    this.text = '';
  }
}

interface Bit {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  age: number;
  life: number;
  from: number;
  to: number;
  gravity: number;
}
interface Float {
  label: Label;
  icon: Phaser.GameObjects.Image | null;
  text: string;
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  tint: number;
}
interface Flight {
  img: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  age: number;
  life: number;
  arc: number;
  turn: boolean;
}

/** Poeira, lascas, corações, números e coisas voando. Só enfeite: usa sorteio próprio, fora das regras. */
export class Effects {
  private bits: Bit[] = [];
  private floats: Float[] = [];
  private flights: Flight[] = [];

  constructor(private readonly pool: Pool) {}

  burst(frame: string, x: number, y: number, n: number, o: { speed: number; up?: number; life?: number; from?: number; to?: number; gravity?: number; height?: number; tint?: number }): void {
    if (this.bits.length > 260) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = o.speed * (0.5 + Math.random() * 0.7) * CELL;
      const img = this.pool.take(frame);
      if (o.tint !== undefined) img.setTint(o.tint);
      this.bits.push({
        img,
        x: x * CELL,
        y: y * CELL,
        z: (o.height ?? 0) * CELL,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.6,
        vz: (o.up ?? 0) * CELL * (0.7 + Math.random() * 0.6),
        spin: (Math.random() - 0.5) * 500,
        age: 0,
        life: (o.life ?? 0.5) * (0.7 + Math.random() * 0.6),
        from: o.from ?? 1,
        to: o.to ?? 0.2,
        gravity: (o.gravity ?? 0) * CELL,
      });
    }
  }
  dust(x: number, y: number, big = false): void {
    this.burst('puff', x, y, big ? 14 : 6, { speed: big ? 3.2 : 1.6, up: 0.8, life: big ? 0.75 : 0.45, from: big ? 1.7 : 1, to: 0.1 });
  }
  number(text: string, x: number, y: number, icon: string | null, size = 0.62, tint = 0xffffff): void {
    if (this.floats.length > 26) return;
    this.floats.push({
      label: new Label(this.pool),
      icon: icon ? this.pool.take(icon) : null,
      text,
      x: (x + (Math.random() - 0.5) * 0.5) * CELL,
      y: y * CELL,
      age: 0,
      life: 0.85,
      size,
      tint,
    });
  }
  fly(frame: string, x0: number, y0: number, x1: number, y1: number, life: number, arc: number, turn = false): void {
    if (this.flights.length > 80) return;
    this.flights.push({ img: this.pool.take(frame), x0, y0, x1, y1, age: 0, life, arc, turn });
  }

  update(dt: number): void {
    this.bits = this.bits.filter((b) => {
      b.age += dt;
      if (b.age >= b.life) {
        this.pool.give(b.img);
        return false;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 1 - 2.5 * dt;
      b.vy *= 1 - 2.5 * dt;
      b.z = Math.max(0, b.z + b.vz * dt);
      b.vz -= b.gravity * dt;
      const k = b.age / b.life;
      b.img
        .setPosition(b.x, b.y - b.z)
        .setScale(SCALE * (b.from + (b.to - b.from) * k))
        .setAngle(b.img.angle + b.spin * dt)
        .setAlpha(k > 0.7 ? (1 - k) / 0.3 : 1)
        .setDepth(TOP);
      return true;
    });
    this.floats = this.floats.filter((f) => {
      f.age += dt;
      if (f.age >= f.life) {
        f.label.clear();
        if (f.icon) this.pool.give(f.icon);
        return false;
      }
      const k = f.age / f.life;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : Math.max(1, 1.2 - (k - 0.15) * 1.4);
      const y = f.y - (1 - (1 - k) * (1 - k)) * CELL * 1.15;
      const alpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      const dx = f.icon ? -0.26 * CELL * f.size : 0;
      f.label.set(f.text, f.x + dx, y, f.size * pop, TOP + 10, alpha, f.tint);
      f.icon?.setPosition(f.x + dx + CELL * f.size * (0.32 + 0.23 * f.text.length), y).setScale(SCALE * f.size * pop).setDepth(TOP + 10).setAlpha(alpha);
      return true;
    });
    this.flights = this.flights.filter((f) => {
      f.age += dt;
      if (f.age >= f.life) {
        this.pool.give(f.img);
        return false;
      }
      const k = f.age / f.life;
      const lift = 4 * k * (1 - k) * f.arc;
      f.img
        .setPosition((f.x0 + (f.x1 - f.x0) * k) * CELL, (f.y0 + (f.y1 - f.y0) * k - lift) * CELL)
        .setDepth(TOP + 5)
        .setScale(SCALE * (f.turn ? 1 : 0.62));
      if (f.turn) f.img.setRotation(Math.atan2(f.y1 - f.y0, f.x1 - f.x0));
      return true;
    });
  }

  clear(): void {
    for (const b of this.bits) this.pool.give(b.img);
    for (const f of this.flights) this.pool.give(f.img);
    for (const f of this.floats) {
      f.label.clear();
      if (f.icon) this.pool.give(f.icon);
    }
    this.bits = [];
    this.flights = [];
    this.floats = [];
  }
}
