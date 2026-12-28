import type Phaser from 'phaser';
import { TICK_RATE } from '../config/balance';
import { herdAt, levelOf } from '../sim/disasters';
import { valueNoise } from '../sim/rng';
import type { Disaster, Match, SimEvent } from '../sim/types';
import { SCALE, type Effects, type Pool } from './fx';
import { CELL } from './ground';
import type { Wake } from './wake';

const TOP = 1e6;
/** Um ponto da onda a cada tantas células, e quanto tempo o buraco do meteoro fica no chão. */
const WAVE_STEP = 0.4;
const CRATER_SEC = 24;
/** Anéis do funil e coisas girando em volta. */
const RINGS = 9;
const JUNK = ['chipWood', 'leaf', 'rubble', 'twig', 'leaf', 'stump', 'chipWood', 'chipStone', 'i-wood', 'leaf', 'chipWood', 'twig', 'leaf', 'chipStone'];
/** O funil vai do cinza de poeira, no pé, ao branco no alto. */
const DUSK = [0xb9a7a0, 0xc3b4b4, 0xccc2c8, 0xd5cfda, 0xdedbe8, 0xe8e6f1, 0xf0eff7, 0xf8f8fc, 0xffffff];
/** O que boia na enchente, e quantas coisas no máximo ao mesmo tempo. */
const DRIFT = ['chipWood', 'leaf', 'i-wood', 'twig', 'leaf', 'chipWood', 'stump'];
const DRIFT_MAX = 16;

const TRAIL = { speed: 0.5, up: 0.7, life: 0.55, from: 2.6, to: 0.3 };
/** Búfalos no bando, e a poeira que eles levantam. */
const HERD = 15;
const DUST = { speed: 0.9, up: 0.6, life: 0.8, from: 1.3, to: 0.5, tint: 0xe6cfa8 };
const SMOKE = { speed: 0.3, up: 0.4, life: 0.7, from: 0.9, to: 0.3, tint: 0x8c7a86 };

interface Air {
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  age: number;
  sec: number;
}

/**
 * O que os desastres têm além do chão: crista da onda, meteoro caindo, tornado, postos no ar e neve. A câmera nunca
 * treme, e nada pisca: tudo cresce, anda e some devagar. Quem diz onde e quando é sempre a regra.
 */
export class Storm {
  /** Pontos da beira da onda: x, y, tamanho e lugar na fila. Reaproveitado a cada quadro. */
  private readonly wave: number[] = [];
  private readonly rocks: Phaser.GameObjects.Image[] = [];
  private readonly holes: { img: Phaser.GameObjects.Image; age: number }[] = [];
  private readonly air: Air[] = [];
  private readonly drift: Phaser.GameObjects.Image[] = [];
  private readonly herd: Phaser.GameObjects.Image[] = [];
  private funnel: { x: number; y: number; size: number; rings: Phaser.GameObjects.Image[]; junk: Phaser.GameObjects.Image[] } | null = null;
  /** De 0 a 1: quanto a câmera está dentro da nevasca. */
  private snow = 0;
  private frame = 0;

  constructor(
    private readonly pool: Pool,
    private readonly fx: Effects,
    private readonly lines: Phaser.GameObjects.Graphics,
    private readonly sky: Phaser.GameObjects.Graphics,
    /** A onda: por cima de árvore e gente, por baixo dos nomes. */
    private readonly swell: Phaser.GameObjects.Graphics,
    private readonly onScreen: (x: number, y: number, pad?: number) => boolean,
    private readonly wake: Wake,
  ) {}

  /** `fancy`: neve voando, folhas e poeira. O resto é aviso e aparece em toda qualidade. */
  draw(m: Match, alpha: number, dt: number, clock: number, view: Phaser.Geom.Rectangle, fancy: boolean): void {
    this.frame++;
    this.swell.clear();
    const d = m.disaster;
    if (d?.kind === 'tsunami' && m.tick >= d.from) this.drawWave(m, d, alpha, clock, view, fancy);
    this.drawDrift(m, clock, view, fancy);
    this.drawRocks(m, d, alpha, clock, fancy);
    this.drawHoles(dt);
    this.drawFunnel(m, d, alpha, dt, clock, fancy);
    this.drawHerd(m, d, alpha, clock, fancy);
    this.drawAir(dt);
    this.drawSnow(m, d, dt, clock, view, fancy);
  }

