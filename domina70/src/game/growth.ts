import { TICK_RATE } from '../config/balance';
import { share } from '../sim/territory';
import { NEUTRAL } from '../sim/types';
import type { Session } from './session';

/** Quanto tempo para trás conta como "agora há pouco". */
const RECENT_SEC = 60;

export interface Growth {
  id: number;
  /** Fatia do mapa agora e quanto mudou no último minuto, em pontos de porcentagem. */
  pct: number;
  change: number;
  alive: boolean;
}

/** Quem tem quanto, e quanto ganhou ou perdeu no último minuto. Do maior para o menor. */
export function growth(s: Session): { list: Growth[]; fresh: Uint8Array } {
  const m = s.match;
  const old = s.history.start.slice();
  s.history.play(old, 0, m.tick - RECENT_SEC * TICK_RATE);
  const before = m.empires.map(() => 0);
  const fresh = new Uint8Array(old.length);
  for (let c = 0; c < old.length; c++) {
    if (old[c] >= 0) before[old[c]]++;
    if (m.owner[c] !== NEUTRAL && m.owner[c] !== old[c]) fresh[c] = 1;
  }
  const list = m.empires.map((e) => ({ id: e.id, pct: share(m, e.id) * 100, change: ((e.cells - before[e.id]) / m.map.conquerable) * 100, alive: e.alive }));
  return { list: list.sort((a, b) => Number(b.alive) - Number(a.alive) || b.pct - a.pct), fresh };
}
