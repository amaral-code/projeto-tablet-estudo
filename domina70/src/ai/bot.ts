import { allied, mateOf } from '../sim/team';
import { aloft, breathOf, flies, lungs } from '../sim/fly';
import { fallenOf } from '../sim/ghost';
import { TICK_RATE } from '../config/balance';
import { powerOf, type PowerId, type PowerKind } from '../config/powers';
import { DISASTER_IDS } from '../config/disasters';
import { isBoss, SPECIES } from '../config/species';
import { bossUnit } from '../sim/boss';
import { canStorm } from '../sim/items';
import { DIFFICULTY, HABITS, REACT, type BotProfile, type Difficulty } from '../config/bots';
import { autoTool } from '../sim/arsenal';
import { basePads, payable, type BasePad } from '../sim/base';
import { asleep, bedOf } from '../sim/bed';
import { attackable, siege } from '../sim/combat';
import { inside, refuge, timeLeft } from '../sim/disasters';
import { shopPads, type ShopPad } from '../sim/merchant';
import { soldierCost } from '../sim/mods';
import { mountNear } from '../sim/move';
import { onGuard } from '../sim/guard';
import { missing } from '../sim/orbs';
import { postCost, sitePad, soldierCap, spoils, tameCost } from '../sim/pads';
import { canSwap, comboWith } from '../sim/relics';
import { LIKES } from '../config/relics';
import { Rng } from '../sim/rng';
import { share } from '../sim/territory';
import { beat } from '../sim/turn';
import { heroOf, padOf } from '../sim/units';
import { distracted, foeSiteNear, leaderOf, marked, openLand, weakest } from './habits';
import { evolvable, ramSpots, roadTarget, worksNear } from '../sim/works';
import { NEUTRAL, RESOURCES, WARES, type Command, type Match, type ResourceKind, type Site, type Tool, type Unit } from '../sim/types';

const GOALS = ['idle', 'gather', 'build', 'tower', 'recruit', 'wolf', 'attack', 'defend', 'home', 'base', 'corner', 'shop', 'orb', 'hoard', 'boss', 'flee', 'road', 'bridge', 'ram', 'feast', 'evolve', 'elite', 'mate', 'ship', 'tatu'] as const;
type GoalKind = (typeof GOALS)[number];

interface Goal {
  kind: GoalKind;
  /** Recurso, terreno ou animal, conforme o tipo. */
  id: number;
  value: number;
}

export interface BotMemory {
  goal: Goal;
  thinkAt: number;
  path: number[] | null;
  pathAt: number;
  pathTo: number;
  repathAt: number;
  stuck: number;
  lastX: number;
  lastY: number;
  dodgeUntil: number;
  dodge: number;
  tool: Tool;
  toolAt: number;
  rng: number;
  wantsTame: [number, boolean][];
  // Daqui para baixo, só a partir da 0.12: partida guardada antes não tem, e o rival recomeça estas contas do zero.
  near?: number;
  nearAt?: number;
  work?: number;
  waitAt?: number;
  prey?: number;
  grudge?: number[];
  grudgeAt?: number;
  angryUntil?: number;
  rest?: [number, number][];
}

/** Passos que o bot olha as cartas antes de escolher. */
const PICK_AFTER = 40;
/** Quanto pesa trocar de terra, em células de caminhada, e quanto vale um posto onde é difícil alguém chegar. */
const SAIL_COST = 3;
const ISLE_WORTH = 1.5;
/** Quanto um lugar em perigo parece mais longe, em células. Frio atrapalha, mas não assusta tanto. */
const PERIL = 40;
const COLD = 7;
/** Folga que o rival deixa para sair antes de o desastre chegar, em segundos. */
const FLEE_SPARE = 2.5;
/** Até onde a cama vale o desvio, em células. */
const NAP_NEAR = 9;
/** Força do bando para entrar na briga com o chefe secreto, e o quanto perto dele parece longe para quem não vai brigar. */
const BOSS_BAND = 6;
const BOSS_NEAR = 5;
/** Força do bando para mexer com a guarda do tesouro. */
const HOARD_BAND = 4;
/** Fantasma: passos que leva para achar a chama. Portal: a parte da viagem que ele precisa cortar para valer. */
const FLAME_AFTER = 24;
const SHORTCUT = 0.76;
/** Navio: até onde vale ir, em células. Tatu: idem. */
const SHIP_NEAR = 26;
const TATU_NEAR = 18;
/** De quanto em quanto tempo olha se é hora de jogar o desastre guardado, em passos. */
const STORM_EVERY = 90;
const IDLE: Goal = { kind: 'idle', id: -1, value: 0 };
/** Até onde enxerga um animal para domar, em células, e o bando que um gigante pede. */
const WILD_REACH = 16;
/** Quanto cada célula de caminho tira da vontade de ir atrás de um bicho. */
const WILD_STEP = 0.24;
const GIANT_BAND = 7;
/** Longe demais para contar como chegar mais perto. */
const FAR = 1e6;
/** A tropa bate sozinha em quem está a umas 5 células do herói: para poupar a pessoa, fica a tantas do que é dela. */
const SPARE_SITE = 8;
const TOUCHING = 5.5;
/** Objetivos em que ficar no lugar é o certo: ninguém desiste deles por falta de avanço. */
const STEADY: ReadonlySet<GoalKind> = new Set(['idle', 'home', 'defend', 'flee']);

/** Poderes que servem quase a qualquer hora, e quanto o rival espera antes de gastar a recarga com um deles. */
const EASY_POWERS: ReadonlySet<PowerKind> = new Set(['haste', 'chop', 'call', 'rally']);
const SPARE_SEC = 5;
/** De quantos em quantos passos, em média, o rival olha se um poder serve para agora. */
const POWER_EVERY = 6;

/**
 * Bot por valor: olha as opções, dá nota a cada uma e segue a melhor, com um pouco de variação.
 * Só devolve direção e ferramenta, a mesma coisa que os dedos da pessoa fazem.
 */
export class Bot {
  goal: Goal = IDLE;
  private readonly rng: Rng;
  private thinkAt = 0;
  private path: number[] | null = null;
  private pathAt = 0;
  private pathTo = -1;
  private repathAt = 0;
  private wantsTame = new Map<number, boolean>();
  private stuck = 0;
  private lastX = 0;
  private lastY = 0;
  private dodgeUntil = 0;
  private dodge = 1;
  private tool: Tool = 'axe';
  private toolAt = 0;
  /** Porta preferida deste bot na partida. */
  private readonly door: number;
  /** O mais perto que já chegou do objetivo, quando foi, e quanto da obra ou da compra já andou. */
  private near = FAR;
  private nearAt = 0;
  private work = 0;
  /** Desde quando espera o bando juntar para atacar. */
  private waitAt = 0;
  /** Objetivos de que desistiu, e até quando não tenta de novo. */
  private rest = new Map<number, number>();
  /** Ataque: a presa. Vingança: a mágoa de cada império. Fácil: até quando pode revidar na pessoa. */
  private prey = -1;
  private grudge: number[] = [];
  private grudgeAt = 0;
  private angryUntil = 0;
  /** Quem está perto de vencer nesta decisão, ou -1. */
  private leader = -1;
  /** O líder que virou alvo de todos, para a tela contar à pessoa quando é ela. */
  get target(): number {
    return this.leader;
  }
  private readonly side = { x: 0, y: 0 };

  constructor(
    readonly empire: number,
    readonly profile: BotProfile,
    private readonly difficulty: Difficulty,
    seed: number,
  ) {
    this.rng = new Rng(seed * 31 + empire * 977 + 5);
    this.thinkAt = this.rng.int(20);
    this.door = this.rng.int(3);
  }

