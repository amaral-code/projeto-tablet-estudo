import Phaser from 'phaser';
import { PAL_SIZE, type PalId } from '../config/album';
import { EMPIRE_LOOKS } from '../config/empires';
import { TICK_RATE } from '../config/balance';
import { aloft } from '../sim/fly';
import { allied, mateOf } from '../sim/team';
import { NEUTRAL, type Match, type SimEvent } from '../sim/types';
import { heroOf } from '../sim/units';
import { SCALE, type Effects, type Pool } from './fx';
import { CELL } from './ground';
import type { Wake } from './wake';

const TOP = 1e6;
/** Os números do motor para somar e multiplicar cor: a versão enxuta dele não traz os nomes. */
const BLEND = { NORMAL: 0, ADD: 1, MULTIPLY: 2 } as const;
const LIFE = 0x36c7e8;
const SWIRL = [0xb9a2ff, 0xffb648] as const;
const NIGHT = 0x8b90e6;
type Img = Phaser.GameObjects.Image;
const colorOf = (i: number): number => parseInt(EMPIRE_LOOKS[i].color.slice(1), 16);

/** O que esta classe pede da cena: ver o que está na tela, a altura de cada coisa e o clarão no chão. */
interface Stage {
  onScreen(x: number, y: number, pad?: number): boolean;
  depthAt(y: number): number;
  view(id: number): { x: number; y: number; air: number; body: Img | null } | undefined;
  pulse(x: number, y: number, r: number, color: number): void;
}

