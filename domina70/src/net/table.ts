import { HERO_IDS, OUTFITS, type HeroId } from '../config/heroes';
import { NET } from '../config/net';
import { cleanLook } from '../config/wear';
import { NICKS } from '../config/nicks';
import { apart, cleanName } from '../config/names';

/** Quem senta: herói, roupa e o nome que escolheu, já conferido. `nick` é o apelido da lista, para quem não tem nome ou teve o dele recusado. */
export interface Seat {
  hero: HeroId;
  outfit: number;
  nick: number;
  name?: string;
}
/** Direção de -64 a 64, ferramenta, toques (1 poder, 2 arrancada, 4 trocar cartas), poder escolhido e carta escolhida (-1: nenhum). */
export type Cut = [dx: number, dy: number, tool: number, taps: number, use: number, pick: number];
/** Uma rodada: comandos que mudaram, por lugar; quem saiu (o computador assume) e quem voltou. */
export interface Turn {
  n: number;
  c?: [seat: number, ...cut: Cut][];
  off?: number[];
  on?: number[];
}
export type Up =
  | { k: 'do'; c: Cut }
  | { k: 'need'; from: number }
  | { k: 'hash'; n: number; h: number }
  | { k: 'away' }
  | { k: 'here' }
  | { k: 'live' }
  | { k: 'bye' };
export type Down =
  | { k: 'sit'; left: number }
  | { k: 'go'; seed: number; seats: (Seat | null)[]; you: number; key: string; in: number }
  | ({ k: 't' } & Turn)
  | { k: 'log'; to: number; turns: Turn[] }
  | { k: 'redo' }
  | { k: 'late' }
  | { k: 'end' };

interface Guest {
  id: string;
  seat: number;
  who: Seat;
  key: string;
  here: boolean;
  /** Ainda ligado à mesa? Quem fechou só volta com a chave. */
  open: boolean;
  last: number;
  cut: Cut;
  dirty: boolean;
  redoAt: number;
}

const STILL: Cut = [0, 0, 0, 0, -1, -1];
/** Rodadas por resposta de quem pede o que perdeu: o recado precisa caber em 4 KB. */
const LOG_MAX = 60;
const whole = (v: unknown, from: number, to: number, or: number): number => (Number.isInteger(v) && (v as number) >= from && (v as number) <= to ? (v as number) : or);

/** `look`: a roupa com as peças do Passe de Estilo. Vai separada da roupa para um servidor de antes delas continuar entendendo o pedido. */
export function seatFrom(hero: unknown, outfit: unknown, nick: unknown, name?: unknown, look?: unknown): Seat {
  const said = cleanName(name);
  return { ...(said ? { name: said } : {}), hero: HERO_IDS.includes(hero as HeroId) ? (hero as HeroId) : 'novato', outfit: cleanLook(look ?? outfit, OUTFITS), nick: whole(Number(nick), 0, NICKS.length - 1, 0) };
}

/**
 * Uma mesa: espera por gente, começa, e daí em diante só carimba a ordem dos comandos. Não sabe nada de rede nem de regra do
 * jogo, então é a mesma no servidor, no teste e no aparelho que serve de mesa quando não há servidor.
 */
export class Table {
  private readonly guests: Guest[] = [];
  private readonly log: Turn[] = [];
  private state: 'wait' | 'play' | 'over' = 'wait';
  private readonly bornAt: number;
  private startAt = 0;
  private emptyAt = 0;
  private turn = 0;
  private toldAt = 0;
  private news: { off: number[]; on: number[] } = { off: [], on: [] };
  private seats: (Seat | null)[] = [];
  private readonly checks = new Map<number, Map<number, number>>();
  /** Quantas vezes as contas dos aparelhos não bateram. */
  drift = 0;

  constructor(
    private readonly seed: number,
    private readonly now: () => number,
    private readonly secret: () => string,
    private readonly send: (id: string, msg: Down) => void,
    private readonly waitMs: number = NET.waitMs,
  ) {
    this.bornAt = this.emptyAt = now();
  }

