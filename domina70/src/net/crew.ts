import type { ModeId } from '../config/modes';
import type { RegionId } from '../config/net';

/** Limites do saguão: valem no aparelho e no servidor. */
export const CREW = {
  /** Gente num grupo. A mesa do servidor tem quatro cadeiras. */
  size: 4,
  friends: 50,
  /** Pedidos esperando resposta, dos dois lados. */
  asks: 30,
  /** Convite para o grupo vale por este tempo. */
  callMs: 5 * 60_000,
  /** Quem some por mais que isto sai do grupo. */
  awayMs: 10 * 60_000,
  /** Apelido de quem não abre o jogo há este tempo volta a ficar livre. */
  idleMs: 400 * 86_400_000,
} as const;

/** 0: fora do jogo; 1: na tela de início; 2: jogando. */
export type Near = 0 | 1 | 2;
export interface Mate {
  id: number;
  nick: string;
  hero: string;
  outfit: number;
  on: Near;
}
export interface Hall {
  k: 'hall';
  me: { id: number; nick: string; /** Já usou a única troca. */ changed: boolean };
  friends: Mate[];
  /** Quem pediu amizade a esta pessoa. */
  asks: { id: number; nick: string }[];
  /** A quem ela pediu e ainda não respondeu. */
  sent: { id: number; nick: string }[];
  /** O grupo, com a própria pessoa dentro e quem manda em primeiro. Vazio: está sozinha. */
  party: Mate[];
  /** Quem a chamou para o grupo. */
  calls: { id: number; nick: string }[];
}
/** Por que não deu. */
export type Refusal = 'taken' | 'bad' | 'once' | 'noone' | 'self' | 'full' | 'version' | 'busy' | 'lead';
export type CrewDown =
  /** Este aparelho ainda não tem apelido no servidor. */
  | { k: 'new' }
  | Hall
  | { k: 'no'; why: Refusal }
  | { k: 'asked'; nick: string }
  /** Quem manda no grupo começou: todos vão para a mesma mesa. */
  | { k: 'go'; mode: ModeId; region: RegionId; code: string };
export type CrewUp =
  | { k: 'hi'; key: string; v: string; hero: string; outfit: number; look?: number; busy: boolean }
  | { k: 'nick'; nick: string }
  | { k: 'look'; hero: string; outfit: number; look?: number }
  | { k: 'busy'; on: boolean }
  | { k: 'ask'; nick: string }
  | { k: 'yes' | 'drop' | 'block' | 'call' | 'join' | 'skip'; id: number }
  | { k: 'leave' }
  | { k: 'play'; mode: ModeId; region: RegionId }
  | { k: 'erase' };
