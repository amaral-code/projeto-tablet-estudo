import { FIRST_ROUND, MISSION_SLOTS, MISSIONS, ROUND, type MissionId } from '../config/missions';
import type { MissionState, SaveData } from '../services/storage';
import { Rng } from '../sim/rng';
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
type Open = MissionState & { id: MissionId };

const known = (s: MissionState): s is Open => Object.prototype.hasOwnProperty.call(MISSIONS, s.id);

/** O que a missão pede e paga na volta em que ela abriu. */
export function termsOf({ id, turn = 0 }: Pick<Open, 'id' | 'turn'>): readonly [goal: number, gold: number] {
  const { steps } = MISSIONS[id];
  return steps[turn % steps.length];
}

/** A missão de número `n` na vida da pessoa. A semente é o número da volta: nada a guardar, e o mesmo em todo aparelho. */
export function missionAt(n: number): { id: MissionId; turn: number } {
  if (n < FIRST_ROUND.length) return { id: FIRST_ROUND[n], turn: 0 };
  const [top, low] = ROUND;
  const at = n - FIRST_ROUND.length;
  const turn = 1 + Math.floor(at / (top.length + low.length));
  const rng = new Rng(turn * 7919);
  const order = [...rng.shuffle([...top]), ...rng.shuffle([...low])];
  return { id: order[at % order.length], turn };
}

/**
 * As três missões abertas, sempre completas: a que não existe mais nesta versão dá lugar à próxima da fila.
 * `quick`: a pessoa acabou de jogar a rápida, então o que só acontece na completa espera a próxima volta.
 */
export function openMissions(save: SaveData, quick = false): Open[] {
  const box = save.missions;
  const open = box.open.filter(known).slice(0, MISSION_SLOTS);
  while (open.length < MISSION_SLOTS) {
    const { id, turn } = missionAt(box.next++);
    const { full, hard } = MISSIONS[id];
    if (open.some((o) => o.id === id) || (quick && full) || (turn > 0 && hard && open.some((o) => MISSIONS[o.id].hard))) continue;
    open.push(turn ? { id, n: 0, turn } : { id, n: 0 });
  }
  box.open = open;
  return open;
}

export function missionRows(save: SaveData): MissionRow[] {
  return openMissions(save).map((o) => {
    const [goal, gold] = termsOf(o);
    return { id: o.id, from: o.n, now: o.n, goal, gold, done: false };
  });
}

/** Quanto esta partida vale para a missão. */
export function earned(id: MissionId, m: Match, me: number, end: { finished: boolean; won: boolean }): number {
  const e = m.empires[me];
  const { count } = MISSIONS[id];
  switch (count) {
    case 'share':
      return Math.floor(e.bestShare * 100);
    case 'matches':
      return Number(end.finished);
    case 'wins':
      return Number(end.won);
    case 'podium':
      return Number(end.finished && e.place >= 1 && e.place <= 3);
    case 'standing':
      return Number(end.finished && e.alive);
    case 'house':
      return e.house;
    case 'relics':
      return e.relics.length;
    case 'known':
      return e.powers.length;
    default:
      return e.stats[count];
  }
}

/** Fim de partida: soma o que foi feito, paga as que fecharam e abre outras no lugar. Devolve como ficou cada uma. */
export function settleMissions(save: SaveData, m: Match, me: number, end: { finished: boolean; won: boolean }): MissionRow[] {
  const quick = !m.cfg.boss.on;
  const rows: MissionRow[] = [];
  const left: Open[] = [];
  for (const o of openMissions(save)) {
    const [goal, gold] = termsOf(o);
    const more = earned(o.id, m, me, end);
    const n = MISSIONS[o.id].best ? Math.max(o.n, more) : o.n + more;
    const done = n >= goal;
    // Missão da partida completa, ainda no zero, não prende a vaga de quem joga a rápida. Com algo feito, ela fica.
    if (quick && n === 0 && MISSIONS[o.id].full) continue;
    rows.push({ id: o.id, from: o.n, now: Math.min(goal, n), goal, gold, done });
    if (done) save.gold += gold;
    else left.push({ ...o, n });
  }
  save.missions.open = left;
  openMissions(save, quick);
  return rows;
}
