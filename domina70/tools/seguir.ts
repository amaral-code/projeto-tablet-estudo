import { TICK_RATE } from '../src/config/balance';
import type { ModeId } from '../src/config/modes';
import { planMatch, Session } from '../src/game/session';
import { tameCost } from '../src/sim/pads';
import { heroOf } from '../src/sim/units';
import { nextHint, type Hint } from '../src/ui/guide';

export interface Run {
  posts: number[];
  changes: number[];
  soldiers: number;
  /** Animais domados ou caçados. */
  beasts: number;
  alive: boolean;
}

/** Quem nunca jogou e só faz o que a dica manda, andando pelo rastro. Devolve quando ergueu cada posto e quando a dica mudou. */
export function follow(seed: number, seconds: number, map?: number, mode: ModeId = 'normal', told: (sec: number, text?: string) => void = () => {}): Run {
  const plan = planMatch(seed, 'facil', { hero: 'novato', outfit: 0, fast: false }, map, mode);
  plan.nth = 0;
  const s = new Session(plan);
  const m = s.match;
  const posts: number[] = [];
  const changes: number[] = [];
  let shown = null as Hint | null;
  let last: string | undefined;
  let path: number[] = [];
  for (let i = 0; i < seconds * TICK_RATE && !m.over; i++) {
    const hero = heroOf(m, 0);
    if (i % 9 === 0) {
      const next = nextHint(m, 0, i > 2 * TICK_RATE, true, false, [], last);
      if (next?.text !== last) {
        changes.push(i / TICK_RATE);
        told(i / TICK_RATE, next?.text);
      }
      last = next?.text;
      shown = next;
      path = shown?.at ? (m.paths.find(hero.x, hero.y, shown.at.x, shown.at.y) ?? []) : [];
    }
    s.input.dx = 0;
    s.input.dy = 0;
    if (shown?.button === 'power') s.input.power = true;
    if (shown?.button === 'dash') {
      s.input.dash = true;
      s.input.dx = 1;
    }
    const weak = m.units.find((u) => u.alive && u.mood === 'weak' && u.captor === 0);
    // Domar com comida; sem ela, caçar: qualquer uma das escolhas libera a próxima dica.
    const goal = !weak ? shown?.at : m.empires[0].food >= tameCost(m, 0, weak) ? { x: weak.tameX, y: weak.tameY } : { x: weak.huntX, y: weak.huntY };
    if (goal) {
      const c = !weak && path.length > 3 ? path[2] : -1;
      const x = c < 0 ? goal.x : (c % m.map.w) + 0.5;
      const y = c < 0 ? goal.y : Math.floor(c / m.map.w) + 0.5;
      const d = Math.hypot(x - hero.x, y - hero.y);
      if (d > 0.4) {
        s.input.dx = (x - hero.x) / d;
        s.input.dy = (y - hero.y) / d;
      }
    }
    s.advance(1 / TICK_RATE + 1e-9, () => {});
    if (m.empires[0].stats.postsBuilt > posts.length) posts.push(i / TICK_RATE);
  }
  return { posts, changes, soldiers: m.empires[0].stats.recruited, beasts: m.empires[0].stats.tamed + m.empires[0].stats.hunted, alive: heroOf(m, 0).alive };
}
