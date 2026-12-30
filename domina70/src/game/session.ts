import { Bot } from '../ai/bot';
import { TICK_RATE } from '../config/balance';
import { BOT_PROFILES, STYLE_IDS, type Difficulty, type StyleId } from '../config/bots';
import { HERO_IDS, HEROES, isSecret, OUTFITS, type HeroId } from '../config/heroes';
import { twist, type TwistId } from '../config/day';
import { MODES, NEWS, type ModeId } from '../config/modes';
import { HATS, lookOf, PANTS, SHOES } from '../config/wear';
import { NICKS } from '../config/nicks';
import { apart, cleanName } from '../config/names';
import type { Seat } from '../net/table';
import { Rng } from '../sim/rng';
import { createMatch, step } from '../sim/match';
import { DUOS } from '../sim/team';
import type { Command, EmpireSetup, Match, SimEvent } from '../sim/types';
import { History } from './history';

const STILL: Command = { dx: 0, dy: 0 };

/** O que a pessoa leva da loja para a partida. */
export interface Loadout {
  hero: HeroId;
  outfit: number;
  /** A roupa com as peças do Passe de Estilo (`config/wear.ts`). Sem isto, só a roupa. */
  look?: number;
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
  /** Nível em que os rivais foram sorteados. A revanche pode vir mais leve e ainda assim trazer os mesmos. */
  castLevel?: Difficulty;
  /** Nulo na vitrine: só bots. */
  me: Loadout | null;
  empires: number;
  /** Onde cada um escolheu cair. Vai com a partida guardada e com a revanche. */
  homes?: readonly number[];
  /** Escolha de relíquia sem pausa, em segundos. Guardado para partidas entre pessoas; contra bots a partida para. */
  choiceSec?: number;
  /** Sem isto, a partida normal: é o caso das guardadas por versões antigas. */
  mode?: ModeId;
  /** Quantas partidas a pessoa já jogou. Sem isto, tudo está liberado. */
  nth?: number;
  /** Mapa do Dia: a regra diferente e de que dia ele é. */
  twist?: TwistId;
  day?: number;
  /** Partida entre pessoas: quem senta em cada lugar. Vazio é do computador. */
  seats?: readonly (Seat | null)[];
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
  /** Jeito de cada império; o da pessoa sobra e ninguém usa. Também sai da semente, e a revanche repete. */
  readonly styles: readonly StyleId[];
  /** Só entre pessoas: alcançando a partida, e a tela mostra o resultado sem adivinhar. */
  rushing = false;
  private debt = 0;

  constructor(readonly plan: Plan) {
    const on = (what: keyof typeof NEWS) => (plan.nth ?? Infinity) >= NEWS[what];
    this.match = createMatch(
      {
        mapSeed: plan.mapSeed,
        seed: plan.seed,
        empires: (plan.seats ? table(plan.castSeed, plan.seats) : cast(plan.castSeed, plan.me, plan.empires, plan.castLevel ?? plan.difficulty)).map((e, i) => (MODES[plan.mode ?? 'normal'].duos ? { ...e, team: DUOS[i] } : e)),
        choiceSec: plan.choiceSec,
        homes: plan.homes,
        weapons: plan.me !== null && on('weapons'),
        wheel: plan.me !== null && on('wheel'),
        merchant: on('merchant'),
        rares: on('rares'),
        hoard: on('hoard') || plan.twist === 'tesouro',
        ship: on('ship') || plan.twist === 'pirata',
        portals: on('portals') || plan.twist === 'portal',
        tatu: on('tatu') || plan.twist === 'tatu',
        boss: on('boss') || MODES[plan.mode ?? 'normal'].night === true,
        dragons: plan.twist === 'dragao',
        gentle: plan.nth === 0,
        // Entre pessoas a raridade do personagem não dá bônus.
        ranks: !plan.seats,
      },
      plan.twist ? twist(MODES[plan.mode ?? 'normal'].cfg, plan.twist) : MODES[plan.mode ?? 'normal'].cfg,
    );
    this.styles = temper(plan.castSeed, plan.empires, plan.castLevel ?? plan.difficulty);
    this.bots = this.match.empires.map((e) => (e.bot ? new Bot(e.id, BOT_PROFILES[this.styles[e.id]], plan.difficulty, plan.seed) : null));
    this.history = new History(this.match);
    this.names = new Rng(plan.castSeed * 31 + 11).shuffle([...NICKS]).slice(0, this.match.empires.length);
    if (plan.seats) this.names = called(this.names, plan.seats);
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
  const gear = new Rng(seed * 41 + 7);
  return Array.from({ length: empires }, (_, i) => {
    if (me && i === 0) return { civ: 'egito' as const, bot: false, ...me, outfit: me.look ?? me.outfit };
    return { civ: 'egito' as const, bot: true, hero: pool[i % pool.length], outfit: rng.int(OUTFITS) + (difficulty === 'facil' ? 0 : spare(gear)) };
  });
}

/** Peças do Passe de Estilo num rival do computador: um de cada três usa alguma. Só enfeite, e num sorteio à parte para não mexer nos outros. */
function spare(rng: Rng): number {
  const one = <T>(list: readonly T[]): T | null => (rng.next() < 0.5 ? list[rng.int(list.length)] : null);
  const w = { hat: one(HATS), pants: one(PANTS), shoes: one(SHOES) };
  return rng.next() < 0.34 ? lookOf(0, w) : 0;
}

/** Entre pessoas ninguém é marcado como computador nas regras: todos são tratados igual, inclusive pelos rivais. */
function table(seed: number, seats: readonly (Seat | null)[]): EmpireSetup[] {
  const rng = new Rng(seed * 17 + 3);
  const gear = new Rng(seed * 41 + 7);
  const pool = rng.shuffle(HERO_IDS.filter((h) => !isSecret(h) && !seats.some((s) => s?.hero === h)));
  return seats.map((s, i) => ({ civ: 'egito' as const, bot: false, hero: s?.hero ?? pool[i], outfit: s?.outfit ?? rng.int(OUTFITS) + spare(gear) }));
}
/** O nome de cada pessoa, conferido de novo por quem recebe; sem ele, o apelido da lista. Os lugares vazios ficam com os sorteados que sobraram. */
function called(drawn: readonly string[], seats: readonly (Seat | null)[]): string[] {
  const mine: (string | null)[] = [];
  for (const s of seats) mine.push(s ? apart(cleanName(s.name) ?? NICKS[s.nick], mine.filter((n) => n !== null)) : null);
  const rest = [...drawn, ...NICKS].filter((n) => !mine.includes(n));
  return mine.map((n) => n ?? rest.shift()!);
}

/** Um jeito diferente para cada rival. No fácil ninguém vem com pressa de atacar. */
function temper(seed: number, empires: number, difficulty: Difficulty): StyleId[] {
  const deck = new Rng(seed * 23 + 19).shuffle(STYLE_IDS.filter((id) => id !== 'ataque' || difficulty !== 'facil'));
  return Array.from({ length: empires }, (_, i) => deck[i % deck.length]);
}