  /** Muralha de água na beira da enchente. A posição sai de conta, não de célula: por isso desliza lisa. */
  private drawWave(m: Match, d: Disaster, alpha: number, clock: number, view: Phaser.Geom.Rectangle, fancy: boolean): void {
    const level = levelOf(m, d, alpha) * 1.03;
    if (level <= 0.02 || m.tick > d.from + m.cfg.disasters.tsunami.riseSec * TICK_RATE + 20) return;
    const { w, h } = m.map;
    const [x0, y0, x1, y1] = d.box;
    const tall = d.side < 2;
    const run = d.side === 0 ? y1 : d.side === 1 ? h - y0 : d.side === 2 ? x1 : w - x0;
    const from = Math.floor(Math.max(tall ? 0.5 : y0 + 0.5, (tall ? view.x : view.y) / CELL - 2) / WAVE_STEP) * WAVE_STEP;
    const to = Math.min(tall ? w - 0.5 : y1 - 0.5, (tall ? view.right : view.bottom) / CELL + 2);
    // Nasce no mar e se desfaz quando chega.
    const size = Math.min(1, level * 6) * Math.min(1, Math.max(0, (1.03 - level) * 9 + 0.1));
    const homes = m.sites.filter((s) => s.throne);
    const { wave } = this;
    let n = 0;
    for (let a = from; a <= to; a += WAVE_STEP) {
      let v = level;
      let x = a;
      let y = a;
      for (let k = 0; k < 3; k++) {
        if (tall) y = d.side === 0 ? v * run : h - v * run;
        else x = d.side === 2 ? v * run : w - v * run;
        v = level - (valueNoise(d.seed, x * 0.24, y * 0.24) - 0.5) * 0.16;
      }
      // No morro da casa a onda abre, e nas pontas ela baixa.
      let k = size * Math.min(1, (a - from) * 0.6 + 0.2, (to - a) * 0.6 + 0.2);
      for (const s of homes) {
        const dx = Math.max(0, Math.abs(s.x - x) - m.cfg.wall.side - 1);
        const dy = Math.max(0, Math.abs(s.y - y) - m.cfg.wall.down - 1);
        k *= Math.min(1, (dx + dy) * 0.6);
      }
      wave[n++] = x * CELL;
      wave[n++] = y * CELL;
      wave[n++] = k;
      wave[n++] = a;
      if (fancy && k > 0.5 && (this.frame + Math.round(a * 14)) % 34 === 0) this.fx.burst('flake', x, y - 1.6 * k, 1, { speed: 1.4, up: 2.2, gravity: 7, life: 0.6, from: 1.7, to: 0.4 });
    }
    if (n < 8 || size <= 0) return;
    // Para onde fica o alto da onda, visto do pé dela: para cima e, de lado, para trás.
    const back = d.side === 2 ? -1.5 : d.side === 3 ? 1.5 : 0;
    const up = tall ? 1.75 : 0.75;
    const top = (i: number) => 1 + 0.13 * Math.sin(wave[i + 3] * 1.25 + clock * 2) + 0.07 * Math.sin(wave[i + 3] * 2.9 - clock * 1.3);
    const lip = (i: number) => 0.66 - 0.17 * Math.abs(Math.sin(wave[i + 3] * 1.55 + clock * 0.5));
    this.shade(d, n, size);
    this.band(n, back, up, () => 0, top, 0x1e9acb);
    this.band(n, back, up, () => 0.02, (i) => 0.42 + 0.1 * Math.sin(wave[i + 3] * 1.7 - clock * 1.6), 0x52cbe6);
    // Escorridos claros que sobem pela parede: é o que mostra a água puxando para cima.
    for (let i = 0; i < n; i += 4) {
      const k = wave[i + 2];
      if (k < 0.3) continue;
      const a = Math.round(wave[i + 3] / WAVE_STEP);
      const go = (clock * (0.55 + (a % 3) * 0.12) + ((a * 0.618) % 1)) % 1;
      const low = 0.06 + go * 0.5;
      const high = Math.min(lip(i), low + 0.2 + (a % 4) * 0.05);
      if (high <= low) continue;
      this.swell.lineStyle(CELL * 0.075, 0xbdf1f7, 0.85 * Math.sin(go * Math.PI));
      this.swell.lineBetween(wave[i] + back * low * k * CELL, wave[i + 1] - up * low * k * CELL, wave[i] + back * high * k * CELL, wave[i + 1] - up * high * k * CELL);
    }
    this.band(n, back, up, lip, (i) => top(i) + 0.05, 0xffffff);
    this.edge(n, back, up, top, 0.05, 0x2a1636, 0.09);
    this.edge(n, back, up, lip, 0, 0x2a1636, 0.045);
    this.edge(n, back, up, () => 0, 0.02, 0xffffff, 0.26);
  }

