import { LEAGUE } from '../config/league';
import type { SaveData } from '../services/storage';

export type Rank = SaveData['rank'];
export type LeagueStep = (typeof LEAGUE.steps)[number];

export function leagueAt(points: number): { step: LeagueStep; next: LeagueStep | null } {
  let i = 0;
  while (i + 1 < LEAGUE.steps.length && points >= LEAGUE.steps[i + 1].at) i++;
  return { step: LEAGUE.steps[i], next: LEAGUE.steps[i + 1] ?? null };
}

/** Entrou na mesa: já perde os pontos de quem sai. Fechar o jogo no meio não escapa da derrota. */
export function enterRanked(r: Rank): void {
  r.owed = Math.min(r.points, LEAGUE.leave);
  r.points -= r.owed;
}

/** A partida acabou para a pessoa: devolve o desconto e soma o do lugar. `null`: a ligação caiu, e nada muda. */
export function settleRanked(r: Rank, place: number | null, people: number): number {
  const before = r.points + r.owed;
  const worth = place === null ? 0 : LEAGUE.places[Math.min(place, LEAGUE.places.length) - 1] * (people > 1 ? 1 : LEAGUE.alone);
  r.points = Math.max(0, before + worth);
  r.owed = 0;
  if (place !== null) r.played++;
  return r.points - before;
}
