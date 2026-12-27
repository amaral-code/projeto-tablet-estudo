import { MISSION_IDS, MISSION_SLOTS, MISSIONS, type MissionId } from '../config/missions';
import type { MissionState, SaveData } from '../services/storage';
import type { Match } from '../sim/types';

/** Uma missão como a tela mostra: quanto tinha antes da partida, quanto tem agora e o que pagou. */
export interface MissionRow {
  id: MissionId;
  from: number;
  now: number;
  goal: number;
  gold: number;
  done: boolean;
}

const known = (s: MissionState): s is MissionState & { id: MissionId } => s.id in MISSIONS;

/** As três missões abertas, sempre completas: a que não existe mais nesta versão dá lugar à próxima da fila. */
export function openMissions(save: SaveData): (MissionState & { id: MissionId })[] {
  const box = save.missions;
  const open = box.open.filter(known).slice(0, MISSION_SLOTS);
  while (open.length < MISSION_SLOTS) {
    const id = MISSION_IDS[box.next++ % MISSION_IDS.length];
    if (!open.some((o) => o.id === id)) open.push({ id, n: 0 });
  }
  box.open = open;
  return open;
}

export function missionRows(save: SaveData): MissionRow[] {
  return openMissions(save).map(({ id, n }) => ({ id, from: n, now: n, goal: MISSIONS[id].goal, gold: MISSIONS[id].gold, done: false }));
}

/** Fim de partida: soma o que foi feito, paga as que fecharam e abre outras no lugar. Devolve como ficou cada uma. */
export function settleMissions(save: SaveData, m: Match, me: number, end: { finished: boolean; won: boolean }): MissionRow[] {
  const e = m.empires[me];
  const rows = openMissions(save).map((o): MissionRow => {
    const { count, goal, gold } = MISSIONS[o.id];
    // A fatia do mapa vale pela melhor partida; o resto soma de uma partida para outra.
    const n = count === 'share' ? Math.max(o.n, Math.floor(e.bestShare * 100)) : o.n + (count === 'matches' ? Number(end.finished) : count === 'wins' ? Number(end.won) : e.stats[count]);
    return { id: o.id, from: o.n, now: Math.min(goal, n), goal, gold, done: n >= goal };
  });
  save.missions.open = rows.filter((r) => !r.done).map((r) => ({ id: r.id, n: r.now }));
  for (const r of rows) if (r.done) save.gold += r.gold;
  openMissions(save);
  return rows;
}