  /** Tudo que este bot lembra, para guardar a partida no meio. */
  dump(): BotMemory {
    const { goal, thinkAt, path, pathAt, pathTo, repathAt, stuck, lastX, lastY, dodgeUntil, dodge, tool, toolAt, near, nearAt, work, waitAt, prey, grudgeAt, angryUntil } = this;
    return {
      goal, thinkAt, path, pathAt, pathTo, repathAt, stuck, lastX, lastY, dodgeUntil, dodge, tool, toolAt, near, nearAt, work, waitAt, prey, grudgeAt, angryUntil,
      rng: this.rng.state, wantsTame: [...this.wantsTame], grudge: [...this.grudge], rest: [...this.rest],
    };
  }
  recall(d: BotMemory): void {
    const { rng, wantsTame, rest, ...plain } = d;
    Object.assign(this, plain);
    this.rng.state = rng;
    this.wantsTame = new Map(wantsTame);
    this.rest = new Map(rest ?? []);
  }

  command(m: Match): Command {
    const e = m.empires[this.empire];
    if (!e.alive) return this.haunt(m);
    const cmd = this.act(m, e);
    if (e.storms > 0 && (m.tick + this.empire * 13) % STORM_EVERY === 0) this.throwStorm(m, e, cmd);
    if (e.offer && m.tick >= e.offer.at + PICK_AFTER + this.empire * 7) this.pickRelic(e, cmd);
    return cmd;
  }

  /** O desastre guardado vai para onde quem está na frente tem mais postos juntos, longe dos seus. */
  private throwStorm(m: Match, e: Match['empires'][number], cmd: Command): void {
    if (!canStorm(m, e) || m.boss) return;
    let foe = -1;
    // Empate conta a partir do vizinho de número: começar sempre do 0 faria todos escolherem a pessoa.
    for (let k = 1; k < m.empires.length; k++) {
      const o = m.empires[(e.id + k) % m.empires.length];
      if (o.alive && !allied(m, o.id, e.id) && (foe < 0 || o.cells > m.empires[foe].cells)) foe = o.id;
    }
    let best: Site | null = null;
    let bestV = 1;
    for (const s of m.sites) {
      if (s.owner !== foe || s.level === 0 || s.kind === 'corner') continue;
      let v = 0;
      for (const o of m.sites) {
        if (o.level === 0 || o.kind === 'corner' || (o.x - s.x) * (o.x - s.x) + (o.y - s.y) * (o.y - s.y) > 100) continue;
        v += o.owner === foe ? 1 : allied(m, o.owner, e.id) ? -1.5 : 0.3;
      }
      if (v > bestV) {
        bestV = v;
        best = s;
      }
    }
    if (best) cmd.storm = { kind: DISASTER_IDS[this.rng.int(DISASTER_IDS.length)], x: best.x, y: best.y };
  }

  /** Prefere fechar uma combinação, depois o que ajuda o seu herói; o resto é gosto do momento. */
  private pickRelic(e: Match['empires'][number], cmd: Command): void {
    let best = 0;
    let bestV = -1;
    e.offer!.cards.forEach((id, i) => {
      const v = this.rng.next() + (this.difficulty === 'facil' ? 0 : (comboWith(e, id) ? 0.8 : 0) + (LIKES[e.hero].includes(id) ? 0.4 : 0));
      if (v > bestV) {
        bestV = v;
        best = i;
      }
    });
    // Três cartas sem graça e moeda sobrando: às vezes paga para ver outras.
    if (bestV < 0.9 && e.coin > 150 && canSwap(e) && this.rng.chance(0.3)) cmd.swap = true;
    else cmd.pick = best;
  }

  private act(m: Match, e: Match['empires'][number]): Command {
    const hero = heroOf(m, this.empire);
    if (!hero.alive) {
      this.goal = IDLE;
      this.path = null;
      return this.haunt(m);
    }
    const d = DIFFICULTY[this.difficulty];
    if ((m.tick + this.empire) % 15 === 0) this.checkProgress(m, e, hero);
    if (d.truceSec > 0 && (m.tick + this.empire) % 8 === 0) this.keepAway(m, e, hero);
    if (m.tick >= this.thinkAt || !this.stillValid(m)) {
      // Quando o objetivo acaba no meio, também leva o tempo de reação antes do próximo.
      if (m.tick >= this.thinkAt) {
        this.aimAt(m, this.choose(m, hero));
        this.thinkAt = m.tick + Math.round((d.decideSec + this.rng.range(-d.jitterSec, d.jitterSec)) * TICK_RATE);
      } else {
        this.thinkAt = Math.min(this.thinkAt, m.tick + Math.round(d.decideSec * 0.5 * TICK_RATE));
        this.aimAt(m, IDLE);
      }
    }
    const cmd = this.steer(m, hero);
    if (d.sidestep && !hero.raft && marked(m, hero, this.side)) {
      cmd.dx = this.side.x;
      cmd.dy = this.side.y;
    }
    cmd.tool = this.pickTool(m, hero);
    this.hurry(m, hero, cmd);
    // Cada um no seu passo. Se todos olhassem no mesmo, o assento mais baixo soltaria o poder primeiro em todo duelo.
    if (m.tick >= e.powerAt && beat(m, this.empire, POWER_EVERY)) {
      // Olha os poderes que tem, cada vez a partir de um, e solta o primeiro que serve para agora. Os que ajudam
      // sempre, como correr, esperam uns segundos: a recarga é uma só, e o de luta pode ser preciso logo.
      const n = e.powers.length;
      const idle = m.tick - e.powerAt > SPARE_SEC * TICK_RATE;
      for (let k = 0; k < n && !cmd.power; k++) {
        const i = ((m.tick >> 3) + k) % n;
        if (!idle && EASY_POWERS.has(powerOf(e.powers[i]).kind)) continue;
        if (!this.powerHelps(m, hero, e.powers[i])) continue;
        cmd.use = i;
        cmd.power = true;
      }
    }
    return cmd;
  }

  /** Fantasma: vai reto para a chama, como a pessoa iria. */
  private haunt(m: Match): Command {
    const f = fallenOf(m, this.empire);
    if (!f || m.tick < f.at + FLAME_AFTER + this.empire * 3) return { dx: 0, dy: 0 };
    const u = heroOf(m, this.empire);
    const dx = f.x - u.x;
    const dy = f.y - u.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    return d < 0.05 ? { dx: 0, dy: 0 } : { dx: dx / d, dy: dy / d };
  }

  /** Troca de objetivo e zera a conta de avanço. */
  private aimAt(m: Match, g: Goal): void {
    if (g.kind !== this.goal.kind || g.id !== this.goal.id) {
      this.near = FAR;
      this.nearAt = m.tick;
      this.work = 0;
      this.waitAt = 0;
    }
    this.goal = g;
  }

  /** Duas vezes por segundo: chegou mais perto, bateu em alguma coisa ou a obra andou? Se não, uma hora desiste do ponto. */
  private checkProgress(m: Match, e: Match['empires'][number], hero: Unit): void {
    const g = this.goal;
    if (STEADY.has(g.kind)) return;
    const to = this.aim(m, hero);
    if (!to) return;
    if (to.x === hero.x && to.y === hero.y) {
      // Esperando o bando de propósito: tem prazo próprio.
      this.nearAt = m.tick;
      return;
    }
    const left = this.path ? this.path.length - this.pathAt : Math.sqrt((to.x - hero.x) * (to.x - hero.x) + (to.y - hero.y) * (to.y - hero.y));
    const work = this.paid(m, e);
    if (left < this.near - 0.5 || work !== this.work || hero.readyAt > m.tick) {
      this.near = Math.min(this.near, left);
      this.work = work;
      this.nearAt = m.tick;
    } else if (m.tick - this.nearAt > REACT.bored.sec * TICK_RATE) {
      this.putOff(m, g.kind, g.id, REACT.bored.restSec);
      this.aimAt(m, IDLE);
      this.thinkAt = m.tick;
    }
  }
  /** Quanto já andou a obra ou a compra do objetivo. */
  private paid(m: Match, e: Match['empires'][number]): number {
    const g = this.goal;
    switch (g.kind) {
      case 'build':
      case 'tower':
      case 'corner':
        return m.sites[g.id].progress;
      case 'recruit':
        return e.soldiers + e.recruit;
      case 'base':
        return this.basePad(m, g.id)?.progress ?? 0;
      case 'elite':
        return e.elite * 1000 + (e.works.elite ?? 0);
      case 'wolf': {
        const w = m.byId.get(g.id);
        return w ? w.hunt + w.tame + (m.boss?.tame[this.empire] ?? 0) : 0;
      }
      default:
        return 0;
    }
  }
  private putOff(m: Match, kind: GoalKind, id: number, sec: number): void {
    this.rest.set(GOALS.indexOf(kind) * 100000 + id, m.tick + sec * TICK_RATE);
  }

