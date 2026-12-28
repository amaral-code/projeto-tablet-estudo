import { LANDS, type LandId } from '../config/lands';
import type { Balance } from '../config/balance';
import { BIOMES, FIELD, JUNGLE, LAVA } from '../config/biomes';
import { giantOf, SPECIES, SPECIES_IDS, type SpeciesId } from '../config/species';
import { surround } from './isles';
import { Rng, valueNoise } from './rng';
import { LAND, MOUNTAIN, WATER, type GameMap, type ResourceKind } from './types';
import { MAGMA, waterKinds } from './water';

/** O continente sozinho, antes de ganhar o mar em volta. */
export type Mainland = Omit<GameMap, 'main' | 'land' | 'isles'>;
/** Regiões do continente. A pré-histórica fica de fora: só existe na ilha dela. */
const MAINLAND_BIOMES = 5;

/**
 * Gera o mapa do rio: borda de água, rio de cima a baixo com passagens, mesas de pedra,
 * terrenos marcados espalhados por igual e recursos perto de cada um.
 */
export function generateMap(seed: number, empires: number, cfg: Balance): GameMap {
  const kind = landOf(seed, cfg);
  for (let attempt = 0; attempt < 60; attempt++) {
    // Costa muito recortada deixa cantos que nenhum posto alcança. Depois de insistir, aceita um pouco mais deles.
    const cover = attempt < 16 ? cfg.map.cover : cfg.map.coverSpare;
    const map = tryGenerate(seed + attempt * 7919, empires, cfg, cover, kind);
    if (map) return withFeras(surround({ ...map, seed }, cfg), cfg);
  }
  throw new Error(`mapa impossível para a semente ${seed} com ${empires} impérios`);
}

/** O jeito do terreno desta semente: a mesma receita, com outra água e outra pedra. */
export function landOf(seed: number, cfg: Balance): LandId {
  return cfg.map.lands[(seed >>> 0) % cfg.map.lands.length];
}

/** Sai na primeira tentativa? Só essas sementes entram nas listas: a partida abre rápido. */
export function easyMap(seed: number, empires: number, cfg: Balance): boolean {
  return tryGenerate(seed, empires, cfg, cfg.map.cover, landOf(seed, cfg)) !== null;
}

function tryGenerate(seed: number, empires: number, cfg: Balance, cover: number, kind: LandId): Mainland | null {
  const m = cfg.map;
  const area = m.cellsPerEmpire * empires;
  const w = Math.round(Math.sqrt(area * m.aspect));
  const h = Math.round(w / m.aspect);
  const rng = new Rng(seed);
  const terrain = carveTerrain(seed, w, h, m, kind);
  const homes = pickHomes(terrain, w, h, empires, cfg);
  if (!homes) return null;
  for (const c of homes) flatten(terrain, w, c, cfg);
  const biome = paintBiomes(seed, w, h, homes, rng);
  digLakes(seed, terrain, biome, w, h, homes, cfg);
  keepLargestLand(terrain, w, h);
  if (homes.some((c) => terrain[c.cy * w + c.cx] !== LAND)) return null;

  let conquerable = 0;
  for (let i = 0; i < terrain.length; i++) if (terrain[i] === LAND) conquerable++;
  if (conquerable < w * h * 0.62) return null;

  // As casas são sempre os primeiros terrenos da lista.
  const sites = placeSites(terrain, w, h, cfg, rng, homes);
  if (sites.length < empires * 4) return null;
  const thrones = homes.map((_, i) => i);
  if (coverage({ terrain, w, h, sites, thrones }, cfg) < cover) return null;

  const nodes = placeNodes(terrain, w, h, sites, thrones, cfg, rng);
  if (homes.some((c) => treesNear(nodes, c, cfg) < m.treesNearHome)) return null;
  const dens = placeDens(terrain, w, h, sites, thrones, biome, cfg, rng);
  if (dens.length < empires) return null;
  const water = waterKinds({ w, h, terrain, biome });
  const bridges = placeBridges(terrain, water, w, h, sites, thrones, nodes, cfg, rng);
  return { seed, w, h, terrain, biome, water, bridges, conquerable, sites, thrones, nodes, dens };
}

