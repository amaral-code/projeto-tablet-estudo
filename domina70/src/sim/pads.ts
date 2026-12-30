import { CIVS } from '../config/civs';
import { growthOf, isBoss, SPECIES, type SpeciesId } from '../config/species';
import { bossDone } from './boss';
import { scheduleWild } from './match';
import { basePads, payable, raiseHouse, raiseWall, type BasePad } from './base';
import { sell, shopPads, type ShopPad } from './merchant';
import { soldierCost } from './mods';
import { grant } from './relics';
import { finishWork, HOME_WORKS, worksNear, type Work } from './works';
import { aloft } from './fly';
import { claimAround, recountPosts } from './territory';
import { heroOf, padOf, spawnUnit, ticks } from './units';
import { NEUTRAL, WARES, type Empire, type Good, type Match, type Site, type Unit } from './types';

/** Madeira de um posto novo. No terreno que este império acabou de limpar, sai pela metade. */
export function postCost(m: Match, empire: number, site?: Site): number {
  if (m.empires[empire].freePosts > 0) return 0;
  const c = m.cfg.post;
  const full = Math.min(c.costWoodMax, c.costWood + c.costWoodStep * m.empires[empire].posts);
  return Math.round(full * (site && spoils(m, site, empire) ? c.spoilFactor : site && m.tick < site.richUntil ? m.cfg.disasters.richFactor : 1));
}

export function spoils(m: Match, site: Site, empire: number): boolean {
  return site.spoilBy === empire && m.tick < site.spoilUntil;
}

/** Comida para domar este animal: cada espécie tem o seu preço, e o bando grande encarece o próximo. */
export function tameCost(m: Match, empire: number, beast: { species: SpeciesId; giant: boolean } = { species: 'lobo', giant: false }): number {
  const e = m.empires[empire];
  const base = SPECIES[beast.species].tameCost * growthOf(beast).tameCost;
  return Math.round((base + m.cfg.beast.tameCostStep * e.pets) * CIVS[e.civ].tameCostFactor);
}

export function huntPrize(beast: { species: SpeciesId; giant: boolean }): { food: number; coin: number } {
  const s = SPECIES[beast.species];
  const k = growthOf(beast);
  return { food: s.huntFood * k.huntFood, coin: s.huntCoin * k.huntCoin };
}

export function soldierCap(m: Match, empire: number): number {
  const c = m.cfg.soldier;
  return Math.min(c.capMax, Math.floor(c.capBase + c.capPerPost * m.empires[empire].posts + c.capPerHouseLevel * m.empires[empire].house));
}

export type Pad =
  | { kind: 'post'; site: Site; x: number; y: number }
  | { kind: 'tower'; site: Site; x: number; y: number }
  | { kind: 'corner'; site: Site; x: number; y: number }
  | { kind: 'recruit'; site: Site; x: number; y: number };

/** O terreno que este lugar oferece ao império agora, se houver. */
export function sitePad(m: Match, site: Site, empire: number): Pad | null {
  if (site.kind === 'corner') {
    const e = m.empires[empire];
    return site.base === e.throneSite && e.alive && e.wall > 0 && site.level === 0 ? { kind: 'corner', site, x: site.x, y: site.y } : null;
  }
  if (site.owner === NEUTRAL) return { kind: 'post', site, x: site.x, y: site.y };
  if (site.owner !== empire) return null;
  const p = padOf(m, site);
  return { kind: site.level === 1 ? 'tower' : 'recruit', site, x: p.x, y: p.y };
}

/** Ficar parado sobre um terreno é a única forma de gastar. Cada recurso sai um a um. */
export function stepPads(m: Match): void {
  for (const e of m.empires) {
    if (!e.alive) continue;
    const hero = heroOf(m, e.id);
    if (!hero.alive || aloft(hero)) continue;
    // Boiando na enchente não se constrói nada.
    if (m.tide[Math.floor(hero.y) * m.map.w + Math.floor(hero.x)] === 1) {
      e.padKey = -1;
      continue;
    }
    if (choosePad(m, e, hero)) continue;
    if (stepBase(m, e, hero)) continue;
    if (stepShop(m, e, hero)) continue;
    if (stepWorks(m, e, hero)) continue;

    const near = m.siteNear[Math.floor(hero.y) * m.map.w + Math.floor(hero.x)];
    const pad = near >= 0 ? sitePad(m, m.sites[near], e.id) : null;
    const r = m.cfg.pad.radius;
    if (!pad || (hero.x - pad.x) * (hero.x - pad.x) + (hero.y - pad.y) * (hero.y - pad.y) > r * r) {
      e.padKey = -1;
      continue;
    }
    if (!homeReady(m, e, pad)) continue;
    if (!(hero.vx * hero.vx + hero.vy * hero.vy <= m.cfg.pad.slow * m.cfg.pad.slow)) continue;
    if (!armed(m, e, pad.site.id * 4 + pad.site.level)) continue;
    if (pad.kind === 'recruit') recruit(m, e, pad.site);
    else build(m, e, pad.site, pad.kind);
  }
}

