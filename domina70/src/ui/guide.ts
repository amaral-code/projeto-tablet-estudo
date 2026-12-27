import type { TextId } from '../i18n';
import { petName, powerName } from '../i18n/names';
import { TICK_RATE } from '../config/balance';
import { powerOf } from '../config/powers';
import type { IconId } from '../render/art/icons';
import { basePads } from '../sim/base';
import { asleep, bedOf } from '../sim/bed';
import { bossUnit } from '../sim/boss';
import { refuge, timeLeft } from '../sim/disasters';
import { rideable } from '../sim/move';
import { canArm } from '../sim/orbs';
import { soldierCost } from '../sim/mods';
import { postCost, tameCost } from '../sim/pads';
import { NEUTRAL, type Match, type ResourceKind, type Tool } from '../sim/types';
import { heroOf, padOf } from '../sim/units';

/** Até que distância o chefe vira a dica da vez, em passos. */
const BOSS_NEAR = 18;

export interface Hint {
  text: TextId;
  icon: IconId;
  /** Quanto já tem e quanto falta, quando é coleta. */
  have?: number;
  need?: number;
  at: { x: number; y: number } | null;
  values?: Record<string, string>;
  /** Ferramenta que este passo pede. */
  tool?: Tool;
  /** Perigo de verdade: a dica fica vermelha e a seta aponta o lugar seguro. `count`: segundos até chegar. */
  danger?: boolean;
  count?: number;
  /** Botão que este passo ensina. */
  button?: 'dash' | 'power';
}

/** Dentro da região do desastre nada mais importa: para onde correr e em quanto tempo. */
function fromStorm(m: Match, hero: { x: number; y: number; hp: number; maxHp: number }): Hint | null {
  const d = m.disaster;
  if (!d) return null;
  const left = timeLeft(m, hero.x, hero.y);
  if (left === Infinity) return null;
  // O frio só vira pressa quando já machucou.
  if (d.kind === 'nevasca' && (m.tick < d.from || hero.hp > hero.maxHp * 0.7)) return null;
  const text: TextId = d.kind === 'tsunami' ? (left > 0 ? 'fleeTsunami' : 'fleeAfloat') : d.kind === 'meteoros' ? 'fleeMeteoros' : d.kind === 'tornado' ? 'fleeTornado' : 'fleeNevasca';
  const to = refuge(m, hero.x, hero.y);
  return {
    text,
    icon: `d-${d.kind}`,
    at: to < 0 ? null : { x: (to % m.map.w) + 0.5, y: Math.floor(to / m.map.w) + 0.5 },
    danger: true,
    count: left > 0 ? Math.ceil(left) : undefined,
  };
}

/**
 * O próximo passo que ensina o jogo: uma dica curta e uma seta, uma coisa por vez.
 * Olha o que a pessoa já fez, então quem descobre sozinho nunca vê a dica.
 */
