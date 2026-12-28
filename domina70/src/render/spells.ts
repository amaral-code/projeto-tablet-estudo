import type Phaser from 'phaser';
import { powerOf, type PowerIcon, type PowerId, type PowerKind } from '../config/powers';
import type { HoldId, PropId } from './art/props';
import { SCALE, type Effects, type Pool } from './fx';
import { CELL } from './ground';

const TOP = 1e6;
const TAU = Math.PI * 2;
/** A mesma conta de profundidade da cena: quem está mais embaixo fica na frente. */
const depthOf = (y: number): number => y * 10;
export interface Spot {
  x: number;
  y: number;
}
type Img = Phaser.GameObjects.Image;

/** Como cada poder aparece. Quem não está em `BY_ID` usa o jeito do desenho do botão; sem ele, o do tipo. */
type Act = 'erguer' | 'curar' | 'crescer' | 'escudo' | 'correr' | 'chamar' | 'martelo' | 'girar' | 'corte' | 'cristais' | 'explodir' | 'rachar' | 'prender' | 'mola' | 'mare' | 'puxar' | 'soprar' | 'lancas' | 'manada' | 'chamas' | 'amigo' | 'nada';
interface Look {
  act: Act;
  /** Peça que faz o papel principal. Sem ela, é o desenho do botão. */
  prop?: `mg-${PropId}`;
  color: number;
}
const BY_KIND: Record<PowerKind, Look> = {
  heal: { act: 'curar', color: 0x7fe08f },
  chop: { act: 'girar', color: 0xffb268 },
  blow: { act: 'mola', color: 0xffe08a },
  rain: { act: 'nada', color: 0xffe08a },
  befriend: { act: 'amigo', color: 0xff9bbb },
  haste: { act: 'correr', color: 0xdff4ff },
  shield: { act: 'escudo', color: 0x9fd4ff },
  call: { act: 'chamar', color: 0x7fe08f },
  rally: { act: 'erguer', color: 0xffc21a },
  fire: { act: 'chamas', color: 0xff8a2b },
  mend: { act: 'martelo', color: 0x7fe08f },
};
const BY_ICON: Partial<Record<PowerIcon, Look>> = {
  giro: { act: 'corte', color: 0xdff4ff },
  neve: { act: 'cristais', color: 0x9fe4ff },
  bomba: { act: 'explodir', color: 0xff8a2b },
  terremoto: { act: 'rachar', color: 0xd98f52 },
  armadilha: { act: 'prender', color: 0xc9d2e6 },
  tora: { act: 'girar', color: 0xffb268 },
  redemoinho: { act: 'puxar', color: 0x9fe4ff },
  rajada: { act: 'soprar', color: 0xdff4ff },
  manada: { act: 'manada', color: 0xffd9a0 },
  panela: { act: 'girar', color: 0xffe08a },
};
const BY_ID: Partial<Record<PowerId, Look>> = {
  mare: { act: 'mare', color: 0x5fc4f0 },
  bigorna: { act: 'rachar', prop: 'mg-bigorna', color: 0xffa64d },
  lanca: { act: 'lancas', prop: 'mg-lanca', color: 0xeef3fa },
  gancho: { act: 'puxar', prop: 'mg-gancho', color: 0xc9d2e6 },
  ima: { act: 'puxar', prop: 'mg-ima', color: 0x5be0ff },
  farinha: { act: 'soprar', prop: 'mg-nuvem', color: 0xfff6e0 },
  frasco: { act: 'chamas', prop: 'mg-frasco', color: 0xff8a2b },
  esporos: { act: 'cristais', prop: 'mg-cogumelo', color: 0xc9f08a },
  estouro: { act: 'explodir', color: 0xff8a2b },
  peixada: { act: 'curar', color: 0x7fe08f },
};
/** Cor da mira dos que caem do céu. */
const RAIN: Partial<Record<PowerIcon, number>> = { cometa: 0x9fe4ff, foguete: 0xff8a2b, bomba: 0xff8a2b };
export const colorOf = (id: PowerId): number => (powerOf(id).kind === 'rain' ? (RAIN[powerOf(id).icon] ?? 0xffe08a) : lookOf(id).color);
export const lookOf = (id: PowerId): Look => {
  const c = powerOf(id);
  const by = BY_ID[id];
  if (by) return by;
  // O tipo manda quando o desenho é emprestado: folhas que curam não giram como folhas que cortam.
  return c.kind === 'blow' ? (BY_ICON[c.icon] ?? BY_KIND.blow) : BY_KIND[c.kind];
};
/** Em que o alvo fica preso, para os poderes que seguram. */
const HOLD: Partial<Record<PowerId, HoldId>> = { rede: 'rede', gelatina: 'gelatina', armadilha: 'armadilha', farinha: 'farinha', terremoto: 'pedra', esporos: 'cogumelo' };
export const holdOf = (id: PowerId): HoldId => HOLD[id] ?? 'gelo';

