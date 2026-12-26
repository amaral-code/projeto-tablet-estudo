import type { Balance } from '../config/balance';
import { Rng, valueNoise } from './rng';
import { LAND, MOUNTAIN, WATER, type GameMap, type ResourceKind } from './types';

/**
 * Gera o mapa do rio: borda de água, rio de cima a baixo com passagens, mesas de pedra,
 * terrenos marcados espalhados por igual e recursos perto de cada um.
 */
export function generateMap(seed: number, empires: number, cfg: Balance): GameMap {
  for (let attempt = 0; attempt < 40; attempt++) {
    const map = tryGenerate(seed + attempt * 7919, empires, cfg);
    if (map) return { ...map, seed };
  }
  throw new Error(`mapa impossível para a semente ${seed} com ${empires} impérios`);
}

function tryGenerate(seed: number, empires: number, cfg: Balance): GameMap | null {
  const m = cfg.map;
  const area = m.cellsPerEmpire * empires;
  const w = Math.round(Math.sqrt(area * m.aspect));
  const h = Math.round(w / m.aspect);
  const rng = new Rng(seed);
  const terrain = carveTerrain(seed, w, h, m);
  keepLargestLand(terrain, w, h);

  let conquerable = 0;
  for (let i = 0; i < terrain.length; i++) if (terrain[i] === LAND) conquerable++;
  if (conquerable < w * h * 0.62) return null;

  const sites = placeSites(terrain, w, h, cfg, rng);
  if (sites.length < empires * 3) return null;
  if (coverage(terrain, w, h, sites, cfg.post.claimRadius) < 0.96) return null;

  const thrones = pickThrones(sites, empires, w, h);
  if (!thrones) return null;
  rng.shuffle(thrones);

  const nodes = placeNodes(terrain, w, h, sites, thrones, cfg, rng);
  const dens = placeDens(terrain, w, h, sites, thrones, rng);
  if (dens.length < empires) return null;
  return { seed, w, h, terrain, conquerable, sites, thrones, nodes, dens };
}

function carveTerrain(seed: number, w: number, h: number, m: Balance['map']): Uint8Array {
  const terrain = new Uint8Array(w * h);
  const riverX = (y: number) => w * 0.5 + (valueNoise(seed + 11, 0.5, y * 0.075) - 0.5) * w * 0.62;
  for (let y = 0; y < h; y++) {
    const rx = riverX(y + 0.5);
    const ford = (y + 4) % m.fordEvery < m.fordWidth;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const edge = Math.min(x + 0.5, y + 0.5, w - x - 0.5, h - y - 0.5);
      if (edge < 0.9 + valueNoise(seed + 3, x * 0.24, y * 0.24) * 1.7) {
        terrain[i] = WATER;
        continue;
      }
      const river = Math.abs(x + 0.5 - rx);
      if (river < m.riverHalfWidth && !ford) {
        terrain[i] = WATER;
        continue;
      }
      if (river > 3.2 && edge > 4 && valueNoise(seed + 29, x * 0.19, y * 0.19) > m.mountainLevel) terrain[i] = MOUNTAIN;
    }
  }
  return terrain;
}

/** Terra isolada vira água: ninguém fica com célula que não dá para alcançar. */
function keepLargestLand(terrain: Uint8Array, w: number, h: number): void {
  const region = new Int32Array(w * h).fill(-1);
  let best = -1;
  let bestSize = 0;
  let count = 0;
  const stack: number[] = [];
  for (let i = 0; i < terrain.length; i++) {
    if (terrain[i] !== LAND || region[i] !== -1) continue;
    let size = 0;
    region[i] = count;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop()!;
      size++;
      const x = c % w;
      const y = (c - x) / w;
      if (x > 0) visit(c - 1);
      if (x < w - 1) visit(c + 1);
      if (y > 0) visit(c - w);
      if (y < h - 1) visit(c + w);
    }
    if (size > bestSize) {
      bestSize = size;
      best = count;
    }
    count++;
  }
  function visit(c: number) {
    if (terrain[c] === LAND && region[c] === -1) {
      region[c] = count;
      stack.push(c);
    }
  }
  for (let i = 0; i < terrain.length; i++) if (terrain[i] === LAND && region[i] !== best) terrain[i] = WATER;
}

