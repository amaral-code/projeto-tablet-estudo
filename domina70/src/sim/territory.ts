import { CIVS } from '../config/civs';
import { LAND, NEUTRAL, type Match, type Site } from './types';

export function claimRadius(m: Match, site: Site): number {
  return (site.throne ? m.cfg.throne.claimRadius : m.cfg.post.claimRadius) + CIVS[m.empires[site.owner].civ].claimRadiusBonus;
}

export function share(m: Match, empire: number): number {
  return m.empires[empire].cells / m.map.conquerable;
}

function setCell(m: Match, cell: number, owner: number, site: number): void {
  const prevOwner = m.owner[cell];
  const prevSite = m.claim[cell];
  if (prevSite >= 0) m.sites[prevSite].cells--;
  if (site >= 0) m.sites[site].cells++;
  m.claim[cell] = site;
  if (prevOwner === owner) return;
  if (prevOwner !== NEUTRAL) m.empires[prevOwner].cells--;
  if (owner !== NEUTRAL) m.empires[owner].cells++;
  m.owner[cell] = owner;
}

/** O posto toma toda célula neutra de terra dentro do raio. */
export function claimAround(m: Match, site: Site): void {
  const r = claimRadius(m, site);
  const { w, h, terrain } = m.map;
  const cells: number[] = [];
  const x0 = Math.max(0, Math.floor(site.cx - r));
  const x1 = Math.min(w - 1, Math.ceil(site.cx + r));
  const y0 = Math.max(0, Math.floor(site.cy - r));
  const y1 = Math.min(h - 1, Math.ceil(site.cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      if (terrain[i] !== LAND || m.owner[i] !== NEUTRAL) continue;
      const dx = x - site.cx;
      const dy = y - site.cy;
      if (dx * dx + dy * dy > r * r) continue;
      setCell(m, i, site.owner, site.id);
      cells.push(i);
    }
  }
  if (cells.length) m.events.push({ type: 'claim', empire: site.owner, x: site.x, y: site.y, cells });
}

/** A casa caiu: toda a terra e todos os postos passam para quem a quebrou. */
export function inheritAll(m: Match, loser: number, winner: number, house: Site): void {
  const won: number[] = [];
  for (const s of m.sites) {
    if (s.owner !== loser) continue;
    s.owner = winner;
    s.payer = NEUTRAL;
    s.progress = 0;
    if (s === house) {
      s.throne = false;
      s.kind = 'post';
      s.level = 1;
    }
    s.maxHp = s.level === 2 ? m.cfg.tower.hp : m.cfg.post.hp;
    s.hp = s.maxHp;
  }
  for (let i = 0; i < m.owner.length; i++) {
    if (m.owner[i] !== loser) continue;
    setCell(m, i, winner, m.claim[i]);
    won.push(i);
  }
  if (won.length) m.events.push({ type: 'claim', empire: winner, x: house.x, y: house.y, cells: won });
  recountPosts(m);
}

/** Reconta postos e refaz o desvio dos caminhos. Chame sempre que uma construção muda. */
export function recountPosts(m: Match): void {
  for (const e of m.empires) e.posts = 0;
  const { building } = m.paths;
  building.fill(0);
  const { w } = m.map;
  for (const s of m.sites) {
    if (s.owner === NEUTRAL || s.level === 0) continue;
    if (s.kind === 'post') m.empires[s.owner].posts++;
    const c = s.cy * w + s.cx;
    building[c] = building[c - 1] = building[c + 1] = building[c - w] = building[c + w] = 1;
  }
}
