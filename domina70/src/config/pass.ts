import type { ItemId } from './items';
import type { MissionId } from './missions';
import type { Piece } from './wear';

/**
 * Passe de Estilo: sobe com estrelas, e cada nível dá um baú. Estrela vem das missões do dia, da semana e do mês e de cada partida
 * terminada. Baú não se vende e não vem de anúncio: é de graça, não vence e nada nele deixa ninguém mais forte.
 */
export const PASS = {
  /** Estrelas por nível, isto é, por baú. */
  level: 100,
  match: 20,
  win: 10,
} as const;

/** Raridade do baú, em estrelas. */
export const STARS = [1, 2, 3, 4, 5] as const;
export type Star = (typeof STARS)[number];
/** De cada 100 baús, quantos vêm com cada número de estrelas. Aparece na tela do passe. */
export const ODDS: Record<Star, number> = { 1: 35, 2: 30, 3: 20, 4: 10, 5: 5 };
/** O mínimo garantido: a cada cinco baús, três estrelas; a cada dez, cinco. Sorte ruim não impede ninguém de completar a coleção. */
export const SURE: readonly (readonly [each: number, stars: Star])[] = [[10, 5], [5, 3]];

const hat = (id: Piece['id']): Piece => ({ slot: 'hat', id });
const pants = (id: Piece['id']): Piece => ({ slot: 'pants', id });
const shoes = (id: Piece['id']): Piece => ({ slot: 'shoes', id });
/** As peças que saem de cada baú. Nunca sai repetida. */
export const CHESTS: Record<Star, readonly Piece[]> = {
  1: [hat('bone'), hat('gorro'), hat('palha'), pants('jeans'), shoes('branco'), shoes('vermelho')],
  2: [hat('festa'), hat('cartola'), pants('moletom'), pants('xadrez'), shoes('galocha'), shoes('cano')],
  3: [hat('viking'), pants('camuflada'), shoes('neon')],
  4: [hat('astro'), pants('gelo'), pants('lava'), shoes('foguete')],
  5: [hat('coroa'), hat('dragao'), pants('dourada'), shoes('dourado')],
};
/** Quando não falta mais peça daquelas estrelas para baixo. */
export const SPARE: Record<Star, { gold: number; item?: ItemId }> = {
  1: { gold: 20 }, 2: { gold: 35 }, 3: { gold: 60, item: 'pocao' }, 4: { gold: 100, item: 'corneta' }, 5: { gold: 200, item: 'cesta' },
};

export const SPANS = ['day', 'week', 'month'] as const;
export type Span = (typeof SPANS)[number];
export interface SpanPlan {
  /** Quantas missões abertas por vez e quantas estrelas cada uma dá. */
  open: number;
  stars: number;
  /** O que pode cair, e quanto pede. As que dependem de novidade só entram para quem já a viu (`late`). */
  pool: readonly (readonly [id: MissionId, goal: number])[];
}
/** Pedem algo que só aparece depois das primeiras partidas. */
export const LATE: readonly MissionId[] = ['navio', 'portal', 'tatu', 'raro', 'voa'];

export const SPAN: Record<Span, SpanPlan> = {
  // Cabe em uma ou duas partidas curtas.
  day: {
    open: 3,
    stars: 40,
    pool: [
      ['joga', 2], ['postos', 25], ['doma', 4], ['poder', 10], ['jangada', 3], ['monta', 2], ['bando', 25], ['cacada', 8], ['rival', 10],
      ['corre', 30], ['saque', 80], ['casa', 1], ['mapa20', 25], ['cartas', 3], ['voa', 2], ['portal', 1], ['tatu', 1], ['firme', 1],
    ],
  },
  week: {
    open: 3,
    stars: 120,
    pool: [
      ['joga', 10], ['postos', 200], ['doma', 30], ['casa', 4], ['vence', 3], ['cacada', 60], ['rival', 90], ['monta', 15], ['voa', 10],
      ['navio', 2], ['portal', 6], ['tatu', 3], ['raro', 4], ['podio', 5], ['ergue', 20], ['saque', 900], ['corre', 250], ['bando', 300],
    ],
  },
  month: {
    open: 2,
    stars: 400,
    pool: [['joga', 30], ['vence', 10], ['doma', 100], ['casa', 15], ['navio', 6], ['tatu', 10], ['postos', 700], ['rival', 300], ['voa', 40], ['podio', 15]],
  },
};
