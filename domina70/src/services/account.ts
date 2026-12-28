import { giveUp, newId } from './compat';
import { cleanProgress, mergeProgress, progressOf, sameProgress, START, type Progress } from './progress';

/** O que fica no aparelho. Nunca o e-mail inteiro. */
interface Kept {
  /** A pessoa já escolheu como quer jogar: a tela não aparece mais sozinha. */
  asked: boolean;
  token: string | null;
  player: string | null;
  by: 'google' | 'mail' | null;
  /** E-mail com o meio tapado, só para a pessoa reconhecer. */
  mail: string;
  rev: number;
  /** Conta de quem é dono do jogo. Quem diz é o servidor. */
  owner: boolean;
  /** Último ponto em que aparelho e conta eram iguais. */
  base: Progress;
  /** Envio que ainda não teve resposta. Vai de novo igual, com o mesmo número, para não contar duas vezes. */
  pending: { op: string; save: Progress } | null;
}
type Entered = { token: string; player: string; rev: number; save: unknown; owner?: unknown };
export type Trouble = 'net' | 'wait' | 'badMail' | 'badCode' | 'lateCode' | 'busy' | 'google';
export type Result = { ok: true } | { ok: false; why: Trouble; wait?: number; left?: number };

const KEY = 'domina80-conta';
const WAIT_MS = 2500;
const TIMEOUT_MS = 12_000;
const fresh = (asked: boolean): Kept => ({ asked, token: null, player: null, by: null, mail: '', rev: 0, owner: false, base: progressOf(START), pending: null });

export function maskMail(mail: string): string {
  const [name, home] = mail.trim().toLowerCase().split('@');
  return `${name.slice(0, name.length > 3 ? 2 : 1)}•••@${home}`;
}

/**
 * Conta do jogador. Regras: jogar sem conta é sempre possível; se a internet ou o servidor cair, o jogo nem percebe;
 * o progresso mora no aparelho e a conta guarda uma cópia.
 */
export class Account {
  /** Quem usa a conta diz como ler e trocar o progresso do aparelho. */
  progress: { get(): Progress; set(p: Progress): void } | null = null;
  onChange: () => void = () => {};
  private kept: Kept;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<boolean> | null = null;
  private late = false;

  constructor(
    private readonly url: string | undefined = import.meta.env.VITE_CONTA_URL,
    readonly googleId: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID,
    /** Versão de teste: mostra a tela, com as duas entradas marcadas como ainda não ligadas. */
    private readonly preview = !!import.meta.env.VITE_CONTA_PREVIA && !import.meta.env.VITE_LOJA,
    private readonly store: Pick<globalThis.Storage, 'getItem' | 'setItem'> | null = safeStorage(),
    private readonly send: typeof fetch = (...a) => fetch(...a),
  ) {
    this.kept = this.load();
  }

  /** `off`: o jogo não fala em conta. */
  get mode(): 'off' | 'preview' | 'on' {
    return this.url ? 'on' : this.preview ? 'preview' : 'off';
  }
  get asked(): boolean {
    return this.kept.asked;
  }
  get inside(): boolean {
    return this.mode === 'on' && !!this.kept.token;
  }
  /** Tudo liberado: a conta de quem é dono, ou o jogo montado só para essa pessoa (`npm run apk:dono`). Nas outras versões a segunda parte nem é compilada. */
  get owner(): boolean {
    return !!import.meta.env.VITE_DONO || (this.inside && this.kept.owner);
  }
  /** Entrou um dia e o servidor não reconhece mais: falta entrar de novo. */
  get lapsed(): boolean {
    return this.mode === 'on' && !this.kept.token && !!this.kept.player;
  }
  get who(): { by: 'google' | 'mail'; mail: string } | null {
    return this.kept.by && { by: this.kept.by, mail: this.kept.mail };
  }
  /** Tudo o que a pessoa ganhou já está na conta. */
  get safe(): boolean {
    return !!this.progress && !this.kept.pending && sameProgress(this.progress.get(), this.kept.base);
  }