  /**
   * Só no fácil: ninguém procura briga com a pessoa no começo da partida, nem depois se ela estiver sem bando. Ela bateu
   * primeiro numa construção dele? Aí pode revidar.
   */
  private spares(m: Match, owner: number): boolean {
    const { truceSec } = DIFFICULTY[this.difficulty];
    if (truceSec === 0 || owner < 0 || allied(m, owner, this.empire) || m.tick < this.angryUntil) return false;
    const foe = m.empires[owner];
    return !foe.bot && foe.alive && (m.tick < truceSec * TICK_RATE || foe.soldiers + foe.pets === 0);
  }
  /** O bando bate sozinho em quem chega perto: para não brigar, é preciso não encostar. */
  private keepAway(m: Match, e: Match['empires'][number], hero: Unit): void {
    for (const o of m.empires) {
      if (o.bot || !this.spares(m, o.id)) continue;
      if (this.goal.kind === 'home' || !this.besides(m, o.id, hero.x, hero.y)) continue;
      this.putOff(m, this.goal.kind, this.goal.id, 8);
      const home = m.sites[e.throneSite];
      // A casa fica do outro lado dela? Então espera ali mesmo, a não ser que a tropa já alcance o que é dela.
      const wait = !this.besides(m, o.id, hero.x, hero.y, TOUCHING) && this.crosses(m, o.id, hero, home.x, home.y);
      this.aimAt(m, wait ? IDLE : { kind: 'home', id: e.throneSite, value: 12 });
      this.thinkAt = m.tick + TICK_RATE;
      this.repathAt = 0;
    }
  }

  /** Este lugar fica perto do herói ou de uma construção da pessoa poupada? */
  private besides(m: Match, owner: number, x: number, y: number, reach = SPARE_SITE): boolean {
    const u = heroOf(m, owner);
    if (u.alive && (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) < (reach + 1) * (reach + 1)) return true;
    return m.sites.some((s) => s.owner === owner && s.level > 0 && (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) < reach * reach);
  }
  /** O caminho reto daqui até lá passa rente a ela? Quem passa rente acaba batendo sem querer. */
  private crosses(m: Match, owner: number, hero: Unit, x: number, y: number): boolean {
    for (let k = 1; k <= 4; k++) if (this.besides(m, owner, hero.x + ((x - hero.x) * k) / 4, hero.y + ((y - hero.y) * k) / 4)) return true;
    return false;
  }

  /** Este poder vale a pena agora? Cada tipo tem o seu momento. */
  private powerHelps(m: Match, hero: Unit, id: PowerId): boolean {
    const c = powerOf(id);
    const e = m.empires[this.empire];
    const near = (p: { x: number; y: number }, d = c.radius) => (p.x - hero.x) * (p.x - hero.x) + (p.y - hero.y) * (p.y - hero.y) <= d * d;
    const foes = (d: number) => m.units.filter((u) => u.alive && u.owner !== NEUTRAL && !allied(m, u.owner, this.empire) && near(u, d) && !this.spares(m, u.owner)).length;
    const busy = this.goal.kind === 'attack' || this.goal.kind === 'defend';
    switch (c.kind) {
      case 'heal':
        return hero.hp < hero.maxHp * 0.5;
      case 'chop':
        return m.nodes.filter((n) => n.left > 2 && near(n)).length >= 3;
      case 'blow':
        if (c.wreck && (m.sites.some((s) => attackable(m, s, this.empire) && near(s) && !this.spares(m, s.owner)) || m.walls.some((w) => !allied(m, w.empire, this.empire) && near(w, c.radius * 0.7)))) return true;
        return c.wreck !== undefined && c.amount < 16 ? false : foes(c.radius * 0.9) >= 2;
      case 'rain':
      case 'fire':
        return foes(c.radius * 0.9) >= Math.min(2, c.marks ?? 2);
      case 'befriend': {
        const w = this.goal.kind === 'wolf' ? m.byId.get(this.goal.id) : undefined;
        return !!w && w.alive && w.mood !== 'weak' && near(w, c.radius * 0.9);
      }
      case 'haste':
        return busy || this.goal.kind === 'home';
      case 'shield':
        return m.tick - hero.lastHurt < TICK_RATE && foes(7) >= 1;
      case 'call':
        return e.soldiers + c.amount <= soldierCap(m, this.empire) || hero.hp < hero.maxHp * 0.4;
      case 'rally':
        return busy && e.soldiers + e.pets >= 4 && m.tick >= e.feastUntil && near(m.sites[this.goal.id], 8);
      case 'mend':
        return hero.hp < hero.maxHp * 0.45 || m.sites.some((s) => s.owner === this.empire && s.level > 0 && s.hp < s.maxHp * 0.6 && near(s));
    }
  }

  private pickTool(m: Match, hero: Unit): Tool {
    if (m.tick < this.toolAt) return this.tool;
    this.toolAt = m.tick + 12;
    this.tool = autoTool(m, hero);
    return this.tool;
  }

  /** Arrancada para fugir, alcançar e encurtar viagem; montaria nas viagens longas. */
  private hurry(m: Match, hero: Unit, cmd: Command): void {
    if (aloft(hero) || m.tick < hero.dashAt || hero.raft || m.tick % 6 !== this.empire % 6) return;
    const g = this.goal;
    const to = this.aim(m, hero);
    if (!to || g.kind === 'idle') return;
    const d = Math.sqrt((to.x - hero.x) * (to.x - hero.x) + (to.y - hero.y) * (to.y - hero.y));
    const hands = g.kind === 'gather' || g.kind === 'wolf';
    if (hero.mount >= 0) {
      // Desce para trabalhar com as mãos.
      if (hands && d < 4) Object.assign(cmd, { dx: 0, dy: 0, dash: true });
      return;
    }
    const chased = m.tick - hero.lastHurt < TICK_RATE;
    // Dragão descansado leva também às brigas de perto.
    const beast = d > 7 && !hands && !chased ? mountNear(m, hero) : null;
    if (beast && flies(beast) && breathOf(m, beast) > lungs(m, beast) * 0.9) {
      Object.assign(cmd, { dx: 0, dy: 0, dash: true });
      return;
    }
    if (d > 16 && !chased && mountNear(m, hero)) {
      Object.assign(cmd, { dx: 0, dy: 0, dash: true });
      return;
    }
    const moving = cmd.dx * cmd.dx + cmd.dy * cmd.dy > 0.4;
    if (!moving) return;
    if (g.kind === 'home' ? chased : g.kind === 'attack' || g.kind === 'defend' ? d > 3 && d < 7 : d > 7 && !chased) cmd.dash = true;
  }

