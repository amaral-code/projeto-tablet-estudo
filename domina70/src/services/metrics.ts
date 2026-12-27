import { newId } from './compat';
import { dayOf, MAX_BATCH, PULSE_SEC, scrub, type EventData, type EventName, type Platform, type WireBatch, type WireEvent } from './events';

declare const __APP_VERSION__: string;

/** O que fica no aparelho. `at` é a hora local, trocada por "há quanto tempo" na hora de enviar. */
interface Kept {
  ok: boolean | null;
  /** Dia da primeira visita e da última. */
  first: string | null;
  last: string | null;
  queue: { id: string; name: EventName; at: number; data: Record<string, unknown> }[];
}

const KEY = 'domina80-contagem';
/** Tempo escondido a partir do qual a volta conta como visita nova. */
const NEW_VISIT_MS = 30 * 60_000;
const MAX_ERRORS = 5;

/**
 * Contagem anônima. Regras: nada sai antes do "pode"; nada identifica a pessoa;
 * se a internet ou o servidor cair, o jogo nem percebe.
 */
export class Metrics {
  private readonly kept: Kept;
  private sending = false;
  private wait = 0;
  private timer = 0;
  /** Quando o próximo envio sai. */
  private due = Infinity;
  private seenFrom = 0;
  private hiddenAt = 0;
  private errors = 0;
  private open = false;

  constructor(
    private readonly url: string | undefined = import.meta.env.VITE_COLETOR_URL,
    private readonly store: Pick<globalThis.Storage, 'getItem' | 'setItem'> | null = safeStorage(),
    private readonly now: () => number = () => Date.now(),
  ) {
    this.kept = this.load();
  }

  /** Sem endereço do coletor, o jogo não pergunta nem envia. */
  get available(): boolean {
    return !!this.url;
  }
  get allowed(): boolean | null {
    return this.kept.ok;
  }

