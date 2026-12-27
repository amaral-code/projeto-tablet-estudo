import type { DisasterId } from '../config/disasters';
import type { SpeciesId } from '../config/species';
import { timeLeft } from '../sim/disasters';
import type { Match, SimEvent } from '../sim/types';
import { heroOf } from '../sim/units';

/** Como a casa de alguém caiu, para a tela final dizer em uma linha. Quem derruba é sempre um rival: natureza e chefe só enfraquecem. */
export interface Fall {
  /** Soldados e animais do rival em volta da casa. */
  band: number;
  /** O desastre que passava pela casa e o chefe que estava na porta, naquela hora. */
  storm: DisasterId | null;
  boss: SpeciesId | null;
  /** Onde estava o herói da pessoa: caído, ou a quantas células de casa. */
  down: boolean;
  away: number;
}

/** Até onde a tropa conta como a que derrubou a casa, em células. */
const AROUND = 9;
/** O chefe bate de perto. */
const BOSS_REACH = 5;
/** A partir de quantas células o herói estava longe demais para defender. */
export const FAR = 14;

/** Chamado no passo em que a casa caiu, com os eventos dele: é o último instante em que ainda se sabe quem estava ali. */
export function howFell(m: Match, me: number, by: number, events: readonly SimEvent[]): Fall {
  const house = m.sites[m.empires[me].throneSite];
  const near = (u: { x: number; y: number }, r: number) => (u.x - house.x) * (u.x - house.x) + (u.y - house.y) * (u.y - house.y) < r * r;
  const h = heroOf(m, me);
  const boss = m.boss && m.boss.unit >= 0 ? m.byId.get(m.boss.unit) : undefined;
  return {
    band: m.units.filter((u) => u.owner === by && u.alive && u.kind !== 'hero' && near(u, AROUND)).length,
    storm: m.disaster && timeLeft(m, house.x, house.y) === 0 ? m.disaster.kind : null,
    boss: boss?.alive && boss.owner !== me && boss.owner !== by && near(boss, BOSS_REACH) ? boss.species : null,
    // A queda da casa leva o herói junto. Se ele estava de pé, o aviso saiu neste mesmo passo.
    down: !events.some((e) => e.type === 'down' && e.unit === h.id),
    away: Math.round(Math.sqrt((h.x - house.x) * (h.x - house.x) + (h.y - house.y) * (h.y - house.y))),
  };
}