/** O que cai do céu, e de onde, em células. */
const DROP: Partial<Record<PowerId, { prop?: `mg-${PropId}`; dx: number; dy: number; size: number; turn: number }>> = {
  cometa: { dx: 3.4, dy: -7, size: 1.15, turn: 0 },
  rojao: { dx: -3, dy: -7, size: 1.1, turn: 100 },
  canhao: { dx: -4, dy: -6, size: 0.95, turn: 0 },
  flechona: { dx: -4, dy: -6, size: 1.5, turn: 90 },
  cartas: { prop: 'mg-carta', dx: -1.6, dy: -6, size: 0.8, turn: 0 },
};
const SEC: Record<Act, number> = {
  erguer: 1.1, curar: 1, crescer: 0.8, escudo: 0.8, correr: 0.6, chamar: 0.9, martelo: 0.95, girar: 0.62, corte: 0.5, cristais: 0.95, explodir: 0.75, rachar: 1.1,
  prender: 0.6, mola: 0.55, mare: 0.75, puxar: 0.65, soprar: 0.65, lancas: 0.5, manada: 0.8, chamas: 0.5, amigo: 1, nada: 0.01,
};

interface Live {
  look: Look;
  main: string;
  x: number;
  y: number;
  r: number;
  age: number;
  who: number;
  foes: readonly Spot[];
  pals: readonly Spot[];
  imgs: Img[];
  /** Quantas batidas já soltaram faísca. */
  beat: number;
}
interface Boom {
  x: number;
  y: number;
  r: number;
  age: number;
  color: number;
}

const outBack = (k: number): number => {
  const t = Math.min(1, k) - 1;
  return t * t * (2.7 * t + 1.7) + 1;
};
const ease = (k: number): number => 1 - (1 - k) ** 3;
/** Aparece com um pulinho e some encolhendo. */
const inOut = (k: number, a = 0.18, b = 0.75): number => (k < a ? outBack(k / a) : k > b ? Math.max(0, 1 - (k - b) / (1 - b)) : 1);

/**
 * A cena de cada poder: o que se aperta no botão é o que acontece no chão. Só enfeite, fora das regras; a câmera não
 * treme e nada pisca. As imagens voltam para a fila assim que a cena acaba.
 */
export class Spells {
  private readonly live: Live[] = [];
  private readonly booms: Boom[] = [];
  /** O que está caindo ou sendo erguido nesta mira, por lugar. */
  private readonly drops = new Map<string, { img: Img; seen: number }>();
  private frame = 0;

  constructor(
    private readonly pool: Pool,
    private readonly fx: Effects,
    private readonly lines: Phaser.GameObjects.Graphics,
    private readonly sky: Phaser.GameObjects.Graphics,
    private readonly still: boolean,
  ) {}

  /** `foes` e `pals`: onde está quem apanhou e quem ganhou ajuda. */
  cast(id: PowerId, x: number, y: number, r: number, who: number, foes: readonly Spot[], pals: readonly Spot[]): void {
    const look = lookOf(id);
    if (look.act === 'nada') return;
    // Muitos ao mesmo tempo: o mais velho sai de cena.
    if (this.live.length > 7) this.end(0);
    this.live.push({ look, main: look.prop ?? `pw-${powerOf(id).icon}`, x, y, r, age: 0, who, foes, pals, imgs: [], beat: 0 });
    if (look.act === 'explodir') this.boom(x, y, r * 0.8, look.color);
  }