/** O que este terreno pede agora. */
export function padBill(m: Match, e: Empire, pad: Pad): { good: Good; cost: number; progress: number } {
  const progress = pad.site.payer === e.id ? pad.site.progress : 0;
  switch (pad.kind) {
    case 'post':
      return { good: 'wood', cost: postCost(m, e.id, pad.site), progress };
    case 'tower':
      return { good: 'stone', cost: m.cfg.tower.costStone, progress };
    case 'corner':
      return { good: 'coin', cost: m.cfg.tower.costCoin, progress };
    case 'recruit':
      return { good: 'food', cost: soldierCost(m, e.id), progress: e.recruit };
  }
}
/** Terreno de recrutar em casa e torres de canto seguem a regra da base: só o que dá para pagar agora. */
export function padShown(m: Match, e: Empire, pad: Pad): boolean {
  if (!pad.site.throne && pad.kind !== 'corner') return true;
  const b = padBill(m, e, pad);
  return payable(e, b.good, b.cost, b.progress) && (pad.kind !== 'recruit' || e.soldiers < soldierCap(m, e.id));
}
/** Dentro da base, o terreno que não dá para pagar não prende ninguém. */
function homeReady(m: Match, e: Empire, pad: Pad): boolean {
  if (!pad.site.throne && pad.kind !== 'corner') return true;
  return padShown(m, e, pad);
}

/** Passar correndo por cima não gasta: precisa de um instante no lugar. */
function armed(m: Match, e: Empire, key: number): boolean {
  if (e.padKey !== key) {
    e.padKey = key;
    e.padSince = m.tick;
  }
  return m.tick - e.padSince >= ticks(m.cfg.pad.armSec);
}

/** Anda o progresso conforme o bolso deixa, tirando um recurso por vez. */
function advance(m: Match, e: Empire, kind: Good, cost: number, sec: number, from: number, x: number, y: number): number {
  const to = Math.min(1, from + 1 / ticks(sec));
  const paid = Math.floor(from * cost + 1e-6);
  const due = to >= 1 ? cost : Math.floor(to * cost + 1e-6);
  for (let k = paid; k < due; k++) {
    if (e[kind] < 1) return from;
    e[kind]--;
    m.events.push({ type: 'pay', empire: e.id, kind, x, y });
    from = Math.max(from, (k + 1) / cost);
  }
  return to;
}

