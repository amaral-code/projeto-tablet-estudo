import { allied } from '../sim/team';
import type { TextId } from '../i18n';
import { petName, powerName } from '../i18n/names';
import { TICK_RATE } from '../config/balance';
import { powerOf } from '../config/powers';
import { SPECIES } from '../config/species';
import type { IconId } from '../render/art/icons';
import { bossIcon } from '../render/art/itemIcons';
import { basePads, leftOf } from '../sim/base';
import { asleep, bedOf } from '../sim/bed';
import { bossUnit } from '../sim/boss';
import { refuge, timeLeft } from '../sim/disasters';
import { aloft, flies } from '../sim/fly';
import { rideable } from '../sim/move';
import { canArm } from '../sim/orbs';
import { soldierCost } from '../sim/mods';
import { postCost, soldierCap, tameCost } from '../sim/pads';
import { NEUTRAL, type Match, type ResourceKind, type Tool } from '../sim/types';
import { heroOf, padOf } from '../sim/units';

/** Rivais tão perto de casa, e em tal número, são ataque. */
const RAID = { near: 9.5, many: 3 };
/** Com menos que esta parte da tropa, a dica é recrutar, e não atacar. */
const READY = 0.6;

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
  const text: TextId = d.kind === 'tsunami' ? (left > 0 ? 'fleeTsunami' : 'fleeAfloat') : d.kind === 'meteoros' ? 'fleeMeteoros' : d.kind === 'tornado' ? 'fleeTornado' : d.kind === 'manada' ? 'fleeManada' : 'fleeNevasca';
  const to = refuge(m, hero.x, hero.y);
  return {
    text,
    icon: `d-${d.kind}`,
    at: to < 0 ? null : { x: (to % m.map.w) + 0.5, y: Math.floor(to / m.map.w) + 0.5 },
    danger: true,
    count: left > 0 ? Math.ceil(left) : undefined,
  };
}

/** A partir de quantos passos o tesouro guardado se explica. */
const HOARD_NEAR = 9;

/** Segundos que o aviso de perigo segura na tela depois que a pessoa sai da região. */
const DANGER_HOLD = 2;

/** Na beira do desastre, um passo para cada lado trocava a dica sem parar. O aviso de perigo sai só quando a saída dura. */
export function steady(shown: Hint | null, next: Hint | null, safeSec: number): Hint | null {
  // Já a salvo, a trilha some na hora: ela levaria a pessoa para fora do lugar seguro.
  return shown?.danger && !next?.danger && safeSec < DANGER_HOLD ? { ...shown, at: null } : next;
}

/**
 * O próximo passo que ensina o jogo: uma dica curta e uma seta, uma coisa por vez.
 * Olha o que a pessoa já fez, então quem descobre sozinho nunca vê a dica.
 * `was`: a dica que está na tela. O que já foi mostrado aguenta um pouco mais longe, para ela não ficar indo e voltando na beira.
 */