/** Lugares de ponte: rio estreito, chão firme nas duas margens e uma volta grande a pé entre elas. */
function placeBridges(
  terrain: Uint8Array,
  water: Uint8Array,
  w: number,
  h: number,
  sites: GameMap['sites'],
  thrones: number[],
  nodes: GameMap['nodes'],
  cfg: Balance,
  rng: Rng,
): GameMap['bridges'] {
  const found: { cells: number[]; pads: { x: number; y: number }[]; ends: number[] }[] = [];
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : terrain[y * w + x]);
  const free = (p: { x: number; y: number }) =>
    !thrones.some((t) => inBase(cfg, sites[t], p.x, p.y, 2)) &&
    sites.every((s) => (s.cx + 0.5 - p.x) * (s.cx + 0.5 - p.x) + (s.cy + 0.5 - p.y) * (s.cy + 0.5 - p.y) > 7) &&
    nodes.every((n) => (n.cx + 0.5 - p.x) * (n.cx + 0.5 - p.x) + (n.cy + 0.5 - p.y) * (n.cy + 0.5 - p.y) > 1.6);
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
  ]) {
    for (let y = 2; y < h - 3; y++) {
      for (let x = 2; x < w - 3; x++) {
        // `k` anda ao longo da ponte e `s` são as duas faixas dela.
        const cell = (k: number, s: number) => [x + dx * k + dy * s, y + dy * k + dx * s] as const;
        const land = (k: number) => [0, 1].every((s) => at(...cell(k, s)) === LAND);
        if (!land(0) || !land(-1) || land(1)) continue;
        let n = 1;
        while (n <= 4 && [0, 1].some((s) => at(...cell(n, s)) === WATER)) n++;
        if (n < 3 || n > 4 || !land(n) || !land(n + 1)) continue;
        const cells: number[] = [];
        let ok = true;
        for (let k = 1; k < n; k++) {
          for (const s of [0, 1]) {
            const [cx, cy] = cell(k, s);
            if (at(cx, cy) === LAND) continue;
            if (at(cx, cy) !== WATER || water[cy * w + cx] === MAGMA) ok = false;
            cells.push(cy * w + cx);
          }
        }
        const pad = (k: number) => ({ x: x + dx * k + 0.5 * dx + dy, y: y + dy * k + 0.5 * dy + dx });
        const pads = [pad(-0.6), pad(n + 0.6)];
        if (!ok || !pads.every(free)) continue;
        found.push({ cells, pads, ends: [y * w + x, (y + dy * n) * w + x + dx * n] });
      }
    }
  }
  const out: GameMap['bridges'] = [];
  for (const b of rng.shuffle(found)) {
    if (out.length >= cfg.map.bridgesMax) break;
    const far = out.every((o) => (o.pads[0].x - b.pads[0].x) * (o.pads[0].x - b.pads[0].x) + (o.pads[0].y - b.pads[0].y) * (o.pads[0].y - b.pads[0].y) > 64);
    if (far && !reaches(terrain, w, h, b.ends[0], b.ends[1], cfg.map.bridgeDetour)) out.push({ cells: b.cells, pads: b.pads });
  }
  return out;
}

/** Dá para ir de uma célula à outra a pé em até `max` passos? */
function reaches(terrain: Uint8Array, w: number, h: number, from: number, to: number, max: number): boolean {
  const seen = new Set([from]);
  let edge = [from];
  for (let k = 0; k < max && edge.length; k++) {
    const next: number[] = [];
    for (const c of edge) {
      const x = c % w;
      const y = (c - x) / w;
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) {
        if (n < 0 || seen.has(n) || terrain[n] !== LAND) continue;
        if (n === to) return true;
        seen.add(n);
        next.push(n);
      }
    }
    edge = next;
  }
  return false;
}

