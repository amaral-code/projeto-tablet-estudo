import { CIVS } from '../config/civs';
import { LAND, NEUTRAL, type Match, type Site } from './types';

export function claimRadius(m: Match, empire: number): number {
  return m.cfg.post.claimRadius + CIVS[m.empires[empire].civ].claimRadiusBonus;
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
  const r = claimRadius(m, site.owner);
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

/** Posto vivo mais próximo que alcança a célula, ou -1. */
function coveringSite(m: Match, cell: number, except: number): number {
  const x = cell % m.map.w;
  const y = (cell - x) / m.map.w;
  let best = -1;
  let bestD = Infinity;
  for (const s of m.sites) {
    if (s.owner === NEUTRAL || s.id === except) continue;
    const d = (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y);
    const r = claimRadius(m, s.owner);
    if (d <= r * r && d < bestD) {
      bestD = d;
      best = s.id;
    }
  }
  return best;
}

/** Derruba o posto: cada célula dele vai para o posto vizinho que a alcança ou fica neutra. */
export function razeSite(m: Match, site: Site, by: number): void {
  const old = site.owner;
  site.owner = NEUTRAL;
  site.level = 0;
  site.hp = 0;
  site.throne = false;
  site.payer = NEUTRAL;
  site.progress = 0;
  const freed: number[] = [];
  const gained = new Map<number, number[]>();
  for (let i = 0; i < m.claim.length; i++) {
    if (m.claim[i] !== site.id) continue;
    const next = coveringSite(m, i, site.id);
    if (next < 0) {
      setCell(m, i, NEUTRAL, -1);
      freed.push(i);
      continue;
    }
    const owner = m.sites[next].owner;
    setCell(m, i, owner, next);
    if (owner === old) continue;
    const list = gained.get(next);
    if (list) list.push(i);
    else gained.set(next, [i]);
  }
  m.events.push({ type: 'release', site: site.id, empire: old, by, cells: freed });
  for (const [id, cells] of gained) {
    const s = m.sites[id];
    m.events.push({ type: 'claim', empire: s.owner, x: s.x, y: s.y, cells });
  }
  recountPosts(m);
}

/**
 * O trono caiu: os postos mais próximos dele passam para o vencedor até completar metade
 * exata das células. O último posto entrega só a parte de dentro. O resto fica neutro.
 */
export function inheritHalf(m: Match, loser: number, winner: number, throne: Site): void {
  const quota = Math.ceil(m.empires[loser].cells / 2);
  const mine = m.sites.filter((s) => s.owner === loser);
  const dist = (s: Site) => (s.x - throne.x) * (s.x - throne.x) + (s.y - throne.y) * (s.y - throne.y);
  mine.sort((a, b) => dist(a) - dist(b) || a.id - b.id);
  const cellsOf = new Map<number, number[]>(mine.map((s) => [s.id, []]));
  for (let i = 0; i < m.claim.length; i++) cellsOf.get(m.claim[i])?.push(i);

  let given = 0;
  const won: number[] = [];
  const freed: number[] = [];
  const { w } = m.map;
  for (const s of mine) {
    const cells = cellsOf.get(s.id)!;
    s.throne = false;
    s.payer = NEUTRAL;
    s.progress = 0;
    if (given < quota) {
      s.owner = winner;
      const max = s.level === 2 ? m.cfg.tower.hp : m.cfg.post.hp;
      s.maxHp = max;
      s.hp = Math.max(max * 0.5, Math.min(s.hp, max));
      const d = (c: number) => {
        const x = c % w;
        const y = (c - x) / w;
        return (x - s.cx) * (x - s.cx) + (y - s.cy) * (y - s.cy);
      };
      cells.sort((a, b) => d(a) - d(b) || a - b);
      for (const c of cells) {
        if (given < quota) {
          setCell(m, c, winner, s.id);
          won.push(c);
          given++;
        } else {
          setCell(m, c, NEUTRAL, -1);
          freed.push(c);
        }
      }
    } else {
      for (const c of cells) {
        setCell(m, c, NEUTRAL, -1);
        freed.push(c);
      }
      s.owner = NEUTRAL;
      s.level = 0;
      s.hp = 0;
    }
  }
  if (won.length) m.events.push({ type: 'claim', empire: winner, x: throne.x, y: throne.y, cells: won });
  if (freed.length) m.events.push({ type: 'release', site: throne.id, empire: loser, by: winner, cells: freed });
  recountPosts(m);
}

export function recountPosts(m: Match): void {
  for (const e of m.empires) e.posts = 0;
  for (const s of m.sites) if (s.owner !== NEUTRAL && !s.throne) m.empires[s.owner].posts++;
  for (const e of m.empires) {
    if (!e.alive) continue;
    const t = m.sites[e.throneSite];
    if (!t.throne) continue;
    const max = Math.min(m.cfg.throne.hpMax, m.cfg.throne.hp + m.cfg.throne.hpPerPost * e.posts);
    // Mantém a proporção: perder posto enfraquece o trono, mas nunca o derruba sozinho.
    t.hp = Math.max(1, (t.hp / t.maxHp) * max);
    t.maxHp = max;
  }
}