/** Navio pirata, portais, Tatu de Ouro, fantasmas, Chama da Vida e a noite. Quem diz onde e quando é sempre a regra. */
export class Wonders {
  private readonly held = new Map<string, Img>();
  private readonly used = new Set<string>();
  private readonly night: Phaser.GameObjects.Graphics;
  pal: PalId | null = null;
  /** Onde o filhote está desenhado, para que lado olha, o passo e quanto aparece. */
  private readonly pup = { x: 0, y: 0, face: 1, step: 0, seen: 0 };
  private run = 0;
  private frame = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly pool: Pool,
    private readonly fx: Effects,
    private readonly lines: Phaser.GameObjects.Graphics,
    private readonly wake: Wake,
    private readonly stage: Stage,
  ) {
    this.night = scene.add.graphics().setDepth(TOP - 9).setBlendMode(BLEND.MULTIPLY);
  }

  clear(): void {
    for (const img of this.held.values()) this.pool.give(img.setBlendMode(BLEND.NORMAL));
    this.held.clear();
    this.pup.seen = 0;
    this.night.clear();
  }

  /** A peça de nome `key`, vestida com o quadro pedido. O que não foi pedido no quadro volta para a caixa. */
  private img(key: string, frame: string): Img {
    let img = this.held.get(key);
    img = img ? this.pool.dress(img, frame) : this.pool.take(frame);
    this.held.set(key, img);
    this.used.add(key);
    return img.setAlpha(1).setAngle(0);
  }

  draw(m: Match, alpha: number, dt: number, clock: number, me: number): void {
    this.frame++;
    this.used.clear();
    this.portals(m, clock);
    this.ship(m, alpha, clock);
    this.tatu(m, alpha, dt);
    this.fallen(m, alpha, clock, me);
    this.follow(m, alpha, dt, clock, me);
    this.bond(m, clock, me);
    this.wings(m, clock);
  }
  /** O que não foi pedido neste quadro volta para a caixa. */
  sweep(): void {
    for (const [key, img] of this.held) {
      if (this.used.has(key)) continue;
      this.pool.give(img.setBlendMode(BLEND.NORMAL));
      this.held.delete(key);
    }
  }

  private portals(m: Match, clock: number): void {
    const p = m.portals;
    if (!p) return;
    const age = (m.tick - p.at) / TICK_RATE;
    const left = (p.until - m.tick) / TICK_RATE;
    const k = Math.min(1, age * 1.6, Math.max(0.01, left * 1.2));
    p.ends.forEach((e, i) => {
      if (!this.stage.onScreen(e.x, e.y, 2)) return;
      this.img(`p${i}`, `portal-${i}`).setPosition(e.x * CELL, e.y * CELL).setScale(SCALE * k).setDepth(-5.5);
      // Três braços girando devagar para dentro, e um brilho que sobe
      const g = this.lines;
      const x = e.x * CELL;
      const y = (e.y - 0.04) * CELL;
      for (let a = 0; a < 3; a++) {
        g.lineStyle(CELL * 0.085, SWIRL[i], 0.95).beginPath();
        for (let q = 0; q <= 9; q++) {
          const t = clock * 1.5 + (a / 3) * Math.PI * 2 + q * 0.27;
          const r = (0.78 - q * 0.08) * k * CELL;
          if (q) g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.68);
          else g.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.68);
        }
        g.strokePath();
      }
      if (this.frame % 11 === i * 5) this.fx.burst('spark', e.x + (Math.random() - 0.5) * 1.2, e.y, 1, { speed: 0.15, up: 1.3, life: 1.1, from: 0.9, to: 0.1, tint: SWIRL[i] });
    });
  }

  private ship(m: Match, alpha: number, clock: number): void {
    const s = m.ship;
    if (!s) return;
    const x = s.px + (s.x - s.px) * alpha;
    const y = s.py + (s.y - s.py) * alpha;
    const g = this.lines;
    if (s.mark) {
      const k = Math.min(1, (m.tick + alpha - s.mark.from) / (s.mark.at - s.mark.from));
      const color = s.owner === NEUTRAL ? 0xff3b3b : colorOf(s.owner);
      const r = m.cfg.ship.cannon.radius * CELL;
      s.mark.spots.forEach((p, i) => {
        if (this.stage.onScreen(p.x, p.y, 2)) {
          g.fillStyle(color, 0.2).fillCircle(p.x * CELL, p.y * CELL, r);
          g.fillStyle(color, 0.32).fillCircle(p.x * CELL, p.y * CELL, r * k);
          g.lineStyle(CELL * 0.17, 0x2a1636, 0.85).strokeCircle(p.x * CELL, p.y * CELL, r);
          g.lineStyle(CELL * 0.09, color, 1).strokeCircle(p.x * CELL, p.y * CELL, r);
        }
        // A bola sai do canhão na metade do aviso e cai na hora certa.
        const f = (k - 0.45) / 0.55;
        if (f <= 0) return;
        const bx = x + (p.x - x) * f;
        const by = y - 0.6 + (p.y - y + 0.6) * f;
        const up = Math.sin(f * Math.PI) * 2.6;
        if (this.stage.onScreen(bx, by, 3)) this.img(`b${i}`, 'pw-bomba').setPosition(bx * CELL, (by - up) * CELL).setScale(SCALE * 0.42).setAngle(f * 300).setDepth(TOP - 8);
      });
    }
    if (!this.stage.onScreen(x, y, 5)) return;
    const moving = m.tick >= s.restUntil && s.at < s.path.length;
    const img = this.img('ship', s.owner === NEUTRAL ? 'navio' : `navio-${s.owner}`);
    const f = img.frame.name;
    img.setFlipX(s.face < 0);
    img.setOrigin(s.face < 0 ? 1 - this.pool.foot(f).ox : this.pool.foot(f).ox, this.pool.foot(f).oy);
    img
      .setPosition(x * CELL, (y + 0.1 + Math.sin(clock * 1.5) * 0.05) * CELL)
      .setScale(SCALE * 1.02)
      .setAngle(Math.sin(clock * 1.1) * (moving ? 1.6 : 1))
      .setDepth(this.stage.depthAt(y + 0.3));
    if (moving && this.frame % 14 === 0) this.wake.add(x - s.face * 1.8, y + 0.2, 2.4, 1.6);
    // Até onde se sobe a bordo, e quanto falta para quem está subindo.
    if (s.owner === NEUTRAL || s.board.some((b) => b > 0)) {
      const r = m.cfg.ship.boardReach * CELL;
      g.lineStyle(CELL * 0.07, 0xffe27a, 0.85);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + clock * 0.06;
        g.beginPath().arc(x * CELL, y * CELL, r, a, a + 0.3).strokePath();
      }
      s.board.forEach((b, i) => {
        if (b > 0) g.lineStyle(CELL * 0.2, colorOf(i), 1).beginPath().arc(x * CELL, y * CELL, r, -Math.PI / 2, -Math.PI / 2 + b * Math.PI * 2).strokePath();
      });
    }
  }

  private tatu(m: Match, alpha: number, dt: number): void {
    const t = m.tatu;
    if (!t) return;
    const x = t.px + (t.x - t.px) * alpha;
    const y = t.py + (t.y - t.py) * alpha;
    if (!this.stage.onScreen(x, y, 2)) return;
    const running = m.tick < t.runUntil;
    const tired = !running && m.tick < t.tiredUntil;
    this.run += dt * (running ? 15 : tired ? 4 : 5);
    const name = tired ? 'tatu-2' : `tatu-${Math.floor(this.run) % 2}`;
    const img = this.img('tatu', name).setFlipX(t.face < 0);
    const f = this.pool.foot(name);
    const hop = running ? Math.abs(Math.sin(this.run * 1.57)) * 0.12 : 0;
    img.setOrigin(t.face < 0 ? 1 - f.ox : f.ox, f.oy).setPosition(x * CELL, (y + 0.1 - hop) * CELL).setScale(SCALE * 0.95).setDepth(this.stage.depthAt(y + 0.1));
    if (this.frame % (running ? 7 : 16) === 0) this.fx.burst('spark', x + (Math.random() - 0.5) * 0.8, y - 0.4, 1, { speed: 0.3, up: 0.9, life: 0.8, from: 0.9, to: 0.1, tint: 0xffe27a });
  }

  /** A chama, o lugar da queda e o fantasma: só os da pessoa e os do parceiro dela. */
  private fallen(m: Match, alpha: number, clock: number, me: number): void {
    if (me < 0) return;
    const g = this.lines;
    for (const f of m.fallen) {
      if (!allied(m, f.empire, me)) continue;
      const u = heroOf(m, f.empire);
      if (m.tick >= f.at && this.stage.onScreen(f.x, f.y, 2)) {
        const big = f.lost ? 1.5 : 1.12;
        const k = Math.min(1, ((m.tick - f.at) / TICK_RATE) * 3 + 0.05);
        const ring = (1 + ((clock * 0.6) % 1) * 0.7) * big * CELL;
        g.lineStyle(CELL * 0.08, LIFE, 0.9 * (1 - ((clock * 0.6) % 1))).strokeEllipse(f.x * CELL, f.y * CELL, ring * 2, ring * 1.3);
        g.fillStyle(LIFE, 0.2).fillEllipse(f.x * CELL, f.y * CELL, CELL * 2.6 * big, CELL * 1.6 * big);
        this.img(`c${f.empire}`, `chama-${Math.floor(clock * 7) % 2}`).setPosition(f.x * CELL, (f.y + 0.1) * CELL).setScale(SCALE * big * k).setDepth(this.stage.depthAt(f.y + 0.1));
        if (this.frame % 9 === 0) this.fx.burst('spark', f.x + (Math.random() - 0.5) * 0.7, f.y - 0.9, 1, { speed: 0.2, up: 1.5, life: 1, from: 0.9, to: 0.1, tint: 0x9beeff });
      }
      if (f.empire !== me && !f.lost && f.bodyX >= 0 && this.stage.onScreen(f.bodyX, f.bodyY, 2)) {
        // Fique aqui para levantar o parceiro.
        const r = m.cfg.ghost.lift.reach * CELL;
        const x = f.bodyX * CELL;
        const y = f.bodyY * CELL;
        g.fillStyle(LIFE, 0.16).fillCircle(x, y, r);
        g.lineStyle(CELL * 0.14, 0x2a1636, 0.8).strokeCircle(x, y, r);
        g.lineStyle(CELL * 0.07, 0xffffff, 0.95).strokeCircle(x, y, r);
        if (f.lift > 0) g.lineStyle(CELL * 0.2, LIFE, 1).beginPath().arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + f.lift * Math.PI * 2).strokePath();
        this.img(`m${f.empire}`, `caido-${f.empire}`).setPosition(x, y).setScale(SCALE * (1 + Math.sin(clock * 3) * 0.03)).setDepth(this.stage.depthAt(f.bodyY));
      }
      const x = u.px + (u.x - u.px) * alpha;
      const y = u.py + (u.y - u.py) * alpha;
      if (!this.stage.onScreen(x, y, 2)) continue;
      const name = `hero${f.empire}`;
      const foot = this.pool.foot(name);
      const sway = Math.sin(clock * 2.2) * 0.09;
      const img = this.img(`g${f.empire}`, name).setFlipX(u.face < 0);
      img
        .setOrigin(u.face < 0 ? 1 - foot.ox : foot.ox, foot.oy)
        .setPosition(x * CELL, (y - 0.35 + sway) * CELL)
        .setScale(SCALE * 0.92)
        .setAngle(Math.max(-9, Math.min(9, u.vx * 1.4)))
        .setAlpha(0.86)
        .setTintMode(Phaser.TintModes.MULTIPLY)
        .setTint(0xd2f3ff)
        .setDepth(TOP - 8);
      this.img(`a${f.empire}`, 'luz').setPosition(x * CELL, (y - 0.95 + sway) * CELL).setScale(SCALE * 1.75).setTint(0x7fdcff).setAlpha(0.8).setBlendMode(BLEND.ADD).setDepth(TOP - 8.1);
      g.fillStyle(LIFE, 0.24).fillEllipse(x * CELL, (y + 0.1) * CELL, CELL * (0.95 - sway), CELL * (0.42 - sway * 0.5));
      if (this.frame % 8 === 0) this.fx.burst('puff', x + (Math.random() - 0.5) * 0.5, y - 0.2, 1, { speed: 0.15, up: 0.2, life: 0.9, from: 0.55, to: 0.1, tint: 0xbfeeff });
    }
  }

  /** Asas abertas dos dois lados e a sombra lá embaixo: de longe se vê que ele está no ar. */
  private wings(m: Match, clock: number): void {
    for (const e of m.empires) {
      const h = heroOf(m, e.id);
      const beast = h.mount >= 0 ? m.byId.get(h.mount) : undefined;
      const v = beast && this.stage.view(beast.id);
      if (!beast || !v?.body || v.air < 0.05) continue;
      const big = v.body.scaleY / SCALE;
      this.lines.fillStyle(0x2a1636, 0.3 * v.air).fillEllipse(v.x * CELL, (v.y + 0.25) * CELL, CELL * 2.5 * big * 0.8, CELL * 0.85 * big * 0.8);
      const beat = Math.sin(clock * 7.5 + e.id);
      this.img(`w${e.id}`, beast.species === 'brasa' ? 'asas-1' : 'asas-0')
        .setPosition(v.body.x, v.body.y - 0.72 * big * CELL)
        .setScale(SCALE * big * (0.55 + 0.45 * v.air) * (1 - Math.max(0, -beat) * 0.12), SCALE * big * v.air * (0.72 + beat * 0.34))
        .setAlpha(v.body.alpha)
        .setDepth(v.body.depth - 0.05);
    }
  }

  /** O filhote corre atrás do herói, para quando ele para e espera em terra quando ele voa, rema ou cai. */
  private follow(m: Match, alpha: number, dt: number, clock: number, me: number): void {
    if (!this.pal || me < 0) return;
    const h = heroOf(m, me);
    const p = this.pup;
    const hx = h.px + (h.x - h.px) * alpha;
    const hy = h.py + (h.y - h.py) * alpha;
    const out = !h.alive || h.air > 0 || h.raft > 0 || h.mount >= 0;
    if (p.seen === 0) {
      p.x = hx - h.face * 1.2;
      p.y = hy + 0.35;
    }
    p.seen = Math.max(0, Math.min(1, p.seen + (out ? -dt : dt) * 3));
    if (p.seen === 0) return;
    const gx = hx - h.face * 1.15 - p.x;
    const gy = hy + 0.4 - p.y;
    const far = Math.sqrt(gx * gx + gy * gy);
    // Longe demais: atravessou água ou voltou para casa. Some aqui e aparece lá.
    if (far > 9) p.seen = 0;
    const go = far > 0.35 ? Math.min(far, dt * (2.5 + far * 4)) : 0;
    if (go > 0) {
      p.x += (gx / far) * go;
      p.y += (gy / far) * go;
      if (Math.abs(gx) > 0.2) p.face = gx > 0 ? 1 : -1;
      p.step += go * 5;
    }
    const name = this.pal === 'tatu' ? `tatu-${go > 0 ? Math.floor(p.step) % 2 : 0}` : `beast${me}-${this.pal}`;
    const foot = this.pool.foot(name);
    const hop = go > 0 ? Math.abs(Math.sin(p.step * 1.6)) * 0.14 : 0;
    const size = SCALE * PAL_SIZE[this.pal];
    const puff = go > 0 ? 0 : Math.sin(clock * 3) * 0.02;
    this.lines.fillStyle(0x2a1636, 0.22 * p.seen).fillEllipse(p.x * CELL, (p.y + 0.04) * CELL, CELL * 0.8, CELL * 0.26);
    this.img('pal', name)
      .setFlipX(p.face < 0)
      .setOrigin(p.face < 0 ? 1 - foot.ox : foot.ox, foot.oy)
      .setPosition(p.x * CELL, (p.y - hop) * CELL)
      .setScale(size * (1 - puff), size * (1 + puff))
      .setAngle(go > 0 ? Math.sin(p.step * 1.6) * 5 : 0)
      .setAlpha(p.seen)
      .setDepth(this.stage.depthAt(p.y));
  }

  /** Dupla lado a lado: um laço de luz no chão entre os dois. */
  private bond(m: Match, clock: number, me: number): void {
    if (me < 0 || !m.empires[me].close) return;
    const mate = mateOf(m, me);
    if (mate < 0) return;
    const a = heroOf(m, me);
    const b = heroOf(m, mate);
    if (!a.alive || !b.alive) return;
    const g = this.lines;
    const d = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
    const n = Math.max(2, Math.round(d * 1.6));
    for (let i = 0; i <= n; i++) {
      const t = (i + ((clock * 0.8) % 1)) / n;
      if (t > 1) break;
      g.fillStyle(0xffe27a, 0.75).fillCircle((a.x + (b.x - a.x) * t) * CELL, (a.y + (b.y - a.y) * t + 0.1) * CELL, CELL * 0.09);
    }
    for (const u of [a, b]) g.lineStyle(CELL * 0.07, 0xffe27a, 0.8).strokeEllipse(u.x * CELL, (u.y + 0.1) * CELL, CELL * 1.9, CELL * 1.2);
  }

  /** Noite: o mapa inteiro mais frio e escuro, com luz quente no chão em volta do herói, das casas e do chefe. */
  dusk(m: Match, view: Phaser.Geom.Rectangle, on: boolean, me: number, clock: number): void {
    const g = this.night.clear();
    if (!on) return;
    g.fillStyle(NIGHT, 1).fillRect(view.x - CELL, view.y - CELL, view.width + CELL * 2, view.height + CELL * 2);
    const glow = (key: string, x: number, y: number, r: number, power: number) => {
      if (!this.stage.onScreen(x, y, r)) return;
      const beat = 1 + Math.sin(clock * 1.7 + x) * 0.015;
      this.img(key, 'luz').setPosition(x * CELL, y * CELL).setScale(SCALE * r * beat, SCALE * r * beat * 0.8).setAlpha(power).setBlendMode(BLEND.ADD).setDepth(TOP - 8.5);
    };
    for (const e of m.empires) if (e.alive) glow(`l${e.id}`, m.sites[e.throneSite].x, m.sites[e.throneSite].y - 0.4, 4.6, 0.42);
    if (me >= 0) {
      const h = heroOf(m, me);
      glow('lh', h.x, h.y - 0.3, 5, 0.2);
    }
    const b = m.boss && m.byId.get(m.boss.unit);
    if (b) glow('lb', b.x, b.y - 0.8, 5.6, 0.4);
  }

  hear(m: Match, e: SimEvent, me: number): void {
    const see = (x: number, y: number, pad = 2) => this.stage.onScreen(x, y, pad);
    switch (e.type) {
      case 'fly':
        if (!see(e.x, e.y)) break;
        this.fx.dust(e.x, e.y, true);
        this.stage.pulse(e.x, e.y, 2.4, 0xffb648);
        break;
      case 'breath': {
        if (!see(e.x, e.y, 3)) break;
        const from = e.fromY - 2.2;
        for (let k = 0; k < 7; k++) this.fx.fly('ember', e.fromX + (Math.random() - 0.5) * 0.3, from, e.x + (Math.random() - 0.5) * 1.6, e.y - 0.2 + (Math.random() - 0.5) * 0.9, 0.2 + k * 0.03, 0.05);
        this.fx.burst('ember', e.x, e.y - 0.1, 12, { speed: 2.6, up: 1.8, gravity: 2, life: 0.55, from: 2.2, to: 0.3 });
        this.fx.burst('puff', e.x, e.y - 0.4, 3, { speed: 0.8, up: 1, life: 0.6, from: 0.7, to: 1.2, tint: 0x6b5a6e });
        this.stage.pulse(e.x, e.y, m.cfg.fly.fire.radius, 0xff7a2f);
        break;
      }
      case 'rise': {
        const ours = me >= 0 && allied(m, e.empire, me);
        if (!see(e.x, e.y)) break;
        this.stage.pulse(e.x, e.y, ours ? 4 : 2.4, LIFE);
        this.fx.burst('spark', e.x, e.y - 0.6, 22, { speed: 3.8, up: 3.4, gravity: 3, life: 0.9, from: 1.5, to: 0.2, tint: 0x9beeff });
        this.fx.burst('heart', e.x, e.y - 0.8, 8, { speed: 2, up: 2.6, gravity: 2, life: 1, from: 1.1, to: 0.3 });
        break;
      }
      case 'call':
        if (me >= 0 && allied(m, e.empire, me) && see(e.x, e.y)) for (const r of [2, 3.6]) this.stage.pulse(e.x, e.y, r, 0xffe27a);
        break;
      case 'shipAim':
        if (see(e.x, e.y, 4)) this.fx.burst('puff', e.x, e.y - 0.7, 9, { speed: 2, up: 0.6, life: 0.8, from: 0.8, to: 1.7, tint: 0xf0eaf6 });
        break;
      case 'shipHit': {
        if (!see(e.x, e.y)) break;
        this.stage.pulse(e.x, e.y, e.radius * 1.2, 0xffb648);
        this.fx.dust(e.x, e.y, true);
        this.fx.burst('chipStone', e.x, e.y - 0.2, 10, { speed: 4, up: 3, gravity: 9, life: 0.6, from: 1.2, to: 0.4 });
        break;
      }
      case 'shipTaken':
        if (!see(e.x, e.y, 4)) break;
        this.stage.pulse(e.x, e.y, 4.5, 0xffc21a);
        for (const piece of ['i-coin', 'spark']) this.fx.burst(piece, e.x, e.y - 1.2, 16, { speed: 4.6, up: 4.4, gravity: 8, life: 1.1, from: piece === 'spark' ? 1.5 : 0.75, to: 0.3 });
        if (e.empire === me && e.coin > 0) this.fx.number(`+${e.coin}`, e.x, e.y - 3, 'i-coin', 1.2);
        break;
      case 'gate':
        for (const [x, y] of [[e.x, e.y], [e.toX, e.toY]]) {
          if (!see(x, y)) continue;
          this.stage.pulse(x, y, 2.6, SWIRL[0]);
          this.fx.burst('spark', x, y - 0.5, 18, { speed: 3, up: 3.2, gravity: 1, life: 0.8, from: 1.4, to: 0.1, tint: SWIRL[1] });
        }
        break;
      case 'tatu':
        if (see(e.x, e.y)) this.fx.dust(e.x, e.y, true);
        break;
      case 'tatuGone':
        if (!see(e.x, e.y)) break;
        this.fx.dust(e.x, e.y, true);
        if (e.coin === 0) break;
        this.fx.burst('i-coin', e.x, e.y - 0.4, 12, { speed: 3.6, up: 4, gravity: 9, life: 0.9, from: 0.7, to: 0.4 });
        if (e.empire === me) this.fx.number(`+${e.coin}`, e.x, e.y - 1.4, 'i-coin', 1.1);
        break;
      default:
        break;
    }
  }
}

/** Quanto o par no ar sobe do chão, em células, já com o balanço das asas. */
export const FLY_UP = 1.35;
export const flying = (m: Match, id: number): boolean => {
  const u = m.byId.get(id);
  return u !== undefined && aloft(u);
};
