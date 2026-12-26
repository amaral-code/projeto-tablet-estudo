import type { Match } from '../sim/types';

/** Guarda cada troca de cor da partida, para repassar o mapa inteiro em poucos segundos no fim. */
export class History {
  readonly w: number;
  readonly h: number;
  readonly start: Int8Array;
  private readonly tick: number[] = [];
  private readonly cell: number[] = [];
  private readonly owner: number[] = [];
  lastTick = 0;

  constructor(m: Match) {
    this.w = m.map.w;
    this.h = m.map.h;
    this.start = m.owner.slice();
  }

  record(m: Match): void {
    this.lastTick = m.tick;
    for (const e of m.events) {
      if (e.type !== 'claim' && e.type !== 'release') continue;
      const owner = e.type === 'claim' ? e.empire : -1;
      for (const c of e.cells) {
        this.tick.push(m.tick);
        this.cell.push(c);
        this.owner.push(owner);
      }
    }
  }

  /** Aplica em `out` as mudanças a partir de `from` até o passo pedido e devolve onde parou. */
  play(out: Int8Array, from: number, untilTick: number): number {
    let i = from;
    while (i < this.tick.length && this.tick[i] <= untilTick) {
      out[this.cell[i]] = this.owner[i];
      i++;
    }
    return i;
  }
}