  /** Obra da base que este bot quer fazer agora: casa, porta escolhida ou muralha. */
  private basePad(m: Match, id: number): BasePad | null {
    const pads = basePads(m, this.empire);
    if (id === 0) return pads.find((p) => p.kind === 'house') ?? null;
    return pads.find((p) => (p.kind === 'door' && p.door === this.door) || p.kind === 'wall') ?? null;
  }


  private stillValid(m: Match): boolean {
    const g = this.goal;
    if (g.kind === 'idle') return true;
    if (g.kind === 'gather') return m.nodes[g.id].left > 0;
    if (g.kind === 'build') return m.sites[g.id].owner === NEUTRAL;
    if (g.kind === 'tower') return m.sites[g.id].owner === this.empire && m.sites[g.id].level === 1;
    if (g.kind === 'attack') return attackable(m, m.sites[g.id], this.empire);
    if (g.kind === 'base') return this.basePad(m, g.id) !== null;
    if (g.kind === 'corner') return m.sites[g.id].level === 0;
    if (g.kind === 'road') return m.sites[g.id].owner === this.empire && !m.sites[g.id].road;
    if (g.kind === 'bridge') return !m.bridges[g.id >> 1];
    if (g.kind === 'feast') return m.tick >= m.empires[this.empire].feastUntil;
    if (g.kind === 'evolve') return evolvable(m, this.empire) !== null;
    if (g.kind === 'elite') {
      const e = m.empires[this.empire];
      const price = m.cfg.works.elite.coin[e.elite];
      return price !== undefined && payable(e, 'coin', price, e.works.elite ?? 0);
    }
    if (g.kind === 'ram') return this.ramAt(m, g.id) !== null;
    if (g.kind === 'shop') return this.shopPad(m, g.id) !== null;
    if (g.kind === 'flee') return timeLeft(m, heroOf(m, this.empire).x, heroOf(m, this.empire).y) !== Infinity;
    if (g.kind === 'boss') return bossUnit(m) !== null && bossUnit(m)!.mood !== 'weak';
    if (g.kind === 'hoard') return m.hoard?.free === true;
    if (g.kind === 'mate') return this.mateSpot(m) !== null;
    if (g.kind === 'ship') return m.ship !== null && (m.ship.owner === NEUTRAL || !allied(m, m.ship.owner, this.empire));
    if (g.kind === 'tatu') return m.tatu !== null;
    if (g.kind === 'orb') return m.orbs.some((o) => o.id === g.id);
    if (g.kind === 'wolf') {
      const w = m.byId.get(g.id);
      return !!w && w.alive && w.owner === NEUTRAL;
    }
    return true;
  }

