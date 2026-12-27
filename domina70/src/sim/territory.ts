import { CIVS } from '../config/civs';
import { TICK_RATE } from '../config/balance';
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
  const { w, h, terrain, land } = m.map;
  // O posto não toma terra do outro lado do mar.
  const home = land[site.cy * w + site.cx];
  const cells: number[] = [];
  const x0 = Math.max(0, Math.floor(site.cx - r));
  const x1 = Math.min(w - 1, Math.ceil(site.cx + r));
  const y0 = Math.max(0, Math.floor(site.cy - r));
  const y1 = Math.min(h - 1, Math.ceil(site.cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      if (terrain[i] !== LAND || m.owner[i] !== NEUTRAL || land[i] !== home) continue;
      const dx = x - site.cx;
      const dy = y - site.cy;
      if (dx * dx + dy * dy > r * r) continue;
      setCell(m, i, site.owner, site.id);
      cells.push(i);
    }
  }
  if (cells.length) m.events.push({ type: 'claim', empire: site.owner, x: site.x, y: site.y, cells });
}

/** Pinta células de uma vez para um posto. Só a onda final usa: ela passa por cima de tudo. */
export function paint(m: Match, cells: readonly number[], site: Site): void {
  for (const c of cells) setCell(m, c, site.owner, site.id);
}

/** O posto deixa de existir e a terra dele fica sem dono. */
export function clearSite(m: Match, site: Site): void {
  const { owner } = site;
  site.owner = NEUTRAL;
  site.level = 0;
  site.hp = 0;
  site.progress = 0;
  site.payer = NEUTRAL;
  const cells: number[] = [];
  for (let i = 0; i < m.claim.length; i++) {
    if (m.claim[i] !== site.id) continue;
    setCell(m, i, NEUTRAL, -1);
    cells.push(i);
  }
  if (cells.length) m.events.push({ type: 'free', empire: owner, x: site.x, y: site.y, cells });
}

/** A casa caiu: os postos mais perto dela passam para quem a quebrou até dar a parte combinada da terra. O resto fica livre. */
export function splitLand(m: Match, loser: number, winner: number, house: Site): void {
  const quota = Math.round(m.empires[loser].cells * m.cfg.throne.landToWinner);
  const near = (s: Site) => (s.x - house.x) * (s.x - house.x) + (s.y - house.y) * (s.y - house.y);
  const mine = m.sites.filter((s) => s.owner === loser).sort((a, b) => near(a) - near(b) || a.id - b.id);
  const won: number[] = [];
  let taken = 0;
  for (const s of mine) {
    if (s === house) {
      s.throne = false;
      s.kind = 'post';
      s.level = 1;
    }
    if (taken >= quota) {
      clearSite(m, s);
      s.spoilBy = winner;
      s.spoilUntil = m.tick + m.cfg.post.fallSpoilSec * TICK_RATE;
      continue;
    }
    s.owner = winner;
    s.payer = NEUTRAL;
    s.progress = 0;
    s.maxHp = s.level === 2 ? m.cfg.tower.hp : m.cfg.post.hp;
    s.hp = s.maxHp;
    const cells: number[] = [];
    for (let i = 0; i < m.claim.length; i++) if (m.claim[i] === s.id) cells.push(i);
    const { w } = m.map;
    const far = (c: number) => ((c % w) - s.cx) * ((c % w) - s.cx) + (Math.floor(c / w) - s.cy) * (Math.floor(c / w) - s.cy);
    cells.sort((a, b) => far(a) - far(b) || a - b);
    // O último posto entrega só o que falta para a conta fechar.
    const lost = cells.splice(Math.max(0, quota - taken));
    for (const c of cells) {
      setCell(m, c, winner, s.id);
      won.push(c);
    }
    for (const c of lost) setCell(m, c, NEUTRAL, -1);
    if (lost.length) m.events.push({ type: 'free', empire: loser, x: s.x, y: s.y, cells: lost });
    taken += cells.length;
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
    building[c - 1] ||= 1;
    building[c + 1] ||= 1;
    building[c - w] ||= 1;
    building[c + w] ||= 1;
    building[c] = 2;
  }
}
