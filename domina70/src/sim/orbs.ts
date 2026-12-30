import { powersOf, type PowerId } from '../config/powers';
import { inYard } from './base';
import { drawRare, takeRare } from './items';
import { RESOURCES, type Command, type Empire, type Match, type Orb } from './types';
import { aloft } from './fly';
import { CALL, callMate } from './ghost';
import type { Rng } from './rng';
import { inTurn } from './turn';
import { heroOf, ticks } from './units';

/**
 * Cristais de poder e pontos de arma. O lugar é sorteado na hora entre todas as células livres do mapa, continente e
 * ilhas: não há lista de lugares, então os pontos nunca acabam nem se repetem na mesma ordem.
 */
export function stepOrbs(m: Match, commands: readonly (Command | undefined)[]): void {
  const c = m.cfg.orbs;
  // Dois heróis no mesmo cristal no mesmo passo: a vez muda, não é sempre do primeiro assento.
  for (let k = 0; k < m.empires.length; k++) {
    const e = inTurn(m, k);
    if (!e.alive) continue;
    const cmd = commands[e.id];
    const next = cmd?.use === undefined ? undefined : e.powers[cmd.use];
    if (next) e.power = next;
    const hero = heroOf(m, e.id);
    if (cmd?.use === CALL) callMate(m, e);
    if (!hero.alive || hero.raft || aloft(hero)) continue;
    for (let i = m.orbs.length - 1; i >= 0; i--) {
      const o = m.orbs[i];
      const d2 = (o.x - hero.x) * (o.x - hero.x) + (o.y - hero.y) * (o.y - hero.y);
      if (o.kind === 'rare') {
        if (d2 > m.cfg.rares.reach * m.cfg.rares.reach) continue;
        m.orbs.splice(i, 1);
        m.orbNext.rare = Math.max(m.orbNext.rare, m.tick + ticks(m.cfg.rares.againSec));
        takeRare(m, e, o);
      } else if (o.kind === 'gift') {
        if (d2 <= m.cfg.disasters.gift.reach * m.cfg.disasters.gift.reach) unwrap(m, e, i);
      } else if (o.kind === 'power') {
        if (d2 > c.reach * c.reach) continue;
        m.orbs.splice(i, 1);
        m.orbNext.power = Math.max(m.orbNext.power, m.tick + ticks(c.againSec));
        learn(m, e, o);
      } else if (cmd?.arm && canArm(m, e) && d2 <= c.weapon.reach * c.weapon.reach) {
        e.armed = true;
        // Voltando do anúncio, ninguém leva golpe antes de se achar na tela.
        hero.safeUntil = Math.max(hero.safeUntil, m.tick + ticks(c.weapon.safeSec));
        m.events.push({ type: 'armed', empire: e.id, x: o.x, y: o.y });
      }
    }
  }
  // Ninguém mais pode pegar arma: os pontos somem.
  const wanted = m.setup.weapons === true && c.weapon.on && m.empires.some((e) => canArm(m, e));
  if (!wanted && m.orbs.some((o) => o.kind === 'weapon')) m.orbs = m.orbs.filter((o) => o.kind !== 'weapon');
  if (m.wave || m.tick % 10 !== 0) return;
  if (m.setup.orbs !== false) grow(m, 'power', c.count, c.againSec);
  if (wanted) grow(m, 'weapon', c.weapon.count, c.weapon.againSec);
  if (m.cfg.rares.on && m.setup.rares !== false) grow(m, 'rare', m.cfg.rares.count, m.cfg.rares.againSec);
}

/** Presente que o desastre deixou: moedas e o recurso que mais falta para quem chegou. */
function unwrap(m: Match, e: Empire, i: number): void {
  const [o] = m.orbs.splice(i, 1);
  const c = m.cfg.disasters.gift;
  const kind = RESOURCES.reduce((a, b) => (e[b] < e[a] ? b : a));
  e[kind] += c.good;
  e.coin += c.coin;
  e.stats.coins += c.coin;
  e.stats.gifts++;
  m.events.push({ type: 'gift', empire: e.id, x: o.x, y: o.y, kind, amount: c.good, coin: c.coin });
}