  /** Chamado uma vez, com o progresso já ligado. */
  start(): void {
    if (this.mode !== 'on') return;
    globalThis.addEventListener?.('online', () => void this.sync(true));
    void this.sync(true);
  }
  answered(): void {
    if (this.kept.asked) return;
    this.kept.asked = true;
    this.persist();
  }
  /** Alguma coisa foi salva no aparelho. Junta as mudanças próximas num envio só. */
  touched(): void {
    if (!this.inside || this.timer !== undefined) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.sync(false);
    }, WAIT_MS);
  }

  async askCode(mail: string, lang: 'pt' | 'en' | 'es'): Promise<Result> {
    const r = await this.call('POST', '/codigo', { mail, lang });
    if (r.status === 204) return { ok: true };
    if (r.status === 400) return { ok: false, why: 'badMail' };
    if (r.status === 429) return { ok: false, why: 'wait', wait: Number(r.data?.wait) || 60 };
    return { ok: false, why: r.status ? 'busy' : 'net' };
  }
  async enterCode(mail: string, code: string): Promise<Result> {
    const r = await this.call('POST', '/entrar', { mail, code });
    if (r.status === 200) return this.enter(r.data as Entered, 'mail', maskMail(mail));
    if (r.status === 401) return { ok: false, why: 'badCode', left: Number(r.data?.left) || 0 };
    if (r.status === 400) return { ok: false, why: 'badCode' };
    if (r.status === 410) return { ok: false, why: 'lateCode' };
    if (r.status === 429) return { ok: false, why: 'wait', wait: Number(r.data?.wait) || 60 };
    return { ok: false, why: r.status ? 'busy' : 'net' };
  }
  async enterGoogle(credential: string): Promise<Result> {
    const r = await this.call('POST', '/google', { credential });
    if (r.status === 200) return this.enter(r.data as Entered, 'google', '');
    return { ok: false, why: r.status ? 'google' : 'net' };
  }

  /** Só sai com tudo guardado: o aparelho volta ao começo. */
  async leave(): Promise<boolean> {
    if (!(await this.sync(false)) || !this.safe) return false;
    await this.call('DELETE', '/sessao');
    this.kept = fresh(true);
    this.persist();
    this.progress?.set(progressOf(START));
    this.onChange();
    return true;
  }
  /** Apaga a conta e a cópia. O que está no aparelho continua nele. */
  async erase(): Promise<boolean> {
    const r = await this.call('DELETE', '/conta');
    if (r.status !== 204) return false;
    this.kept = fresh(true);
    this.persist();
    this.onChange();
    return true;
  }

  /** Um envio por vez. Quem pede no meio de outro espera uma volta nova. */
  sync(pull: boolean): Promise<boolean> {
    if (this.running) {
      this.late = true;
      return this.running;
    }
    this.running = (async () => {
      let ok = await this.round(pull);
      while (ok && this.late) {
        this.late = false;
        ok = await this.round(false);
      }
      return ok;
    })().finally(() => {
      this.late = false;
      this.running = null;
      this.onChange();
    });
    return this.running;
  }

  private async round(pull: boolean): Promise<boolean> {
    const p = this.progress;
    const token = this.kept.token;
    if (!p || !token) return false;
    // O registro do jogo sumiu e o da conta ficou: enviar o zero apagaria a cópia boa. O que a conta já tinha volta antes.
    const had = this.kept.pending?.save ?? this.kept.base;
    if (p.get().matches < had.matches) p.set(mergeProgress(progressOf(START), p.get(), had));
    for (let i = 0; i < 6; i++) {
      const k = this.kept;
      if (!k.pending) {
        if (sameProgress(p.get(), k.base)) {
          if (!pull) return true;
          pull = false;
          const r = await this.call('GET', '/progresso');
          if (this.kept.token !== token) return false;
          if (r.status !== 200) return this.refused(r.status);
          if (k.owner !== (r.data?.owner === true)) {
            k.owner = !k.owner;
            this.persist();
          }
          if (r.data?.rev !== k.rev) this.take(k.base, r.data);
          continue;
        }
        pull = false;
        k.pending = { op: newId(), save: p.get() };
        this.persist();
      }
      const sent = k.pending;
      const r = await this.call('PUT', '/progresso', { rev: k.rev, ...sent });
      if (this.kept.token !== token) return false;
      if (r.status === 200) {
        k.base = sent.save;
        k.rev = Number(r.data?.rev);
        k.pending = null;
        this.persist();
      } else if (r.status === 409) this.take(r.data?.done ? sent.save : k.base, r.data);
      else {
        if (r.status === 400) {
          k.pending = null;
          this.persist();
        }
        return this.refused(r.status);
      }
    }
    return !this.kept.pending && sameProgress(p.get(), this.kept.base);
  }
  private refused(status: number): false {
    if (status === 401) {
      this.kept.token = null;
      this.persist();
    }
    return false;
  }

  /** Fica com o que a conta tem, mais o que mudou aqui desde `base`. */
  private take(base: Progress, theirs: { rev?: unknown; save?: unknown } | null): void {
    const p = this.progress!;
    const cloud = cleanProgress(theirs?.save) ?? progressOf(START);
    const next = mergeProgress(base, p.get(), cloud);
    Object.assign(this.kept, { base: cloud, rev: Number(theirs?.rev) || 0, pending: null });
    this.persist();
    if (!sameProgress(next, p.get())) p.set(next);
  }
  private async enter(e: Entered, by: 'google' | 'mail', mail: string): Promise<Result> {
    // Voltou para a mesma conta: segue do ponto em que parou, sem somar de novo o que já estava lá.
    const same = this.kept.player === e.player;
    this.kept = { ...(same ? this.kept : fresh(true)), asked: true, token: e.token, player: e.player, by, mail, owner: e.owner === true };
    this.persist();
    if (!same) this.take(progressOf(START), e);
    await this.sync(true);
    return { ok: true };
  }

  private async call(method: string, path: string, body?: object): Promise<{ status: number; data: Record<string, unknown> | null }> {
    try {
      const r = await this.send(`${this.url}${path}`, {
        method,
        headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(this.kept.token ? { authorization: `Bearer ${this.kept.token}` } : {}) },
        body: body && JSON.stringify(body),
        referrerPolicy: 'no-referrer',
        credentials: 'omit',
        signal: giveUp(TIMEOUT_MS),
      });
      const text = await r.text();
      return { status: r.status, data: text ? JSON.parse(text) : null };
    } catch {
      return { status: 0, data: null };
    }
  }

  private load(): Kept {
    const k = fresh(false);
    try {
      const raw = JSON.parse(this.store?.getItem(KEY) ?? '{}') as Partial<Kept>;
      if (typeof raw.player !== 'string') return { ...k, asked: raw.asked === true };
      const base = cleanProgress(raw.base);
      // Sem o ponto de partida não dá para saber o que é novo: melhor entrar de novo do que somar errado.
      if (!base) return fresh(true);
      const save = cleanProgress(raw.pending?.save);
      return {
        asked: true,
        token: typeof raw.token === 'string' ? raw.token : null,
        player: raw.player,
        by: raw.by === 'google' ? 'google' : 'mail',
        mail: typeof raw.mail === 'string' ? raw.mail : '',
        rev: Number(raw.rev) || 0,
        owner: raw.owner === true,
        base,
        pending: save && typeof raw.pending?.op === 'string' ? { op: raw.pending.op, save } : null,
      };
    } catch {
      return k;
    }
  }
  private persist(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.kept));
    } catch {
      // Sem espaço: a conta pede para entrar de novo na próxima vez.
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
