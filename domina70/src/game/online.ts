import { Bot } from '../ai/bot';
import { TICK_RATE, TOOLS } from '../config/balance';
import { BOT_PROFILES } from '../config/bots';
import { MODES } from '../config/modes';
import { NET } from '../config/net';
import { Beat } from '../net/beat';
import type { Go, Link } from '../net/link';
import type { Cut, Seat } from '../net/table';
import type { NetMode } from '../net/tag';
import { step } from '../sim/match';
import type { Command, SimEvent } from '../sim/types';
import { planMatch, Session } from './session';

const P = NET.turnTicks;
/** Passos que ficam de folga depois de correr atrás; e a partir de quanto é correr atrás. */
const CUSHION = 4;
const RUN = 45;
/** Passos por quadro ao correr atrás: quem volta de um minuto fora alcança em um ou dois segundos. */
const PER_FRAME = 60;

/** Nas duplas as pessoas ocupam estes impérios, na ordem das cadeiras: as duas primeiras jogam juntas, as outras duas também. */
const DUO_SEATS = [0, 3, 1, 5];
export function placesOf(seats: readonly (Seat | null)[], duos: boolean): number[] {
  if (!duos) return seats.map((_, i) => i);
  const order = [...seats.keys()].sort((a, b) => Number(seats[a] === null) - Number(seats[b] === null) || a - b);
  return seats.map((_, i) => DUO_SEATS[order.indexOf(i)]);
}

/**
 * Partida entre pessoas. A regra roda inteira em cada aparelho, com a mesma semente e os mesmos comandos, e por isso dá o
 * mesmo resultado em todos. O comando da pessoa também vai ao servidor e só vale quando volta, na mesma rodada para todos.
 */
export class OnlineSession extends Session {
  /** O império da pessoa. */
  readonly seat: number;
  /** Império de cada cadeira do servidor. Fora das duplas são o mesmo número. */
  private readonly place: readonly number[];
  /** Uma cabeça pronta para cada lugar: assume quando não há pessoa, ou quando ela cai. */
  private readonly minds: Bot[];
  /** Lugar jogado por uma pessoa agora. */
  private readonly person: boolean[];
  private readonly held: Command[];
  private wait = 0;
  private readonly beat = new Beat();
  private said: Cut = [0, 0, 0, 0, -1, -1];
  private quiet = 0;
  /** Sem ligação nenhuma: daqui em diante é a pessoa contra o computador, no próprio aparelho. */
  alone = false;
  /** Alcançando a partida: o que passa agora já é passado, e a tela só mostra o resultado. */
  override rushing = false;

  constructor(
    readonly go: Go,
    readonly link: Link,
    readonly mode: NetMode = 'relampago',
  ) {
    const place = placesOf(go.seats, MODES[mode].duos === true);
    const seats = Array.from({ length: MODES[mode].empires }, (_, i) => go.seats[place.indexOf(i)] ?? null);
    super({ ...planMatch(go.seed, 'dificil', null, undefined, mode), choiceSec: NET.choiceSec, seats });
    this.place = place;
    this.seat = place[go.you];
    this.person = seats.map((s) => s !== null);
    this.held = seats.map(() => ({ dx: 0, dy: 0 }));
    this.minds = this.match.empires.map((e) => new Bot(e.id, BOT_PROFILES[this.styles[e.id]], 'dificil', go.seed));
  }

  /** Refaz a partida desde o começo, pela mesma lista de rodadas. */
  redo(): OnlineSession {
    const s = new OnlineSession(this.go, this.link, this.mode);
    while (!s.match.over && s.room > CUSHION) s.pass(() => {});
    return s;
  }

  /** Quantos passos já podem ser dados com o que chegou. */
  private get room(): number {
    return this.alone ? Infinity : this.link.known * P - this.match.tick;
  }

