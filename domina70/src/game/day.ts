import { DAY } from '../config/day';
import type { SaveData } from '../services/storage';

/** O que a pessoa já fez no mapa de hoje. Outro dia começa do zero, sem cobrar o de ontem. */
export const today = (save: Pick<SaveData, 'day'>, day: number): SaveData['day'] => (save.day.n === day ? save.day : { n: day, best: 0, plays: 0 });

/** Acabou uma partida do Mapa do Dia: guarda a melhor marca e paga a primeira do dia. */
export function settleDay(save: SaveData, day: number, pct: number): { gold: number; best: number; record: boolean } {
  const was = today(save, day);
  const gold = was.plays === 0 ? DAY.gold : 0;
  save.day = { n: day, best: Math.max(was.best, pct), plays: was.plays + 1 };
  save.gold += gold;
  return { gold, best: save.day.best, record: was.plays > 0 && pct > was.best };
}

/** O dia no calendário de quem joga, contado desde 1970. */
export function dayOf(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}
