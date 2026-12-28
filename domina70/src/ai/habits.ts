import { allied } from '../sim/team';
import { HABITS, REACT } from '../config/bots';
import { TICK_RATE } from '../config/balance';
import { heroOf } from '../sim/units';
import { NEUTRAL, type Match, type Site, type Unit } from '../sim/types';

/**
 * O que os rivais percebem do mapa para agir do jeito de cada um. Só o que uma pessoa também vê: fatia de cada um, onde
 * estão os heróis, quem apanhou e as marcas no chão. Nada aqui sorteia nem guarda estado.
 */

/** Quem está perto demais de vencer, ou -1. Vale igual para pessoa e rival. */
export function leaderOf(m: Match): number {
  let first = -1;
  let second = 0;
  for (const e of m.empires) {
    if (!e.alive) continue;
    if (first < 0 || e.cells > m.empires[first].cells) {
      second = first < 0 ? 0 : m.empires[first].cells;
      first = e.id;
    } else if (e.cells > second) second = e.cells;
  }
  if (first < 0) return -1;
  const { cells } = m.empires[first];
  return cells >= REACT.leader.share * m.map.conquerable && cells >= second * REACT.leader.over ? first : -1;
}

/** Conquista: quantos terrenos sem dono há em volta deste, de 0 a 1. Ali cabe o próximo posto, e o outro. */
export function openLand(m: Match, s: Site): number {
  const r = HABITS.terras.around;
  let free = 0;
  let all = 0;
  for (const o of m.sites) {
    if (o === s || o.kind !== 'post' || Math.abs(o.x - s.x) > r || Math.abs(o.y - s.y) > r) continue;
    all++;
    if (o.owner === NEUTRAL) free++;
  }
  return all ? free / all : 0;
}

/** Ataque: o vizinho mais fraco, contando a tropa, a casa e a distância. Com a presa na mira, só troca por outra bem melhor. */
export function weakest(m: Match, me: number, now: number): number {
  const home = m.sites[m.empires[me].throneSite];
  let best = -1;
  let bestV = Infinity;
  for (const o of m.empires) {
    if (!o.alive || allied(m, o.id, me)) continue;
    const s = m.sites[o.throneSite];
    const d = Math.sqrt((s.x - home.x) * (s.x - home.x) + (s.y - home.y) * (s.y - home.y));
    const v = (o.soldiers + o.pets * 1.7 + o.house * 2 + o.wall * 2) + d * 0.35 - (o.id === now ? 5 : 0);
    if (v < bestV) {
      bestV = v;
      best = o.id;
    }
  }
  return best;
}

/** Emboscada: o dono está caído, longe de casa ou com a casa apanhando de outro? */
export function distracted(m: Match, owner: number, me: number): boolean {
  const e = m.empires[owner];
  if (!e) return false;
  const hero = heroOf(m, owner);
  if (!hero.alive) return true;
  const home = m.sites[e.throneSite];
  if (m.tick - home.lastHit < 5 * TICK_RATE && home.lastHitBy !== me) return true;
  const { away } = HABITS.emboscada;
  return (hero.x - home.x) * (hero.x - home.x) + (hero.y - home.y) * (hero.y - home.y) > away * away;
}

/** Fortaleza: a que distância está a construção rival mais perto deste terreno. */
export function foeSiteNear(m: Match, me: number, s: Site): number {
  let d = Infinity;
  for (const o of m.sites) {
    if (o.owner === NEUTRAL || allied(m, o.owner, me)) continue;
    d = Math.min(d, (o.x - s.x) * (o.x - s.x) + (o.y - s.y) * (o.y - s.y));
  }
  return Math.sqrt(d);
}

/**
 * Marca no chão em cima do herói: pisão do chefe, meteoro ou poder mirado por outro. Escreve em `out` para onde sair e diz
 * se há perigo. É o mesmo desenho que a pessoa vê no chão.
 */
export function marked(m: Match, u: Unit, out: { x: number; y: number }): boolean {
  // Quase sempre não há marca nenhuma: sai antes de criar qualquer coisa.
  let any = m.boss?.mark != null || (m.disaster !== null && m.disaster.marks.length > 0);
  for (const e of m.empires) if (e.cast && !allied(m, e.id, u.owner)) any = true;
  if (!any) return false;
  let hit = false;
  out.x = out.y = 0;
  const test = (x: number, y: number, r: number) => {
    const dx = u.x - x;
    const dy = u.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2);
    hit = true;
    out.x += d < 0.05 ? 1 : dx / d;
    out.y += d < 0.05 ? 0 : dy / d;
  };
  if (m.boss?.mark) for (const p of m.boss.mark.spots) test(p.x, p.y, p.r + 0.4);
  if (m.disaster) for (const p of m.disaster.marks) test(p.x, p.y, m.cfg.disasters.meteoros.hit + 0.4);
  for (const e of m.empires) {
    if (!e.cast || allied(m, e.id, u.owner)) continue;
    if (e.cast.marks.length === 0) test(e.cast.x, e.cast.y, e.cast.radius + 0.3);
    else for (const p of e.cast.marks) test(p.x, p.y, e.cast.radius + 0.3);
  }
  return hit;
}
