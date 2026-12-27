import { NET } from '../config/net';
import type { Cut, Down, Turn, Up } from './table';

/** Por onde os recados passam. Quem implementa cuida de se ligar de novo sozinho. */
export interface Wire {
  send(msg: Up): void;
  onMsg: (msg: Down) => void;
  /** Religou: o que passou no meio se perdeu. */
  onBack: () => void;
  /** Desistiu de se ligar. */
  onLost: () => void;
  close(): void;
}

export type Go = Extract<Down, { k: 'go' }>;

/** O lado da pessoa: guarda as rodadas em ordem e pede de volta as que faltaram. */
export class Link {
  /** Rodadas com alguma coisa, por número. As outras são vazias. */
  readonly turns = new Map<number, Turn>();
  /** Quantas rodadas seguidas já são conhecidas. */
  known = 0;
  lost = false;
  onSit: (leftMs: number) => void = () => {};
  onGo: (go: Go) => void = () => {};
  onLate: () => void = () => {};
  onRedo: () => void = () => {};
  onLost: () => void = () => {};
  private readonly early = new Set<number>();
  private askedAt = -1e9;
  private readonly pulse: ReturnType<typeof setInterval>;
  private started = false;

  constructor(private readonly wire: Wire) {
    wire.onMsg = (m) => this.hear(m);
    wire.onBack = () => this.started && this.need(true);
    wire.onLost = () => this.fail();
    this.pulse = setInterval(() => wire.send({ k: 'live' }), NET.pulseMs);
  }

  act(c: Cut): void {
    this.wire.send({ k: 'do', c });
  }
  check(n: number, h: number): void {
    this.wire.send({ k: 'hash', n, h });
  }
  away(on: boolean): void {
    this.wire.send({ k: on ? 'away' : 'here' });
  }
  close(): void {
    clearInterval(this.pulse);
    this.lost = true;
    this.wire.send({ k: 'bye' });
    this.wire.close();
  }

  private fail(): void {
    if (this.lost) return;
    this.lost = true;
    clearInterval(this.pulse);
    this.onLost();
  }
  private hear(m: Down): void {
    if (this.lost) return;
    if (m.k === 'sit') this.onSit(m.left);
    else if (m.k === 'go') {
      if (this.started) return;
      this.started = true;
      this.onGo(m);
    } else if (m.k === 'late') this.started ? this.fail() : this.onLate();
    else if (m.k === 'end') this.fail();
    else if (m.k === 'redo') this.onRedo();
    else if (m.k === 't') {
      if (m.n < this.known) return;
      if (m.c || m.off || m.on) this.turns.set(m.n, m);
      this.early.add(m.n);
      this.advance();
      // Rodada sem ter recebido o começo: o aviso de início se perdeu no caminho.
      if (this.early.size || !this.started) this.need(false);
    } else if (m.k === 'log') {
      for (const t of m.turns) if (t.n >= this.known) this.turns.set(t.n, t);
      this.known = Math.max(this.known, m.to);
      for (const n of this.early) if (n < this.known) this.early.delete(n);
      this.askedAt = -1e9;
      this.advance();
      if (this.early.size) this.need(true);
    }
  }
  private advance(): void {
    while (this.early.delete(this.known)) this.known++;
  }
  private need(now: boolean): void {
    const t = performance.now();
    if (!now && t - this.askedAt < 400) return;
    this.askedAt = t;
    this.wire.send({ k: 'need', from: this.known });
  }
}