  /** A mira enchendo, de 0 a 1: o que cai já vem descendo, e o que nasce do herói cresce em cima dele. */
  aim(id: PowerId, k: number, spots: readonly Spot[], hero: Spot): void {
    const from = DROP[id];
    if (from) {
      const ease2 = k * k;
      spots.forEach((p, i) => {
        const img = this.drop(`${id}-${p.x}-${p.y}`, from.prop ?? `pw-${powerOf(id).icon}`);
        const left = 1 - ease2;
        const x = p.x + from.dx * left;
        const y = p.y - 0.4 + from.dy * left;
        img.setPosition(x * CELL, y * CELL).setDepth(TOP + 3).setScale(SCALE * from.size).setAngle(id === 'canhao' || id === 'cartas' ? k * 420 + i * 40 : from.turn);
        this.lines.fillStyle(0x2a1636, 0.12 + 0.25 * ease2).fillEllipse(p.x * CELL, p.y * CELL, CELL * from.size * (0.5 + ease2), CELL * from.size * (0.25 + ease2 * 0.5));
        if (id !== 'canhao' && id !== 'cartas' && this.frame % 2 === 0) this.fx.burst(id === 'cometa' ? 'flake' : id === 'rojao' ? 'ember' : 'spark', x + from.dx * 0.12, y + from.dy * 0.1, 1, { speed: 0.4, life: 0.35, from: 1.5, to: 0.2 });
      });
      return;
    }
    const look = lookOf(id);
    const img = this.drop(`${id}-h`, look.prop ?? `pw-${powerOf(id).icon}`);
    const up = this.still ? 1 : outBack(Math.min(1, k * 2.2));
    // Bomba e bigorna aparecem no lugar onde vão bater; o resto fica sobre a cabeça.
    if (look.act === 'explodir') img.setPosition(hero.x * CELL, (spots[0].y - 0.35) * CELL).setX(spots[0].x * CELL);
    else img.setPosition(hero.x * CELL, (hero.y - 2.75 - k * 0.15) * CELL);
    img.setDepth(TOP + 3).setAngle(0).setScale(SCALE * up * (look.act === 'explodir' ? 0.8 + k * 0.35 : 0.62));
  }
  private drop(key: string, name: string): Img {
    let d = this.drops.get(key);
    if (!d) this.drops.set(key, (d = { img: this.pool.take(name), seen: 0 }));
    d.seen = this.frame;
    return d.img;
  }

  /** Uma marca que caiu do céu. */
  land(id: PowerId, x: number, y: number, r: number): void {
    if (id === 'cometa') {
      this.live.push({ look: { act: 'cristais', color: 0x9fe4ff }, main: 'estaca-gelo', x, y, r: r * 0.75, age: 0, who: -1, foes: [], pals: [], imgs: [], beat: 0 });
      this.fx.burst('flake', x, y - 0.3, 14, { speed: 4, up: 2.4, gravity: 4, life: 0.6, from: 1.8, to: 0.3 });
    } else if (id === 'rojao' || id === 'canhao') this.boom(x, y, r, 0xff8a2b);
    else if (id === 'cartas') this.fx.burst('puff', x, y - 0.2, 4, { speed: 1.8, life: 0.35, from: 0.6, to: 0.1 });
    else if (id === 'flechona') {
      this.fx.burst('chipStone', x, y - 0.2, 12, { speed: 4, up: 3, gravity: 9, life: 0.6, from: 1.6, to: 0.4 });
      this.live.push({ look: { act: 'rachar', color: 0xffc21a }, main: '', x, y, r: r * 0.9, age: 0, who: -1, foes: [], pals: [], imgs: [], beat: 9 });
    } else if (id === 'laser') this.live.push({ look: { act: 'crescer', color: 0x5be0ff }, main: '', x, y, r, age: 0, who: -1, foes: [], pals: [], imgs: [], beat: 0 });
  }

  /** Explosão de desenho: nuvem chapada em três cores, com contorno. */
  boom(x: number, y: number, r: number, color: number): void {
    this.booms.push({ x, y, r, age: 0, color });
    this.fx.burst('ember', x, y - 0.3, 14, { speed: 2 + r * 2, up: 2.6, gravity: 4, life: 0.6, from: 2.2, to: 0.3 });
    this.fx.burst('puff', x, y - 0.4, 8, { speed: 1 + r, up: 1.2, life: 0.9, from: 1.1, to: 0.3, tint: 0x9a8b98, spread: r * 0.5 });
  }