  private choose(m: Match, hero: Unit): Goal {
    const e = m.empires[this.empire];
    const p = this.profile;
    const level = DIFFICULTY[this.difficulty];
    for (const [k, until] of this.rest) if (m.tick >= until) this.rest.delete(k);
    this.remember(m);
    this.leader = leaderOf(m);
    if (this.leader >= 0 && this.leader !== this.empire && allied(m, this.leader, this.empire)) this.leader = -1;
    if (p.id === 'ataque') this.prey = weakest(m, this.empire, this.prey);
    let best = IDLE;
    const consider = (kind: GoalKind, id: number, value: number) => {
      if (this.rest.size > 0 && this.rest.has(GOALS.indexOf(kind) * 100000 + id)) return;
      let v = value * this.rng.range(1 - level.blur, 1 + level.blur);
      // Insiste no que já começou, para não ficar indo e voltando.
      if (this.goal.kind === kind && this.goal.id === id) v += 1.4;
      if (v > best.value) best = { kind, id, value: v };
    };
    // Outra terra fica mais longe do que parece: a jangada é lenta.
    const here = m.paths.landAt(hero.x, hero.y);
    const sailor = p.id === 'ilhas';
    const sail = sailor ? HABITS.ilhas.sail : SAIL_COST;
    const home = m.sites[e.throneSite];
    const fromHome = (s: { x: number; y: number }) => Math.sqrt((s.x - home.x) * (s.x - home.x) + (s.y - home.y) * (s.y - home.y));
    const far = (x: number, y: number) => Math.sqrt((x - hero.x) * (x - hero.x) + (y - hero.y) * (y - hero.y)) + (m.paths.landAt(x, y) === here ? 0 : sail) + this.peril(m, x, y);

    this.considerFlee(m, hero, consider);

    const danger = this.strength(m, hero.x, hero.y, 6, false);
    const power = this.strength(m, hero.x, hero.y, 9, true);
    const wounded = hero.hp / hero.maxHp;
    // Apanhando de um bando bem maior, longe de casa: volta enquanto há bando, e não insiste naquele alvo.
    if (danger > power * level.retreat && m.tick - hero.lastHurt < 2 * TICK_RATE && fromHome(hero) > 8) {
      if (this.goal.kind === 'attack') this.putOff(m, 'attack', this.goal.id, REACT.retreat.restSec);
      consider('home', e.throneSite, REACT.retreat.value);
    }
    if (wounded < 0.35 && danger > 0) consider('home', e.throneSite, 14);
    else if (wounded < 0.55 && m.tick - hero.lastHurt < 3 * TICK_RATE) consider('home', e.throneSite, 6.5);
    // Já em casa e machucado: vale dormir uns segundos antes de sair de novo. Deitou, dorme até sarar.
    else if (danger === 0 && (asleep(m, hero) ? wounded < 0.95 : wounded < 0.45 && far(bedOf(m, this.empire).x, bedOf(m, this.empire).y) < NAP_NEAR)) consider('home', e.throneSite, 13);

    const cost = postCost(m, this.empire);
    let freeSite = false;
    let nearFree = Infinity;
    // Quem já domina meio mapa fecha a conta erguendo posto, em vez de só derrubar.
    const held = share(m, this.empire);
    const free = 1 - m.empires.reduce((a, o) => a + share(m, o.id), 0);
    const closing = held > 0.4 && m.cfg.match.winShare - held < free + 0.1;
    const close = closing ? 8 : clamp01((held - 0.35) / 0.2) * 4;
    for (const s of m.sites) {
      if (s.owner !== NEUTRAL || s.kind === 'corner') continue;
      freeSite = true;
      const d = far(s.x, s.y);
      nearFree = Math.min(nearFree, d);
      // Terreno que acabou de limpar sai pela metade: corre para erguer antes que outro chegue.
      const mine = spoils(m, s, this.empire);
      if (e.wood < postCost(m, this.empire, s)) continue;
      const land = m.paths.landAt(s.x, s.y);
      let taste = land > 1 ? (sailor ? HABITS.ilhas.worth + (land === here ? HABITS.ilhas.stay : 0) : ISLE_WORTH) : 0;
      if (p.id === 'terras') taste += HABITS.terras.open * 10 * openLand(m, s) - 0.5;
      else if (p.id === 'fortaleza' && fromHome(s) > HABITS.fortaleza.leash) taste -= HABITS.fortaleza.away;
      consider('build', s.id, p.expand * (10 - d * 0.28 - this.risk(m, s) * (mine ? 0.5 : 2.5) + (mine ? 2 : 0) + close + taste));
    }

    const cap = soldierCap(m, this.empire);
    const room = cap - e.soldiers;
    const per = soldierCost(m, this.empire);
    const afford = Math.min(room, Math.floor(e.food / per));
    if (afford > 0) {
      const at = this.nearestPad(m, hero, 'recruit');
      if (at) {
        const d = far(at.x, at.y);
        consider('recruit', at.id, p.recruit * (4 + Math.min(4, afford) * 1.1 + (room / cap) * 2 - d * 0.16));
      }
    }

    if (e.stone >= m.cfg.tower.costStone) {
      for (const s of m.sites) {
        if (s.owner !== this.empire || s.level !== 1) continue;
        const pad = padOf(m, s);
        const border = p.id === 'fortaleza' ? HABITS.fortaleza.border * clamp01(1.5 - foeSiteNear(m, this.empire, s) / 12) : 0;
        consider('tower', s.id, p.upgrade * (5.2 + this.risk(m, s) * 1.6 + border - far(pad.x, pad.y) * 0.24));
      }
    }

    for (let id = 0; id < 2; id++) {
      const pad = this.basePad(m, id);
      if (!pad || e[pad.good] < pad.cost * (1 - pad.progress)) continue;
      consider('base', id, p.upgrade * ((id === 0 ? 7.4 : e.wall === 0 ? 7 : 5.6) - far(pad.x, pad.y) * 0.1));
    }
    if (e.wall > 0 && e.coin >= m.cfg.tower.costCoin) {
      for (const s of m.sites) {
        if (s.kind === 'corner' && s.base === home.id && s.level === 0) consider('corner', s.id, p.upgrade * (6 - far(s.x, s.y) * 0.1));
      }
    }

    this.considerWorks(m, e, far, cost, consider);
    this.considerShop(m, hero, far, consider);
    // Cristal de poder: vale o desvio enquanto faltar poder.
    const lacks = missing(m, e).length;
    if (lacks > 0) {
      for (const o of m.orbs) {
        const d = far(o.x, o.y);
        if (o.kind === 'power' && d < 24) consider('orb', o.id, 5.4 + lacks * 0.4 - d * 0.24 - (this.enemyLand(m, o.x, o.y) ? 1.5 : 0));
      }
    }

    // Item forte: raro, então vale uma viagem mais longa.
    for (const o of m.orbs) if (o.kind === 'rare' && far(o.x, o.y) < 30) consider('orb', o.id, 8.4 - far(o.x, o.y) * 0.2 - (this.enemyLand(m, o.x, o.y) ? 1.5 : 0));
    this.considerBoss(m, e, power * wounded, far, consider);

    // Baú com a guarda vencida: quem estiver perto corre.
    if (m.hoard?.free) {
      const d = far(m.hoard.x, m.hoard.y);
      if (d < 32) consider('hoard', 0, 11.5 - d * 0.2);
    }
    this.considerWonders(m, hero, wounded, far, consider);
    // Presente que o desastre deixou: quem chega primeiro leva.
    for (const o of m.orbs) if (o.kind === 'gift' && far(o.x, o.y) < 22) consider('orb', o.id, 6.6 - far(o.x, o.y) * 0.24);

    // Do que está precisando? Quanto falta decide quanto vale a coleta.
    const tame = tameCost(m, this.empire);
    const stoneGoal = e.wall > 0 && e.wall < m.cfg.wall.hp.length ? m.cfg.wall.costStone[e.wall - 1] : m.cfg.tower.costStone * 2;
    // Conquista sai com madeira para dois postos; quem vive de bicho anda com comida para domar.
    const pile = p.id === 'terras' ? cost * HABITS.terras.posts : cost;
    const larder = p.id === 'bichos' ? tame * HABITS.bichos.larder : tame;
    const need: Record<ResourceKind, number> = {
      wood: closing && e.wood < cost * 2 ? 12 : freeSite ? 5 + clamp01((pile - e.wood) / pile) * 3.5 : e.wood < cost ? 3 : 0.4,
      food: Math.max(room > 0 ? 3.4 + clamp01((per * Math.min(room, 4) - e.food) / (per * 4)) * 2.6 : 0, e.food < larder ? (p.id === 'bichos' ? 4.4 : 2.4) : 0.4),
      stone: e.posts >= 2 ? 2.6 + clamp01((stoneGoal - e.stone) / stoneGoal) * 1.4 : 0.3,
    };
    for (const kind of RESOURCES) {
      if (need[kind] < 0.5) continue;
      let pick = -1;
      let pickD = Infinity;
      for (const n of m.nodes) {
        if (n.kind !== kind || n.left <= 0) continue;
        const d = far(n.x, n.y) + (this.enemyLand(m, n.x, n.y) ? 7 : 0);
        if (d < pickD) {
          pickD = d;
          pick = n.id;
        }
      }
      if (pick >= 0) consider('gather', pick, p.gather * (need[kind] - pickD * 0.16));
    }

    const reach = p.id === 'bichos' ? HABITS.bichos.reach : WILD_REACH;
    const step = p.id === 'bichos' ? HABITS.bichos.step : WILD_STEP;
    const giantBand = p.id === 'bichos' ? HABITS.bichos.giantBand : GIANT_BAND;
    for (const u of m.units) {
      if (!u.alive || u.owner !== NEUTRAL) continue;
      const d = far(u.x, u.y);
      const boss = isBoss(u);
      if (d > reach && !(boss && u.mood === 'weak' && d < 40)) continue;
      if (u.mood === 'weak') {
        // Chefe rendido: com comida para domar, larga tudo e corre.
        if (boss) consider('wolf', u.id, (e.food >= tameCost(m, this.empire, u) ? 20 : 9) - d * 0.3);
        else if (u.captor === this.empire) consider('wolf', u.id, 11 - d * 0.3);
        continue;
      }
      if (wounded < 0.6 || boss) continue;
      // Gigante só com bando: sozinho o herói perde.
      if (u.giant && power < giantBand) continue;
      // Fera vale quase um gigante e pede metade do bando.
      const fera = SPECIES[u.species].fera === true;
      if (fera && power < giantBand * 0.55) continue;
      // Bicho da guarda do tesouro vale pelo baú que ele esconde.
      const chest = m.hoard !== null && m.hoard.guards.includes(u.id);
      if (chest && power < HOARD_BAND) continue;
      const useful = (chest ? 2.2 : 0) + (e.food >= tameCost(m, this.empire, u) ? 5.6 : 3.4) + (u.giant ? 2.4 : fera ? 1.6 : 0);
      consider('wolf', u.id, p.tame * (useful - d * step - (this.enemyLand(m, u.x, u.y) ? 1.5 : 0)));
    }

    // Guerra: compara a força do bando com o que espera do outro lado.
    const late = m.tick / (m.cfg.match.durationSec * TICK_RATE);
    const ready = power * wounded;
    const sec = m.tick / TICK_RATE;
    const push = siege(m);
    // No começo ninguém arrisca o bando; na hora do cerco todo mundo ataca.
    const courage = p.courage * (1 + clamp01(1 - sec / p.patienceSec) * 1.8) * (push > 1 ? 0.9 : 1);
    const alive = m.empires.filter((o) => o.alive).length;
    const wish = m.empires.map((o) => this.wishFor(m, o.id));
    for (const s of m.sites) {
      if (s.owner === NEUTRAL || (!allied(m, s.owner, this.empire) && wish[s.owner].bold === Infinity)) continue;
      const d = far(s.x, s.y);
      if (allied(m, s.owner, this.empire)) {
        if (m.tick - s.lastHit < 4 * TICK_RATE) {
          // Nada vale mais que a casa: sem ela a terra toda se perde. A do parceiro vem logo depois.
          const worth = s.owner !== this.empire ? (s.throne ? 17 : 5.5) : s.throne ? 24 : 7.5;
          const threat = this.strength(m, s.x, s.y, 6, false);
          if (s.throne || ready > threat * 0.8) consider('defend', s.id, p.defend * (worth - d * 0.22));
        }
        continue;
      }
      const wall = s.throne ? 2 + s.hp / (160 * push) : s.level === 2 ? 3.8 * (0.5 + 0.5 * (s.hp / s.maxHp)) : 1.4;
      const guards = d < 14 ? this.strength(m, s.x, s.y, 7, false) : 1.5;
      const ratio = ready / (wall + guards);
      const w = wish[s.owner];
      const brave = courage * w.bold;
      if (ratio < brave) continue;
      // Casa que outro já amoleceu vale a corrida.
      const weak = s.throne ? REACT.weakHouse * (1 - s.hp / s.maxHp) : 0;
      const prize = s.throne ? (closing ? 1 : alive <= 3 ? 5 : 3.6) + Math.min(1.5, m.empires[s.owner].coin / 60) + weak : s.level === 2 ? 0.6 : 1.4 + (closing ? 3 : 0);
      consider(
        'attack',
        s.id,
        p.attack * (2.6 + prize + w.prize + Math.min(2.5, ratio - brave) + late * 1.5 + (freeSite && nearFree < 14 ? 0 : 2.6) - d * 0.17),
      );
    }
    return best;
  }

