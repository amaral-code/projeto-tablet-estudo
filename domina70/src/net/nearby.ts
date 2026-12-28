import type { RegionId } from '../config/net';
import type { Wire } from './link';
import { seatFrom, Table, type Down, type Seat, type Up } from './table';

/** O que a página do link de teste oferece para falar com quem está com ela aberta agora. Fora de lá não existe. */
interface Msg {
  peer: string;
  sameTab: boolean;
  data?: unknown;
}
interface Room {
  emit(topic: string, data?: unknown): Promise<void>;
  on(topic: string, fn: (m: Msg) => void): () => void;
  connected?(): boolean;
}
interface Hall extends Room {
  join(name: string): Promise<Room & { leave(): Promise<void> }>;
}
export async function hall(): Promise<Hall | null> {
  const host = (window as unknown as { claude?: { use?(name: string): Promise<Hall | null> } }).claude;
  try {
    return (await host?.use?.('room')) ?? null;
  } catch {
    return null;
  }
}

/** Escuta por este tempo se já há mesa esperando, antes de abrir a sua. */
const LISTEN_MS = 1500;
const CALL_MS = 500;
/** Rodadas por recado: a página de teste aceita poucos recados por segundo. */
const PACK = 2;

/**
 * Mesa sem servidor, para experimentar entre aparelhos que estão com o mesmo link aberto. Quem chega primeiro hospeda a mesa
 * no próprio aparelho; se ele sai, os outros seguem contra o computador.
 */
export class Nearby implements Wire {
  onMsg: (m: Down) => void = () => {};
  onBack: () => void = () => {};
  onLost: () => void = () => {};
  private readonly me = Math.random().toString(36).slice(2, 10);
  private readonly off: (() => void)[] = [];
  private readonly timers: ReturnType<typeof setInterval>[] = [];
  private table: Table | null = null;
  /** Mesa em que estou, minha ou de outro. */
  private host = '';
  /** Só senta junto quem tem as mesmas regras e escolheu a mesma região, o mesmo tamanho e o mesmo código. */
  private readonly kind: string;
  private seated = false;
  private heardAt = 0;
  private closed = false;

  constructor(
    private readonly room: Hall,
    region: RegionId,
    private readonly who: Seat,
    tag: string,
  ) {
    this.kind = `${tag}-${region}`;
    const own = <T>(fn: (d: T) => void) => (m: Msg) => {
      if (!m.sameTab && m.data && typeof m.data === 'object' && !this.closed) fn(m.data as T);
    };
    this.off.push(
      room.on('mesa', own<{ id: string; v: string }>((d) => this.call(d))),
      room.on('sobe', own<{ to: string; id: string; who?: Seat; m?: Up }>((d) => this.up(d))),
      room.on('desce', own<{ to: string; host: string; m?: Down; all?: Down[] }>((d) => {
        if (d.host !== this.host || this.table || (d.to !== this.me && d.to !== '*')) return;
        this.heardAt = performance.now();
        this.seated = true;
        for (const m of d.all ?? [d.m!]) this.onMsg(m);
      })),
    );
    setTimeout(() => !this.closed && !this.host && this.open(), LISTEN_MS + Math.random() * 400);
    this.timers.push(
      setInterval(() => {
        // Quem hospedava fechou a página: ninguém mais vai mandar nada.
        if (this.host && !this.table && performance.now() - this.heardAt > 8000) {
          this.end();
          this.onLost();
        }
      }, 1000),
    );
  }

  /** Alguém tem mesa esperando. Se a minha está vazia e a dele tem código menor, fecho a minha e vou para lá. */
  private call(d: { id: string; v: string }): void {
    if (d.v !== this.kind || typeof d.id !== 'string') return;
    const alone = this.table?.waiting && this.guests === 1 && d.id < this.me;
    // O pedido de lugar pode ter se perdido: enquanto a mesa não responder, pede de novo a cada chamada dela.
    const again = d.id === this.host && !this.table && !this.seated;
    if (this.host && !alone && !again) return;
    this.table = null;
    this.host = d.id;
    this.heardAt = performance.now();
    this.tell('sobe', { to: d.id, id: this.me, who: this.who });
  }
  private guests = 0;
  private open(): void {
    this.host = this.me;
    this.guests = 1;
    const table = (this.table = new Table((Math.random() * 2 ** 31) | 0, () => performance.now(), () => Math.random().toString(36).slice(2), (id, m) => {
      if (id === this.me) queueMicrotask(() => this.table === table && this.onMsg(m));
      // A rodada é igual para todos: um recado só, para não estourar o limite por segundo.
      else if (m.k !== 't') this.tell('desce', { to: id, host: this.me, m });
      else if (this.sent !== m.n) {
        this.sent = m.n;
        this.pack.push(m);
        if (this.pack.length < PACK) return;
        this.tell('desce', { to: '*', host: this.me, all: this.pack });
        this.pack = [];
      }
    }));
    table.join(this.me, this.who);
    let called = 0;
    this.timers.push(
      setInterval(() => {
        if (this.table !== table) return;
        table.beat();
        if (table.waiting && performance.now() - called > CALL_MS) {
          called = performance.now();
          this.tell('mesa', { id: this.me, v: this.kind });
        }
      }, 40),
    );
  }
  private sent = -1;
  private pack: Down[] = [];
  /** Passou do limite por segundo: o recado se perde, e quem precisava dele pede de novo. */
  private tell(topic: string, data: unknown): void {
    this.room.emit(topic, data).catch(() => {});
  }
  private up(d: { to: string; id: string; who?: Seat; m?: Up }): void {
    if (d.to !== this.me || !this.table || typeof d.id !== 'string') return;
    if (d.who) {
      if (this.table.join(d.id, seatFrom(d.who.hero, d.who.outfit, d.who.nick, d.who.name))) this.guests++;
    } else this.table.hear(d.id, d.m);
  }

  send(m: Up): void {
    if (this.closed || !this.host) return;
    if (this.table) this.table.hear(this.me, m);
    else this.tell('sobe', { to: this.host, id: this.me, m });
  }
  private end(): void {
    this.closed = true;
    for (const f of this.off) f();
    for (const t of this.timers) clearInterval(t);
  }
  /** Quem hospeda e sai antes do fim deixa a mesa de pé para os outros enquanto a página estiver aberta. */
  close(): void {
    const { table } = this;
    this.onMsg = this.onLost = () => {};
    if (!table || table.waiting || this.guests < 2) {
      table?.close();
      return this.end();
    }
    table.drop(this.me);
    this.timers.push(setInterval(() => table.over && this.end(), 1000));
  }
}