  /** `where`: onde está agora a unidade, para a cena acompanhar o herói. */
  update(dt: number, where: (unit: number) => Spot | null): void {
    this.frame++;
    for (const [key, d] of this.drops) {
      if (d.seen >= this.frame - 1) continue;
      this.pool.give(d.img);
      this.drops.delete(key);
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i];
      s.age += dt;
      const k = s.age / SEC[s.look.act];
      if (k >= 1) this.end(i);
      else this.draw(s, k, where(s.who) ?? s);
    }
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i];
      b.age += dt;
      if (b.age > 1.2) this.booms.splice(i, 1);
      else this.blast(b);
    }
  }

  private img(s: Live, i: number, name = s.main): Img {
    return (s.imgs[i] ??= this.pool.take(name));
  }
  private end(i: number): void {
    for (const img of this.live[i].imgs) if (img) this.pool.give(img);
    this.live.splice(i, 1);
  }
  clear(): void {
    while (this.live.length) this.end(this.live.length - 1);
    this.booms.length = 0;
    for (const d of this.drops.values()) this.pool.give(d.img);
    this.drops.clear();
  }

  private blast(b: Boom): void {
    const g = this.sky;
    const [x, y] = [b.x * CELL, (b.y - 0.25) * CELL];
    // Marca de queimado no chão, que some devagar
    this.lines.fillStyle(0x2a1636, 0.34 * (1 - b.age / 1.2)).fillEllipse(b.x * CELL, b.y * CELL, b.r * 1.7 * CELL, b.r * 1.1 * CELL);
    const k = b.age / 0.42;
    if (k >= 1) return;
    const r = b.r * CELL * (0.35 + 0.65 * ease(k));
    // O miolo abre de dentro para fora: a nuvem vira um anel e some.
    const thick = r * 0.42 * (1 - k * k);
    const puffs = 11;
    const ring = (color: number, extra: number, alpha: number) => {
      g.fillStyle(color, alpha);
      for (let i = 0; i < puffs; i++) {
        const a = (i / puffs) * TAU + 0.3;
        const far = r * (0.72 + 0.1 * Math.sin(i * 2.4));
        g.fillCircle(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.86, thick * (0.8 + 0.2 * Math.sin(i * 3.7)) + extra);
      }
    };
    ring(0x2a1636, CELL * 0.07, 1);
    if (k < 0.45) g.fillStyle(b.color, 1).fillCircle(x, y, r * 0.8);
    ring(b.color, 0, 1);
    ring(0xffc21a, -thick * 0.34, 1);
    if (k < 0.45) g.fillStyle(0xffe27a, 1).fillCircle(x, y, r * 0.62 * (1 - k)).fillStyle(0xfffbe6, 1).fillCircle(x, y, r * 0.4 * (1 - k));
  }

  /** Feixe de luz suave que sobe do pé de alguém. */
  private pillar(p: Spot, k: number, color: number, wide = 0.55): void {
    const a = Math.min(1, k * 5) * (1 - k);
    const [x, y, w] = [p.x * CELL, p.y * CELL, wide * CELL * (1 - k * 0.35)];
    this.lines.fillStyle(color, 0.4 * a).fillEllipse(x, y + CELL * 0.06, w * 2.5, w * 1.2);
    this.lines.lineStyle(CELL * 0.07, color, 0.95 * a).strokeEllipse(x, y + CELL * 0.06, w * 2.5, w * 1.2);
    this.sky.fillStyle(color, 0.22 * a).fillRect(x - w, y - CELL * 2, w * 2, CELL * 2.05);
    this.sky.fillStyle(0xffffff, 0.2 * a).fillRect(x - w * 0.45, y - CELL * 2, w * 0.9, CELL * 2.05);
  }
  /** O desenho do botão grande sobre a cabeça do herói. */
  private crest(s: Live, k: number, at: Spot, size = 0.78, turn = 0): void {
    const up = inOut(k);
    this.img(s, 0).setPosition(at.x * CELL, (at.y - 2.8 - ease(k) * 0.35) * CELL).setDepth(TOP + 3).setScale(SCALE * size * up).setAngle(turn);
  }

  private draw(s: Live, k: number, at: Spot): void {
    const g = this.lines;
    const { color } = s.look;
    const R = s.r * CELL;
    const [x, y] = [s.x * CELL, s.y * CELL];
    const due = (n: number): boolean => s.beat < n && ((s.beat = n), true);
    switch (s.look.act) {
      case 'curar':
        this.crest(s, k, at);
        for (const p of s.pals) this.pillar(p, k, color);
        if (due(1)) for (const p of s.pals.slice(0, 14)) this.fx.burst('heart', p.x, p.y - 0.7, 3, { speed: 0.7, up: 1.7, life: 0.9, from: 1, to: 0.4, level: true });
        break;
      case 'erguer':
        this.crest(s, k, at, 0.95);
        // Setas que sobem em volta de cada um da tropa.
        for (const p of s.pals) {
          g.lineStyle(CELL * 0.08, color, 0.9 * (1 - k)).strokeEllipse(p.x * CELL, p.y * CELL, CELL * (0.7 + k), CELL * (0.35 + k * 0.5));
          for (const [dx, late] of [[-0.42, 0], [0.42, 0.18]] as const) {
            const q = Math.max(0, Math.min(1, k * 1.5 - late));
            this.chevron(p.x + dx, p.y - 0.3 - q * 1.1, 0.17, color, Math.sin(q * Math.PI));
          }
        }
        break;
      case 'escudo':
        this.crest(s, k, at, 0.7);
        for (const p of s.pals) {
          g.lineStyle(CELL * 0.1 * (1 - k), color, 1 - k).strokeEllipse(p.x * CELL, p.y * CELL, CELL * (0.8 + k * 1.1), CELL * (0.4 + k * 0.55));
        }
        break;
      case 'correr': {
        this.crest(s, k, at, 0.6);
        const q = ease(k);
        g.lineStyle(CELL * 0.14 * (1 - k), color, 1 - k);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          g.lineBetween((at.x + Math.cos(a) * (0.7 + q)) * CELL, (at.y + Math.sin(a) * (0.35 + q * 0.6)) * CELL, (at.x + Math.cos(a) * (1.1 + q * 1.6)) * CELL, (at.y + Math.sin(a) * (0.55 + q)) * CELL);
        }
        if (due(1)) this.fx.dust(at.x, at.y, true, -4);
        break;
      }
      case 'chamar':
        this.crest(s, k, at, 0.85);
        for (const p of s.pals.slice(0, 10)) this.pillar(p, k, color, 0.42);
        break;
      case 'martelo': {
        const n = Math.min(2, Math.floor(k * 3));
        const q = k * 3 - n;
        this.crest(s, k, at, 0.85, q < 0.6 ? -28 * (q / 0.6) : -28 + 46 * ((q - 0.6) / 0.4));
        for (const p of s.foes) this.plus(p.x, p.y - 0.9 - k * 0.9, 0.26 * inOut(k), color);
        if (due(n + 1)) for (const p of s.foes.slice(0, 6)) this.fx.burst('chipWood', p.x, p.y - 0.5, 4, { speed: 2.2, up: 2, gravity: 7, life: 0.5, from: 1.2, to: 0.4 });
        break;
      }
      case 'girar': {
        // Peças que dão a volta inteira, varrendo a área.
        const n = 3;
        const far = s.r * (0.5 + 0.42 * ease(k));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + ease(k) * TAU * 1.05;
          this.tail(s.x, s.y, far, a, 1.1 * Math.min(1, k * 4) * (1 - k * 0.6), color);
          this.img(s, i)
            .setPosition((s.x + Math.cos(a) * far) * CELL, (s.y - 0.35 + Math.sin(a) * far) * CELL)
            .setDepth(TOP + 3)
            .setAngle((a * 180) / Math.PI + k * 300)
            .setScale(SCALE * 0.82 * inOut(k, 0.15, 0.78));
        }
        break;
      }
      case 'corte': {
        const a0 = ease(k) * TAU * 1.25;
        for (const half of [0, Math.PI]) {
          this.crescent(x, y, R * 0.92, a0 + half, 2.1 * (1 - k * 0.5), CELL * 0.95 * (1 - k), 0x2a1636, 0.9, CELL * 0.07);
          this.crescent(x, y, R * 0.92, a0 + half, 2.1 * (1 - k * 0.5), CELL * 0.95 * (1 - k), color, 1, 0);
          this.crescent(x, y, R * 0.92, a0 + half, 1.7 * (1 - k * 0.5), CELL * 0.45 * (1 - k), 0xffffff, 1, 0);
        }
        break;
      }
      case 'cristais': {
        const n = s.who < 0 ? 4 : 10;
        const name = s.look.prop ?? 'estaca-gelo';
        g.fillStyle(color, 0.3 * (1 - k)).fillCircle(x, y, R * ease(Math.min(1, k * 2.4)));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + 0.35;
          const far = s.r * (i % 2 ? 0.86 : 0.56);
          const late = (i % 2 ? 0.12 : 0) + (i % 3) * 0.02;
          const up = inOut(Math.max(0.001, Math.min(1, (k - late) / (1 - late))), 0.2, 0.66);
          const [px, py] = [s.x + Math.cos(a) * far, s.y + Math.sin(a) * far];
          const size = s.look.prop ? 0.62 : 0.5 + (i % 3) * 0.08;
          this.img(s, i, name).setPosition(px * CELL, (py + 0.12) * CELL).setAngle(0).setFlipX(i % 2 === 0).setScale(SCALE * size * (0.7 + 0.3 * up), SCALE * size * Math.max(0.01, up)).setDepth(depthOf(py));
        }
        if (s.look.prop && due(1)) this.fx.burst('puff', s.x, s.y - 0.3, 14, { speed: s.r * 1.2, up: 0.8, life: 1, from: 0.8, to: 0.2, tint: color, spread: s.r * 0.4 });
        else if (due(1)) this.fx.burst('flake', s.x, s.y - 0.4, 22, { speed: s.r * 1.6, up: 1.4, gravity: 2, life: 0.8, from: 1.7, to: 0.2 });
        break;
      }
      case 'rachar': {
        // A bigorna (ou o punho) bate, e o chão abre em raios.
        if (s.main) {
          const fall = Math.min(1, k / 0.12);
          this.img(s, 0).setPosition(x, (s.y - 0.45 - 5 * (1 - fall * fall)) * CELL).setDepth(depthOf(s.y + 0.2)).setAngle(0).setVisible(s.look.prop !== undefined).setScale(SCALE * 1.3 * (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1));
        }
        const open = ease(Math.min(1, k * 3.4));
        const gone = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
        // Fendas que afinam até sumir, com luz por dentro.
        for (const [w, tint, q] of [[0.3, 0x2a1636, 1], [0.13, color, 0.8]] as const) {
          g.fillStyle(tint, gone);
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU + 0.25;
            const far = R * (i % 2 ? 0.78 : 0.96) * open * q;
            const turn = i % 2 ? 0.2 : -0.17;
            const p = (t: number, d: number, side: number): Phaser.Types.Math.Vector2Like => ({ x: x + Math.cos(a + t) * d - Math.sin(a) * side, y: y + Math.sin(a + t) * d + Math.cos(a) * side });
            const wide = CELL * w * 0.5;
            g.fillPoints([p(0, 0, wide), p(turn, far * 0.4, wide), p(-turn * 0.4, far * 0.66, wide * 0.66), p(0.03, far, 0), p(-turn * 0.4, far * 0.62, -wide * 0.66), p(turn, far * 0.46, -wide), p(0, 0, -wide)] as Phaser.Math.Vector2[], true);
          }
        }
        if (s.look.prop !== undefined || s.main) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + 0.55;
            const [px, py] = [s.x + Math.cos(a) * s.r * 0.78, s.y + Math.sin(a) * s.r * 0.78];
            const up = inOut(Math.max(0.001, Math.min(1, (k - 0.06) / 0.94)), 0.16, 0.6);
            this.img(s, i + 1, 'estaca-pedra').setPosition(px * CELL, (py + 0.12) * CELL).setDepth(depthOf(py)).setAngle(0).setFlipX(i % 2 === 0).setScale(SCALE * 0.42, SCALE * 0.42 * Math.max(0.01, up));
          }
        }
        if (due(1)) {
          this.fx.dust(s.x, s.y, true, depthOf(s.y) - 1);
          this.fx.burst('chipStone', s.x, s.y - 0.2, 16, { speed: s.r * 1.5, up: 3, gravity: 9, life: 0.7, from: 1.7, to: 0.4 });
        }
        break;
      }
      case 'prender':
        // A rede (ou a gosma) abre no ar; quem foi pego fica com ela em cima.
        g.fillStyle(color, 0.24 * (1 - k)).fillCircle(x, y, R);
        this.web(x, y, R * ease(Math.min(1, k * 2.2)), color, 1 - k);
        if (due(1)) for (const p of s.foes.slice(0, 8)) this.fx.burst('puff', p.x, p.y, 3, { speed: 1.4, up: 0.8, life: 0.35, from: 0.6, to: 0.1 });
        break;
      case 'mare': {
        const far = R * ease(k);
        const w = CELL * 0.62 * (1 - k * 0.7);
        for (const [tint, wide, a] of [[0x2a1636, w * 1.24, 0.85], [0x2f8fd0, w, 1], [color, w * 0.66, 1]] as const) g.lineStyle(wide, tint, a * (k > 0.7 ? (1 - k) / 0.3 : 1)).strokeCircle(x, y, far);
        // Crista de espuma
        this.sky.fillStyle(0xffffff, k > 0.7 ? (1 - k) / 0.3 : 1);
        const n = Math.max(10, Math.round(far / (CELL * 0.42)));
        for (let i = 0; i < n * 2; i++) {
          const a = (i / (n * 2)) * TAU;
          this.sky.fillCircle(x + Math.cos(a) * (far + w * 0.34), y + Math.sin(a) * (far + w * 0.34) - CELL * 0.12, CELL * (i % 2 ? 0.13 : 0.19) * (1 - k * 0.5));
        }
        if (due(1)) this.fx.burst('flake', s.x, s.y - 0.4, 16, { speed: s.r * 1.6, up: 2.8, gravity: 8, life: 0.7, from: 1.7, to: 0.5, tint: 0xbfe9ff });
        break;
      }
      case 'puxar': {
        const fade = 1 - k;
        // Gancho e ímã ligam o herói a quem vem puxado; o redemoinho roda para dentro.
        if (s.look.prop === 'mg-gancho') {
          s.foes.slice(0, 6).forEach((p, i) => {
            const q = k < 0.35 ? k / 0.35 : 1 - ((k - 0.35) / 0.65) * 0.7;
            const [ex, ey] = [at.x + (p.x - at.x) * q, at.y - 0.6 + (p.y - at.y) * q];
            for (const [w, tint] of [[0.15, 0x2a1636], [0.07, 0xe8b45a]] as const) this.sky.lineStyle(CELL * w, tint, 1).lineBetween(at.x * CELL, (at.y - 0.6) * CELL, ex * CELL, ey * CELL);
            this.img(s, i).setPosition(ex * CELL, ey * CELL).setDepth(TOP + 5).setRotation(Math.atan2(p.y - at.y, p.x - at.x)).setScale(SCALE * 0.7);
          });
        } else if (s.look.prop === 'mg-ima') {
          this.crest(s, k, at, 0.9);
          for (let i = 0; i < 3; i++) {
            const q = (k * 1.4 + i / 3) % 1;
            g.lineStyle(CELL * 0.12, i % 2 ? 0xe8362f : 0x3f8fe0, fade * Math.sin(q * Math.PI)).strokeCircle(x, y, R * (1 - q));
          }
        } else this.swirl(x, y, R, k, color);
        break;
      }
      case 'soprar': {
        const q = ease(k);
        const cloud = s.look.prop ?? null;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.2;
          const far = s.r * (0.2 + 0.72 * q);
          const [px, py] = [s.x + Math.cos(a) * far, s.y + Math.sin(a) * far];
          this.img(s, i, cloud ?? 'mg-nuvem').setPosition(px * CELL, (py - 0.3) * CELL).setDepth(TOP + 2).setAngle(0).setFlipX(Math.cos(a) < 0).setAlpha(k > 0.6 ? (1 - k) / 0.4 : 1).setScale(SCALE * (cloud ? 0.75 : 0.5) * (0.5 + q * 0.6));
          if (cloud) continue;
          g.lineStyle(CELL * 0.11 * (1 - k), color, 1 - k).lineBetween(x + Math.cos(a) * R * 0.15, y + Math.sin(a) * R * 0.15, px * CELL, (py - 0.1) * CELL);
        }
        break;
      }
      case 'lancas': {
        const q = k < 0.45 ? ease(k / 0.45) : 1 - (k - 0.45) / 0.55;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.39;
          const far = s.r * (0.2 + 0.52 * q);
          this.img(s, i).setPosition((s.x + Math.cos(a) * far) * CELL, (s.y - 0.4 + Math.sin(a) * far) * CELL).setDepth(TOP + 2).setRotation(a).setAlpha(Math.min(1, (1 - k) * 3)).setScale(SCALE * 0.95, SCALE * 0.95);
        }
        break;
      }
      case 'manada': {
        for (let i = 0; i < 4; i++) {
          const dir = i % 2 ? 1 : -1;
          const row = i < 2 ? -0.75 : 0.85;
          const px = s.x + dir * (-0.9 + ease(k) * (s.r + 1.1)) + (i < 2 ? 0 : dir * 0.3);
          const py = s.y + row;
          this.img(s, i, 'bufalo~0');
          this.pool.dress(s.imgs[i], (Math.floor(s.age * 11) + i) % 2 ? 'bufalo~1' : 'bufalo~0');
          s.imgs[i].setPosition(px * CELL, (py + 0.12 - Math.abs(Math.sin(s.age * 16 + i)) * 0.1) * CELL).setDepth(depthOf(py)).setAngle(0).setFlipX(dir < 0).setAlpha(Math.min(1, k * 8, (1 - k) * 4)).setScale(SCALE * 0.72);
          if (this.frame % 5 === i) this.fx.burst('puff', px - dir * 0.6, py, 1, { speed: 0.6, up: 0.6, life: 0.5, from: 0.8, to: 0.3, tint: 0xe6cfa8 });
        }
        break;
      }
      case 'chamas': {
        if (s.look.prop) this.crest(s, k, at, 0.7, k * 220);
        const q = ease(k);
        g.lineStyle(CELL * 0.34 * (1 - k), color, 1 - k).strokeCircle(x, y, R * q);
        g.lineStyle(CELL * 0.14 * (1 - k), 0xffe27a, 1 - k).strokeCircle(x, y, R * q);
        break;
      }
      case 'mola': {
        // Pancada redonda: anel grosso com pontas para fora.
        const q = ease(k);
        g.lineStyle(CELL * 0.4 * (1 - k), 0x2a1636, 0.8 * (1 - k)).strokeCircle(x, y, R * q);
        g.lineStyle(CELL * 0.24 * (1 - k), color, 1 - k).strokeCircle(x, y, R * q);
        if (due(1)) this.fx.dust(s.x, s.y, true, depthOf(s.y) - 1);
        break;
      }
      case 'crescer': {
        // Raio que desce do céu.
        const w = CELL * 0.62 * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8);
        for (const [m, tint, a] of [[1.5, color, 0.35], [1, color, 1], [0.45, 0xffffff, 1]] as const) {
          this.sky.fillStyle(tint, a).fillRect(x - (w * m) / 2, y - CELL * 9, w * m, CELL * 9);
          this.sky.fillEllipse(x, y, w * m, w * m * 0.6);
        }
        g.lineStyle(CELL * 0.14 * (1 - k), color, 1 - k).strokeEllipse(x, y, R * 2.2 * ease(k), R * 1.4 * ease(k));
        break;
      }
      case 'amigo': {
        this.crest(s, k, at, 0.9);
        const p = s.foes[0];
        if (p) this.pillar(p, k, color, 0.8);
        if (due(1) && p) for (let i = 0; i < 4; i++) this.fx.fly('heart', at.x, at.y - 1, p.x, p.y - 0.7, 0.35 + i * 0.1, 1.1);
        break;
      }
      case 'explodir':
      case 'nada':
        break;
    }
  }

  // ------------------------------------------------------------ traços

  /** Rastro que afina atrás de uma peça em volta de um centro. */
  private tail(x: number, y: number, r: number, a: number, long: number, color: number): void {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const q = i / n;
      this.lines.lineStyle(CELL * 0.4 * (1 - q), color, 0.5 * (1 - q));
      this.lines.beginPath().arc(x * CELL, (y - 0.2) * CELL, r * CELL, a - ((i + 1) / n) * long, a - q * long).strokePath();
    }
  }
  /** Lâmina curva, grossa no meio e fina nas pontas. */
  private crescent(x: number, y: number, r: number, a: number, long: number, wide: number, color: number, alpha: number, extra: number): void {
    const n = 14;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i <= n; i++) {
      const t = a - long * (i / n);
      pts.push({ x: x + Math.cos(t) * (r + extra), y: y + Math.sin(t) * (r + extra) });
    }
    for (let i = n; i >= 0; i--) {
      const t = a - long * (i / n);
      const w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + (1 - i / n) * 0.88)) + extra;
      pts.push({ x: x + Math.cos(t) * (r - w), y: y + Math.sin(t) * (r - w) });
    }
    this.sky.fillStyle(color, alpha).fillPoints(pts as Phaser.Math.Vector2[], true);
  }
  private swirl(x: number, y: number, r: number, k: number, color: number): void {
    const n = 16;
    for (const [wide, tint] of [[0.22, 0x2a1636], [0.12, color]] as const) {
      for (let arm = 0; arm < 3; arm++) {
        const a0 = (arm / 3) * TAU + k * 7;
        for (let i = 0; i < n; i++) {
          const q = i / n;
          const far = r * (1 - k * 0.55) * (1 - q * 0.85);
          const next = r * (1 - k * 0.55) * (1 - ((i + 1) / n) * 0.85);
          this.lines.lineStyle(CELL * wide * Math.sin(Math.PI * (0.1 + q * 0.85)), tint, (1 - k) * 0.95);
          this.lines.lineBetween(x + Math.cos(a0 + q * 2.6) * far, y + Math.sin(a0 + q * 2.6) * far, x + Math.cos(a0 + ((i + 1) / n) * 2.6) * next, y + Math.sin(a0 + ((i + 1) / n) * 2.6) * next);
        }
      }
    }
  }
  private web(x: number, y: number, r: number, color: number, a: number): void {
    for (const [w, tint] of [[0.12, 0x2a1636], [0.055, color]] as const) {
      this.lines.lineStyle(CELL * w, tint, a);
      for (let i = 0; i < 10; i++) {
        const t = (i / 10) * TAU;
        const t1 = ((i + 1) / 10) * TAU;
        this.lines.lineBetween(x, y, x + Math.cos(t) * r, y + Math.sin(t) * r);
        for (const q of [0.34, 0.67, 1]) this.lines.lineBetween(x + Math.cos(t) * r * q, y + Math.sin(t) * r * q, x + Math.cos(t1) * r * q, y + Math.sin(t1) * r * q);
      }
    }
  }
  private chevron(cx: number, cy: number, size: number, color: number, a: number): void {
    const [x, y, r] = [cx * CELL, cy * CELL, size * CELL];
    for (const [w, tint] of [[0.17, 0x2a1636], [0.09, color]] as const) this.sky.lineStyle(CELL * w, tint, a).beginPath().moveTo(x - r, y + r * 0.7).lineTo(x, y - r * 0.3).lineTo(x + r, y + r * 0.7).strokePath();
  }
  private plus(cx: number, cy: number, size: number, color: number): void {
    const [x, y, r] = [cx * CELL, cy * CELL, size * CELL];
    for (const [more, tint] of [[CELL * 0.06, 0x2a1636], [0, color]] as const) {
      const w = r * 0.42 + more;
      this.sky.fillStyle(tint, 1).fillRect(x - w, y - r - more, w * 2, (r + more) * 2).fillRect(x - r - more, y - w, (r + more) * 2, w * 2);
    }
  }
}