function clearAround(terrain: Uint8Array, w: number, h: number, cx: number, cy: number): boolean {
  // Precisa de chão firme para a construção e para o terreno de melhoria logo abaixo.
  for (let y = cy - 1; y <= cy + 3; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h || terrain[y * w + x] !== LAND) return false;
    }
  }
  return true;
}

function placeSites(terrain: Uint8Array, w: number, h: number, cfg: Balance, rng: Rng): GameMap['sites'] {
  const spacing = cfg.map.siteSpacing;
  const sites: GameMap['sites'] = [];
  const farFrom = (cx: number, cy: number, min: number) =>
    sites.every((s) => (s.cx - cx) * (s.cx - cx) + (s.cy - cy) * (s.cy - cy) >= min * min);

  // Malha de colmeia com um pouco de bagunça.
  const rowH = spacing * 0.87;
  let row = 0;
  for (let gy = rowH * 0.6; gy < h; gy += rowH, row++) {
    for (let gx = row % 2 ? spacing * 0.95 : spacing * 0.45; gx < w; gx += spacing) {
      for (let t = 0; t < 12; t++) {
        const spread = 0.5 + t * 0.16;
        const cx = Math.floor(gx + rng.range(-spread, spread));
        const cy = Math.floor(gy + rng.range(-spread, spread));
        if (clearAround(terrain, w, h, cx, cy) && farFrom(cx, cy, spacing * 0.82)) {
          sites.push({ cx, cy });
          break;
        }
      }
    }
  }

  // Cobre os buracos: qualquer terra longe de todo terreno marcado ganha um por perto.
  const reach = cfg.post.claimRadius * 0.96;
  const gap = new Float64Array(w * h).fill(Infinity);
  const measure = (s: { cx: number; cy: number }) => {
    for (let i = 0; i < gap.length; i++) {
      const x = i % w;
      const y = (i - x) / w;
      gap[i] = Math.min(gap[i], (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y));
    }
  };
  sites.forEach(measure);
  for (;;) {
    let worst = -1;
    let worstD = reach * reach;
    for (let i = 0; i < gap.length; i++) {
      if (terrain[i] !== LAND || gap[i] <= worstD) continue;
      worstD = gap[i];
      worst = i;
    }
    if (worst < 0) break;
    const wx = worst % w;
    const wy = (worst - wx) / w;
    let bestD = 24;
    let best: { cx: number; cy: number } | null = null;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = dx * dx + dy * dy;
        if (d >= bestD) continue;
        if (clearAround(terrain, w, h, wx + dx, wy + dy) && farFrom(wx + dx, wy + dy, 5)) {
          bestD = d;
          best = { cx: wx + dx, cy: wy + dy };
        }
      }
    }
    // Canto sem espaço para construir: aceita e segue adiante.
    gap[worst] = 0;
    if (best) {
      sites.push(best);
      measure(best);
    }
  }
  return sites;
}

export function coverage(terrain: Uint8Array, w: number, h: number, sites: GameMap['sites'], radius: number): number {
  let land = 0;
  let covered = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (terrain[y * w + x] !== LAND) continue;
      land++;
      if (sites.some((s) => (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) <= radius * radius)) covered++;
    }
  }
  return covered / land;
}

/** Tronos o mais longe possível uns dos outros: tenta cada terreno como ponto de partida. */
function pickThrones(sites: GameMap['sites'], empires: number, w: number, h: number): number[] | null {
  let best: number[] | null = null;
  let bestScore = 0;
  const step = Math.max(1, Math.floor(sites.length / 24));
  for (let start = 0; start < sites.length; start += step) {
    const chosen = [start];
    const dist = sites.map((s) => d2(s, sites[start]));
    let min = Infinity;
    while (chosen.length < empires) {
      let far = -1;
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i];
        const margin = Math.min(s.cx, s.cy, w - s.cx, h - s.cy);
        if (margin >= 4 && (far < 0 || dist[i] > dist[far])) far = i;
      }
      if (far < 0) return null;
      min = Math.min(min, dist[far]);
      chosen.push(far);
      for (let i = 0; i < sites.length; i++) dist[i] = Math.min(dist[i], d2(sites[i], sites[far]));
    }
    if (min > bestScore) {
      bestScore = min;
      best = chosen;
    }
  }
  return best;
}

function d2(a: { cx: number; cy: number }, b: { cx: number; cy: number }): number {
  return (a.cx - b.cx) * (a.cx - b.cx) + (a.cy - b.cy) * (a.cy - b.cy);
}

