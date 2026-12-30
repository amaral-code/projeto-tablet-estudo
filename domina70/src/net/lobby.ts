import type { ModeId } from '../config/modes';
import type { RegionId } from '../config/net';
import type { CrewDown, CrewUp, Hall, Refusal } from './crew';
import { NET_URL } from './socket';
import { tagOf } from './tag';

const KEY = 'domina80-amigos';
/** Escondido por este tempo, o aparelho sai do saguão: os amigos não veem quem já guardou o celular. */
const HIDDEN_MS = 30_000;
const TIMEOUT_MS = 7000;
/** Sinal de vida. O servidor responde sozinho, sem acordar. */
const PULSE_MS = 45_000;

/** `out`: sem servidor, sem internet ou servidor antigo; `new`: ligado, mas ainda sem apelido no servidor. */
export type LobbyState = 'out' | 'new' | 'in';

/** A ligação com o saguão: apelido, amigos e grupo. Se ela cair, o jogo segue igual e tenta de novo aos poucos. */
export class Lobby {
  state: LobbyState = 'out';
  hall: Hall | null = null;
  onChange: () => void = () => {};
  onNo: (why: Refusal) => void = () => {};
  onAsked: (nick: string) => void = () => {};
  onGo: (mode: ModeId, region: RegionId, code: string) => void = () => {};
  private ws: WebSocket | null = null;
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pulse: ReturnType<typeof setInterval> | undefined;
  private playing = false;
  private waiting: ((r: Refusal | 'net' | null) => void) | null = null;
  private wanted = '';

  constructor(
    private readonly look: () => { hero: string; outfit: number; look: number },
    private readonly base = NET_URL,
  ) {}

  /** Há servidor para ligar neste jogo? */
  get offered(): boolean {
    return this.base !== '';
  }
  start(): void {
    if (!this.offered) return;
    this.open();
    let nap: ReturnType<typeof setTimeout> | undefined;
    document.addEventListener('visibilitychange', () => {
      clearTimeout(nap);
      if (document.hidden) nap = setTimeout(() => this.shut(), HIDDEN_MS);
      else this.retry();
    });
    addEventListener('online', () => this.retry());
  }
  /** Tenta já, sem esperar a vez. */
  retry(): void {
    if (this.ws || !this.offered) return;
    this.tries = 0;
    this.open();
  }

  private open(): void {
    clearTimeout(this.timer);
    const ws = (this.ws = new WebSocket(`${this.base.replace(/^http/, 'ws')}/amigos`));
    ws.onopen = () => {
      this.put({ k: 'hi', key: myKey(), v: tagOf('normal'), ...this.look(), busy: this.playing });
      this.pulse = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), PULSE_MS);
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws || e.data === 'pong') return;
      try {
        this.hear(JSON.parse(String(e.data)) as CrewDown);
      } catch {
        // Recado torto: fica como estava.
      }
    };
    ws.onclose = (e) => {
      if (ws !== this.ws) return;
      this.shut();
      // O jogo foi aberto em outra aba, ou a pessoa apagou o apelido: não é queda.
      if (e.code === 4001 || e.code === 4002 || document.hidden) return;
      this.timer = setTimeout(() => this.open(), Math.min(300_000, 3000 * 3 ** this.tries++));
    };
  }
  private shut(): void {
    clearTimeout(this.timer);
    clearInterval(this.pulse);
    const { ws } = this;
    this.ws = null;
    ws?.close();
    this.answer('net');
    if (this.state === 'out') return;
    this.state = 'out';
    this.hall = null;
    this.onChange();
  }
  private put(m: CrewUp): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  private hear(m: CrewDown): void {
    if (m.k === 'new') {
      this.tries = 0;
      this.state = 'new';
      this.onChange();
    } else if (m.k === 'hall') {
      this.tries = 0;
      this.state = 'in';
      this.hall = m;
      if (m.me.nick === this.wanted) this.answer(null);
      this.onChange();
    } else if (m.k === 'no') {
      if (this.waiting) this.answer(m.why);
      else this.onNo(m.why);
    } else if (m.k === 'asked') this.onAsked(m.nick);
    else if (m.k === 'go') this.onGo(m.mode, m.region, m.code);
  }
  private answer(r: Refusal | 'net' | null): void {
    const { waiting } = this;
    this.waiting = null;
    this.wanted = '';
    waiting?.(r);
  }

  /** Pede o apelido ao servidor. Nulo: é da pessoa. */
  claim(nick: string): Promise<Refusal | 'net' | null> {
    this.answer('net');
    if (this.state === 'out') return Promise.resolve('net');
    return new Promise((ok) => {
      const late = setTimeout(() => this.answer('net'), TIMEOUT_MS);
      this.waiting = (r) => {
        clearTimeout(late);
        ok(r);
      };
      this.wanted = nick;
      this.put({ k: 'nick', nick });
    });
  }
  /** Apaga o apelido e as amizades do servidor. A chave nova não tem ligação com a antiga. */
  erase(): boolean {
    if (this.state !== 'in') return false;
    this.put({ k: 'erase' });
    forget();
    return true;
  }
  say(m: Exclude<CrewUp, { k: 'hi' | 'nick' | 'erase' | 'busy' | 'look' }>): void {
    this.put(m);
  }
  busy(on: boolean): void {
    if (on === this.playing) return;
    this.playing = on;
    if (this.state === 'in') this.put({ k: 'busy', on });
  }
  /** O herói mudou: os amigos veem o novo. */
  dress(): void {
    const mine = this.look();
    const now = `${mine.hero}-${mine.look}`;
    if (this.state !== 'in' || now === this.worn) return;
    if (this.worn) this.put({ k: 'look', ...mine });
    this.worn = now;
  }
  private worn = '';

  /** O grupo, com quem manda em primeiro. Vazio: a pessoa está sozinha. */
  get party(): Hall['party'] {
    return this.hall?.party ?? [];
  }
  get leads(): boolean {
    return this.party[0]?.id === this.hall?.me.id;
  }
}

let kept = '';
/** A chave deste aparelho: sorteada uma vez, é ela que diz de quem é o apelido. Não tem nada da pessoa dentro. */
function myKey(): string {
  try {
    kept = localStorage.getItem(KEY) ?? kept;
  } catch {
    // Navegador que não guarda: a chave vale até fechar.
  }
  if (!/^[0-9a-f]{64}$/.test(kept)) {
    kept = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem(KEY, kept);
    } catch {
      // O mesmo caso de cima.
    }
  }
  return kept;
}
function forget(): void {
  kept = '';
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada estava guardado.
  }
}