  /** Liga os ouvidos. Chamado uma vez, antes de o jogo abrir, para pegar também o erro de abertura. */
  start(): void {
    if (!this.available) return;
    window.addEventListener('error', (e) => this.error('error', e.error ?? e.message));
    window.addEventListener('unhandledrejection', (e) => this.error('promise', e.reason));
    window.addEventListener('online', () => this.flush());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.hide() : this.show()));
    window.addEventListener('pagehide', () => this.hide());
    setInterval(() => {
      if (!document.hidden) this.pulse();
    }, PULSE_SEC * 1000);
    if (this.kept.ok) this.visit();
  }

  /** Resposta da pessoa. "Não" apaga o que estava guardado. */
  allow(ok: boolean): void {
    this.kept.ok = ok;
    if (ok) this.visit();
    else {
      this.kept.queue = [];
      this.kept.first = this.kept.last = null;
      this.open = false;
    }
    this.persist();
  }

  send<N extends EventName>(name: N, data: EventData<N> = {}): void {
    if (!this.available || !this.kept.ok) return;
    this.kept.queue.push({ id: newId(), name, at: this.now(), data });
    // Sem internet por muito tempo: ficam os 100 mais novos.
    if (this.kept.queue.length > MAX_BATCH) this.kept.queue.splice(0, this.kept.queue.length - MAX_BATCH);
    this.persist();
    // Depois de uma falha, quem manda é a espera já marcada.
    if (!this.wait) this.plan(name === 'first_open' || name === 'error' ? 0 : 5000);
  }

  error(kind: 'boot' | 'error' | 'promise', reason: unknown): void {
    if (this.errors >= MAX_ERRORS) return;
    this.errors++;
    const e = reason instanceof Error ? reason : new Error(String(reason));
    const line = e.stack?.split('\n').find((l) => /\.[jt]s/.test(l)) ?? '';
    this.send('error', { kind, fatal: kind === 'boot', message: scrub(`${e.name}: ${e.message}`, 160), where: scrub(line.replace(/^\s*at\s+/, ''), 80) });
  }

  private visit(): void {
    if (this.open) return;
    this.open = true;
    this.seenFrom = this.now();
    const today = dayOf(this.now());
    if (!this.kept.first) {
      this.kept.first = today;
      this.send('first_open', { from: cameFrom(globalThis.location?.search ?? '') });
    }
    const since = Math.max(0, Math.round((Date.parse(today) - Date.parse(this.kept.first)) / 86_400_000));
    this.send('session_start', { newDay: this.kept.last !== today, since });
    this.kept.last = today;
    this.persist();
    this.pulse();
  }

  private hide(): void {
    if (!this.open || this.hiddenAt) return;
    this.hiddenAt = this.now();
    this.send('session_end', { sec: Math.min(86400, Math.round((this.hiddenAt - this.seenFrom) / 1000)) });
    this.flush(true);
  }

  private show(): void {
    if (!this.hiddenAt) return;
    const away = this.now() - this.hiddenAt;
    this.hiddenAt = 0;
    this.seenFrom = this.now();
    if (away < NEW_VISIT_MS) return this.pulse();
    this.open = false;
    if (this.kept.ok) this.visit();
  }

  private pulse(): void {
    if (this.kept.ok && this.available) void fetch(`${this.url}/p`, { method: 'POST', keepalive: true }).catch(() => {});
  }

  /** Marca o envio. Um pedido com menos pressa não atrasa o que já estava marcado. */
  private plan(ms: number): void {
    const due = this.now() + ms;
    if (due >= this.due) return;
    clearTimeout(this.timer);
    this.due = due;
    this.timer = setTimeout(() => {
      this.due = Infinity;
      this.flush();
    }, ms) as unknown as number;
  }

  /** `last`: a tela está fechando. O navegador termina o envio sozinho; o que se repetir, o servidor ignora. */
  flush(last = false): void {
    if (!this.url || !this.kept.ok || !this.kept.queue.length || (this.sending && !last)) return;
    const part = this.kept.queue.slice(0, MAX_BATCH);
    const events: WireEvent[] = part.map((e) => ({ id: e.id, name: e.name, age: Math.max(0, Math.round((this.now() - e.at) / 1000)), data: e.data }));
    const body: WireBatch = { v: 1, app: __APP_VERSION__, platform: platform(), events };
    this.sending = true;
    // Texto simples evita uma ida e volta a mais do navegador antes de cada envio.
    fetch(`${this.url}/e`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'text/plain' }, keepalive: true })
      .then((r) => {
        // 4xx, fora o "devagar", quer dizer que reenviar não adianta.
        if (!r.ok && (r.status >= 500 || r.status === 429)) throw new Error(String(r.status));
        const sent = new Set(part.map((e) => e.id));
        this.kept.queue = this.kept.queue.filter((e) => !sent.has(e.id));
        this.persist();
        this.wait = 0;
        this.sending = false;
        if (this.kept.queue.length) this.plan(1000);
      })
      .catch(() => {
        this.sending = false;
        this.wait = Math.min(300_000, this.wait * 2 || 15_000);
        this.plan(this.wait);
      });
  }

  private load(): Kept {
    try {
      const raw = JSON.parse(this.store?.getItem(KEY) ?? '{}') as Partial<Kept>;
      return {
        ok: typeof raw.ok === 'boolean' ? raw.ok : null,
        first: typeof raw.first === 'string' ? raw.first : null,
        last: typeof raw.last === 'string' ? raw.last : null,
        queue: Array.isArray(raw.queue) ? raw.queue.slice(-MAX_BATCH) : [],
      };
    } catch {
      return { ok: null, first: null, last: null, queue: [] };
    }
  }
  private persist(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.kept));
    } catch {
      // Sem espaço: a contagem se perde, o jogo não.
    }
  }
}

function safeStorage(): globalThis.Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function platform(): Platform {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  // iPad novo se apresenta como Mac, mas tem tela de toque.
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : 'computador';
}

const ORIGINS = ['tiktok', 'reels', 'shorts', 'amigo', 'loja'] as const;
/** Palavra de `?de=` no link que a pessoa abriu. Qualquer coisa fora da lista vira `outro`: nada digitado por alguém sai do aparelho. */
export function cameFrom(search: string): (typeof ORIGINS)[number] | 'outro' {
  const said = new URLSearchParams(search).get('de')?.toLowerCase();
  return ORIGINS.find((o) => o === said) ?? 'outro';
}