function carveTerrain(seed: number, w: number, h: number, m: Balance['map'], kind: LandId): Uint8Array {
  const terrain = new Uint8Array(w * h);
  const riverX = (y: number) => w * 0.5 + (valueNoise(seed + 11, 0.5, y * 0.075) - 0.5) * w * 0.62;
  const crossY = (x: number) => h * 0.5 + (valueNoise(seed + 17, x * 0.075, 0.5) - 0.5) * h * 0.3;
  const rock = m.mountainLevel + LANDS[kind].rock;
  const river = LANDS[kind].river;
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
      let bank = 9;
      if (river !== 'nenhum') {
        bank = Math.abs(x + 0.5 - rx);
        if (bank < m.riverHalfWidth && !ford) {
          terrain[i] = river === 'serra' ? MOUNTAIN : WATER;
          continue;
        }
      }
      if (river === 'dois') {
        const cross = Math.abs(y + 0.5 - crossY(x + 0.5));
        if (cross < m.riverHalfWidth && (x + 5) % m.fordEvery >= m.fordWidth) {
          terrain[i] = WATER;
          continue;
        }
        bank = Math.min(bank, cross);
      }
      if (kind === 'lago') {
        // Um lago de beira torta no meio: a volta é de todos.
        const dx = (x + 0.5 - w / 2) / (w * 0.2);
        const dy = (y + 0.5 - h / 2) / (h * 0.17);
        const d = Math.sqrt(dx * dx + dy * dy) + (valueNoise(seed + 19, x * 0.2, y * 0.2) - 0.5) * 0.6;
        if (d < 1) {
          terrain[i] = WATER;
          continue;
        }
        if (d < 1.4) bank = 0;
      }
      if (bank > 3.2 && edge > 4 && valueNoise(seed + 29, x * 0.19, y * 0.19) > rock) terrain[i] = MOUNTAIN;
    }
  }
  return terrain;
}

/** Cada casa nasce numa região: a fronteira entre elas é torta, feita com ruído. */
function paintBiomes(seed: number, w: number, h: number, homes: GameMap['sites'], rng: Rng): Uint8Array {
  const biome = new Uint8Array(w * h);
  // Todos os biomas aparecem antes de algum repetir; o campo é o que repete primeiro.
  const kinds: number[] = [];
  while (kinds.length < homes.length) {
    const round = rng.shuffle([1, 2, 3, 4]);
    kinds.push(FIELD, ...round);
  }
  const mine = rng.shuffle(kinds.slice(0, homes.length));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const wx = x + (valueNoise(seed + 51, x * 0.13, y * 0.13) - 0.5) * 9;
      const wy = y + (valueNoise(seed + 67, x * 0.13, y * 0.13) - 0.5) * 9;
      let best = 0;
      let bestD = Infinity;
      for (let k = 0; k < homes.length; k++) {
        const d = (homes[k].cx - wx) * (homes[k].cx - wx) + (homes[k].cy - wy) * (homes[k].cy - wy);
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      biome[y * w + x] = mine[best];
    }
  }
  return biome;
}

/** A selva ganha lagoas e o vulcão ganha poças de lava. Na regra, tudo é água: não se atravessa. */
function digLakes(seed: number, terrain: Uint8Array, biome: Uint8Array, w: number, h: number, homes: GameMap['sites'], cfg: Balance): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (terrain[i] !== LAND || (biome[i] !== JUNGLE && biome[i] !== LAVA)) continue;
      if (homes.some((c) => inBase(cfg, c, x, y, 3))) continue;
      if (valueNoise(seed + 83, x * 0.27, y * 0.27) > 0.79) terrain[i] = WATER;
    }
  }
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

