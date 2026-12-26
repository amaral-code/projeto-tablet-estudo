import { Bot } from '../ai/bot';
import { TICK_RATE } from '../config/balance';
import { BOT_PROFILES, type Difficulty } from '../config/bots';
import { PHASE1 } from '../config/empires';
import { createMatch, step } from '../sim/match';
import type { Command, Match, SimEvent } from '../sim/types';
import { History } from './history';

const STILL: Command = { dx: 0, dy: 0 };

/** Uma partida em andamento: regras, bots e gravação. Não sabe nada de tela. */
export class Session {
  readonly match: Match;
  readonly history: History;
  readonly bots: (Bot | null)[];
  /** Comando da pessoa, atualizado pela tela. */
  input: Command = STILL;
  private debt = 0;

  constructor(seed: number, difficulty: Difficulty, human: boolean, empires = PHASE1.empires, mapSeed = PHASE1.mapSeed) {
    this.match = createMatch({
      mapSeed,
      seed,
      empires: Array.from({ length: empires }, (_, i) => ({ civ: 'egito' as const, bot: !human || i > 0 })),
    });
    this.bots = this.match.empires.map((e) => (e.bot ? new Bot(e.id, BOT_PROFILES.equilibrado, difficulty, seed) : null));
    this.history = new History(this.match);
  }

  /** Avança o tempo real e devolve a fração do próximo passo, para interpolar. */
  advance(sec: number, onEvents: (events: readonly SimEvent[]) => void): number {
    this.debt += Math.min(sec, 2) * TICK_RATE;
    while (this.debt >= 1) {
      this.debt -= 1;
      if (this.match.over) continue;
      step(this.match, this.bots.map((b) => (b ? b.command(this.match) : this.input)));
      this.history.record(this.match);
      if (this.match.events.length) onEvents(this.match.events);
    }
    return this.debt;
  }
}