  /** Sombra no chão na frente da onda: avisa um instante antes de ela encostar. */
  private shade(d: Disaster, n: number, size: number): void {
    const { wave, lines } = this;
    const dx = d.side === 2 ? 1.5 : d.side === 3 ? -1.5 : 0;
    const dy = d.side === 0 ? 1.5 : d.side === 1 ? -1.1 : 0.25;
    for (const [far, dark] of [[1, 0.14], [0.55, 0.16]] as const) {
      lines.fillStyle(0x2a1636, dark * size);
      for (let i = 0; i + 4 < n; i += 4) {
        const a = wave[i + 2] * far * CELL;
        const b = wave[i + 6] * far * CELL;
        lines.fillTriangle(wave[i], wave[i + 1], wave[i + 4], wave[i + 5], wave[i] + dx * a, wave[i + 1] + dy * a);
        lines.fillTriangle(wave[i + 4], wave[i + 5], wave[i + 4] + dx * b, wave[i + 5] + dy * b, wave[i] + dx * a, wave[i + 1] + dy * a);
      }
    }
  }

  /** Tábuas, folhas e galhos boiando onde a água cobriu. O lugar sai da célula: não precisa de lista guardada. */
  private drawDrift(m: Match, clock: number, view: Phaser.Geom.Rectangle, fancy: boolean): void {
    let n = 0;
    if (fancy && m.disaster?.kind === 'tsunami') {
      const { w, h } = m.map;
      const x1 = Math.min(w - 1, Math.floor(view.right / CELL));
      const y1 = Math.min(h - 1, Math.floor(view.bottom / CELL));
      for (let y = Math.max(0, Math.floor(view.y / CELL)); y <= y1; y++) {
        for (let x = Math.max(0, Math.floor(view.x / CELL)); x <= x1 && n < DRIFT_MAX; x++) {
          if (m.tide[y * w + x] !== 1) continue;
          const r = Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 8;
          if (r % 13 !== 0) continue;
          const kind = DRIFT[(r >>> 5) % DRIFT.length];
          const img = n < this.drift.length ? this.pool.dress(this.drift[n], kind) : (this.drift[n] = this.pool.take(kind));
          n++;
          const px = x + 0.5 + Math.sin(clock * 0.35 + r) * 0.3;
          const py = y + 0.5 + Math.sin(clock * 0.9 + r * 1.7) * 0.07;
          img.setPosition(px * CELL, py * CELL).setAngle(Math.sin(clock * 0.5 + r) * 16).setScale(SCALE * (kind.startsWith('chip') ? 1.7 : kind === 'leaf' ? 1.2 : 0.85)).setDepth(-3.5).setAlpha(1);
          if ((this.frame + (r % 97)) % 97 === 0) this.wake.add(px, py + 0.08, 0.75, 1.7);
        }
      }
    }
    while (this.drift.length > n) this.pool.give(this.drift.pop()!);
  }

