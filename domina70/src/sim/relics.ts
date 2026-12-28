import { allied } from './team';
import { TICK_RATE } from '../config/balance';
import { COMBO_IDS, COMBOS, RELIC_IDS, RELIC_RULES, RELICS, type ComboId, type RelicId } from '../config/relics';
import { attackUnit } from './combat';
import type { SpatialGrid } from './grid';
import { NEUTRAL, type Command, type Empire, type Match, type Unit } from './types';
import { heroOf, ticks } from './units';

/** Oferta, escolha e efeito das relíquias. Dano de relíquia nunca ativa outra: as exceções são as combinações. */

export const has = (e: Empire, id: RelicId): boolean => e.relics.includes(id);
export const comboOn = (e: Empire, id: ComboId): boolean => COMBOS[id].of.every((r) => e.relics.includes(r));
/** A combinação que esta relíquia fecha para este império, se fechar. */
export function comboWith(e: Empire, id: RelicId): ComboId | null {
  return COMBO_IDS.find((c) => (COMBOS[c].of as RelicId[]).includes(id) && COMBOS[c].of.every((r) => r === id || e.relics.includes(r))) ?? null;
}

// ------------------------------------------------------------ oferta e escolha

export function canGrow(e: Empire): boolean {
  return e.relics.length + e.owed + (e.offer ? 1 : 0) < RELIC_RULES.max;
}

/** Mais uma escolha para este império, se ainda couber. */
export function grant(m: Match, empire: number): void {
  const e = m.empires[empire];
  if (e.alive && m.setup.choices !== false && canGrow(e)) e.owed++;
}

export function canSwap(e: Empire): boolean {
  return e.offer !== null && !e.swapped && e.coin >= RELIC_RULES.swapCoin;
}

export function stepRelics(m: Match, commands: readonly (Command | undefined)[]): void {
  if (m.wave) return;
  const first = m.tick === ticks(RELIC_RULES.firstSec);
  for (const e of m.empires) {
    if (!e.alive) continue;
    if (first) {
      const gift = m.setup.empires[e.id].gift;
      if (gift) for (const id of gift) take(m, e, id);
      else grant(m, e.id);
    }
    const cmd = commands[e.id];
    if (e.offer) {
      const card = cmd?.pick === undefined ? undefined : e.offer.cards[cmd.pick];
      if (card) take(m, e, card);
      else if (cmd?.swap && canSwap(e)) {
        e.coin -= RELIC_RULES.swapCoin;
        e.swapped = true;
        open(m, e, e.offer.cards);
      } else if (e.offer.until > 0 && m.tick >= e.offer.until) take(m, e, e.offer.cards[0]);
    }
    if (!e.offer && e.owed > 0) {
      e.owed--;
      open(m, e, []);
    }
  }
}

function open(m: Match, e: Empire, not: readonly RelicId[]): void {
  const cards = draw(m, e, not);
  if (cards.length === 0) return;
  e.offer = { cards, at: m.tick, until: m.setup.choiceSec ? m.tick + ticks(m.setup.choiceSec) : 0 };
  m.events.push({ type: 'offer', empire: e.id, cards: cards.slice() });
}

/** Três relíquias diferentes que o império ainda não tem. A que fecha uma combinação sai com mais frequência. */
function draw(m: Match, e: Empire, not: readonly RelicId[]): RelicId[] {
  const pool = RELIC_IDS.filter((id) => !has(e, id) && !not.includes(id));
  const out: RelicId[] = [];
  while (out.length < RELIC_RULES.cards && pool.length > 0) {
    const weight = (id: RelicId) => (comboWith(e, id) ? RELIC_RULES.pairWeight : 1);
    let at = m.rng.next() * pool.reduce((a, id) => a + weight(id), 0);
    let i = 0;
    while (i < pool.length - 1 && (at -= weight(pool[i])) >= 0) i++;
    out.push(...pool.splice(i, 1));
  }
  return out;
}

function take(m: Match, e: Empire, id: RelicId): void {
  if (has(e, id)) return;
  const combo = comboWith(e, id);
  e.relics.push(id);
  e.offer = null;
  m.events.push({ type: 'relic', empire: e.id, relic: id, combo });
}

// ------------------------------------------------------------ efeitos

/** Golpe da arma do herói que acertou alguém ou alguma coisa. O raio carregado espera haver em quem saltar. */
export function heroStruck(m: Match, u: Unit, x: number, y: number, struck: Unit | null): void {
  const e = m.empires[u.owner];
  if (!has(e, 'corrente')) return;
  const c = RELICS.corrente;
  if (++e.charge.hits < c.every) return;
  const near = foesNear(m, e.id, x, y, c.reach).filter((o) => o !== struck);
  if (near.length === 0) return;
  e.charge.hits = 0;
  const storm = comboOn(e, 'tempestade');
  const hit = near.slice(0, storm ? COMBOS.tempestade.jumps : c.jumps);
  m.events.push({ type: 'bolt', empire: e.id, x, y, to: hit.map((o) => ({ x: o.x, y: o.y })), storm });
  for (const o of hit) attackUnit(m, u, o, c.damage, { relic: 'corrente' });
}

/** Inimigos e animais com raiva em volta de um ponto, do mais perto para o mais longe. */
function foesNear(m: Match, empire: number, x: number, y: number, r: number): Unit[] {
  const out: { o: Unit; d: number }[] = [];
  for (const o of m.units) {
    if (!o.alive || allied(m, o.owner, empire) || o.rider >= 0 || (o.owner === NEUTRAL && o.mood !== 'angry')) continue;
    const d = (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y);
    if (d <= r * r) out.push({ o, d });
  }
  return out.sort((a, b) => a.d - b.d || a.o.id - b.o.id).map((k) => k.o);
}