export function placeSites(terrain: Uint8Array, w: number, h: number, cfg: Balance, rng: Rng, homes: GameMap['sites']): GameMap['sites'] {
  const spacing = cfg.map.siteSpacing;
  const sites: GameMap['sites'] = homes.slice();
  const farFrom = (cx: number, cy: number, min: number) =>
    homes.every((c) => !inBase(cfg, c, cx, cy, 2)) &&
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
  // Só o chão que ainda está longe de tudo: a lista encolhe a cada terreno novo.
  let bare: number[] = [];
  for (let i = 0; i < gap.length; i++) if (terrain[i] === LAND) bare.push(i);
  const extra = cfg.throne.claimRadius - cfg.post.claimRadius;
  const measure = (s: { cx: number; cy: number }, i: number) => {
    // A casa alcança mais longe que um posto: conta a folga dela.
    const bonus = i < homes.length ? extra : 0;
    for (const i of bare) {
      const x = i % w;
      const y = (i - x) / w;
      const d = Math.max(0, Math.sqrt((s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y)) - bonus);
      gap[i] = Math.min(gap[i], d * d);
    }
  };
  sites.forEach(measure);
  for (;;) {
    let worst = -1;
    let worstD = reach * reach;
    bare = bare.filter((i) => gap[i] > reach * reach);
    for (const i of bare) {
      if (gap[i] <= worstD) continue;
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
      measure(best, sites.length - 1);
    }
  }
  return sites;
}

/** Parte da terra que algum terreno marcado alcança. */
export function coverage(map: Pick<GameMap, 'terrain' | 'w' | 'h' | 'sites' | 'thrones'>, cfg: Balance): number {
  const { terrain, w, h, sites, thrones } = map;
  let land = 0;
  let covered = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (terrain[y * w + x] !== LAND) continue;
      land++;
      const hit = sites.some((s, i) => {
        const r = i < thrones.length ? cfg.throne.claimRadius : cfg.post.claimRadius;
        return (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) <= r * r;
      });
      if (hit) covered++;
    }
  }
  return covered / land;
}

/** Dentro da base (muralha inclusa), com `pad` células de folga. */
export function inBase(cfg: Balance, c: { cx: number; cy: number }, x: number, y: number, pad = 0): boolean {
  const b = cfg.wall;
  return Math.abs(x - c.cx) <= b.side + pad && y >= c.cy - b.up - pad && y <= c.cy + b.down + pad;
}

/** Casas o mais longe possível umas das outras, só onde cabe a base inteira: tenta vários pontos de partida. */
function pickHomes(terrain: Uint8Array, w: number, h: number, empires: number, cfg: Balance): GameMap['sites'] | null {
  const b = cfg.wall;
  const spots: GameMap['sites'] = [];
  const box = (b.side * 2 + 5) * (b.up + b.down + 5);
  for (let cy = b.up + 3; cy < h - b.down - 3; cy += 2) {
    for (let cx = b.side + 3; cx < w - b.side - 3; cx += 2) {
      let land = 0;
      for (let y = cy - b.up - 2; y <= cy + b.down + 2; y++) {
        for (let x = cx - b.side - 2; x <= cx + b.side + 2; x++) if (terrain[y * w + x] === LAND) land++;
      }
      if (land >= box * cfg.map.homeLand) spots.push({ cx, cy });
    }
  }
  let best: GameMap['sites'] | null = null;
  let bestScore = 0;
  const step = Math.max(1, Math.floor(spots.length / 24));
  for (let start = 0; start < spots.length; start += step) {
    const chosen = [spots[start]];
    const dist = spots.map((s) => d2(s, spots[start]));
    let min = Infinity;
    while (chosen.length < empires) {
      let far = 0;
      for (let i = 1; i < spots.length; i++) if (dist[i] > dist[far]) far = i;
      min = Math.min(min, dist[far]);
      if (min <= bestScore) break;
      chosen.push(spots[far]);
      for (let i = 0; i < spots.length; i++) dist[i] = Math.min(dist[i], d2(spots[i], spots[far]));
    }
    if (chosen.length === empires && min > bestScore) {
      bestScore = min;
      best = chosen;
    }
  }
  // Duas bases nunca encostam: entre as muralhas sempre passa um bando.
  const lane = cfg.map.homeLane;
  const apart = (p: GameMap['sites'][number], q: GameMap['sites'][number]) => p === q || Math.abs(p.cx - q.cx) >= b.side * 2 + lane || Math.abs(p.cy - q.cy) >= b.up + b.down + lane;
  return best && best.every((p) => best!.every((q) => apart(p, q))) ? best : null;
}