/** Casa, porta e muralha: só o dono paga, pisando no terreno da obra. */
function stepBase(m: Match, e: Empire, hero: Unit): boolean {
  const s = m.sites[e.throneSite];
  if (Math.abs(hero.x - s.x) > m.cfg.wall.side + 1 || Math.abs(hero.y - s.y) > m.cfg.wall.down + 2) return false;
  // Moeda só sai com o herói quase parado: passar pela porta não pode custar dinheiro.
  if (hero.vx * hero.vx + hero.vy * hero.vy > 4) return false;
  let best: BasePad | null = null;
  let bestD = 0.9 * m.cfg.pad.radius * m.cfg.pad.radius;
  for (const p of basePads(m, e.id)) {
    if (!payable(e, p.good, p.cost, p.progress)) continue;
    const d = (hero.x - p.x) * (hero.x - p.x) + (hero.y - p.y) * (hero.y - p.y);
    if (d <= bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return false;
  const pad: BasePad = best;
  if (!armed(m, e, 50000 + (pad.kind === 'house' ? 0 : pad.kind === 'wall' ? 1 : 2 + pad.door))) return true;
  const sec = pad.kind === 'house' ? m.cfg.throne.buildSec : m.cfg.wall.buildSec;
  const p = advance(m, e, pad.good, pad.cost, sec, pad.progress, pad.x, pad.y);
  const done = p >= 1;
  if (pad.kind === 'house') e.work.house = done ? 0 : p;
  else if (pad.kind === 'wall') e.work.wall = done ? 0 : p;
  else e.work.doors[pad.door] = done ? 0 : p;
  if (!done) return true;
  if (pad.kind === 'house') raiseHouse(m, e.id);
  else if (pad.kind === 'wall') raiseWall(m, e.id, Math.min(e.wall + 1, m.cfg.wall.hp.length), e.door);
  else {
    // O que já tinha ido para as outras portas volta para o bolso.
    e.work.doors.forEach((part, d) => {
      if (d !== pad.door) e.coin += Math.floor(part * pad.cost + 1e-6);
    });
    e.work.doors = [0, 0, 0];
    raiseWall(m, e.id, 1, pad.door);
  }
  return true;
}

/** Os três terrenos em volta do mercador. O que já foi pago espera por você na próxima parada. */
function stepShop(m: Match, e: Empire, hero: Unit): boolean {
  const t = m.merchant;
  if (!t || (hero.x - t.x) * (hero.x - t.x) + (hero.y - t.y) * (hero.y - t.y) > 16 || hero.vx * hero.vx + hero.vy * hero.vy > 4) return false;
  const pad: ShopPad | undefined = shopPads(m, e.id).find((p) => (hero.x - p.x) * (hero.x - p.x) + (hero.y - p.y) * (hero.y - p.y) <= 0.8 * m.cfg.pad.radius * m.cfg.pad.radius);
  if (!pad) return false;
  if (!armed(m, e, 70000 + WARES.indexOf(pad.ware) + 10 * e.bought[pad.ware])) return true;
  const key = `shop-${pad.ware}`;
  const p = advance(m, e, 'coin', pad.cost, pad.sec, e.works[key] ?? 0, pad.x, pad.y);
  if (p >= 1) sell(m, e, pad);
  else if (p > 0) e.works[key] = p;
  return true;
}

/** Estrada, ponte, aríete, banquete e evolução. */
function stepWorks(m: Match, e: Empire, hero: Unit): boolean {
  if (hero.vx * hero.vx + hero.vy * hero.vy > 4) return false;
  let best: Work | null = null;
  let bestD = 0.8 * m.cfg.pad.radius * m.cfg.pad.radius;
  for (const w of worksNear(m, e.id, hero.x, hero.y, 1.2)) {
    if (HOME_WORKS.has(w.kind) && !payable(e, w.good, w.cost, e.works[w.key] ?? 0)) continue;
    const d = (hero.x - w.x) * (hero.x - w.x) + (hero.y - w.y) * (hero.y - w.y);
    if (d <= bestD) {
      bestD = d;
      best = w;
    }
  }
  if (!best) return false;
  const w: Work = best;
  if (!armed(m, e, 60000 + KINDS.indexOf(w.kind) * 1000 + w.id)) return true;
  const p = advance(m, e, w.good, w.cost, w.sec, e.works[w.key] ?? 0, w.x, w.y);
  if (p >= 1) finishWork(m, e, w);
  else if (p > 0) e.works[w.key] = p;
  return true;
}
const KINDS = ['road', 'bridge', 'ram', 'feast', 'evolve', 'elite'];

function build(m: Match, e: Empire, site: Site, kind: 'post' | 'tower' | 'corner'): void {
  if (site.payer !== e.id) {
    // Quem chegou antes e ainda está em cima tem a vez.
    if (site.payer !== NEUTRAL && m.empires[site.payer].alive) {
      const other = heroOf(m, site.payer);
      const r = m.cfg.pad.radius;
      if (other.alive && (other.x - site.x) * (other.x - site.x) + (other.y - site.y) * (other.y - site.y) <= r * r) return;
    }
    site.payer = e.id;
    site.progress = 0;
  }
  const p = kind === 'tower' ? padOf(m, site) : site;
  site.progress =
    kind === 'post'
      ? advance(m, e, 'wood', postCost(m, e.id, site), m.cfg.post.buildSec, site.progress, p.x, p.y)
      : kind === 'corner'
        ? advance(m, e, 'coin', m.cfg.tower.costCoin, m.cfg.tower.buildSec, site.progress, p.x, p.y)
        : advance(m, e, 'stone', m.cfg.tower.costStone, m.cfg.tower.buildSec, site.progress, p.x, p.y);
  if (site.progress < 1) return;
  site.progress = 0;
  site.payer = NEUTRAL;
  if (kind === 'post') {
    if (e.freePosts > 0) e.freePosts--;
    foundPost(m, site, e.id);
    e.stats.postsBuilt++;
    m.events.push({ type: 'built', empire: e.id, site: site.id, level: 1 });
    claimAround(m, site);
  } else {
    site.owner = e.id;
    site.level = 2;
    site.maxHp = m.cfg.tower.hp;
    site.hp = site.maxHp;
    e.stats.towersBuilt++;
    recountPosts(m);
    m.events.push({ type: 'built', empire: e.id, site: site.id, level: 2 });
  }
}

export function foundPost(m: Match, site: Site, empire: number): void {
  site.owner = empire;
  site.level = 1;
  site.maxHp = m.cfg.post.hp;
  site.hp = site.maxHp;
  site.lastHit = -10000;
  site.exposedUntil = 0;
  site.spoilUntil = 0;
  recountPosts(m);
}

function recruit(m: Match, e: Empire, site: Site): void {
  if (e.soldiers >= soldierCap(m, e.id)) return;
  const c = m.cfg.soldier;
  const p = padOf(m, site);
  e.recruit = advance(m, e, 'food', soldierCost(m, e.id), c.recruitSec, e.recruit, p.x, p.y);
  if (e.recruit < 1) return;
  e.recruit = 0;
  const side = m.rng.range(-0.8, 0.8);
  const u = spawnUnit(m, 'soldier', e.id, p.x + side, p.y - 0.7);
  e.soldiers++;
  e.stats.recruited++;
  m.events.push({ type: 'recruit', empire: e.id, unit: u.id });
}

/** Terrenos de caçar e domar ao lado do lobo rendido. */
function choosePad(m: Match, e: Empire, hero: Unit): boolean {
  const c = m.cfg.beast;
  const r2 = c.choiceRadius * c.choiceRadius;
  for (const w of m.units) {
    const boss = isBoss(w);
    // Chefe rendido é de quem chegar.
    if (!w.alive || w.owner !== NEUTRAL || w.mood !== 'weak' || (!boss && w.captor !== e.id)) continue;
    const toHunt = (hero.x - w.huntX) * (hero.x - w.huntX) + (hero.y - w.huntY) * (hero.y - w.huntY);
    const toTame = (hero.x - w.tameX) * (hero.x - w.tameX) + (hero.y - w.tameY) * (hero.y - w.tameY);
    if (toHunt > r2 && toTame > r2) continue;
    // Num canto apertado os dois círculos podem se tocar: vale o que está mais perto do pé, e na dúvida o animal vive.
    const onHunt = toHunt < toTame;
    const onTame = !onHunt;
    if (!armed(m, e, 100000 + w.id * 2 + (onTame ? 1 : 0))) return true;
    // Enquanto alguém caça ou paga a comida, o bicho não se recupera. Parado sem comida não segura ninguém no chão.
    const hold = () => (w.moodUntil = Math.max(w.moodUntil, m.tick + ticks(1.5)));
    if (onHunt) {
      hold();
      w.hunt += 1 / ticks(c.huntSec);
      if (w.hunt < 1) return true;
      w.alive = false;
      const prize = huntPrize(w);
      e.food += prize.food;
      e.coin += prize.coin;
      e.stats.coins += prize.coin;
      e.stats.hunted++;
      m.events.push({ type: 'hunt', unit: w.id, empire: e.id, x: w.x, y: w.y, food: prize.food, coin: prize.coin });
      if (boss) {
        bossDone(m, w, e, 'hunt');
        grant(m, e.id);
      } else scheduleWild(m, w.giant);
      return true;
    }
    if (boss && m.boss) {
      // Cada um paga a sua conta: o que um já pôs não serve para outro.
      const part = advance(m, e, 'food', tameCost(m, e.id, w), m.cfg.boss.tameSec, m.boss.tame[e.id], w.x, w.y);
      if (part > m.boss.tame[e.id]) hold();
      m.boss.tame[e.id] = part;
      if (part < 1) return true;
    } else {
      const part = advance(m, e, 'food', tameCost(m, e.id, w), c.tameSec * (w.giant ? 1.8 : 1), w.tame, w.x, w.y);
      if (part > w.tame) hold();
      w.tame = part;
      if (w.tame < 1) return true;
    }
    w.owner = e.id;
    w.mood = 'calm';
    w.goX = w.goY = 0;
    w.captor = NEUTRAL;
    w.hp = w.maxHp;
    e.pets++;
    e.tamed++;
    e.stats.tamed++;
    m.events.push({ type: 'tame', unit: w.id, empire: e.id, x: w.x, y: w.y });
    if (boss) bossDone(m, w, e, 'tame');
    else scheduleWild(m, w.giant);
    return true;
  }
  return false;
}