export function nextHint(m: Match, empire: number, moved: boolean, touch: boolean | 'keys', manual: boolean, known: readonly string[] = [], was?: string): Hint | null {
  const e = m.empires[empire];
  const hero = heroOf(m, empire);
  if (!e.alive || !hero.alive) return null;
  const flee = fromStorm(m, hero);
  if (flee) return flee;
  const here = m.paths.landAt(hero.x, hero.y);
  const near = <T extends { x: number; y: number }>(list: T[]): T | null => {
    let best: T | null = null;
    let bestD = Infinity;
    for (const p of list) {
      let d = (p.x - hero.x) * (p.x - hero.x) + (p.y - hero.y) * (p.y - hero.y);
      if (d >= bestD) continue;
      // Atrás de muralha ou montanha parece perto e não é: um pouco mais longe em linha livre ganha.
      if (!m.paths.clear(hero.x, hero.y, p.x, p.y)) d = d * 2.5 + 16;
      // Do outro lado da água só quando não sobrou nada deste lado: quem está aprendendo não deve ir parar numa jangada.
      if (m.paths.landAt(p.x, p.y) !== here) d += 2000;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };
  const node = (kind: ResourceKind) => near(m.nodes.filter((n) => n.kind === kind && n.left > 0));

  if (!moved) return { text: touch === 'keys' ? 'hintMoveKeys' : touch ? 'hintMoveTouch' : 'hintMoveMouse', icon: 'hammer', at: null };

  // Chefe secreto por perto: primeiro bater com todo mundo, depois levar comida a quem se rendeu.
  const boss = bossUnit(m);
  if (boss && m.boss && (boss.x - hero.x) ** 2 + (boss.y - hero.y) ** 2 < BOSS_NEAR * BOSS_NEAR) {
    // Já bateu nele: entendeu. A dica sai da frente para dar para ver a luta.
    if (boss.mood !== 'weak') return m.boss.hurt[empire] > 0 ? null : { text: 'hintBoss', icon: bossIcon(m.boss.kind), at: null };
    const cost = tameCost(m, empire, boss);
    const left = cost - Math.floor(m.boss.tame[empire] * cost + 1e-6);
    return e.food >= left ? { text: 'hintBossTame', icon: 'heart', at: { x: boss.tameX, y: boss.tameY } } : { text: 'hintBossFood', icon: 'food', at: near(m.nodes.filter((n) => n.kind === 'food' && n.left > 0)), have: e.food, need: left };
  }

  // Tesouro guardado à vista: primeiro a guarda, depois o baú.
  const k = m.hoard;
  if (k && (k.x - hero.x) ** 2 + (k.y - hero.y) ** 2 < HOARD_NEAR * HOARD_NEAR && !known.includes('hintHoardOpen')) {
    if (k.free) return { text: 'hintHoardOpen', icon: 'hoard', at: k };
    if (!known.includes('hintHoard')) return { text: 'hintHoard', icon: 'hoard', at: null };
  }

  // Maravilhas do mapa: só depois dos primeiros postos, para a primeira partida não se perder nelas.
  if (e.stats.postsBuilt > 4) {
    // Montado num dragão no chão: correr faz voar. Uma vez na vida.
    const beast = hero.mount >= 0 && !aloft(hero) && !known.includes('voo') ? m.byId.get(hero.mount) : undefined;
    if (beast && flies(beast)) return { text: 'hintFly', icon: 'fly', at: null };
    const { ship, tatu } = m;
    if (ship && ship.owner === NEUTRAL && m.tick < ship.restUntil && (ship.x - hero.x) ** 2 + (ship.y - hero.y) ** 2 < 100) return { text: 'hintShip', icon: 'ship', at: ship };
    if (tatu && !known.includes('tatu') && (tatu.x - hero.x) ** 2 + (tatu.y - hero.y) ** 2 < 64) return { text: 'hintTatu', icon: 'tatu', at: tatu };
  }

  const home = m.sites[e.throneSite];
  let foes = 0;
  for (const u of m.units) if (u.alive && u.owner !== NEUTRAL && !allied(m, u.owner, empire) && Math.abs(u.x - home.x) < RAID.near && Math.abs(u.y - home.y) < RAID.near) foes++;
  if (foes >= RAID.many && e.stats.postsBuilt > 0) return { text: 'hintDefend', icon: 'house', at: (hero.x - home.x) ** 2 + (hero.y - home.y) ** 2 < 25 ? null : home, danger: true };

  // A escolha do lobo vem na frente de tudo: ela tem hora para acabar.
  const weak = m.units.find((u) => u.alive && u.owner === NEUTRAL && u.mood === 'weak' && u.captor === empire);
  if (weak && !known.includes('hintChoose')) return { text: 'hintChoose', icon: 'wolf', at: null };

  const s = e.stats;
  // Machucado, sem briga e perto de casa: a cama se apresenta uma vez.
  if (hero.hp < hero.maxHp * 0.5 && m.tick - hero.lastHurt > m.cfg.calmBeforeHealSec * TICK_RATE && !asleep(m, hero) && !known.includes('hintBed')) {
    const b = bedOf(m, empire);
    if ((b.x - hero.x) ** 2 + (b.y - hero.y) ** 2 < 256) return { text: 'hintBed', icon: 'bed', at: b };
  }
  // De jangada ou montado, o botão ensinado não responderia.
  const free = !hero.raft && hero.mount < 0;
  // Cura com a vida cheia não mostra nada: ela se apresenta quando faz falta.
  const useful = powerOf(e.power).kind !== 'heal' || hero.hp < hero.maxHp * 0.7;
  if (free && useful && s.powers === 0 && s.postsBuilt > 0 && m.tick >= e.powerAt && !known.includes('hintPower')) return { text: 'hintPower', icon: `p-${powerOf(e.power).icon}`, at: null, values: { power: powerName(e.power) }, button: 'power' };
  if (free && s.dashes === 0 && s.postsBuilt > 1 && !known.includes('hintDash')) return { text: 'hintDash', icon: 'dash', at: null, button: 'dash' };
  const steed = s.rides === 0 && e.pets > 0 && hero.mount < 0 && !known.includes('hintRide') ? near(m.units.filter((u) => u.alive && u.owner === empire && rideable(u))) : null;
  if (steed) return { text: 'hintRide', icon: 'saddle', at: steed, values: { name: petName(steed.id) }, button: 'dash' };
  // Pontos do mapa se ensinam quando há um por perto, depois que a pessoa já cresceu um pouco: no primeiro minuto só confundiam.
  if (s.postsBuilt > 2) {
    const close = (kind: 'power' | 'weapon', reach: number) => {
      const o = near(m.orbs.filter((k) => k.kind === kind));
      return o && (o.x - hero.x) ** 2 + (o.y - hero.y) ** 2 < reach * reach ? o : null;
    };
    const arm = canArm(m, e) && !known.includes('hintWeapon') ? close('weapon', was === 'hintWeapon' ? 17 : 12) : null;
    if (arm) return { text: 'hintWeapon', icon: 'weapon', at: arm };
    const gem = e.powers.length === 1 && !known.includes('hintOrb') ? close('power', was === 'hintOrb' ? 19 : 14) : null;
    if (gem) return { text: 'hintOrb', icon: 'orb', at: gem };
  }
  // Posto pela metade: conta só o que falta e aponta para ele. Sem isto, a dica pulava entre "madeira" e "construa" a cada tronco gasto.
  const begun = m.sites.find((x) => x.owner === NEUTRAL && x.kind === 'post' && x.payer === empire && x.progress > 0);
  const cost = begun ? leftOf(postCost(m, empire, begun), begun.progress) : postCost(m, empire);
  const wood = (text: TextId): Hint => ({ text: !manual || hero.tool === 'axe' ? text : 'hintAxe', icon: !manual || hero.tool === 'axe' ? 'wood' : 'axe', have: Math.min(e.wood, cost), need: cost, at: node('wood'), tool: 'axe' });
  const site = (text: TextId): Hint => ({ text, icon: 'hammer', at: begun ?? near(m.sites.filter((x) => x.owner === NEUTRAL && x.kind === 'post')) });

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
  if (e.wall === 0 && !known.includes('hintDoor')) {
    const door = pads.filter((p) => p.kind === 'door');
    const c = Math.ceil(Math.min(...door.map((p) => p.cost * (1 - p.progress))));
    if (e.coin >= c) return { text: 'hintDoor', icon: 'door', at: near(door) };
    if (e.coin >= c * 0.6) return { text: 'hintCoin', icon: 'coin', have: e.coin, need: c, at: null };
  }
  const house = pads.find((p) => p.kind === 'house');
  if (e.house === 1 && house && (e.wall > 0 || known.includes('hintDoor')) && e.coin >= house.cost && !known.includes('hintHouse')) return { text: 'hintHouse', icon: 'house', at: house };
  if (s.tamed + s.hunted === 0) {
    // Um animal comum: o gigante fica para quando já houver bando.
    // Um que a comida já paga ganha do mais perto: com dois bichos de preços diferentes, a dica ficava trocando.
    const wild = m.units.filter((u) => u.alive && u.owner === NEUTRAL && !u.giant && !SPECIES[u.species].fera);
    const w = near(wild.filter((u) => e.food >= tameCost(m, empire, u))) ?? near(wild);
    const c = tameCost(m, empire, w ?? undefined);
    if (e.food < c) return { text: 'hintTameFood', icon: 'food', have: e.food, need: c, at: node('food') };
    if (w) return { text: 'hintWolf', icon: 'sword', at: w, tool: hero.tool === 'axe' ? 'sword' : undefined };
  }
  const open = m.sites.some((x) => x.owner === NEUTRAL && x.kind === 'post');
  if (s.postsBuilt < 6 && open) return e.wood < cost ? wood('hintGrow') : site('hintGrow');
  // Quem perdeu a tropa refaz a tropa antes de atacar.
  if (e.soldiers < soldierCap(m, empire) * READY) {
    if (e.food < soldierCost(m, empire)) return { text: 'hintFood', icon: 'food', have: e.food, need: soldierCost(m, empire), at: node('food') };
    return { text: 'hintRecruit', icon: 'soldier', at: padOf(m, home) };
  }
  if (s.thronesTaken === 0 && e.soldiers + e.pets >= 5) {
    return { text: 'hintAttack', icon: 'house', at: near(m.sites.filter((x) => x.throne && !allied(m, x.owner, empire))) };
  }
  return null;
}
