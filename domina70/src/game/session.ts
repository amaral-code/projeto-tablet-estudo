import { Bot } from '../ai/bot';
import { TICK_RATE } from '../config/balance';
import { BOT_PROFILES, type Difficulty } from '../config/bots';
import { HERO_IDS, HEROES, isSecret, OUTFITS, type HeroId } from '../config/heroes';
import { MODES, NEWS, type ModeId } from '../config/modes';
import { NICKS } from '../config/nicks';
import { Rng } from '../sim/rng';
import { createMatch, step } from '../sim/match';
import type { Command, EmpireSetup, Match, SimEvent } from '../sim/types';
import { History } from './history';

const STILL: Command = { dx: 0, dy: 0 };

/** O que a pessoa leva da loja para a partida. */
export interface Loadout {
  hero: HeroId;
  outfit: number;
  fast: boolean;
  /** Tem o Passe da Tempestade: começa com um desastre guardado. */
  storms?: number;
}

/** Tudo que define uma partida antes do primeiro passo. */
export interface Plan {
  seed: number;
  mapSeed: number;
  /** Sorteia os heróis dos bots. A revanche repete este número para trazer os mesmos rivais. */
  castSeed: number;
  difficulty: Difficulty;
  /** Nulo na vitrine: só bots. */
  me: Loadout | null;
  empires: number;
  /** Escolha de relíquia sem pausa, em segundos. Guardado para partidas entre pessoas; contra bots a partida para. */
  choiceSec?: number;
  /** Sem isto, a partida normal: é o caso das guardadas por versões antigas. */
  mode?: ModeId;
  /** Quantas partidas a pessoa já jogou. Sem isto, tudo está liberado. */
  nth?: number;
}

export function planMatch(seed: number, difficulty: Difficulty, me: Loadout | null, mapSeed?: number, mode: ModeId = 'normal'): Plan {
  const { maps, empires } = MODES[mode];
  return { seed, mapSeed: mapSeed ?? maps[(seed >>> 0) % maps.length], castSeed: seed, difficulty, me, empires, mode };
}

/** Uma partida em andamento: regras, bots e gravação. Não sabe nada de tela. */
export class Session {
  readonly match: Match;
  readonly history: History;
  readonly bots: (Bot | null)[];
  /** Comando da pessoa, atualizado pela tela. */
  input: Command = STILL;
  /** Apelido de cada império. Sai da semente: continuar uma partida guardada não troca ninguém de nome. */
  readonly names: readonly string[];
  private debt = 0;

  constructor(readonly plan: Plan) {
    const on = (what: keyof typeof NEWS) => (plan.nth ?? Infinity) >= NEWS[what];
    this.match = createMatch(
      {
        mapSeed: plan.mapSeed,
        seed: plan.seed,
        empires: cast(plan.castSeed, plan.me, plan.empires, plan.difficulty),
        choiceSec: plan.choiceSec,
        weapons: plan.me !== null && on('weapons'),
        wheel: plan.me !== null && on('wheel'),
        merchant: on('merchant'),
        rares: on('rares'),
        boss: on('boss'),
        gentle: plan.nth === 0,
      },
      MODES[plan.mode ?? 'normal'].cfg,
    );
    this.bots = this.match.empires.map((e) => (e.bot ? new Bot(e.id, BOT_PROFILES.equilibrado, plan.difficulty, plan.seed) : null));
    this.history = new History(this.match);
    this.names = new Rng(plan.castSeed * 31 + 11).shuffle([...NICKS]).slice(0, this.match.empires.length);
  }

  /** Avança o tempo real e devolve a fração do próximo passo, para interpolar. */
  advance(sec: number, onEvents: (events: readonly SimEvent[]) => void): number {
    this.debt += Math.min(sec, 2) * TICK_RATE;
    while (this.debt >= 1) {
      this.debt -= 1;
      if (this.match.over) continue;
      step(this.match, this.bots.map((b) => (b ? b.command(this.match) : this.input)));
      // Poder, arrancada e carta valem um toque: o próximo passo já não repete.
      this.input.power = false;
      this.input.dash = false;
      this.input.pick = undefined;
      this.input.swap = false;
      this.input.use = undefined;
      this.input.arm = false;
      this.input.spin = false;
      this.input.item = undefined;
      this.input.storm = undefined;
      this.history.record(this.match);
      if (this.match.events.length) onEvents(this.match.events);
    }
    return this.debt;
  }
  /** Para neste passo, mesmo que o quadro ainda pedisse outros. */
  stop(): void {
    this.debt = 0;
  }
}

/**
 * Cada bot sorteia um personagem diferente, com uma roupa qualquer. Os secretos ficam de fora, para continuarem segredo,
 * e nas primeiras partidas nenhum rival vem de herói lendário.
 */
function cast(seed: number, me: Loadout | null, empires: number, difficulty: Difficulty): EmpireSetup[] {
  const rng = new Rng(seed * 17 + 3);
  const pool = rng.shuffle(HERO_IDS.filter((h) => h !== 'novato' && h !== me?.hero && !isSecret(h) && (difficulty !== 'facil' || HEROES[h].rarity !== 'lendario')));
  return Array.from({ length: empires }, (_, i) => {
    if (me && i === 0) return { civ: 'egito' as const, bot: false, ...me };
    return { civ: 'egito' as const, bot: true, hero: pool[i % pool.length], outfit: rng.int(OUTFITS) };
  });
}
