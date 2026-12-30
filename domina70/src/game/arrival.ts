import { Rng } from '../sim/rng';
import { mateOf } from '../sim/team';
import type { Match } from '../sim/types';

/** Ritmo do voo, em segundos. */
export const ARRIVAL = {
  /** Prazo da pessoa. Passou, ela cai no lugar que o sorteio lhe deu. */
  sec: 14,
  /** Quando o primeiro rival desce, e o passo entre eles. */
  first: 4,
  each: 1.7,
  /** Depois que a pessoa escolheu, os outros se apressam. */
  hurry: 0.3,
} as const;

/**
 * Quem cai onde. Começa no sorteio da própria partida; escolher um lugar troca com quem ia para lá, se ele ainda está voando.
 * Nas duplas troca o par inteiro, para os parceiros continuarem vizinhos.
 */
export class Arrival {
  readonly homes: number[];
  readonly landed: boolean[];
  private readonly queue: number[];

  constructor(
    private readonly m: Match,
    private readonly me: number,
    seed: number,
  ) {
    this.homes = m.empires.map((e) => e.throneSite);
    this.landed = m.empires.map(() => false);
    const mate = mateOf(m, me);
    const teams = new Rng(seed * 53 + 29).shuffle([...new Set(m.empires.filter((e) => e.id !== me && e.id !== mate).map((e) => e.team))]);
    this.queue = teams.flatMap((team) => m.empires.filter((e) => e.team === team).map((e) => e.id));
    // O parceiro espera a pessoa escolher e desce logo atrás dela.
    if (mate >= 0) this.queue.unshift(mate);
  }
  /** De quem é, por enquanto, este lugar. */
  whose(spot: number): number {
    return this.homes.indexOf(spot);
  }
  free(spot: number): boolean {
    if (this.landed[this.me]) return false;
    const j = this.whose(spot);
    if (j < 0) return false;
    const pal = mateOf(this.m, j);
    return !this.landed[j] && (pal < 0 || !this.landed[pal]);
  }
  /** A pessoa cai ali. Falso quando alguém chegou antes. */
  choose(spot: number): boolean {
    if (!this.free(spot)) return false;
    const { me, homes } = this;
    const j = this.whose(spot);
    const mate = mateOf(this.m, me);
    const swap = (a: number, b: number) => ([homes[a], homes[b]] = [homes[b], homes[a]]);
    if (j !== me) {
      const pal = mateOf(this.m, j);
      swap(me, j);
      if (mate >= 0 && j !== mate) swap(mate, pal);
    }
    this.landed[me] = true;
    return true;
  }
  /** O próximo rival desce. Devolve quem foi, ou -1 quando não falta ninguém que possa descer agora. */
  next(): number {
    const mate = mateOf(this.m, this.me);
    const at = this.queue.findIndex((id) => id !== mate || this.landed[this.me]);
    if (at < 0) return -1;
    const [id] = this.queue.splice(at, 1);
    this.landed[id] = true;
    return id;
  }
  get done(): boolean {
    return this.landed.every(Boolean);
  }
}