  get over(): boolean {
    return this.state === 'over';
  }
  get waiting(): boolean {
    return this.state === 'wait';
  }
  get left(): number {
    return Math.max(0, this.bornAt + this.waitMs - this.now());
  }

  join(id: string, who: Seat): boolean {
    if (this.guests.some((g) => g.id === id)) return true;
    if (this.state !== 'wait' || this.guests.length >= NET.seats) {
      this.send(id, { k: 'late' });
      return false;
    }
    let { nick } = who;
    while (this.guests.some((g) => g.who.nick === nick)) nick = (nick + 1) % NICKS.length;
    const name = who.name && apart(who.name, this.guests.flatMap((g) => g.who.name ?? []));
    this.guests.push({ id, seat: 0, who: { ...who, nick, ...(name ? { name } : {}) }, key: this.secret(), here: true, open: true, last: this.now(), cut: [...STILL], dirty: false, redoAt: -1e9 });
    this.send(id, { k: 'sit', left: this.left });
    return true;
  }

  /** Quem caiu volta para o mesmo lugar, com a chave que recebeu no começo. */
  back(id: string, key: string): boolean {
    const g = key ? this.guests.find((v) => v.key === key) : undefined;
    if (!g || this.state !== 'play') {
      this.send(id, { k: 'late' });
      return false;
    }
    g.id = id;
    g.open = true;
    this.wake(g);
    return true;
  }

  /** A ligação caiu. Na espera, o lugar fica livre; na partida, o computador assume. */
  drop(id: string): void {
    const i = this.guests.findIndex((g) => g.id === id);
    if (i < 0) return;
    if (this.state === 'wait') this.guests.splice(i, 1);
    else {
      this.guests[i].open = false;
      this.rest(this.guests[i]);
    }
    this.count();
  }

  hear(id: string, raw: unknown): void {
    const g = this.guests.find((v) => v.id === id && v.open);
    if (!g || !raw || typeof raw !== 'object') return;
    const msg = raw as Up;
    g.last = this.now();
    if (msg.k === 'bye') return this.drop(id);
    if (this.state !== 'play') return;
    if (msg.k === 'away') return this.rest(g);
    if (msg.k === 'here') return this.wake(g);
    if (msg.k === 'need') {
      if (msg.from === 0) this.greet(g);
      return this.tell(g, whole(msg.from, 0, this.turn, 0));
    }
    if (msg.k === 'hash') return this.compare(g, msg.n, msg.h);
    if (msg.k !== 'do' || !Array.isArray(msg.c)) return;
    this.wake(g);
    const [dx, dy, tool, taps, use, pick] = msg.c;
    let x = whole(dx, -64, 64, 0);
    let y = whole(dy, -64, 64, 0);
    // Na diagonal também: ninguém anda mais depressa mandando um número maior.
    const len = Math.sqrt(x * x + y * y);
    if (len > 64) {
      x = Math.trunc((x * 64) / len);
      y = Math.trunc((y * 64) / len);
    }
    const { cut } = g;
    cut[0] = x;
    cut[1] = y;
    cut[2] = whole(tool, 0, 2, cut[2]);
    // Dois toques na mesma rodada: nenhum se perde.
    cut[3] |= whole(taps, 0, 7, 0);
    const u = whole(use, 0, 7, -1);
    const p = whole(pick, 0, 2, -1);
    if (u >= 0) cut[4] = u;
    if (p >= 0) cut[5] = p;
    g.dirty = true;
  }

  /** Chamado o tempo todo por quem hospeda a mesa. */
  beat(): void {
    const now = this.now();
    if (this.state === 'over') return;
    if (now - this.bornAt > NET.maxMs || (this.guests.every((g) => !g.open) && now - this.emptyAt > (this.state === 'wait' ? 1000 : NET.emptyMs))) return this.close();
    if (this.state === 'wait') {
      if (this.guests.length > 0 && (this.guests.length === NET.seats || this.left === 0)) this.begin();
      else if (now - this.toldAt >= 1000) {
        this.toldAt = now;
        for (const g of this.guests) this.send(g.id, { k: 'sit', left: this.left });
      }
      return;
    }
    for (const g of this.guests) if (g.here && now - g.last > NET.quietMs) this.rest(g);
    while (now >= this.startAt + this.turn * NET.turnMs) this.deal();
  }