  /**
   * O quanto quer atacar cada império e com que coragem (menor é mais corajoso). É aqui que a aliança passageira nasce:
   * com um líder disparado, todos olham para ele, seja pessoa ou rival. E é aqui que o jeito de cada um escolhe a vítima.
   */
  private wishFor(m: Match, owner: number): { prize: number; bold: number } {
    if (allied(m, owner, this.empire) || this.spares(m, owner)) return { prize: 0, bold: Infinity };
    let prize = 0;
    let bold = m.empires[owner].bot ? 1 : DIFFICULTY[this.difficulty].mercy;
    if (this.leader >= 0 && this.leader !== this.empire) {
      if (owner === this.leader) {
        prize += REACT.leader.prize;
        bold *= REACT.leader.bold;
      } else prize -= REACT.leader.other;
    }
    if (this.profile.id === 'ataque') prize += owner === this.prey ? HABITS.ataque.prey : -HABITS.ataque.other;
    else if (this.profile.id === 'emboscada') {
      const now = distracted(m, owner, this.empire);
      prize += now ? HABITS.emboscada.prize : -HABITS.emboscada.calm;
      bold *= now ? HABITS.emboscada.bold : HABITS.emboscada.shy;
    } else if (this.profile.id === 'vinganca') {
      const sore = (this.grudge[owner] ?? 0) >= HABITS.vinganca.from;
      prize += sore ? HABITS.vinganca.prize : -HABITS.vinganca.other;
      if (sore) bold *= HABITS.vinganca.bold;
    }
    return { prize, bold };
  }

  /** Quem bateu nas suas construções desde a última olhada: é a mágoa do vingativo e o direito de revidar do fácil. */
  private remember(m: Match): void {
    const h = HABITS.vinganca;
    const calm = (h.fade * (m.tick - this.grudgeAt)) / (60 * TICK_RATE);
    for (let i = 0; i < m.empires.length; i++) this.grudge[i] = Math.max(0, (this.grudge[i] ?? 0) - calm);
    for (const s of m.sites) {
      if (s.owner !== this.empire || s.lastHit <= this.grudgeAt || s.lastHitBy < 0) continue;
      this.grudge[s.lastHitBy] = Math.min(h.top, this.grudge[s.lastHitBy] + h.hit);
      if (!m.empires[s.lastHitBy].bot) this.angryUntil = m.tick + 60 * TICK_RATE;
    }
    this.grudgeAt = m.tick;
  }

  /** Região avisada ou em desastre parece longe: ninguém marca compromisso lá. */
  private peril(m: Match, x: number, y: number): number {
    if (DIFFICULTY[this.difficulty].truceSec > 0) {
      const o = m.owner[Math.floor(y) * m.map.w + Math.floor(x)];
      if (o !== NEUTRAL && !allied(m, o, this.empire) && this.spares(m, o)) return PERIL;
      for (const e of m.empires) {
        if (!e.bot && this.spares(m, e.id) && this.crosses(m, e.id, heroOf(m, this.empire), x, y)) return PERIL;
      }
    }
    const boss = bossUnit(m);
    if (boss && boss.mood !== 'weak' && this.goal.kind !== 'boss' && (boss.x - x) * (boss.x - x) + (boss.y - y) * (boss.y - y) < BOSS_NEAR * BOSS_NEAR) return PERIL;
    const d = m.disaster;
    if (!d || !inside(m, d, x, y)) return 0;
    return d.kind === 'nevasca' ? COLD : PERIL;
  }

  /** Chefe secreto: quem tem bando ajuda, e quem está com ele na porta larga o que estiver fazendo. */
  private considerBoss(m: Match, e: Match['empires'][number], ready: number, far: (x: number, y: number) => number, consider: (kind: GoalKind, id: number, value: number) => void): void {
    const u = bossUnit(m);
    if (!u || u.mood === 'weak' || !m.boss) return;
    const d = far(u.x, u.y);
    const home = m.boss.to === e.throneSite;
    if (ready < (home ? BOSS_BAND * 0.5 : BOSS_BAND) || d > (home ? 60 : 28)) return;
    // Já apanhou bastante: vale ainda mais chegar para o fim.
    const worn = 1 - u.hp / u.maxHp;
    consider('boss', u.id, (home ? 15 : 7.6) + worn * 5 + Math.min(2, ready / 10) - d * 0.16);
  }

  /** Nas duplas: a chama que devolve a casa do parceiro, o parceiro caído, ou o chamado dele. Nesta ordem. */
  private mateSpot(m: Match): { x: number; y: number; worth: number; stop: number } | null {
    const mate = mateOf(m, this.empire);
    if (mate < 0) return null;
    const f = fallenOf(m, mate);
    if (f?.lost) return m.tick >= f.at ? { x: f.x, y: f.y, worth: 15, stop: 0.4 } : null;
    if (f && f.bodyX >= 0) return { x: f.bodyX, y: f.bodyY, worth: 11, stop: 0.5 };
    const e = m.empires[mate];
    const h = heroOf(m, mate);
    return e.alive && h.alive && m.tick < e.callUntil ? { x: h.x, y: h.y, worth: 13, stop: 2 } : null;
  }

  /** Parceiro, navio pirata e Tatu de Ouro. */
  private considerWonders(m: Match, hero: Unit, wounded: number, far: (x: number, y: number) => number, consider: (kind: GoalKind, id: number, value: number) => void): void {
    const pal = this.mateSpot(m);
    if (pal) {
      const d = far(pal.x, pal.y);
      if (d < (pal.stop === 2 ? 34 : pal.worth > 12 ? 60 : 14)) consider('mate', 0, pal.worth - d * 0.14);
    }
    const s = m.ship;
    if (s && wounded > 0.6 && (s.owner === NEUTRAL || !allied(m, s.owner, this.empire))) {
      const d = far(s.x, s.y);
      // Ancorado, faz a conta do tempo; navegando, só vai se já estiver passando perto.
      const time = m.tick < s.restUntil ? (s.restUntil - m.tick) / TICK_RATE : 0;
      if (d < SHIP_NEAR && (time > 0 || d < 9) && (time === 0 || d / (m.cfg.hero.speed * 0.75) + m.cfg.ship.boardSec < time + 4)) consider('ship', 0, (s.owner === NEUTRAL ? 13 : 7) - d * 0.22);
    }
    if (m.tatu && !hero.raft) {
      const d = far(m.tatu.x, m.tatu.y);
      if (d < TATU_NEAR) consider('tatu', 0, 9 - d * 0.26);
    }
  }

  /** Vê o mesmo aviso que a pessoa e sai quando o tempo aperta. No frio, só foge machucado. */
  private considerFlee(m: Match, hero: Unit, consider: (kind: GoalKind, id: number, value: number) => void): void {
    const d = m.disaster;
    if (!d) return;
    const left = timeLeft(m, hero.x, hero.y);
    if (left === Infinity || (d.kind === 'nevasca' && hero.hp > hero.maxHp * 0.5)) return;
    const to = refuge(m, hero.x, hero.y);
    if (to < 0) return;
    const x = (to % m.map.w) + 0.5;
    const y = Math.floor(to / m.map.w) + 0.5;
    const far = Math.sqrt((x - hero.x) * (x - hero.x) + (y - hero.y) * (y - hero.y));
    if (left < far / (m.cfg.hero.speed * (hero.raft ? m.cfg.move.raft.speed : 1)) + FLEE_SPARE) consider('flee', to, 22);
  }