export function nextHint(m: Match, empire: number, moved: boolean, touch: boolean, manual: boolean, known: readonly string[] = []): Hint | null {
  const e = m.empires[empire];
  const hero = heroOf(m, empire);
  if (!e.alive || !hero.alive) return null;
  const flee = fromStorm(m, hero);
  if (flee) return flee;
  const near = <T extends { x: number; y: number }>(list: T[]): T | null => {
    let best: T | null = null;
    let bestD = Infinity;
    for (const p of list) {
      const d = (p.x - hero.x) * (p.x - hero.x) + (p.y - hero.y) * (p.y - hero.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };
  const node = (kind: ResourceKind) => near(m.nodes.filter((n) => n.kind === kind && n.left > 0));

  if (!moved) return { text: touch ? 'hintMoveTouch' : 'hintMoveMouse', icon: 'hammer', at: null };

  // Chefe secreto por perto: primeiro bater com todo mundo, depois levar comida a quem se rendeu.
  const boss = bossUnit(m);
  if (boss && m.boss && (boss.x - hero.x) ** 2 + (boss.y - hero.y) ** 2 < BOSS_NEAR * BOSS_NEAR) {
    // Já bateu nele: entendeu. A dica sai da frente para dar para ver a luta.
    if (boss.mood !== 'weak') return m.boss.hurt[empire] > 0 ? null : { text: 'hintBoss', icon: 'boss', at: null };
    const cost = tameCost(m, empire, boss);
    const left = cost - Math.floor(m.boss.tame[empire] * cost + 1e-6);
    return e.food >= left ? { text: 'hintBossTame', icon: 'heart', at: { x: boss.tameX, y: boss.tameY } } : { text: 'hintBossFood', icon: 'food', at: near(m.nodes.filter((n) => n.kind === 'food' && n.left > 0)), have: e.food, need: left };
  }

  // A escolha do lobo vem na frente de tudo: ela tem hora para acabar.
  const weak = m.units.find((u) => u.alive && u.owner === NEUTRAL && u.mood === 'weak' && u.captor === empire);
  if (weak) return { text: 'hintChoose', icon: 'wolf', at: null };

  const s = e.stats;
  // Machucado, sem briga e perto de casa: a cama se apresenta uma vez.
  if (hero.hp < hero.maxHp * 0.5 && m.tick - hero.lastHurt > m.cfg.calmBeforeHealSec * TICK_RATE && !asleep(m, hero) && !known.includes('hintBed')) {
    const b = bedOf(m, empire);
    if ((b.x - hero.x) ** 2 + (b.y - hero.y) ** 2 < 256) return { text: 'hintBed', icon: 'bed', at: b };
  }
  if (s.powers === 0 && s.postsBuilt > 0 && m.tick >= e.powerAt && !known.includes('hintPower')) return { text: 'hintPower', icon: `p-${powerOf(e.power).icon}`, at: null, values: { power: powerName(e.power) }, button: 'power' };
  if (s.dashes === 0 && s.postsBuilt > 1 && !known.includes('hintDash')) return { text: 'hintDash', icon: 'dash', at: null, button: 'dash' };
  const steed = s.rides === 0 && e.pets > 0 && hero.mount < 0 && !known.includes('hintRide') ? near(m.units.filter((u) => u.alive && u.owner === empire && rideable(u))) : null;
  if (steed) return { text: 'hintRide', icon: 'saddle', at: steed, values: { name: petName(steed.id) }, button: 'dash' };
  // Pontos do mapa se ensinam quando há um por perto.
  if (s.postsBuilt > 0) {
    const close = (kind: 'power' | 'weapon', reach: number) => {
      const o = near(m.orbs.filter((k) => k.kind === kind));
      return o && (o.x - hero.x) ** 2 + (o.y - hero.y) ** 2 < reach * reach ? o : null;
    };
    const arm = canArm(m, e) && !known.includes('hintWeapon') ? close('weapon', 12) : null;
    if (arm) return { text: 'hintWeapon', icon: 'weapon', at: arm };
    const gem = e.powers.length === 1 && !known.includes('hintOrb') ? close('power', 14) : null;
    if (gem) return { text: 'hintOrb', icon: 'orb', at: gem };
  }
  const cost = postCost(m, empire);
  const wood = (text: TextId): Hint => ({ text: !manual || hero.tool === 'axe' ? text : 'hintAxe', icon: !manual || hero.tool === 'axe' ? 'wood' : 'axe', have: Math.min(e.wood, cost), need: cost, at: node('wood'), tool: 'axe' });
  const site = (text: TextId): Hint => ({ text, icon: 'hammer', at: near(m.sites.filter((x) => x.owner === NEUTRAL && x.kind === 'post')) });

  if (s.postsBuilt === 0) return e.wood < cost ? wood('hintWood') : site('hintPost');
  if (s.recruited === 0) {
    const full = soldierCost(m, empire);
    const c = full - Math.floor(e.recruit * full + 1e-6);
    if (e.food < c) return { text: 'hintFood', icon: 'food', have: e.food, need: c, at: node('food') };
    return { text: 'hintRecruit', icon: 'soldier', at: padOf(m, m.sites[e.throneSite]) };
  }
  if (s.postsBuilt < 3) return e.wood < cost ? wood('hintGrow') : site('hintGrow');
  // A base: primeiro a porta da muralha, depois a casa.
  const pads = basePads(m, empire);
  if (e.wall === 0) {
    const door = pads.filter((p) => p.kind === 'door');
    const c = Math.ceil(Math.min(...door.map((p) => p.cost * (1 - p.progress))));
    if (e.coin >= c) return { text: 'hintDoor', icon: 'door', at: near(door) };
    if (e.coin >= c * 0.6) return { text: 'hintCoin', icon: 'coin', have: e.coin, need: c, at: null };
  }
  const house = pads.find((p) => p.kind === 'house');
  if (e.house === 1 && house && e.wall > 0 && e.coin >= house.cost) return { text: 'hintHouse', icon: 'house', at: house };
  if (s.tamed + s.hunted === 0) {
    // Um animal comum: o gigante fica para quando já houver bando.
    const w = near(m.units.filter((u) => u.alive && u.owner === NEUTRAL && !u.giant));
    const c = tameCost(m, empire, w ?? undefined);
    if (e.food < c) return { text: 'hintTameFood', icon: 'food', have: e.food, need: c, at: node('food') };
    if (w) return { text: 'hintWolf', icon: 'sword', at: w, tool: hero.tool === 'axe' ? 'sword' : undefined };
  }
  const free = m.sites.some((x) => x.owner === NEUTRAL && x.kind === 'post');
  if (s.postsBuilt < 6 && free) return e.wood < cost ? wood('hintGrow') : site('hintGrow');
  if (s.thronesTaken === 0 && e.soldiers + e.pets >= 5) {
    return { text: 'hintAttack', icon: 'house', at: near(m.sites.filter((x) => x.throne && x.owner !== empire)) };
  }
  return null;
}
