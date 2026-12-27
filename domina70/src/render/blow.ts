import { BLOW_BITS, FEEL } from '../config/feel';
import type { Atlas } from './art/atlas';
import { SCALE, type Effects, type Pool } from './fx';
import { CELL } from './ground';

type Img = ReturnType<Pool['take']>;

/** A estrela que marca onde o golpe pegou. */
class Star {
  img: Img | null = null;
  age = 0;
  size = 1;
}
/** Quem caiu: o corpo e a cara de dor voam juntos para trás. */
class Fallen {
  body: Img | null = null;
  face: Img | null = null;
  x = 0;
  y = 0;
  dir = 1;
  age = 0;
  sx = 1;
  sy = 1;
  hero = false;
  hit = false;
}

/**
 * O que o golpe deixa no ar: estrela, estilhaço da cor de quem apanhou e o corpo que voa. Só enfeite.
 * As fichas são reaproveitadas; nada é criado a cada quadro.
 */
export class Blows {
  private readonly stars: Star[] = [];
  private readonly fallen: Fallen[] = [];

  constructor(
    private readonly pool: Pool,
    private readonly atlas: Atlas,
    private readonly fx: Effects,
    /** Quem pediu menos movimento não vê corpo voando nem estrela crescendo. */
    private readonly still: boolean,
  ) {}

  /**
   * O golpe da pessoa. `x, y` é o peito de quem apanhou, e `dir` o lado para onde ele foi empurrado. A estrela
   * fica em `depth`, atrás do herói: o rosto dele nunca é tapado.
   */
  strike(of: keyof typeof BLOW_BITS, x: number, y: number, dir: number, strong: boolean, depth: number): void {
    const bits = BLOW_BITS[of];
    this.fx.burst(bits.piece, x, y, strong ? 8 : 4, { speed: strong ? 4.2 : 3, up: strong ? 2.6 : 1.8, wind: dir * 1.6, gravity: 8, life: strong ? 0.5 : 0.36, from: bits.piece === 'puff' ? 0.5 : 1.15, to: 0.25, tint: bits.tint });
    if (this.still) return;
    let s = this.stars.find((k) => !k.img);
    if (!s) this.stars.push((s = new Star()));
    s.age = 0;
    s.size = FEEL.star.size * (strong ? FEEL.blow.heavy : 1);
    s.img = this.pool.take('bam').setPosition(x * CELL, y * CELL).setDepth(depth).setAngle(Math.random() * 60);
  }

  /** O corpo sai da mão da cena e vira cena própria. Devolve falso quando já há gente demais no ar. */
  knock(body: Img, ouch: string, dir: number, hero = false): boolean {
    let live = 0;
    let f: Fallen | null = null;
    for (const k of this.fallen) {
      if (k.body) live++;
      else f = k;
    }
    if (live >= FEEL.knock.most && !hero) return false;
    if (!f) this.fallen.push((f = new Fallen()));
    f.body = body;
    f.x = body.x;
    f.y = body.y;
    f.dir = dir;
    f.age = 0;
    f.hero = hero;
    f.hit = false;
    f.sx = body.scaleX;
    f.sy = body.scaleY;
    body.clearTint();
    const p = this.atlas.need(ouch);
    f.face = this.pool.take(ouch).setFlipX(body.flipX).setOrigin(body.flipX ? 1 - p.ox : p.ox, p.oy).setDepth(body.depth + 0.01);
    return true;
  }

  update(dt: number): void {
    for (const s of this.stars) {
      if (!s.img) continue;
      s.age += dt;
      const k = s.age / FEEL.star.sec;
      if (k >= 1) {
        this.pool.give(s.img);
        s.img = null;
        continue;
      }
      // Já nasce grande, cresce um tanto e some: é o instante do contato.
      s.img.setScale(SCALE * s.size * (0.75 + 0.5 * k)).setAlpha(k > 0.5 ? (1 - k) * 2 : 1);
    }
    for (const f of this.fallen) {
      if (!f.body || !f.face) continue;
      const c = f.hero ? FEEL.hero : FEEL.knock;
      f.age += dt;
      const k = Math.min(1, f.age / c.sec);
      if (k >= 1) {
        // Poeira de quem caiu fica na altura dele: por cima de tudo, tapava o rosto do herói.
        this.fx.dust(f.x / CELL + (this.still ? 0 : f.dir * c.far), f.y / CELL - 0.15, false, f.body.depth);
        this.pool.give(f.body);
        this.pool.give(f.face);
        f.body = f.face = null;
        continue;
      }
      // O herói chega ao chão antes do fim, quica uma vez e fica deitado; os outros somem quando pousam.
      const air = f.hero ? 0.52 : 1;
      const p = Math.min(1, k / air);
      const go = this.still ? 0 : 1 - (1 - p) * (1 - p);
      const hop = k < air ? Math.sin(p * Math.PI) * c.high : k < air + 0.2 ? Math.sin(((k - air) / 0.2) * Math.PI) * c.high * 0.2 : 0;
      const x = f.x + f.dir * go * c.far * CELL;
      const y = f.y - (this.still ? 0 : hop * CELL);
      const fade = f.hero ? 0.14 : 0.28;
      const alpha = k > 1 - fade ? (1 - k) / fade : 1;
      if (f.hero && !f.hit && k >= air) {
        f.hit = true;
        this.fx.dust(x / CELL, f.y / CELL);
      }
      for (const img of [f.body, f.face]) img.setPosition(x, y).setAngle(f.dir * go * c.turn).setScale(f.sx, f.sy).setAlpha(alpha);
    }
  }

  clear(): void {
    for (const s of this.stars) if (s.img) this.pool.give(s.img);
    for (const f of this.fallen) {
      if (f.body) this.pool.give(f.body);
      if (f.face) this.pool.give(f.face);
    }
    this.stars.length = this.fallen.length = 0;
  }
}