  /** Gasta o que sobra: estrada, ponte, evolução e banquete antes da briga. */
  private considerWorks(
    m: Match,
    e: Match['empires'][number],
    far: (x: number, y: number) => number,
    cost: number,
    consider: (kind: GoalKind, id: number, value: number) => void,
  ): void {
    const c = m.cfg.works;
    const p = this.profile;
    const home = m.sites[e.throneSite];
    const atHome = far(home.x, home.y);
    if (e.food >= c.feast.food && e.soldiers + e.pets >= 8 && m.tick >= e.feastUntil && atHome < 16) consider('feast', 0, p.attack * (6.4 + clamp01(e.food / 200) * 3 - atHome * 0.16));
    const pet = e.pets > 0 ? evolvable(m, this.empire) : null;
    if (pet && e.food >= c.evolve.food[pet.evolved] + 10) consider('evolve', 0, p.tame * (7.2 - atHome * 0.12));
    // Moeda na tropa ou na casa? Quem gosta de briga treina antes; quem constrói sobe a casa e treina com o que sobra.
    if (e.house >= c.elite.fromHouse && e.elite < c.elite.coin.length && e.coin >= c.elite.coin[e.elite] && e.soldiers >= 3) {
      consider('elite', 0, 3.2 + p.attack * 4.2 - atHome * 0.1);
    }
    if (e.wood >= c.road.wood + cost) {
      for (const s of m.sites) {
        if (s.owner !== this.empire || s.road || !s.side || s.kind !== 'post') continue;
        const d = far(s.side.x, s.side.y);
        if (d < 14 && roadTarget(m, s)) consider('road', s.id, p.upgrade * (5.6 - d * 0.22));
      }
    }
    if (e.wood >= c.bridge.wood + cost) {
      m.map.bridges.forEach((b, i) => {
        if (m.bridges[i]) return;
        b.pads.forEach((q, k) => {
          const d = far(q.x, q.y);
          if (d < 12) consider('bridge', i * 2 + k, p.upgrade * (6.6 - d * 0.24));
        });
      });
    }
    // Aríete: só já perto da base que está atacando.
    if (e.wood >= c.ram.wood && this.goal.kind === 'attack' && m.sites[this.goal.id].throne) {
      const foe = m.sites[this.goal.id].owner;
      for (let k = 0; k < 3; k++) {
        const at = this.ramAt(m, foe * 3 + k);
        if (at && far(at.x, at.y) < 9) consider('ram', foe * 3 + k, this.goal.value + 2 - far(at.x, at.y) * 0.3);
      }
    }
  }

  private shopPad(m: Match, id: number): ShopPad | null {
    return shopPads(m, this.empire).find((p) => p.ware === WARES[id]) ?? null;
  }

  /** O mercador só interessa se der para chegar antes de ele ir embora e se couber no bolso. */
  private considerShop(m: Match, hero: Unit, far: (x: number, y: number) => number, consider: (kind: GoalKind, id: number, value: number) => void): void {
    const t = m.merchant;
    if (!t || t.until === 0 || hero.raft) return;
    const e = m.empires[this.empire];
    const time = (t.until - m.tick) / TICK_RATE;
    for (const p of shopPads(m, this.empire)) {
      const d = far(p.x, p.y);
      const left = p.cost * (1 - (e.works[`shop-${p.ware}`] ?? 0));
      if (d > 34 || d / m.cfg.hero.speed > time - 1 || e.coin < left) continue;
      const id = WARES.indexOf(p.ware);
      if (p.ware === 'relic') consider('shop', id, this.profile.upgrade * (9 - d * 0.1));
      else if (p.ware === 'heal') {
        let lost = 1 - hero.hp / hero.maxHp;
        for (const u of m.units) if (u.alive && u.owner === this.empire && u.kind !== 'hero' && far(u.x, u.y) < 8) lost += (1 - u.hp / u.maxHp) * 0.5;
        if (lost > 1.6) consider('shop', id, 5 + Math.min(3, lost) - d * 0.25);
      } else if (e.coin > left + 90 && e[p.kind] < 15) consider('shop', id, 5.6 - d * 0.25);
    }
  }

  private ramAt(m: Match, id: number): { x: number; y: number } | null {
    const p = ramSpots(m, Math.floor(id / 3))[id % 3];
    return p && worksNear(m, this.empire, p.x, p.y, 0.1).some((w) => w.kind === 'ram' && w.id === id) ? p : null;
  }

  /** Força em volta de um ponto: herói vale 2, soldado 1, animal 1,7 e gigante 6. */
  private strength(m: Match, x: number, y: number, r: number, mine: boolean): number {
    let total = 0;
    for (const u of m.units) {
      if (!u.alive || u.owner === NEUTRAL || allied(m, u.owner, this.empire) !== mine) continue;
      if ((u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) > r * r) continue;
      total += (u.kind === 'hero' ? 2 : u.kind === 'beast' ? (u.giant ? 6 : 1.7) : 1) * (0.4 + 0.6 * (u.hp / u.maxHp));
    }
    return total;
  }

  /** 0 longe de todos, 1 colado em posto inimigo. */
  private risk(m: Match, s: Site): number {
    let d = Infinity;
    for (const o of m.sites) {
      if (o.owner === NEUTRAL || allied(m, o.owner, this.empire)) continue;
      d = Math.min(d, (o.x - s.x) * (o.x - s.x) + (o.y - s.y) * (o.y - s.y));
    }
    return clamp01(1.6 - Math.sqrt(d) / 9);
  }

  private enemyLand(m: Match, x: number, y: number): boolean {
    const o = m.owner[Math.floor(y) * m.map.w + Math.floor(x)];
    return o !== NEUTRAL && !allied(m, o, this.empire);
  }

  private nearestPad(m: Match, hero: Unit, kind: 'recruit'): { id: number; x: number; y: number } | null {
    let best: { id: number; x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const s of m.sites) {
      if (s.owner !== this.empire) continue;
      const pad = sitePad(m, s, this.empire);
      if (!pad || pad.kind !== kind) continue;
      const d = (pad.x - hero.x) * (pad.x - hero.x) + (pad.y - hero.y) * (pad.y - hero.y);
      if (d < bestD) {
        bestD = d;
        best = { id: s.id, x: pad.x, y: pad.y };
      }
    }
    return best;
  }