/** A arma é da pessoa, uma por partida. */
export function canArm(m: Match, e: Empire): boolean {
  return m.setup.weapons === true && !e.bot && e.alive && !e.armed;
}

/** O ponto de arma embaixo do herói, se houver. */
export function weaponAt(m: Match, x: number, y: number, reach = m.cfg.orbs.weapon.reach): Orb | null {
  return m.orbs.find((o) => o.kind === 'weapon' && (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) <= reach * reach) ?? null;
}

/** Os poderes que este império ainda pode achar. Com o herói cheio, nenhum. */
export function missing(m: Match, e: Empire): PowerId[] {
  return e.powers.length >= m.cfg.orbs.kit ? [] : powersOf(e.hero).filter((p) => !e.powers.includes(p));
}

/** Um poder novo do próprio herói, sorteado, já pronto para usar. Quem está cheio ganha a recarga na hora. */
function learn(m: Match, e: Empire, at: { x: number; y: number }): void {
  const left = missing(m, e);
  const power = left.length > 0 ? left[m.rng.int(left.length)] : null;
  if (power) {
    e.powers.push(power);
    e.power = power;
  }
  e.powerAt = m.tick;
  m.events.push({ type: 'orb', empire: e.id, power, x: at.x, y: at.y });
}

/** Todos de uma vez no começo; depois, um de cada vez. */
function grow(m: Match, kind: Exclude<Orb['kind'], 'gift'>, count: number, againSec: number): void {
  if (m.tick < m.orbNext[kind]) return;
  let have = 0;
  for (const o of m.orbs) if (o.kind === kind) have++;
  const first = have === 0;
  while (have < count) {
    const cell = freeSpot(m);
    if (cell < 0) return;
    const x = (cell % m.map.w) + 0.5;
    const y = Math.floor(cell / m.map.w) + 0.5;
    const item = kind === 'rare' ? drawRare(m) : undefined;
    m.orbs.push({ id: m.orbNext.id++, kind, item, x, y, at: m.tick });
    m.events.push({ type: 'orbBorn', kind, item, x, y });
    have++;
    if (first) continue;
    m.orbNext[kind] = m.tick + ticks(againSec);
    return;
  }
}

/** Uma célula qualquer do mapa que sirva. Sorteia; se der azar muitas vezes, varre a partir de onde parou. */
export function freeSpot(m: Match, rng: Rng = m.rng): number {
  const size = m.map.w * m.map.h;
  let c = 0;
  for (let k = 0; k < 60; k++) {
    c = rng.int(size);
    if (fits(m, c, 1)) return c;
  }
  // Mapa cheio: aceita os pontos mais juntos antes de desistir.
  for (const slack of [1, 0.35]) for (let k = 0; k < size; k++) if (fits(m, (c + k) % size, slack)) return (c + k) % size;
  return -1;
}

/** Chão firme, sem nada em cima nem encostado, longe de casa, obra, mercador, herói e outro ponto. */
export function fits(m: Match, cell: number, slack: number): boolean {
  if (m.map.land[cell] === 0 || m.paths.blocked[cell] || m.nearBlocked[cell] || m.nodeAt[cell] >= 0) return false;
  const c = m.cfg.orbs;
  const cx = cell % m.map.w;
  const cy = Math.floor(cell / m.map.w);
  const x = cx + 0.5;
  const y = cy + 0.5;
  const near = (p: { x: number; y: number }, r: number) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r;
  for (const s of m.sites) {
    if (s.kind === 'corner') continue;
    if (near(s, c.clear) || (s.side && near(s.side, 1.3))) return false;
    if (near({ x: s.x, y: s.y + m.cfg.pad.offset }, 1.3)) return false;
  }
  if (m.map.thrones.some((t) => inYard(m.cfg.wall, m.sites[t], cx, cy, 2))) return false;
  if (m.map.bridges.some((b) => b.pads.some((p) => near(p, 1.4)))) return false;
  if (m.orbs.some((o) => near(o, c.apart * slack))) return false;
  if (m.merchant && near(m.merchant, 4)) return false;
  return !m.empires.some((e) => e.alive && near(heroOf(m, e.id), c.hero * slack));
}