  /** Faixa da onda entre duas alturas (0 no pé, 1 no alto). */
  private band(n: number, back: number, up: number, low: (i: number) => number, high: (i: number) => number, color: number): void {
    const { wave, swell } = this;
    swell.fillStyle(color, 1);
    const px = (i: number, k: number) => wave[i] + back * k * wave[i + 2] * CELL;
    const py = (i: number, k: number) => wave[i + 1] - up * k * wave[i + 2] * CELL;
    for (let i = 0; i + 4 < n; i += 4) {
      const j = i + 4;
      if (wave[i + 2] + wave[j + 2] < 0.05) continue;
      const [a, b, c, d] = [low(i), high(i), low(j), high(j)];
      swell.fillTriangle(px(i, a), py(i, a), px(i, b), py(i, b), px(j, d), py(j, d));
      swell.fillTriangle(px(i, a), py(i, a), px(j, d), py(j, d), px(j, c), py(j, c));
    }
  }
  private edge(n: number, back: number, up: number, at: (i: number) => number, add: number, color: number, wide: number): void {
    const { wave, swell } = this;
    swell.lineStyle(CELL * wide, color, 1);
    swell.beginPath();
    let open = false;
    for (let i = 0; i < n; i += 4) {
      const k = (at(i) + add) * wave[i + 2];
      const x = wave[i] + back * k * CELL;
      const y = wave[i + 1] - up * k * CELL;
      if (wave[i + 2] < 0.04) open = false;
      else if (open) swell.lineTo(x, y);
      else {
        swell.moveTo(x, y);
        open = true;
      }
    }
    swell.strokePath();
  }

  /** Alvo no chão, que enche até a pedra chegar, e a pedra caindo. */
  private drawRocks(m: Match, d: Disaster | null, alpha: number, clock: number, fancy: boolean): void {
    let n = 0;
    const g = this.lines;
    const c = m.cfg.disasters.meteoros;
    for (const p of d?.marks ?? []) {
      if (!this.onScreen(p.x, p.y, 6)) continue;
      const k = Math.min(1, Math.max(0, 1 - (p.at - m.tick - alpha) / (c.aimSec * TICK_RATE)));
      const x = p.x * CELL;
      const y = p.y * CELL;
      const r = c.hit * CELL;
      g.fillStyle(0x2a1636, 0.16 + 0.24 * k).fillCircle(x, y, r * (0.35 + 0.65 * k));
      g.fillStyle(0xff7a2b, 0.22).fillCircle(x, y, r);
      g.lineStyle(CELL * 0.17, 0x2a1636, 0.85).strokeCircle(x, y, r);
      g.lineStyle(CELL * 0.1, 0xff7a2b, 1).strokeCircle(x, y, r);
      for (let i = 0; i < 4; i++) {
        const t = (i / 4) * Math.PI * 2 + clock * 0.7;
        g.lineBetween(x + Math.cos(t) * r * 0.7, y + Math.sin(t) * r * 0.7, x + Math.cos(t) * r * 1.24, y + Math.sin(t) * r * 1.24);
      }
      const go = Math.max(0, (k - 0.3) / 0.7);
      if (go <= 0) continue;
      const img = n < this.rocks.length ? this.rocks[n] : (this.rocks[n] = this.pool.take('meteor'));
      n++;
      const left = 1 - go * go;
      const mx = p.x + left * 3.4;
      const my = p.y - 0.4 - left * 12;
      img.setPosition(mx * CELL, my * CELL).setAngle(16).setScale(SCALE * 1.25).setDepth(TOP + 6);
      // Rastro de brasa e fumaça que fica para trás no caminho.
      if (fancy && this.onScreen(mx, my, 1)) {
        if (this.frame % 2 === 0) this.fx.burst('ember', mx + 0.25, my - 0.9, 1, TRAIL);
        if (this.frame % 5 === 0) this.fx.burst('puff', mx + 0.35, my - 1.3, 1, SMOKE);
      }
    }
    while (this.rocks.length > n) this.pool.give(this.rocks.pop()!);
  }

