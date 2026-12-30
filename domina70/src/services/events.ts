/**
 * Contrato dos eventos: o jogo usa para enviar e o coletor (`admin/server`) usa para conferir.
 * Nenhum campo aponta para uma pessoa, um aparelho ou uma visita. País não está aqui: quem descobre é o servidor.
 */
export type Field =
  | { is: 'flag' }
  | { is: 'int'; max: number }
  | { is: 'one'; of: readonly string[] }
  /** Nome curto do próprio jogo, como `escorpiao` ou `hintWood`. */
  | { is: 'slug' }
  | { is: 'text'; max: number };

const flag = { is: 'flag' } as const;
const slug = { is: 'slug' } as const;
const int = (max: number) => ({ is: 'int', max }) as const;
const one = <const T extends readonly string[]>(...of: T) => ({ is: 'one', of }) as const;
const text = (max: number) => ({ is: 'text', max }) as const;

export const EVENTS = {
  /** `from`: de que vídeo ou link a pessoa veio, só pela palavra que o próprio link traz em `?de=`. */
  first_open: { from: one('tiktok', 'reels', 'shorts', 'amigo', 'loja', 'outro') },
  /** `newDay`: primeira visita do dia. `since`: dias desde a primeira visita. */
  session_start: { newDay: flag, since: int(3650) },
  /** Segundos na tela desde o último `session_end`: a soma dá o tempo de jogo. */
  session_end: { sec: int(86400) },
  tutorial_step: { step: slug },
  /** `nth`: quantas partidas a pessoa já começou, contando esta. */
  match_start: { nth: int(10000), mode: one('normal', 'rapida', 'relampago', 'duplas', 'ranqueada', 'online', 'noite'), level: one('facil', 'normal', 'dificil'), hero: slug },
  match_end: {
    mode: one('normal', 'rapida', 'relampago', 'duplas', 'ranqueada', 'online', 'noite'),
    nth: int(10000),
    sec: int(7200),
    won: flag,
    cause: slug,
    pct: int(100),
    hero: slug,
    house: int(20),
    posts: int(500),
    hunted: int(500),
    tamed: int(500),
    left: flag,
  },
  animal_choice: { species: slug, giant: flag, choice: one('hunt', 'tame') },
  /** Três cartas na mesa. `n`: quantas relíquias a pessoa já tinha. */
  relic_offer: { first: slug, second: slug, third: slug, n: int(10) },
  /** `ms`: quanto tempo olhou as cartas, sempre com a partida parada. */
  relic_pick: { relic: slug, n: int(10), swapped: flag, ms: int(600000) },
  combo_on: { combo: slug },
  /** Um por relíquia, no fim da partida. */
  relic_result: { relic: slug, won: flag, left: flag },
  /** Cristal pego. `n`: quantos poderes a pessoa passou a ter. */
  power_found: { power: slug, n: int(10) },
  /** Carta da arma de herói na mesa, e se a pessoa quis ver o anúncio até o fim. */
  weapon_offer: { hero: slug, got: flag },
  /** Roda da sorte à vista: por que abriu, se a volta era de graça e se a pessoa girou. */
  wheel_offer: { why: one('fallen', 'storm', 'house'), free: flag, got: flag },
  wheel_prize: { prize: slug },
  store_open: {},
  item_view: { item: slug },
  /** Só dinheiro de verdade. Troca de ouro do jogo não entra aqui. */
  purchase_start: { item: slug },
  purchase_result: { item: slug, result: one('ok', 'cancel', 'fail') },
  ad_complete: { demo: flag, reward: slug },
  /** Imagem do resultado, feita no aparelho: a pessoa abriu o compartilhar do sistema ou baixou o arquivo. Para onde foi não se sabe. */
  result_share: { way: one('sistema', 'baixar'), won: flag },
  update_result: { result: one('ok', 'fail', 'back'), to: slug },
  /** `fatal`: o jogo não abriu. */
  error: { kind: one('boot', 'error', 'promise'), fatal: flag, where: text(80), message: text(160) },
} as const satisfies Record<string, Record<string, Field>>;

export type EventName = keyof typeof EVENTS;
type Value<F> = F extends { is: 'flag' } ? boolean : F extends { is: 'int' } ? number : F extends { is: 'one'; of: readonly (infer T)[] } ? T : string;
export type EventData<N extends EventName> = { -readonly [K in keyof (typeof EVENTS)[N]]?: Value<(typeof EVENTS)[N][K]> };

export const PLATFORMS = ['android', 'ios', 'computador'] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface WireEvent {
  /** Sorteado para este evento. Serve só para o reenvio não contar duas vezes. */
  id: string;
  name: EventName;
  /** Há quantos segundos aconteceu, para não depender do relógio do aparelho. */
  age: number;
  data: Record<string, unknown>;
}
export interface WireBatch {
  v: 1;
  app: string;
  platform: Platform;
  events: WireEvent[];
}

export const MAX_BATCH = 100;
/** De quanto em quanto tempo o jogo aberto dá sinal de vida. */
export const PULSE_SEC = 120;

/** Tira de um texto de erro o que poderia apontar para alguém: e-mail, endereço da internet e número longo. */
export function scrub(raw: string, max: number): string {
  return raw
    .replace(/[^\s@]+@[^\s@]+/g, '[e-mail]')
    .replace(/\b(?:https?|capacitor|file|blob):\/\/[^\s)]*\/([\w.-]+?\.js)[^\s):]*/g, '$1')
    .replace(/\b(?:https?|capacitor|file|blob):\/\/\S+/g, '[link]')
    .replace(/\d{5,}/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
/** O dia em São Paulo, no formato 2026-12-26. Jogo e painel viram o dia na mesma hora. */
export function dayOf(ms: number): string {
  return DAY.format(ms);
}
