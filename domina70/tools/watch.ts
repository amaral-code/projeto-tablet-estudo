/**
 * Fiscal de rival bobo: olha a partida de fora e conta o tempo perdido de cada herói. Serve ao simulador e a `tools/fiscal.ts`.
 * Não entra no jogo e não muda nada na partida.
 */
import { TICK_RATE } from '../src/config/balance';
import type { Command, Match, SimEvent } from '../src/sim/types';

/** Parado à toa, preso empurrando parede, vai e volta sem fazer nada, em fila com outro herói, atrás do mesmo ponto sem chegar, e caminhada que acabou sem fazer nada. */
export const FOLLIES = ['idle', 'stuck', 'pace', 'queue', 'insist', 'waste'] as const;
export type Folly = (typeof FOLLIES)[number];
export const FOLLY_NAMES: Record<Folly, string> = { idle: 'Parado à toa', stuck: 'Preso empurrando', pace: 'Vai e volta', queue: 'Em fila com rival', insist: 'Insiste sem chegar', waste: 'Caminhada perdida' };

/** Uma olhada a cada meio segundo, e a janela de dez segundos. */
const EVERY = TICK_RATE / 2;
const KEEP = 20;

interface Eye {
  xs: number[];
  ys: number[];
  push: boolean[];
  /** Último passo em que o herói fez alguma coisa: colher, pagar, bater, dormir. */
  did: number;
  goal: string;
  since: number;
  near: number;
  /** Seguidas em que andou junto de cada outro herói. */
  beside: number[];
}

export interface Sight {
  folly: Folly;
  empire: number;
  tick: number;
  goal: string;
  x: number;
  y: number;
}

export class Watch {
  /** Meios segundos de cada bobagem e de vida, por império. */
  readonly bad: Record<Folly, number[]>;
  readonly life: number[];
  readonly seen: Sight[] = [];
  /** Caminhada perdida: de que objetivo para qual. */
  readonly why = new Map<string, number>();
  private readonly eyes: Eye[];

  constructor(m: Match) {
    const n = m.empires.length;
    this.bad = Object.fromEntries(FOLLIES.map((f) => [f, new Array<number>(n).fill(0)])) as Record<Folly, number[]>;
    this.life = new Array<number>(n).fill(0);
    this.eyes = m.empires.map(() => ({ xs: [], ys: [], push: [], did: 0, goal: '', since: 0, near: Infinity, beside: new Array<number>(n).fill(0) }));
  }

  /** Chame depois de cada passo, com os comandos que valeram nele. */
  look(m: Match, orders: readonly Command[], goals: readonly { kind: string; id: number }[]): void {
    for (const ev of m.events) this.act(m, ev);
    if (m.tick % EVERY !== 0 || m.wave) return;
    m.empires.forEach((e, i) => {
      const eye = this.eyes[i];
      const h = m.byId.get(e.heroId)!;
      if (!e.alive || !h.alive || m.tick < h.frozenUntil) {
        eye.xs.length = eye.ys.length = eye.push.length = 0;
        eye.did = m.tick;
        eye.beside.fill(0);
        return;
      }
      if (h.nap > 0) eye.did = m.tick;
      this.life[i]++;
      eye.xs.push(h.x);
      eye.ys.push(h.y);
      const c = orders[i];
      eye.push.push(c.dx * c.dx + c.dy * c.dy > 0.04);
      if (eye.xs.length > KEEP) {
        eye.xs.shift();
        eye.ys.shift();
        eye.push.shift();
      }
      const goal = `${goals[i].kind}:${goals[i].id}`;
      if (goal !== eye.goal) {
        // Largou o objetivo sem ter feito nada por ele. Fugir e voltar para casa não contam: ali o andar é o que se queria.
        const spent = (m.tick - eye.since) / EVERY;
        if (eye.did < eye.since && spent >= 4 && !/^(home|flee|defend|idle)/.test(eye.goal)) {
          this.bad.waste[i] += spent;
          this.why.set(`${eye.goal.split(':')[0]}>${goals[i].kind}`, (this.why.get(`${eye.goal.split(':')[0]}>${goals[i].kind}`) ?? 0) + spent);
        }
        eye.goal = goal;
        eye.since = m.tick;
      }
      const lazy = (m.tick - eye.did) / TICK_RATE;
      const reach = this.span(eye, 8);
      if (lazy >= 4 && reach !== null && reach.wide < 0.5) this.mark(m, eye.push.slice(-8).filter(Boolean).length >= 6 ? 'stuck' : 'idle', i, goal, h);
      const all = this.span(eye, KEEP);
      if (lazy >= 10 && all !== null && all.length > 14 && all.net < 4) this.mark(m, 'pace', i, goal, h);
      if (lazy >= 20 && m.tick - eye.since >= 20 * TICK_RATE && all !== null && all.net < 5) this.mark(m, 'insist', i, goal, h);
      m.empires.forEach((o, k) => {
        const b = m.byId.get(o.heroId)!;
        const close = k !== i && o.alive && b.alive && (b.x - h.x) * (b.x - h.x) + (b.y - h.y) * (b.y - h.y) < 9;
        const along = close && h.vx * b.vx + h.vy * b.vy > 8;
        eye.beside[k] = along ? eye.beside[k] + 1 : 0;
        if (k > i && eye.beside[k] >= 10 && lazy >= 4) this.mark(m, 'queue', i, goal, h);
      });
    });
  }

  private act(m: Match, ev: SimEvent): void {
    const did = (empire: number) => empire >= 0 && (this.eyes[empire].did = m.tick);
    switch (ev.type) {
      case 'gather':
      case 'hit': {
        const u = m.byId.get(ev.type === 'gather' ? ev.unit : ev.by);
        if (u && u.kind === 'hero') did(u.owner);
        // Quem está apanhando está em briga, não à toa.
        const hurt = ev.type === 'hit' ? m.byId.get(ev.unit) : undefined;
        if (hurt && hurt.kind === 'hero') did(hurt.owner);
        break;
      }
      case 'hitSite':
      case 'hitWall':
        did(ev.by);
        break;
      case 'pay':
      case 'built':
      case 'recruit':
      case 'hunt':
      case 'tame':
      case 'trade':
      case 'orb':
      case 'gift':
      case 'rare':
        did(ev.empire);
        break;
      default:
        break;
    }
  }

  /** Nas últimas `n` olhadas: o tamanho da área em que ficou, o quanto andou e o quanto saiu do lugar. */
  private span(eye: Eye, n: number): { wide: number; length: number; net: number } | null {
    const { xs, ys } = eye;
    const from = xs.length - n;
    if (from < 0) return null;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    let length = 0;
    for (let i = from; i < xs.length; i++) {
      x0 = Math.min(x0, xs[i]);
      x1 = Math.max(x1, xs[i]);
      y0 = Math.min(y0, ys[i]);
      y1 = Math.max(y1, ys[i]);
      if (i > from) length += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
    }
    return { wide: Math.hypot(x1 - x0, y1 - y0), length, net: Math.hypot(xs[xs.length - 1] - xs[from], ys[ys.length - 1] - ys[from]) };
  }

  private mark(m: Match, folly: Folly, empire: number, goal: string, at: { x: number; y: number }): void {
    this.bad[folly][empire]++;
    this.seen.push({ folly, empire, tick: m.tick, goal, x: Math.round(at.x), y: Math.round(at.y) });
  }
}