  /** Estouro da manada: poeira no começo da faixa durante o aviso, e o bando galopando até sumir no fim dela. */
  private drawHerd(m: Match, d: Disaster | null, alpha: number, clock: number, fancy: boolean): void {
    let n = 0;
    if (d?.kind === 'manada') {
      const c = m.cfg.disasters.manada;
      const [x0, y0, x1, y1] = d.box;
      const long = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
      const ux = (x1 - x0) / long;
      const uy = (y1 - y0) / long;
      const g = this.lines;
      // Setas no chão, andando para onde ela vai correr.
      if (m.tick < d.from) {
        for (let i = 0; i < long / 3.4; i++) {
          const at = (i + ((clock * 0.6) % 1)) * 3.4;
          if (at > long - 0.8) continue;
          const x = (x0 + ux * at) * CELL;
          const y = (y0 + uy * at) * CELL;
          if (!this.onScreen(x / CELL, y / CELL, 2)) continue;
          const fade = Math.min(1, at / 3, (long - at) / 3);
          for (const [w, color] of [[0.56, 0x2a1636], [0.34, 0xfff0ce]] as const) {
            g.lineStyle(CELL * w, color, 0.85 * fade).beginPath();
            g.moveTo(x + (-ux * 0.6 - uy * 0.9) * CELL, y + (-uy * 0.6 + ux * 0.9) * CELL);
            g.lineTo(x + ux * 0.4 * CELL, y + uy * 0.4 * CELL);
            g.lineTo(x + (-ux * 0.6 + uy * 0.9) * CELL, y + (-uy * 0.6 - ux * 0.9) * CELL);
            g.strokePath();
          }
        }
        if (fancy && this.frame % 9 === 0 && this.onScreen(x0, y0, 4)) this.fx.burst('puff', x0 + (Math.random() - 0.5) * 4, y0 + (Math.random() - 0.5) * 3, 1, DUST);
      }
      const front = m.tick >= d.until ? 1e9 : herdAt(m, d, alpha);
      for (let i = 0; i < HERD && front >= 0; i++) {
        // Fileiras desencontradas: cada um no seu lugar do bando, com um vaivém pequeno.
        const at = front - ((i * 0.618) % 1) * 1.2 - (i / HERD) * (c.tail - 1.6) + Math.sin(clock * 1.3 + i * 2.1) * 0.22;
        const off = (((i * 0.382 + 0.19) % 1) - 0.5) * 2 * (c.half - 0.55);
        if (at < 0 || at > long) continue;
        const x = x0 + ux * at - uy * off;
        const y = y0 + uy * at + ux * off;
        if (!this.onScreen(x, y, 2)) continue;
        const beat = clock * 2.9 + i * 0.37;
        const img = n < this.herd.length ? this.herd[n] : (this.herd[n] = this.pool.take('bufalo~0'));
        n++;
        this.pool.dress(img, beat % 1 < 0.5 ? 'bufalo~0' : 'bufalo~1');
        const hop = Math.abs(Math.sin(beat * Math.PI)) * 0.2;
        // Entra e sai da faixa crescendo e sumindo na poeira.
        const k = Math.min(1, at / 1.5, (long - at) / 1.5);
        const left = ux < -0.05;
        img
          .setFlipX(left)
          .setPosition(x * CELL, (y + 0.1 - hop) * CELL)
          .setScale(SCALE * 1.05 * (0.6 + 0.4 * k))
          .setAlpha(k)
          .setAngle(0)
          .setDepth((y + 0.1) * 10);
        g.fillStyle(0x2a1636, 0.24 * k).fillEllipse(x * CELL, (y + 0.1) * CELL, 1.9 * CELL * (1 - hop), 0.6 * CELL);
        if (fancy && (this.frame + i * 5) % 14 === 0) this.fx.burst('puff', x - ux * 0.9, y + 0.05, 1, DUST);
      }
    }
    while (this.herd.length > n) this.pool.give(this.herd.pop()!);
  }