function placeNodes(
  terrain: Uint8Array,
  w: number,
  h: number,
  sites: GameMap['sites'],
  thrones: number[],
  cfg: Balance,
  rng: Rng,
): GameMap['nodes'] {
  const nodes: GameMap['nodes'] = [];
  const free = (cx: number, cy: number) => {
    if (cx < 1 || cy < 1 || cx >= w - 1 || cy >= h - 1 || terrain[cy * w + cx] !== LAND) return false;
    if (terrain[cy * w + cx - 1] !== LAND || terrain[cy * w + cx + 1] !== LAND) return false;
    for (const s of sites) {
      const dx = cx - s.cx;
      const dy = cy - s.cy;
      // Deixa livre a construção e o corredor até o terreno de baixo.
      if (dx * dx + dy * dy < 5) return false;
      if (Math.abs(dx) <= 1 && dy > 0 && dy <= 3) return false;
    }
    return nodes.every((n) => Math.abs(n.cx - cx) + Math.abs(n.cy - cy) >= 2);
  };
  const scatter = (kind: ResourceKind, s: { cx: number; cy: number }, amount: number, rMin: number, rMax: number) => {
    for (let k = 0; k < amount; k++) {
      for (let t = 0; t < 40; t++) {
        const dx = rng.range(-rMax, rMax);
        const dy = rng.range(-rMax, rMax);
        const d = dx * dx + dy * dy;
        if (d < rMin * rMin || d > rMax * rMax) continue;
        const cx = Math.floor(s.cx + 0.5 + dx);
        const cy = Math.floor(s.cy + 0.5 + dy);
        if (!free(cx, cy)) continue;
        nodes.push({ kind, cx, cy });
        break;
      }
    }
  };
  // Todo trono começa com o mesmo quintal: madeira perto, comida e pedra um pouco além.
  for (const t of thrones) {
    scatter('wood', sites[t], 3, 2.3, 3.8);
    scatter('wood', sites[t], 3, 3.5, 6);
    scatter('food', sites[t], 3, 3, 5.5);
    scatter('stone', sites[t], 2, 3.5, 6);
  }
  const bag: ResourceKind[] = ['wood', 'wood', 'food', 'stone'];
  for (let i = 0; i < sites.length; i++) {
    if (thrones.includes(i)) continue;
    const n = cfg.map.nodesPerSiteMin + rng.int(cfg.map.nodesPerSiteMax - cfg.map.nodesPerSiteMin + 1);
    const main = bag[rng.int(bag.length)];
    for (let k = 0; k < n; k++) scatter(k === n - 1 ? bag[rng.int(bag.length)] : main, sites[i], 1, 2.4, 4.6);
  }
  return nodes;
}

function placeDens(
  terrain: Uint8Array,
  w: number,
  h: number,
  sites: GameMap['sites'],
  thrones: number[],
  rng: Rng,
): GameMap['dens'] {
  const dens: GameMap['dens'] = [];
  const open = (x: number, y: number, minThrone: number) => {
    for (let yy = y - 1; yy <= y + 1; yy++) {
      for (let xx = x - 1; xx <= x + 1; xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h || terrain[yy * w + xx] !== LAND) return false;
      }
    }
    for (const s of sites) if ((s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) < 6) return false;
    for (const t of thrones) if (d2(sites[t], { cx: x, cy: y }) < minThrone * minThrone) return false;
    return dens.every((d) => (d.x - x) * (d.x - x) + (d.y - y) * (d.y - y) > 16);
  };
  // Um lobo ao alcance de cada trono, e o resto espalhado.
  for (const t of thrones) {
    for (let k = 0; k < 200; k++) {
      const x = Math.floor(sites[t].cx + rng.range(-8, 8));
      const y = Math.floor(sites[t].cy + rng.range(-8, 8));
      const d = d2(sites[t], { cx: x, cy: y });
      if (d < 72 && open(x, y, 5.5)) {
        dens.push({ x: x + 0.5, y: y + 0.5 });
        break;
      }
    }
  }
  const want = thrones.length * 3;
  for (let k = 0; k < 600 && dens.length < want; k++) {
    const x = rng.int(w);
    const y = rng.int(h);
    if (open(x, y, 7)) dens.push({ x: x + 0.5, y: y + 0.5 });
  }
  return dens;
}