/** Chão firme em toda a base e numa faixa em volta: água e rocha não atrapalham a muralha. */
function flatten(terrain: Uint8Array, w: number, c: { cx: number; cy: number }, cfg: Balance): void {
  const b = cfg.wall;
  for (let y = c.cy - b.up - 1; y <= c.cy + b.down + 2; y++) {
    for (let x = c.cx - b.side - 1; x <= c.cx + b.side + 1; x++) terrain[y * w + x] = LAND;
  }
}

function d2(a: { cx: number; cy: number }, b: { cx: number; cy: number }): number {
  return (a.cx - b.cx) * (a.cx - b.cx) + (a.cy - b.cy) * (a.cy - b.cy);
}

export function placeNodes(
  terrain: Uint8Array,
  w: number,
  h: number,
  sites: GameMap['sites'],
  thrones: number[],
  cfg: Balance,
  rng: Rng,
  perSite: readonly [number, number] = [cfg.map.nodesPerSiteMin, cfg.map.nodesPerSiteMax],
): GameMap['nodes'] {
  const nodes: GameMap['nodes'] = [];
  const free = (cx: number, cy: number) => {
    // A base fica livre: muralha, torres e terrenos de obra precisam do espaço.
    for (const t of thrones) if (inBase(cfg, sites[t], cx, cy, 1)) return false;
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
  const scatter = (kind: ResourceKind, s: { cx: number; cy: number }, amount: number, rMin: number, rMax: number, tries = 40) => {
    for (let k = 0; k < amount; k++) {
      for (let t = 0; t < tries; t++) {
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
  // Toda casa começa com a mesma coisa em volta da base.
  for (const t of thrones) {
    for (const kind of ['wood', 'food', 'stone'] as const) {
      const c = cfg.map.start[kind];
      scatter(kind, sites[t], c.count, c.from, c.to, 160);
    }
  }
  // Casa apertada entre rio e rocha: procura chão célula por célula até ter as árvores do começo.
  const { from, to } = cfg.map.start.wood;
  for (const t of thrones) {
    const { cx, cy } = sites[t];
    let trees = treesNear(nodes, sites[t], cfg);
    for (let r = Math.floor(from); r <= to + 2 && trees < cfg.map.treesNearHome; r++) {
      for (let y = cy - r; y <= cy + r && trees < cfg.map.treesNearHome; y++) {
        for (const x of Math.abs(y - cy) === r ? Array.from({ length: r * 2 + 1 }, (_, i) => cx - r + i) : [cx - r, cx + r]) {
          if (trees >= cfg.map.treesNearHome || (x - cx) * (x - cx) + (y - cy) * (y - cy) > to * to || !free(x, y)) continue;
          nodes.push({ kind: 'wood', cx: x, cy: y });
          trees++;
        }
      }
    }
  }
  const bag: ResourceKind[] = ['wood', 'wood', 'food', 'stone'];
  for (let i = 0; i < sites.length; i++) {
    if (thrones.includes(i)) continue;
    const n = perSite[0] + rng.int(perSite[1] - perSite[0] + 1);
    const main = bag[rng.int(bag.length)];
    for (let k = 0; k < n; k++) scatter(k === n - 1 ? bag[rng.int(bag.length)] : main, sites[i], 1, 2.4, 4.6);
  }
  return nodes;
}

/** Árvores ao alcance de quem acabou de nascer nesta casa. */
export function treesNear(nodes: GameMap['nodes'], home: { cx: number; cy: number }, cfg: Balance): number {
  const r = cfg.map.start.wood.to;
  return nodes.filter((n) => n.kind === 'wood' && (n.cx - home.cx) * (n.cx - home.cx) + (n.cy - home.cy) * (n.cy - home.cy) <= r * r).length;
}

/** O animal de cada região. A pré-histórica tem um gigante só dela. */
export function speciesOf(biome: number, giant: boolean): SpeciesId {
  const id = BIOMES[biome];
  return giant ? giantOf(id) : SPECIES_IDS.find((k) => SPECIES[k].biome === id && !SPECIES[k].onlyGiant && !SPECIES[k].fera)!;
}

/**
 * Uma fera em cada região que tem a sua, longe das casas. O sorteio é à parte: o resto do mapa nasce igual ao que era
 * antes de elas existirem.
 */
function withFeras(map: GameMap, cfg: Balance): GameMap {
  const { w, h, terrain, biome, land, sites, thrones, dens } = map;
  const rng = new Rng(map.seed * 17 + 5);
  for (const id of SPECIES_IDS) {
    if (!SPECIES[id].fera) continue;
    let best: { x: number; y: number } | null = null;
    let bestD = 0;
    for (let k = 0; k < 900; k++) {
      const x = 1 + rng.int(w - 2);
      const y = 1 + rng.int(h - 2);
      const i = y * w + x;
      if (land[i] !== 1 || BIOMES[biome[i]] !== SPECIES[id].biome) continue;
      if ([i - w - 1, i - w, i - w + 1, i - 1, i, i + 1, i + w - 1, i + w, i + w + 1].some((n) => terrain[n] !== LAND)) continue;
      if (sites.some((s) => (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) < 6)) continue;
      if (thrones.some((t) => inBase(cfg, sites[t], x, y, 4))) continue;
      // Longe do gigante e dos outros bichos: cada um tem o seu canto.
      let d = Infinity;
      for (const o of dens) d = Math.min(d, (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y));
      if (d < 9) continue;
      for (const t of thrones) d = Math.min(d, d2(sites[t], { cx: x, cy: y }));
      if (d > bestD) {
        bestD = d;
        best = { x, y };
      }
    }
    if (best) dens.push({ x: best.x + 0.5, y: best.y + 0.5, species: id, giant: false, fera: true });
  }
  return map;
}

function placeDens(
  terrain: Uint8Array,
  w: number,
  h: number,
  sites: GameMap['sites'],
  thrones: number[],
  biome: Uint8Array,
  cfg: Balance,
  rng: Rng,
): GameMap['dens'] {
  const dens: GameMap['dens'] = [];
  const add = (x: number, y: number, giant: boolean) => dens.push({ x: x + 0.5, y: y + 0.5, species: speciesOf(biome[y * w + x], giant), giant });
  const open = (x: number, y: number, minThrone: number) => {
    for (let yy = y - 1; yy <= y + 1; yy++) {
      for (let xx = x - 1; xx <= x + 1; xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h || terrain[yy * w + xx] !== LAND) return false;
      }
    }
    for (const s of sites) if ((s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) < 6) return false;
    for (const t of thrones) if (inBase(cfg, sites[t], x, y, minThrone)) return false;
    return dens.every((d) => (d.x - x) * (d.x - x) + (d.y - y) * (d.y - y) > 16);
  };
  // Um animal ao alcance de cada casa, e o resto espalhado.
  for (const t of thrones) {
    for (let k = 0; k < 200; k++) {
      const x = Math.floor(sites[t].cx + rng.range(-cfg.wall.side - cfg.map.denReach, cfg.wall.side + cfg.map.denReach));
      const y = Math.floor(sites[t].cy + rng.range(-cfg.wall.up - cfg.map.denReach, cfg.wall.down + cfg.map.denReach));
      if (open(x, y, 3)) {
        add(x, y, false);
        break;
      }
    }
  }
  // Um gigante por região, o mais longe das casas que der.
  for (let b = 0; b < MAINLAND_BIOMES; b++) {
    let best: { x: number; y: number } | null = null;
    let bestD = 0;
    for (let k = 0; k < 1200; k++) {
      const x = rng.int(w);
      const y = rng.int(h);
      // Região apertada: na segunda metade das tentativas aceita mais perto de uma base.
      if (biome[y * w + x] !== b || !open(x, y, k < 600 || best ? 4 : 1)) continue;
      let d = Infinity;
      for (const t of thrones) d = Math.min(d, d2(sites[t], { cx: x, cy: y }));
      if (d > bestD) {
        bestD = d;
        best = { x, y };
      }
    }
    if (best) add(best.x, best.y, true);
  }
  const want = thrones.length * 5;
  for (let k = 0; k < 600 && dens.length < want; k++) {
    const x = rng.int(w);
    const y = rng.int(h);
    if (open(x, y, 5)) add(x, y, false);
  }
  return dens;
}