  override advance(sec: number, onEvents: (events: readonly SimEvent[]) => void): number {
    if (this.match.over) return 1;
    this.speak(sec);
    const { room } = this;
    this.rushing = room > RUN && !this.alone;
    if (this.rushing) {
      for (let i = Math.min(PER_FRAME, room - CUSHION); i > 0; i--) this.pass(onEvents);
      this.wait = 0;
      this.beat.clear();
      return 1;
    }
    // A folga segue a ligação de cada um, e a tela só muda de velocidade aos poucos: assim ela não dá tranco.
    const pace = this.alone ? 1 : this.beat.pace(Math.min(sec, 0.25), this.link.known, this.match.tick - 1 + this.wait);
    this.wait += Math.min(sec, 0.25) * TICK_RATE * pace;
    while (this.wait >= 1) {
      if (this.room <= 0 || this.match.over) {
        this.wait = 1;
        return 1;
      }
      this.wait -= 1;
      this.pass(onEvents);
    }
    return this.wait;
  }
  override stop(): void {}

  /** Manda o que mudou no comando da pessoa. Direção vai no máximo uma vez por rodada; toque vai na hora. */
  private speak(sec: number): void {
    const i = this.input;
    const cut: Cut = [
      Math.round(i.dx * 64),
      Math.round(i.dy * 64),
      Math.max(0, TOOLS.indexOf(i.tool ?? 'axe')),
      (i.power ? 1 : 0) | (i.dash ? 2 : 0) | (i.swap ? 4 : 0),
      i.use ?? -1,
      i.pick ?? -1,
    ];
    this.quiet += sec;
    const tap = cut[3] > 0 || cut[4] >= 0 || cut[5] >= 0;
    const moved = cut[0] !== this.said[0] || cut[1] !== this.said[1] || cut[2] !== this.said[2];
    if (!tap && (!moved || this.quiet < 0.09)) return;
    i.power = i.dash = i.swap = false;
    i.use = i.pick = undefined;
    i.arm = i.spin = false;
    i.item = undefined;
    i.storm = undefined;
    this.quiet = 0;
    this.said = cut;
    if (this.alone) this.take(this.seat, cut);
    else this.link.act(cut);
  }

  private take(seat: number, [dx, dy, tool, taps, use, pick]: Cut): void {
    const h = this.held[seat];
    h.dx = dx / 64;
    h.dy = dy / 64;
    h.tool = TOOLS[tool];
    if (taps & 1) h.power = true;
    if (taps & 2) h.dash = true;
    if (taps & 4) h.swap = true;
    if (use >= 0) h.use = use;
    if (pick >= 0) h.pick = pick;
  }

  private pass(onEvents: (events: readonly SimEvent[]) => void): void {
    const m = this.match;
    if (m.tick % P === 0 && !this.alone) {
      const n = m.tick / P;
      const t = this.link.turns.get(n);
      for (const s of t?.off ?? []) this.person[this.place[s]] = false;
      for (const s of t?.on ?? []) this.person[this.place[s]] = true;
      for (const [seat, ...cut] of t?.c ?? []) if (this.held[this.place[seat]]) this.take(this.place[seat], cut);
      if (n > 0 && n % NET.checkEvery === 0) this.link.check(n, this.print());
    }
    if (this.alone) for (let i = 0; i < this.person.length; i++) this.person[i] = i === this.seat;
    step(m, this.minds.map((b, i) => (this.person[i] ? this.held[i] : b.command(m))));
    for (const h of this.held) {
      h.power = h.dash = h.swap = false;
      h.use = h.pick = undefined;
    }
    this.history.record(m);
    if (m.events.length) onEvents(m.events);
  }

  /** Impressão digital da partida neste passo. */
  print(): number {
    const m = this.match;
    let h = 2166136261 ^ m.rng.state;
    const mix = (v: number) => (h = Math.imul(h ^ v, 16777619));
    for (const u of m.units) if (u.alive) mix(Math.trunc(u.x * 65536)), mix(Math.trunc(u.y * 65536)), mix(Math.trunc(u.hp * 256));
    for (const s of m.sites) mix(s.owner * 8 + s.level), mix(Math.trunc(s.hp * 16));
    for (const e of m.empires) mix(Math.trunc(e.coin * 16)), mix(e.cells);
    return h | 0;
  }
}