/** Depois de todo golpe que não veio de relíquia: vampiro, matilha e espinhos. */
export function afterHit(m: Match, by: Unit, target: Unit, damage: number, near: boolean): void {
  drain(m, by, damage, target.x, target.y);
  if (near && target.owner !== NEUTRAL && by.alive && has(m.empires[target.owner], 'espinhos')) {
    attackUnit(m, target, by, damage * RELICS.espinhos.back, { relic: 'espinhos' });
  }
}

/** Dano em construção também alimenta quem bate, e a torre da Fortaleza viva devolve. */
export function afterSiteHit(m: Match, by: Unit, damage: number, site: { owner: number; level: number; throne: boolean; x: number; y: number }, near: boolean): void {
  drain(m, by, damage, site.x, site.y);
  if (!near || site.level !== 2 || site.throne || site.owner === NEUTRAL || !by.alive) return;
  const e = m.empires[site.owner];
  if (comboOn(e, 'fortaleza')) attackUnit(m, heroOf(m, e.id), by, damage * RELICS.espinhos.back, { relic: 'espinhos' });
}

function drain(m: Match, by: Unit, damage: number, x: number, y: number): void {
  if (by.owner === NEUTRAL || !by.alive || by.hp >= by.maxHp || by.kind === 'soldier') return;
  const e = m.empires[by.owner];
  if (!(by.kind === 'hero' ? has(e, 'vampiro') : comboOn(e, 'matilha'))) return;
  by.hp = Math.min(by.maxHp, by.hp + damage * RELICS.vampiro.part);
  m.events.push({ type: 'drain', empire: e.id, unit: by.id, x, y });
}

/** Fúria valendo agora: ferido o bastante. */
export const furious = (e: Empire, u: Unit): boolean => has(e, 'furia') && u.hp < u.maxHp * RELICS.furia.below;

/** O herói ia cair: com a relíquia pronta, levanta no lugar. */
export function secondChance(m: Match, u: Unit): boolean {
  if (u.kind !== 'hero') return false;
  const e = m.empires[u.owner];
  if (!has(e, 'chance') || m.tick < e.charge.chanceAt) return false;
  const c = RELICS.chance;
  e.charge.chanceAt = m.tick + ticks(c.everySec);
  u.hp = u.maxHp * c.hp;
  u.safeUntil = m.tick + ticks(c.safeSec);
  u.frozenUntil = -1;
  m.events.push({ type: 'chance', empire: e.id, x: u.x, y: u.y });
  return true;
}

/** Soldado que cai explode. Nos Fogos de artifício, a explosão que derruba alguém causa outra, uma vez. */
export function blast(m: Match, u: Unit, x = u.x, y = u.y, again = false): void {
  const e = m.empires[u.owner];
  if (!has(e, 'estouro')) return;
  const c = RELICS.estouro;
  const fireworks = comboOn(e, 'fogos');
  m.events.push({ type: 'blast', empire: e.id, x, y, radius: c.radius, fireworks });
  let next: Unit | null = null;
  for (const o of foesNear(m, e.id, x, y, c.radius)) {
    attackUnit(m, u, o, c.damage, { relic: 'estouro' });
    if (!o.alive) next ??= o;
  }
  if (fireworks && next && !again) blast(m, u, next.x, next.y, true);
}

/** Um recurso extra a cada tantos golpes de coleta. */
export function extraPick(e: Empire): number {
  if (!has(e, 'colheita')) return 0;
  if (++e.charge.picks < RELICS.colheita.every) return 0;
  e.charge.picks = 0;
  return RELICS.colheita.extra;
}

// ------------------------------------------------------------ fogo

const PULSE = 8;

/** Chamado a cada passo da arrancada. */
export function dropFire(m: Match, u: Unit): void {
  if (m.tick % 2 !== 0 || u.raft || !has(m.empires[u.owner], 'rastro')) return;
  m.fires.push({ empire: u.owner, x: u.x, y: u.y, until: m.tick + ticks(RELICS.rastro.sec) });
  if (m.fires.length > RELIC_RULES.firesMax) m.fires.shift();
}

/** O fogo queima quem estiver em cima. Dois fogos do mesmo dono no mesmo lugar não queimam em dobro. */
export function stepFires(m: Match, grid: SpatialGrid): void {
  if (m.fires.length === 0) return;
  m.fires = m.fires.filter((f) => m.tick < f.until && m.empires[f.empire].alive);
  if (m.tick % PULSE !== 0) return;
  const c = RELICS.rastro;
  const damage = (c.perSec * PULSE) / TICK_RATE;
  for (const e of m.empires) {
    const burnt = new Set<Unit>();
    for (const f of m.fires) {
      if (f.empire !== e.id) continue;
      grid.forNear(f.x, f.y, c.radius, (o) => {
        if (!allied(m, o.owner, e.id) && (o.owner !== NEUTRAL || o.mood === 'angry')) burnt.add(o);
      });
    }
    if (burnt.size === 0) continue;
    const hero = heroOf(m, e.id);
    for (const o of burnt) attackUnit(m, hero, o, damage, { relic: 'rastro' });
    if (comboOn(e, 'cometa')) hero.dashAt = Math.max(m.tick, hero.dashAt - ticks(COMBOS.cometa.dashSec));
  }
}
