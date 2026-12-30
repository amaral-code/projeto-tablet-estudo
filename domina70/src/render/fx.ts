import Phaser from 'phaser';
import { ART, type Atlas, type Frame } from './art/atlas';
import { CELL } from './ground';

export const SCALE = CELL / ART;
const PAGE_KEY = 'folha';
export const pageKey = (i: number): string => `${PAGE_KEY}${i}`;
const TOP = 1e6;
/** Imagens livres que continuam na lista de desenho, para as que vão e voltam o tempo todo. O resto sai dela. */
const SPARE = 40;

/** Imagens reaproveitadas: criar e destruir durante a partida causaria engasgos. */
export class Pool {
  private readonly free: Phaser.GameObjects.Image[] = [];
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly atlas: Atlas,
  ) {}

  take(frame: string): Phaser.GameObjects.Image {
    const img = this.free.pop() ?? this.scene.add.image(0, 0, pageKey(this.atlas.need(frame).page), frame);
    if (!img.displayList) img.addToDisplayList();
    img.setActive(true).setVisible(true).setAlpha(1).setAngle(0).setFlipX(false).clearTint();
    img.setTintMode(Phaser.TintModes.MULTIPLY);
    // O ponto de apoio pode ter ficado virado da última vez: aqui ele sempre volta ao normal.
    const f = this.wear(img, frame);
    return img.setOrigin(f.ox, f.oy).setScale(SCALE);
  }
  /** Troca o desenho e acerta o ponto de apoio. Pedir o mesmo de novo não custa nada. */
  dress(img: Phaser.GameObjects.Image, frame: string): Phaser.GameObjects.Image {
    if (img.frame.name === frame) return img;
    const f = this.wear(img, frame);
    return img.setOrigin(f.ox, f.oy);
  }
  private wear(img: Phaser.GameObjects.Image, frame: string): Frame {
    const f = this.atlas.need(frame);
    const key = pageKey(f.page);
    // Compara a folha em si, não o nome dela: depois de `renew` há folha nova com nome antigo.
    if (img.texture !== this.scene.textures.get(key)) img.setTexture(key, frame);
    // Mesmo com o nome igual: a peça pode ter sido devolvida e pintada em outro canto da folha.
    else img.setFrame(frame);
    return f;
  }
  /** Folhas novas entre uma partida e outra. Quem continua na tela veste de novo a mesma peça; as livres somem. */
  renew(): void {
    for (const img of this.free) img.destroy();
    this.free.length = 0;
    const held = this.scene.children.list.filter((o): o is Phaser.GameObjects.Image => o.type === 'Image' && (o as Phaser.GameObjects.Image).texture.key.startsWith(PAGE_KEY));
    const worn = held.map((img) => img.frame.name);
    this.atlas.renew();
    held.forEach((img, i) => this.wear(img, worn[i]));
  }
  /** Ponto da peça que encosta no chão. */
  foot(frame: string): Frame {
    return this.atlas.need(frame);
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

/** Uma partícula. As que acabam voltam para a fila e são usadas de novo, com a mesma memória. */
class Bit {
  img: Phaser.GameObjects.Image | null = null;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  spin = 0;
  age = 0;
  life = 0;
  from = 0;
  to = 0;
  gravity = 0;
}
class Float {
  icon: Phaser.GameObjects.Image | null = null;
  text = '';
  x = 0;
  y = 0;
  age = 0;
  life = 0.85;
  size = 0;
  tint = 0;
  constructor(readonly label: Label) {}
}
class Flight {
  img: Phaser.GameObjects.Image | null = null;
  x0 = 0;
  y0 = 0;
  x1 = 0;
  y1 = 0;
  age = 0;
  life = 0;
  arc = 0;
  turn = false;
}

/** Lista que se reaproveita: os `live` primeiros estão em uso, o resto espera a vez. */
class Bunch<T> {
  live = 0;
  readonly all: T[] = [];
  constructor(private readonly make: () => T) {}

  add(): T {
    if (this.live === this.all.length) this.all.push(this.make());
    return this.all[this.live++];
  }
  /** Tira o item da posição `i`: o último em uso toma o lugar dele. */
  drop(i: number): void {
    const last = --this.live;
    const gone = this.all[i];
    this.all[i] = this.all[last];
    this.all[last] = gone;
  }
}

export interface Burst {
  speed: number;
  up?: number;
  life?: number;
  from?: number;
  to?: number;
  gravity?: number;
  height?: number;
  tint?: number;
  /** Empurrão de lado, em células por segundo. */
  wind?: number;
  /** A que distância do centro cada pedaço já nasce, em células: abre um anel em vez de uma bola na cara de alguém. */
  spread?: number;
  /** Não gira: letra e o que precisa ser lido. */
  level?: boolean;
}

/** Poeira, lascas, corações, números e coisas voando. Só enfeite: usa sorteio próprio, fora das regras. */
export class Effects {
  /** Fração das partículas que nascem. Número e moeda voando sempre aparecem: informam. */
  amount = 1;
  private readonly bits = new Bunch(() => new Bit());
  private readonly floats: Bunch<Float>;
  private readonly flights = new Bunch(() => new Flight());

  constructor(private readonly pool: Pool) {
    this.floats = new Bunch(() => new Float(new Label(pool)));
  }

  /** Sem `depth`, sai por cima de tudo. */
  burst(frame: string, x: number, y: number, n: number, o: Burst, depth = TOP): void {
    // A parte quebrada vira sorteio: com 30%, uma faísca sozinha aparece três vezes em dez.
    const many = this.amount < 1 ? Math.floor(n * this.amount + Math.random()) : n;
    for (let i = 0; i < many && this.bits.live <= 260; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = o.speed * (0.5 + Math.random() * 0.7) * CELL;
      const b = this.bits.add();
      b.img = this.pool.take(frame).setDepth(depth);
      if (o.tint !== undefined) b.img.setTint(o.tint);
      const out = (o.spread ?? 0) * CELL * (0.4 + Math.random() * 0.8);
      b.x = x * CELL + Math.cos(a) * out;
      b.y = y * CELL + Math.sin(a) * out * 0.6;
      b.z = (o.height ?? 0) * CELL;
      b.vx = Math.cos(a) * v + (o.wind ?? 0) * CELL;
      b.vy = Math.sin(a) * v * 0.6;
      b.vz = (o.up ?? 0) * CELL * (0.7 + Math.random() * 0.6);
      b.spin = o.level ? 0 : (Math.random() - 0.5) * 500;
      b.age = 0;
      b.life = (o.life ?? 0.5) * (0.7 + Math.random() * 0.6);
      b.from = o.from ?? 1;
      b.to = o.to ?? 0.2;
      b.gravity = (o.gravity ?? 0) * CELL;
    }
  }
  dust(x: number, y: number, big = false, depth = TOP): void {
    this.burst('puff', x, y, big ? 11 : 6, big ? DUST_BIG : DUST, depth);
  }
  number(text: string, x: number, y: number, icon: string | null, size = 0.62, tint = 0xffffff): void {
    if (this.floats.live > 26) return;
    const f = this.floats.add();
    f.icon = icon ? this.pool.take(icon) : null;
    f.text = text;
    f.x = (x + (Math.random() - 0.5) * 0.5) * CELL;
    f.y = y * CELL;
    f.age = 0;
    f.size = size;
    f.tint = tint;
  }
  fly(frame: string, x0: number, y0: number, x1: number, y1: number, life: number, arc: number, turn = false): void {
    if (this.flights.live > 80) return;
    const f = this.flights.add();
    f.img = this.pool.take(frame);
    f.x0 = x0;
    f.y0 = y0;
    f.x1 = x1;
    f.y1 = y1;
    f.age = 0;
    f.life = life;
    f.arc = arc;
    f.turn = turn;
  }

  update(dt: number): void {
    const drag = 1 - 2.5 * dt;
    for (let i = this.bits.live - 1; i >= 0; i--) {
      const b = this.bits.all[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.endBit(i);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= drag;
      b.vy *= drag;
      b.z = Math.max(0, b.z + b.vz * dt);
      b.vz -= b.gravity * dt;
      const k = b.age / b.life;
      const img = b.img!;
      img
        .setPosition(b.x, b.y - b.z)
        .setScale(SCALE * (b.from + (b.to - b.from) * k))
        .setAngle(img.angle + b.spin * dt)
        .setAlpha(k > 0.7 ? (1 - k) / 0.3 : 1);
    }
    for (let i = this.floats.live - 1; i >= 0; i--) {
      const f = this.floats.all[i];
      f.age += dt;
      if (f.age >= f.life) {
        this.endFloat(i);
        continue;
      }
      const k = f.age / f.life;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : Math.max(1, 1.2 - (k - 0.15) * 1.4);
      const y = f.y - (1 - (1 - k) * (1 - k)) * CELL * 1.15;
      const alpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      const dx = f.icon ? -0.26 * CELL * f.size : 0;
      f.label.set(f.text, f.x + dx, y, f.size * pop, TOP + 10, alpha, f.tint);
      f.icon?.setPosition(f.x + dx + CELL * f.size * (0.32 + 0.23 * f.text.length), y).setScale(SCALE * f.size * pop).setDepth(TOP + 10).setAlpha(alpha);
    }
    for (let i = this.flights.live - 1; i >= 0; i--) {
      const f = this.flights.all[i];
      f.age += dt;
      if (f.age >= f.life) {
        this.endFlight(i);
        continue;
      }
      const k = f.age / f.life;
      const lift = 4 * k * (1 - k) * f.arc;
      const img = f.img!;
      img
        .setPosition((f.x0 + (f.x1 - f.x0) * k) * CELL, (f.y0 + (f.y1 - f.y0) * k - lift) * CELL)
        .setDepth(TOP + 5)
        .setScale(SCALE * (f.turn ? 1 : 0.62));
      if (f.turn) img.setRotation(Math.atan2(f.y1 - f.y0, f.x1 - f.x0));
    }
  }

  private endBit(i: number): void {
    const b = this.bits.all[i];
    this.pool.give(b.img!);
    b.img = null;
    this.bits.drop(i);
  }
  private endFloat(i: number): void {
    const f = this.floats.all[i];
    f.label.clear();
    if (f.icon) this.pool.give(f.icon);
    f.icon = null;
    this.floats.drop(i);
  }
  private endFlight(i: number): void {
    const f = this.flights.all[i];
    this.pool.give(f.img!);
    f.img = null;
    this.flights.drop(i);
  }

  clear(): void {
    while (this.bits.live) this.endBit(this.bits.live - 1);
    while (this.floats.live) this.endFloat(this.floats.live - 1);
    while (this.flights.live) this.endFlight(this.flights.live - 1);
  }
}

const DUST: Burst = { speed: 1.6, up: 0.8, life: 0.45, from: 1, to: 0.1 };
const DUST_BIG: Burst = { speed: 2.9, up: 0.6, life: 0.7, from: 1.25, to: 0.1, spread: 0.7 };