  private drawHoles(dt: number): void {
    for (let i = this.holes.length - 1; i >= 0; i--) {
      const h = this.holes[i];
      h.age += dt;
      if (h.age >= CRATER_SEC) {
        this.pool.give(h.img);
        this.holes.splice(i, 1);
      } else h.img.setAlpha(Math.min(1, (CRATER_SEC - h.age) / 4));
    }
  }

  /** Funil de anéis que balançam bem devagar, com riscos de vento e coisas rodando em volta. */
  private drawFunnel(m: Match, d: Disaster | null, alpha: number, dt: number, clock: number, fancy: boolean): void {
    const live = d?.kind === 'tornado' && m.tick >= d.from - 1.5 * TICK_RATE && m.tick < d.until ? d : null;
    if (live && !this.funnel) this.funnel = { x: live.x, y: live.y, size: 0, rings: [], junk: [] };
    const t = this.funnel;
    if (!t) return;
    t.size = Math.max(0, Math.min(1, t.size + (live ? dt : -dt) * 0.8));
    if (live) {
      t.x = live.x + (live.vx * (alpha - 1)) / TICK_RATE;
      t.y = live.y + (live.vy * (alpha - 1)) / TICK_RATE;
    }
    const show = t.size > 0 && this.onScreen(t.x, t.y, 9);
    if (!show) {
      for (const img of [...t.rings, ...t.junk]) this.pool.give(img);
      t.rings.length = t.junk.length = 0;
      if (t.size === 0) this.funnel = null;
      return;
    }
    const s = t.size * t.size * (3 - 2 * t.size);
    // Até onde ele puxa.
    const pull = m.cfg.disasters.tornado.pull;
    const x = t.x * CELL;
    const y = t.y * CELL;
    this.lines.fillStyle(0x9a86c9, 0.2 * s).fillCircle(x, y, pull * CELL * s);
    this.lines.fillStyle(0x2a1636, 0.24 * s).fillEllipse(x, y, 3.4 * CELL * s, 1.9 * CELL * s);
    for (let k = 0; k < 6; k++) {
      const a = clock * 1.5 + (k / 6) * Math.PI * 2;
      const r = pull * (1 - ((clock * 0.35 + k / 6) % 1) * 0.75) * CELL * s;
      this.arc(this.lines, x, y, r, r, a, 0.75, CELL * 0.09, 0xe6dcfa, 0.75 * s);
    }
    while (t.rings.length < RINGS) t.rings.push(this.pool.take('gust'));
    for (let i = 0; i < RINGS; i++) {
      const up = i * 0.72 * s;
      const wide = (0.42 + i * 0.27 + i * i * 0.012) * s;
      const sway = Math.sin(clock * 1.7 - i * 0.5) * 0.045 * i;
      const rx = (t.x + sway) * CELL;
      const ry = (t.y - up) * CELL;
      t.rings[i].setPosition(rx, ry).setScale(SCALE * wide).setAlpha(0.96).setTint(DUSK[i]).setDepth(TOP + 2 + i * 0.1);
      this.arc(this.sky, rx, ry, wide * CELL * 0.9, wide * CELL * 0.28, clock * (5.2 - i * 0.24) + i * 1.1, 1.5, CELL * 0.07, 0xffffff, 0.85 * s);
    }
    // Saia de poeira que roda rente ao chão.
    for (let k = 0; k < 5; k++) {
      const a = clock * 2.2 + (k / 5) * Math.PI * 2;
      this.arc(this.sky, x, y + 0.05 * CELL, (0.95 + (k % 2) * 0.35) * CELL * s, (0.4 + (k % 2) * 0.16) * CELL * s, a, 0.95, CELL * 0.16, 0xd9c4a8, 0.75 * s);
    }
    while (t.junk.length < JUNK.length) t.junk.push(this.pool.take(JUNK[t.junk.length]));
    for (let j = 0; j < t.junk.length; j++) {
      const a = clock * (2.7 - j * 0.09) + j * 2.4;
      const r = (1 + (j % 10) * 0.23) * s;
      const back = Math.sin(a) < 0;
      t.junk[j]
        .setPosition((t.x + Math.cos(a) * r) * CELL, (t.y - (0.5 + (j % 10) * 0.52) * s + Math.sin(a) * r * 0.36) * CELL)
        .setAngle((clock * 150 + j * 70) % 360)
        .setScale(SCALE * (JUNK[j].startsWith('chip') ? 1.7 : JUNK[j] === 'leaf' ? 1.2 : 0.9) * s)
        .setDepth(back ? TOP + 1 : TOP + 5)
        .setAlpha(back ? 0.6 : 1);
    }
    if (fancy && this.frame % 4 === 0) this.fx.burst('puff', t.x + (Math.random() - 0.5) * 1.6, t.y + 0.2, 1, { speed: 1.6, up: 0.5, life: 0.7, from: 1.1, to: 0.2 });
  }