  /** Onde pôr o pé para cumprir o objetivo, e a que distância parar. */
  private aim(m: Match, hero: Unit): { x: number; y: number; stop: number } | null {
    const g = this.goal;
    switch (g.kind) {
      case 'gather':
        return { x: m.nodes[g.id].x, y: m.nodes[g.id].y, stop: 0.9 };
      case 'build':
        return { x: m.sites[g.id].x, y: m.sites[g.id].y, stop: 0.35 };
      case 'corner':
        return { x: m.sites[g.id].x, y: m.sites[g.id].y, stop: 0.35 };
      case 'base': {
        const p = this.basePad(m, g.id);
        return p ? { x: p.x, y: p.y, stop: 0.3 } : null;
      }
      case 'road': {
        const p = m.sites[g.id].side!;
        return { x: p.x, y: p.y, stop: 0.3 };
      }
      case 'bridge': {
        const p = m.map.bridges[g.id >> 1].pads[g.id & 1];
        return { x: p.x, y: p.y, stop: 0.3 };
      }
      case 'ram': {
        const p = this.ramAt(m, g.id);
        return p ? { x: p.x, y: p.y, stop: 0.3 } : null;
      }
      case 'shop': {
        const p = this.shopPad(m, g.id);
        return p ? { x: p.x, y: p.y, stop: 0.3 } : null;
      }
      case 'orb': {
        const o = m.orbs.find((k) => k.id === g.id);
        return o ? { x: o.x, y: o.y, stop: 0.3 } : null;
      }
      case 'hoard':
        return m.hoard ? { x: m.hoard.x, y: m.hoard.y, stop: 0.6 } : null;
      case 'mate':
        return this.mateSpot(m);
      case 'ship':
        return m.ship ? { x: m.ship.x, y: m.ship.y, stop: 0.6 } : null;
      case 'tatu':
        return m.tatu ? { x: m.tatu.x, y: m.tatu.y, stop: 0.2 } : null;
      case 'boss': {
        const u = bossUnit(m);
        return u ? { x: u.x, y: u.y, stop: 1.7 } : null;
      }
      case 'flee':
        return { x: (g.id % m.map.w) + 0.5, y: Math.floor(g.id / m.map.w) + 0.5, stop: 0.4 };
      case 'feast':
      case 'evolve': {
        const s = m.sites[m.empires[this.empire].throneSite];
        return { x: s.x + (g.kind === 'feast' ? -1 : 1) * m.cfg.wall.padSide, y: s.y - m.cfg.wall.padUp, stop: 0.3 };
      }
      case 'elite': {
        const s = m.sites[m.empires[this.empire].throneSite];
        return { x: s.x + m.cfg.works.elite.x, y: s.y + m.cfg.works.elite.y, stop: 0.3 };
      }
      case 'tower':
      case 'recruit': {
        const p = padOf(m, m.sites[g.id]);
        return { x: p.x, y: p.y, stop: 0.35 };
      }
      case 'attack': {
        // Espera o bando chegar antes de encostar no muro.
        const s = m.sites[g.id];
        const near = this.strength(m, hero.x, hero.y, 5, true);
        const all = 2 + m.empires[this.empire].soldiers;
        const d2 = (s.x - hero.x) * (s.x - hero.x) + (s.y - hero.y) * (s.y - hero.y);
        // Bando de guarda na base só sai quando o herói sai: esperar por ele ali seria esperar para sempre.
        if (hero.raft === 0 && near < all * 0.55 && d2 < 64 && d2 > 36 && !onGuard(m, m.empires[this.empire])) {
          // Só um pouco: bando preso do outro lado do rio não pode prender o herói junto.
          if (this.waitAt === 0) this.waitAt = m.tick;
          if (m.tick - this.waitAt < REACT.gatherBandSec * TICK_RATE) return { x: hero.x, y: hero.y, stop: 1 };
        }
        return { x: s.x, y: s.y, stop: 1.75 };
      }
      case 'defend':
        return { x: m.sites[g.id].x, y: m.sites[g.id].y + 1.6, stop: 1.2 };
      case 'home': {
        // Machucado e sem ninguém no encalço: a cama cura mais rápido, como para qualquer pessoa.
        if (m.tick - hero.lastHurt > m.cfg.calmBeforeHealSec * TICK_RATE) return { ...bedOf(m, this.empire), stop: 0.5 };
        const p = padOf(m, m.sites[g.id]);
        return { x: p.x, y: p.y + 1.4, stop: 0.5 };
      }
      case 'wolf': {
        const w = m.byId.get(g.id);
        if (!w) return null;
        if (w.mood !== 'weak') return { x: w.x, y: w.y, stop: 0.8 };
        if (w.captor !== this.empire && !isBoss(w)) return null;
        let tame = this.wantsTame.get(w.id);
        if (tame === undefined) {
          const e = m.empires[this.empire];
          tame = e.food >= tameCost(m, this.empire, w) && (isBoss(w) || this.rng.chance(this.profile.tameChance));
          this.wantsTame.set(w.id, tame);
        }
        return tame ? { x: w.tameX, y: w.tameY, stop: 0.3 } : { x: w.huntX, y: w.huntY, stop: 0.3 };
      }
      default:
        return null;
    }
  }

  /** Viagem longa com um portal no caminho: entra nele. */
  private shortcut(m: Match, hero: Unit, to: { x: number; y: number; stop: number }): { x: number; y: number; stop: number } {
    const p = m.portals;
    if (!p || hero.raft || aloft(hero) || m.empires[this.empire].gate < 0) return to;
    const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
    const all = far(hero, to);
    if (all < 14) return to;
    let best = to;
    let bestD = all * SHORTCUT;
    for (let k = 0; k < 2; k++) {
      const d = far(hero, p.ends[k]) + far(p.ends[1 - k], to);
      if (d < bestD && m.paths.landAt(p.ends[k].x, p.ends[k].y) === m.paths.landAt(hero.x, hero.y)) {
        bestD = d;
        best = { x: p.ends[k].x, y: p.ends[k].y, stop: 0.3 };
      }
    }
    return best;
  }

  private steer(m: Match, hero: Unit): Command {
    const goal = this.aim(m, hero);
    if (!goal) return { dx: 0, dy: 0 };
    const to = this.shortcut(m, hero, goal);
    const gap2 = (to.x - hero.x) * (to.x - hero.x) + (to.y - hero.y) * (to.y - hero.y);
    // Na jangada não se coleta nem se constrói: só para depois de pisar em terra.
    if (gap2 <= to.stop * to.stop && hero.raft === 0) return { dx: 0, dy: 0 };
    if (aloft(hero)) {
      const d = Math.sqrt(gap2);
      return { dx: (to.x - hero.x) / d, dy: (to.y - hero.y) / d };
    }

    let x = to.x;
    let y = to.y;
    const cell = Math.floor(to.y) * m.map.w + Math.floor(to.x);
    if (this.pathTo !== cell || m.tick >= this.repathAt) {
      this.pathTo = cell;
      this.repathAt = m.tick + 24 + this.rng.int(12);
      // Com o bando na briga vai pela passagem; sozinho, a jangada pode ser mais curta.
      const abroad = m.paths.landAt(to.x, to.y) !== m.paths.landAt(hero.x, hero.y);
      const raft = hero.raft > 0 || abroad || (this.goal.kind !== 'attack' && this.goal.kind !== 'defend' && m.tick - hero.lastHurt > 3 * TICK_RATE);
      this.path = m.paths.clear(hero.x, hero.y, to.x, to.y) ? null : m.paths.find(hero.x, hero.y, to.x, to.y, raft);
      this.pathAt = 0;
    }
    if (this.path) {
      while (this.pathAt < this.path.length) {
        const c = this.path[this.pathAt];
        const px = (c % m.map.w) + 0.5;
        const py = Math.floor(c / m.map.w) + 0.5;
        if ((px - hero.x) * (px - hero.x) + (py - hero.y) * (py - hero.y) > 0.36) {
          x = px;
          y = py;
          break;
        }
        this.pathAt++;
      }
    }
    let dx = x - hero.x;
    let dy = y - hero.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1e-6) return { dx: 0, dy: 0 };
    dx /= d;
    dy /= d;

    // Preso numa quina ou atrás de uma árvore: contorna por um instante.
    if (m.tick % 15 === 0) {
      const moved = (hero.x - this.lastX) * (hero.x - this.lastX) + (hero.y - this.lastY) * (hero.y - this.lastY);
      this.stuck = moved < 0.25 ? this.stuck + 1 : 0;
      this.lastX = hero.x;
      this.lastY = hero.y;
      if (this.stuck >= 2) {
        this.stuck = 0;
        this.dodge = this.rng.chance(0.5) ? 1 : -1;
        this.dodgeUntil = m.tick + 14;
      }
    }
    if (m.tick < this.dodgeUntil) return { dx: dx * 0.3 - dy * this.dodge, dy: dy * 0.3 + dx * this.dodge };
    const slow = Math.min(1, Math.max(0.35, Math.sqrt(gap2)));
    return { dx: dx * slow, dy: dy * slow };
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
