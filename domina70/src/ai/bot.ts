import { TICK_RATE } from '../config/balance';
import { HEROES } from '../config/heroes';
import { DIFFICULTY, type BotProfile, type Difficulty } from '../config/bots';
import { basePads, type BasePad } from '../sim/base';
import { attackable, siege } from '../sim/combat';
import { postCost, sitePad, soldierCap, spoils, tameCost } from '../sim/pads';
import { Rng } from '../sim/rng';
import { share } from '../sim/territory';
import { heroOf, padOf } from '../sim/units';
import { NEUTRAL, RESOURCES, type Command, type Match, type ResourceKind, type Site, type Tool, type Unit } from '../sim/types';

type GoalKind = 'gather' | 'build' | 'tower' | 'recruit' | 'wolf' | 'attack' | 'defend' | 'home' | 'base' | 'corner' | 'idle';

interface Goal {
  kind: GoalKind;
  /** Recurso, terreno ou animal, conforme o tipo. */
  id: number;
  value: number;
}

const IDLE: Goal = { kind: 'idle', id: -1, value: 0 };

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

  constructor(
    readonly empire: number,
    private readonly profile: BotProfile,
    private readonly difficulty: Difficulty,
    seed: number,
  ) {
    this.rng = new Rng(seed * 31 + empire * 977 + 5);
    this.thinkAt = this.rng.int(20);
    this.door = this.rng.int(3);
  }

  command(m: Match): Command {
    const e = m.empires[this.empire];
    if (!e.alive) return { dx: 0, dy: 0 };
    const hero = heroOf(m, this.empire);
    if (!hero.alive) {
      this.goal = IDLE;
      this.path = null;
      return { dx: 0, dy: 0 };
    }
    if (m.tick >= this.thinkAt || !this.stillValid(m)) {
      const d = DIFFICULTY[this.difficulty];
      // Quando o objetivo acaba no meio, também leva o tempo de reação antes do próximo.
      if (m.tick >= this.thinkAt) {
        this.goal = this.choose(m, hero);
        this.thinkAt = m.tick + Math.round((d.decideSec + this.rng.range(-d.jitterSec, d.jitterSec)) * TICK_RATE);
      } else {
        this.thinkAt = Math.min(this.thinkAt, m.tick + Math.round(d.decideSec * 0.5 * TICK_RATE));
        this.goal = IDLE;
      }
    }
    const cmd = this.steer(m, hero);
    cmd.tool = this.pickTool(m, hero);
    if (m.tick >= e.powerAt && m.tick % 8 === 0 && this.powerHelps(m, hero)) cmd.power = true;
    return cmd;
  }

  /** O poder vale a pena agora? Cada herói tem o seu momento. */
  private powerHelps(m: Match, hero: Unit): boolean {
    const id = m.empires[this.empire].hero;
    const r = HEROES[id].radius;
    const near = (x: number, y: number, d: number) => (x - hero.x) * (x - hero.x) + (y - hero.y) * (y - hero.y) <= d * d;
    const foes = () => m.units.filter((u) => u.alive && u.owner !== NEUTRAL && u.owner !== this.empire && near(u.x, u.y, r * 0.9)).length;
    switch (id) {
      case 'novato':
        return hero.hp < hero.maxHp * 0.5;
      case 'lenhadora':
        return m.nodes.filter((n) => n.left > 2 && near(n.x, n.y, r)).length >= 3;
      case 'gladiador':
      case 'arqueira':
      case 'maga':
        return foes() >= 2;
      case 'domador': {
        const w = this.goal.kind === 'wolf' ? m.byId.get(this.goal.id) : undefined;
        return !!w && w.alive && w.mood !== 'weak' && near(w.x, w.y, r * 0.9);
      }
      case 'demolidor':
        return m.sites.some((s) => attackable(s, this.empire) && near(s.x, s.y, r)) || m.walls.some((w) => w.empire !== this.empire && near(w.x, w.y, r * 0.7));
      case 'ventania':
        return this.goal.kind === 'attack' || this.goal.kind === 'home' || this.goal.kind === 'defend';
    }
  }

  /** Machado para coletar e derrubar construção, espada de perto, arco enquanto o inimigo ainda está longe. */
  private pickTool(m: Match, hero: Unit): Tool {
    if (m.tick < this.toolAt) return this.tool;
    this.toolAt = m.tick + 12;
    let foe = Infinity;
    let site = false;
    for (const u of m.units) {
      if (!u.alive || u.owner === this.empire) continue;
      if (u.owner === NEUTRAL && (this.goal.kind !== 'wolf' || u.id !== this.goal.id || u.mood === 'weak')) continue;
      foe = Math.min(foe, (u.x - hero.x) * (u.x - hero.x) + (u.y - hero.y) * (u.y - hero.y));
    }
    for (const s of m.sites) {
      if (attackable(s, this.empire) && (s.x - hero.x) * (s.x - hero.x) + (s.y - hero.y) * (s.y - hero.y) < 9) site = true;
    }
    if (foe < 6) this.tool = 'sword';
    else if (foe < 34 && !(site && this.goal.kind === 'attack')) this.tool = 'bow';
    else this.tool = 'axe';
    return this.tool;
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
    if (g.kind === 'attack') return attackable(m.sites[g.id], this.empire);
    if (g.kind === 'base') return this.basePad(m, g.id) !== null;
    if (g.kind === 'corner') return m.sites[g.id].level === 0;
    if (g.kind === 'wolf') {
      const w = m.byId.get(g.id);
      return !!w && w.alive && w.owner === NEUTRAL;
    }
    return true;
  }

  private choose(m: Match, hero: Unit): Goal {
    const e = m.empires[this.empire];
    const p = this.profile;
    let best = IDLE;
    const consider = (kind: GoalKind, id: number, value: number) => {
      let v = value * this.rng.range(0.9, 1.1);
      // Insiste no que já começou, para não ficar indo e voltando.
      if (this.goal.kind === kind && this.goal.id === id) v += 1.4;
      if (v > best.value) best = { kind, id, value: v };
    };
    const far = (x: number, y: number) => Math.sqrt((x - hero.x) * (x - hero.x) + (y - hero.y) * (y - hero.y));

    const danger = this.strength(m, hero.x, hero.y, 6, false);
    const power = this.strength(m, hero.x, hero.y, 9, true);
    const wounded = hero.hp / hero.maxHp;
    if (wounded < 0.35 && danger > 0) consider('home', e.throneSite, 14);
    else if (wounded < 0.55 && m.tick - hero.lastHurt < 3 * TICK_RATE) consider('home', e.throneSite, 6.5);

    const cost = postCost(m, this.empire);
    let freeSite = false;
    let nearFree = Infinity;
    for (const s of m.sites) {
      if (s.owner !== NEUTRAL || s.kind === 'corner') continue;
      freeSite = true;
      const d = far(s.x, s.y);
      nearFree = Math.min(nearFree, d);
      // Terreno que acabou de limpar sai pela metade: corre para erguer antes que outro chegue.
      const mine = spoils(m, s, this.empire);
      if (e.wood >= postCost(m, this.empire, s)) consider('build', s.id, p.expand * (10 - d * 0.28 - this.risk(m, s) * (mine ? 0.5 : 2.5) + (mine ? 2 : 0)));
    }

    const cap = soldierCap(m, this.empire);
    const room = cap - e.soldiers;
    const per = m.cfg.soldier.costFood;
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
        consider('tower', s.id, p.upgrade * (5.2 + this.risk(m, s) * 1.6 - far(pad.x, pad.y) * 0.24));
      }
    }

    const home = m.sites[e.throneSite];
    for (let id = 0; id < 2; id++) {
      const pad = this.basePad(m, id);
      if (!pad || e.coin < pad.cost * (1 - pad.progress)) continue;
      consider('base', id, p.upgrade * ((id === 0 ? 7.4 : e.wall === 0 ? 7 : 5.6) - far(pad.x, pad.y) * 0.1));
    }
    if (e.wall > 0 && e.coin >= m.cfg.tower.costCoin) {
      for (const s of m.sites) {
        if (s.kind === 'corner' && s.base === home.id && s.level === 0) consider('corner', s.id, p.upgrade * (6 - far(s.x, s.y) * 0.1));
      }
    }

    // Do que está precisando? Quanto falta decide quanto vale a coleta.
    const tame = tameCost(m, this.empire);
    const need: Record<ResourceKind, number> = {
      wood: freeSite ? 5 + clamp01((cost - e.wood) / cost) * 3.5 : e.wood < cost ? 3 : 0.4,
      food: room > 0 ? 3.4 + clamp01((per * Math.min(room, 4) - e.food) / (per * 4)) * 2.6 : e.food < tame ? 2.4 : 0.4,
      stone: e.posts >= 2 ? 2.6 + clamp01((m.cfg.tower.costStone - e.stone) / m.cfg.tower.costStone) * 1.4 : 0.3,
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

    for (const u of m.units) {
      if (!u.alive || u.owner !== NEUTRAL) continue;
      const d = far(u.x, u.y);
      if (d > 16) continue;
      if (u.mood === 'weak') {
        if (u.captor === this.empire) consider('wolf', u.id, 11 - d * 0.3);
        continue;
      }
      if (wounded < 0.6) continue;
      // Gigante só com bando: sozinho o herói perde.
      if (u.giant && power < 7) continue;
      const useful = (e.food >= tameCost(m, this.empire, u) ? 5.6 : 3.4) + (u.giant ? 2.4 : 0);
      consider('wolf', u.id, p.tame * (useful - d * 0.24 - (this.enemyLand(m, u.x, u.y) ? 1.5 : 0)));
    }

    // Guerra: compara a força do bando com o que espera do outro lado.
    const late = m.tick / (m.cfg.match.durationSec * TICK_RATE);
    const ready = power * wounded;
    const sec = m.tick / TICK_RATE;
    const push = siege(m);
    // No começo ninguém arrisca o bando; na hora do cerco todo mundo ataca.
    const courage = p.courage * (1 + clamp01(1 - sec / p.patienceSec) * 1.8) * (push > 1 ? 0.9 : 1);
    const alive = m.empires.filter((o) => o.alive).length;
    for (const s of m.sites) {
      if (s.owner === NEUTRAL) continue;
      const d = far(s.x, s.y);
      if (s.owner === this.empire) {
        if (m.tick - s.lastHit < 4 * TICK_RATE) {
          const worth = s.throne ? 13 : 7.5;
          const threat = this.strength(m, s.x, s.y, 6, false);
          if (s.throne || ready > threat * 0.8) consider('defend', s.id, p.defend * (worth - d * 0.22));
        }
        continue;
      }
      const wall = s.throne ? 2 + s.hp / (160 * push) : s.level === 2 ? 3.8 * (0.5 + 0.5 * (s.hp / s.maxHp)) : 1.4;
      const guards = d < 14 ? this.strength(m, s.x, s.y, 7, false) : 1.5;
      const ratio = ready / (wall + guards);
      if (ratio < (m.empires[s.owner]?.bot === false ? courage * DIFFICULTY[this.difficulty].mercy : courage)) continue;
      const leader = share(m, s.owner) > 0.4 ? 1.2 : 0;
      const prize = s.throne ? (alive <= 3 ? 5 : 3.6) + Math.min(1.5, m.empires[s.owner].coin / 60) : s.level === 2 ? 0.6 : 1.4;
      consider(
        'attack',
        s.id,
        p.attack * (2.6 + prize + leader + Math.min(2.5, ratio - courage) + late * 1.5 + (freeSite && nearFree < 14 ? 0 : 2.6) - d * 0.17),
      );
    }
    return best;
  }

  /** Força em volta de um ponto: herói vale 2, soldado 1, animal 1,7 e gigante 6. */
  private strength(m: Match, x: number, y: number, r: number, mine: boolean): number {
    let total = 0;
    for (const u of m.units) {
      if (!u.alive || u.owner === NEUTRAL || (u.owner === this.empire) !== mine) continue;
      if ((u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) > r * r) continue;
      total += (u.kind === 'hero' ? 2 : u.kind === 'beast' ? (u.giant ? 6 : 1.7) : 1) * (0.4 + 0.6 * (u.hp / u.maxHp));
    }
    return total;
  }

  /** 0 longe de todos, 1 colado em posto inimigo. */
  private risk(m: Match, s: Site): number {
    let d = Infinity;
    for (const o of m.sites) {
      if (o.owner === NEUTRAL || o.owner === this.empire) continue;
      d = Math.min(d, (o.x - s.x) * (o.x - s.x) + (o.y - s.y) * (o.y - s.y));
    }
    return clamp01(1.6 - Math.sqrt(d) / 9);
  }

  private enemyLand(m: Match, x: number, y: number): boolean {
    const o = m.owner[Math.floor(y) * m.map.w + Math.floor(x)];
    return o !== NEUTRAL && o !== this.empire;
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
        if (near < all * 0.55 && d2 < 64 && d2 > 36) return { x: hero.x, y: hero.y, stop: 1 };
        return { x: s.x, y: s.y, stop: 1.75 };
      }
      case 'defend':
        return { x: m.sites[g.id].x, y: m.sites[g.id].y + 1.6, stop: 1.2 };
      case 'home': {
        const p = padOf(m, m.sites[g.id]);
        return { x: p.x, y: p.y + 1.4, stop: 0.5 };
      }
      case 'wolf': {
        const w = m.byId.get(g.id);
        if (!w) return null;
        if (w.mood !== 'weak') return { x: w.x, y: w.y, stop: 0.8 };
        if (w.captor !== this.empire) return null;
        let tame = this.wantsTame.get(w.id);
        if (tame === undefined) {
          const e = m.empires[this.empire];
          tame = e.food >= tameCost(m, this.empire, w) && this.rng.chance(this.profile.tameChance);
          this.wantsTame.set(w.id, tame);
        }
        return tame ? { x: w.tameX, y: w.tameY, stop: 0.3 } : { x: w.huntX, y: w.huntY, stop: 0.3 };
      }
      default:
        return null;
    }
  }

  private steer(m: Match, hero: Unit): Command {
    const to = this.aim(m, hero);
    if (!to) return { dx: 0, dy: 0 };
    const gap2 = (to.x - hero.x) * (to.x - hero.x) + (to.y - hero.y) * (to.y - hero.y);
    if (gap2 <= to.stop * to.stop) return { dx: 0, dy: 0 };

    let x = to.x;
    let y = to.y;
    const cell = Math.floor(to.y) * m.map.w + Math.floor(to.x);
    if (this.pathTo !== cell || m.tick >= this.repathAt) {
      this.pathTo = cell;
      this.repathAt = m.tick + 24 + this.rng.int(12);
      this.path = m.paths.clear(hero.x, hero.y, to.x, to.y) ? null : m.paths.find(hero.x, hero.y, to.x, to.y);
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