  close(): void {
    if (this.state === 'over') return;
    this.state = 'over';
    for (const g of this.guests) if (g.open) this.send(g.id, { k: 'end' });
  }

  private begin(): void {
    this.state = 'play';
    this.startAt = this.now() + NET.readyMs;
    // Lugar sorteado: quem chega primeiro não fica sempre com a mesma cor.
    let r = (this.seed >>> 0) % 24;
    const free = Array.from({ length: NET.seats }, (_, i) => i);
    const seats: (Seat | null)[] = free.map(() => null);
    for (const g of this.guests) {
      g.seat = free.splice(r % free.length, 1)[0];
      r = (r * 7 + 5) % 24;
      seats[g.seat] = g.who;
    }
    this.seats = seats;
    for (const g of this.guests) this.greet(g);
  }
  private greet(g: Guest): void {
    this.send(g.id, { k: 'go', seed: this.seed, seats: this.seats, you: g.seat, key: g.key, in: Math.max(0, this.startAt - this.now()) });
  }

  private deal(): void {
    const t: Turn = { n: this.turn++ };
    for (const g of this.guests) {
      if (!g.dirty) continue;
      (t.c ??= []).push([g.seat, ...g.cut]);
      g.dirty = false;
      g.cut[3] = 0;
      g.cut[4] = g.cut[5] = -1;
    }
    if (this.news.off.length) t.off = this.news.off;
    if (this.news.on.length) t.on = this.news.on;
    if (t.off || t.on) this.news = { off: [], on: [] };
    if (t.c || t.off || t.on) this.log.push(t);
    for (const g of this.guests) if (g.open) this.send(g.id, { k: 't', ...t });
  }

  /** O que aconteceu a partir de uma rodada. Rodada vazia não vai: `to` diz até onde a lista vale. */
  private tell(g: Guest, from: number): void {
    const turns: Turn[] = [];
    let i = this.log.length;
    while (i > 0 && this.log[i - 1].n >= from) i--;
    for (; i < this.log.length && turns.length < LOG_MAX; i++) turns.push(this.log[i]);
    this.send(g.id, { k: 'log', to: i < this.log.length ? turns[turns.length - 1].n + 1 : this.turn, turns });
  }

  private rest(g: Guest): void {
    if (!g.here) return;
    g.here = false;
    g.cut = [...STILL];
    g.dirty = false;
    this.news.on = this.news.on.filter((s) => s !== g.seat);
    this.news.off.push(g.seat);
  }
  private wake(g: Guest): void {
    g.last = this.now();
    if (g.here) return;
    g.here = true;
    this.news.off = this.news.off.filter((s) => s !== g.seat);
    this.news.on.push(g.seat);
    g.dirty = true;
  }
  private count(): void {
    if (this.guests.every((g) => !g.open)) this.emptyAt = this.now();
  }

  /** Todos fazem a mesma conta. Se a de alguém não bate com a da maioria, ele refaz a partida pela lista. */
  private compare(g: Guest, n: number, h: number): void {
    if (!Number.isInteger(n) || !Number.isInteger(h) || n < 0 || n > this.turn) return;
    let row = this.checks.get(n);
    if (!row) this.checks.set(n, (row = new Map()));
    row.set(g.seat, h);
    if (this.checks.size > 8) this.checks.delete(this.checks.keys().next().value!);
    const votes = new Map<number, number>();
    for (const v of row.values()) votes.set(v, (votes.get(v) ?? 0) + 1);
    if (votes.size < 2) return;
    this.drift++;
    const first = row.get(Math.min(...row.keys()))!;
    const [good] = [...votes].sort((a, b) => b[1] - a[1] || (a[0] === first ? -1 : 1))[0];
    for (const o of this.guests) {
      if (!o.open || !row.has(o.seat) || row.get(o.seat) === good || this.now() - o.redoAt < 30000) continue;
      o.redoAt = this.now();
      this.send(o.id, { k: 'redo' });
    }
  }
}