  /** Pedaço de elipse, em linha. */
  private arc(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number, from: number, len: number, w: number, color: number, alpha: number): void {
    g.lineStyle(w, color, alpha);
    g.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = from + (len * i) / 6;
      if (i) g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
      else g.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
    }
    g.strokePath();
  }

  /** Postos arrancados, dando voltas no ar até o terreno novo. */
  private drawAir(dt: number): void {
    for (let i = this.air.length - 1; i >= 0; i--) {
      const a = this.air[i];
      a.age += dt;
      const k = a.age / a.sec;
      if (k >= 1) {
        this.pool.give(a.img);
        this.pool.give(a.shadow);
        this.air.splice(i, 1);
        continue;
      }
      const x = a.x0 + (a.x1 - a.x0) * k;
      const y = a.y0 + (a.y1 - a.y0) * k;
      const lift = 4 * k * (1 - k) * 5.2;
      const side = a.x1 < a.x0 ? -1 : 1;
      a.img.setPosition(x * CELL, (y + 0.35 - lift) * CELL).setAngle(side * 720 * k).setScale(SCALE * (1 + 0.35 * Math.sin(k * Math.PI))).setDepth(TOP + 7);
      a.shadow.setPosition(x * CELL, (y + 0.3) * CELL).setScale(SCALE * (1.9 - 0.8 * Math.sin(k * Math.PI))).setDepth(-3).setAlpha(0.8);
    }
  }

  /** Neve soprando de lado e um véu claro, só para quem está dentro. */
  private drawSnow(m: Match, d: Disaster | null, dt: number, clock: number, view: Phaser.Geom.Rectangle, fancy: boolean): void {
    const cx = view.centerX / CELL;
    const cy = view.centerY / CELL;
    const storm = d?.kind === 'nevasca' ? d : null;
    const near = storm ? Math.sqrt((cx - storm.x) * (cx - storm.x) + (cy - storm.y) * (cy - storm.y)) : 99;
    const want = storm ? levelOf(m, storm) * Math.min(1, Math.max(0, (storm.radius + 3 - near) / 5)) : 0;
    this.snow += (want - this.snow) * (1 - Math.exp(-2.2 * dt));
    if (this.snow < 0.02) return;
    this.sky.fillStyle(0xdceeff, 0.17 * this.snow).fillRect(view.x, view.y, view.width, view.height);
    for (let i = 0; i < 11; i++) {
      // Riscos longos de vento, cada um na sua altura e no seu ritmo.
      const k = (clock * (0.32 + (i % 4) * 0.05) + i * 0.37) % 1;
      const x = view.x + view.width * (1.25 - k * 1.5);
      const y = view.y + view.height * (((i * 0.618) % 1) + k * 0.1);
      const len = view.width * (0.12 + (i % 3) * 0.05);
      this.sky.lineStyle(CELL * 0.055, 0xffffff, 0.75 * this.snow * Math.sin(k * Math.PI));
      this.sky.lineBetween(x, y, x + len, y - len * 0.12);
    }
    if (!fancy) return;
    for (let i = 0; i < 2; i++) {
      if (Math.random() > dt * 40 * this.snow) continue;
      this.fx.burst('flake', (view.x + Math.random() * view.width * 1.2) / CELL, (view.y + Math.random() * view.height) / CELL, 1, { speed: 0.6, height: 2.4, up: -1.1, life: 1.7, from: 1.7, to: 0.8, wind: -4.5 });
    }
  }

  hear(m: Match, e: SimEvent, human: number): void {
    switch (e.type) {
      case 'impact': {
        if (!this.onScreen(e.x, e.y, 3)) break;
        this.fx.dust(e.x, e.y, true);
        this.wake.add(e.x, e.y, 3, 0.7);
        this.fx.burst('ember', e.x, e.y - 0.3, 14, { speed: 3.8, up: 2.8, gravity: 5, life: 0.7, from: 2.6, to: 0.4 });
        this.fx.burst('chipStone', e.x, e.y - 0.3, 9, { speed: 3.6, up: 3.6, gravity: 9, life: 0.8, from: 1.7, to: 0.5, tint: 0xb59aa8 });
        this.holes.push({ img: this.pool.take('crater').setPosition(e.x * CELL, e.y * CELL).setScale(SCALE * 0.95).setDepth(-930), age: 0 });
        if (this.holes.length > 24) this.pool.give(this.holes.shift()!.img);
        break;
      }
      case 'flew': {
        const a = m.sites[e.from];
        const b = m.sites[e.to];
        if (!this.onScreen(a.x, a.y, 8) && !this.onScreen(b.x, b.y, 8)) break;
        this.air.push({ img: this.pool.take(`post${e.empire}`), shadow: this.pool.take('shadow'), x0: a.x, y0: a.y, x1: b.x, y1: b.y, age: 0, sec: e.sec });
        this.fx.burst('chipWood', a.x, a.y - 0.4, 8, { speed: 3, up: 3.2, gravity: 9, life: 0.7, from: 1.3, to: 0.4 });
        break;
      }
      case 'swept': {
        if (e.empire === human) this.fx.number(`+${e.wood}`, e.x, e.y - 1.2, 'i-wood', 0.8);
        if (!this.onScreen(e.x, e.y, 2)) break;
        this.fx.burst('chipWood', e.x, e.y - 0.5, 14, { speed: 3.2, up: 3.4, gravity: 9, life: 0.8, from: 1.4, to: 0.4 });
        if (e.disaster === 'tsunami') this.fx.burst('flake', e.x, e.y - 0.2, 16, { speed: 3, up: 3.2, gravity: 8, life: 0.7, from: 2, to: 0.5 });
        else this.fx.dust(e.x, e.y, true);
        break;
      }
      case 'gift':
        if (!this.onScreen(e.x, e.y)) break;
        this.fx.burst('spark', e.x, e.y - 0.6, 14, { speed: 3.6, up: 1.8, life: 0.6, from: 1.2, to: 0.1, tint: 0xffe27a });
        if (e.empire === human) {
          this.fx.number(`+${e.coin}`, e.x, e.y - 1.7, 'i-coin', 0.85);
          this.fx.number(`+${e.amount}`, e.x, e.y - 1, `i-${e.kind}`, 0.85);
        }
        break;
      default:
        break;
    }
  }

  clear(): void {
    for (const img of [...this.rocks, ...this.herd, ...this.drift, ...this.holes.map((h) => h.img), ...this.air.flatMap((a) => [a.img, a.shadow]), ...(this.funnel ? [...this.funnel.rings, ...this.funnel.junk] : [])]) this.pool.give(img);
    this.herd.length = this.rocks.length = this.holes.length = this.air.length = this.drift.length = 0;
    this.swell.clear();
    this.funnel = null;
    this.snow = 0;
  }
}
