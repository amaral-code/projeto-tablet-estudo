import { BOT_PROFILES } from '../../src/config/bots';
import { Bot } from '../../src/ai/bot';
import { createMatch, step } from '../../src/sim/match';
import type { Command, Match, SimEvent } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';

export function newMatch(seed = 1, empires = 6, mapSeed = 7): Match {
  return createMatch({
    mapSeed,
    seed,
    empires: Array.from({ length: empires }, (_, i) => ({ civ: 'egito' as const, bot: i > 0 })),
  });
}

export function botsFor(m: Match, seed = 1): Bot[] {
  return m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, 'normal', seed));
}

/** Roda com todos parados, menos quem tiver comando, e devolve os eventos. */
export function run(m: Match, ticks: number, command?: (m: Match) => Command): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < ticks && !m.over; i++) {
    step(m, command ? [command(m)] : []);
    seen.push(...m.events);
  }
  return seen;
}

export function teleport(m: Match, empire: number, x: number, y: number): void {
  const h = heroOf(m, empire);
  h.x = h.px = x;
  h.y = h.py = y;
}
