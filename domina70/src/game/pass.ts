import { CHESTS, LATE, ODDS, PASS, SPAN, SPANS, SPARE, STARS, SURE, type Span, type Star } from '../config/pass';
import { ITEM_MAX, type ItemId } from '../config/items';
import { MISSIONS, type MissionId } from '../config/missions';
import { NEWS } from '../config/modes';
import { pieceKey, type Piece } from '../config/wear';
import type { SaveData, SpanState } from '../services/storage';
import { Rng } from '../sim/rng';
import type { Match } from '../sim/types';
import { dayOf } from './day';
import { earned } from './missions';

/** Uma missão com prazo, como a tela mostra. */
export interface SpanRow {
  id: MissionId;
  from: number;
  now: number;
  goal: number;
  stars: number;
  done: boolean;
}
export type When = Record<Span, number>;

/** O dia, a semana (vira na segunda) e o mês do calendário de quem joga, contados desde 1970. */
export function whenOf(d: Date): When {
  const day = dayOf(d);
  return { day, week: Math.floor((day + 3) / 7), month: d.getFullYear() * 12 + d.getMonth() };
}

/**
 * As missões do período `n`: as mesmas para todo mundo, sem guardar nada. A lista inteira passa antes de repetir, então duas semanas
 * seguidas nunca trazem a mesma missão.
 */
export function missionsOf(span: Span, n: number, early = false): MissionId[] {
  const { open, pool } = SPAN[span];
  const ids = pool.map(([id]) => id).filter((id) => !early || !LATE.includes(id));
  const per = Math.floor(ids.length / open);
  const order = (turn: number) => new Rng((turn + 1) * 7919 + open * 31 + span.length).shuffle([...ids]);
  const turn = Math.floor(n / per);
  const last = order(turn - 1).slice((per - 1) * open, per * open);
  const mine = order(turn);
  // Na virada da lista, o que acabou de sair troca de lugar com o segundo grupo. O último grupo nunca muda: é ele que a próxima lista olha.
  const head = mine.slice(0, 2 * open);
  const list = [...head.filter((id) => !last.includes(id)), ...head.filter((id) => last.includes(id)), ...mine.slice(2 * open)];
  return list.slice((n % per) * open, (n % per) * open + open);
}
const goalOf = (span: Span, id: string): number => SPAN[span].pool.find(([k]) => k === id)?.[1] ?? 0;

/** As abertas agora. Período novo troca todas; o que ficou pela metade no antigo só sai da lista. */
export function openSpan(save: SaveData, span: Span, n: number): SpanState {
  const was = save.pass.open[span];
  if (was && was.n === n && was.list.every((o) => goalOf(span, o.id) > 0)) return was;
  return (save.pass.open[span] = { n, list: missionsOf(span, n, save.matches < NEWS.ship).map((id) => ({ id, n: 0 })) });
}
export function spanRows(save: SaveData, span: Span, when: When): SpanRow[] {
  return openSpan(save, span, when[span]).list.map((o) => {
    const goal = goalOf(span, o.id);
    return { id: o.id as MissionId, from: Math.min(o.n, goal), now: Math.min(o.n, goal), goal, stars: SPAN[span].stars, done: o.n >= goal };
  });
}

export const levelAt = (stars: number): number => Math.floor(stars / PASS.level);
/** Estrelas dentro do nível de agora. */
export const partAt = (stars: number): number => stars % PASS.level;
/** Baús ganhos e ainda fechados. */
export const chestsOf = ({ pass }: SaveData): number => Math.max(0, levelAt(pass.stars) - pass.opened);

/** O mínimo de estrelas do baú número `n` (o primeiro é 1). */
export const sureStars = (n: number): Star => SURE.find(([each]) => n % each === 0)?.[1] ?? 1;

export interface Chest {
  n: number;
  stars: Star;
  piece: Piece | null;
  /** Só quando não faltava peça. */
  gold: number;
  item: ItemId | null;
}

/**
 * Abre o próximo baú e já guarda o que veio. O sorteio sai da semente de quem joga e do número do baú: fechar o jogo na hora da
 * animação não perde o prêmio nem dá outra chance.
 */
export function openChest(save: SaveData, seed: number): Chest | null {
  if (chestsOf(save) === 0) return null;
  const { pass } = save;
  pass.seed ||= Math.abs(Math.floor(seed)) % 1_000_000_007 || 1;
  const n = ++pass.opened;
  const rng = new Rng(pass.seed + n * 7919);
  const roll = rng.next() * 100;
  let sum = 0;
  const drawn = STARS.find((s) => roll < (sum += ODDS[s])) ?? 1;
  const stars = Math.max(drawn, sureStars(n)) as Star;
  const missing = (s: Star) => CHESTS[s].filter((p) => !save.owned.includes(pieceKey(p)));
  for (let s = stars; s >= 1; s--) {
    const list = missing(s as Star);
    if (list.length === 0) continue;
    const piece = list[rng.int(list.length)];
    save.owned.push(pieceKey(piece));
    return { n, stars, piece, gold: 0, item: null };
  }
  const { gold, item = null } = SPARE[stars];
  save.gold += gold;
  if (item) save.items[item] = Math.min(ITEM_MAX, (save.items[item] ?? 0) + 1);
  return { n, stars, piece: null, gold, item };
}

export interface PassGain {
  from: number;
  to: number;
  /** As que fecharam nesta partida. */
  done: { span: Span; row: SpanRow }[];
}

/** Fim de partida, inteira ou largada no meio: anda as três listas e soma as estrelas. */
export function settlePass(save: SaveData, m: Match, me: number, end: { finished: boolean; won: boolean }, when: When): PassGain {
  const from = save.pass.stars;
  const done: PassGain['done'] = [];
  let stars = end.finished ? PASS.match + (end.won ? PASS.win : 0) : 0;
  for (const span of SPANS) {
    for (const o of openSpan(save, span, when[span]).list) {
      const id = o.id as MissionId;
      const goal = goalOf(span, id);
      if (o.n >= goal) continue;
      const was = o.n;
      const more = earned(id, m, me, end);
      o.n = Math.min(goal, MISSIONS[id].best ? Math.max(o.n, more) : o.n + more);
      if (o.n < goal) continue;
      stars += SPAN[span].stars;
      done.push({ span, row: { id, from: was, now: goal, goal, stars: SPAN[span].stars, done: true } });
    }
  }
  save.pass.stars += stars;
  return { from, to: save.pass.stars, done };
}
