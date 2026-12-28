import type { Balance } from '../config/balance';
import { ANCIENT, DESERT, JUNGLE, LAVA, SNOW } from '../config/biomes';
import { placeNodes, placeSites, speciesOf, type Mainland } from './map';
import { Rng, valueNoise } from './rng';
import { LAND, MOUNTAIN, WATER, type GameMap } from './types';
import { waterKinds } from './water';

interface Isle {
  biome: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/**
 * Põe o continente no meio do mar e espalha ilhas em volta. O continente entra célula por célula como nasceu:
 * a mesma semente continua dando as mesmas casas, postos e recursos de antes.
 */
export function surround(c: Mainland, cfg: Balance): GameMap {
  const { side, top } = cfg.isles;
  const w = c.w + side * 2;
  const h = c.h + top * 2;
  const main = { x: side, y: top, w: c.w, h: c.h };
  const rng = new Rng(c.seed * 13 + 71);
  const terrain = new Uint8Array(w * h).fill(WATER);
  const biome = new Uint8Array(w * h);
  const isles = plan(main, w, h, cfg, rng);
  const extra = beaches(c, cfg);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const cx = Math.min(c.w - 1, Math.max(0, x - side));
      const cy = Math.min(c.h - 1, Math.max(0, y - top));
      const inside = cx === x - side && cy === y - top;
      if (inside) terrain[i] = c.terrain[cy * c.w + cx];
      // O clima do mar é o da terra mais perto dele.
      biome[i] = c.biome[cy * c.w + cx];
      if (inside) continue;
      let best = Math.sqrt((x - side - cx) * (x - side - cx) + (y - top - cy) * (y - top - cy));
      for (const k of isles) {
        const d = (Math.sqrt(reach(k, x, y)) - 1) * Math.min(k.rx, k.ry);
        if (d >= best) continue;
        best = d;
        biome[i] = k.biome;
      }
    }
  }
  for (const i of extra) terrain[i] = LAND;
  const land = new Uint8Array(w * h);
  for (let i = 0; i < land.length; i++) if (terrain[i] === LAND) land[i] = 1;

  const shift = <T extends { cx: number; cy: number }>(k: T): T => ({ ...k, cx: k.cx + side, cy: k.cy + top });
  const map: GameMap = {
    ...c,
    w,
    h,
    terrain,
    biome,
    water: new Uint8Array(0),
    bridges: c.bridges.map((b) => ({
      cells: b.cells.map((k) => (Math.floor(k / c.w) + top) * w + (k % c.w) + side),
      pads: b.pads.map((p) => ({ x: p.x + side, y: p.y + top })),
    })),
    sites: c.sites.map(shift),
    nodes: c.nodes.map(shift),
    dens: c.dens.map((d) => ({ ...d, x: d.x + side, y: d.y + top })),
    conquerable: c.conquerable + extra.length,
    main,
    land,
    isles: [],
  };
  // Ponte erguida é chão do continente. Antes disso a célula é água, e ninguém pergunta por ela.
  for (const b of map.bridges) for (const k of b.cells) land[k] = 1;
  const off = away(map, cfg);
  isles.forEach((k) => raise(map, k, cfg, rng, off));
  map.water = waterKinds(map);
  return map;
}

/** Língua de areia que avança sobre o mar, só na frente de terra firme e só até onde algum posto alcança. */
function beaches(c: Mainland, cfg: Balance): number[] {
  const { side, top, coast } = cfg.isles;
  const w = c.w + side * 2;
  const h = c.h + top * 2;
  const wide = Math.ceil(coast);
  const reached = (x: number, y: number) =>
    c.sites.some((s, i) => {
      const r = c.thrones.includes(i) ? cfg.throne.claimRadius : cfg.post.claimRadius;
      return (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) <= r * r;
    });
  const maybe = new Set<number>();
  for (let y = -wide; y < c.h + wide; y++) {
    for (let x = -wide; x < c.w + wide; x++) {
      const cx = Math.min(c.w - 1, Math.max(0, x));
      const cy = Math.min(c.h - 1, Math.max(0, y));
      if ((cx === x && cy === y) || c.terrain[cy * c.w + cx] !== LAND) continue;
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (d <= valueNoise(c.seed + 263, x * 0.21 + 40, y * 0.21 + 40) * (coast + 0.8) && reached(x, y)) maybe.add((y + top) * w + x + side);
    }
  }
  // Só vale o que encosta no continente ou em outra areia que encosta.
  const out: number[] = [];
  const old = (i: number) => {
    const x = (i % w) - side;
    const y = Math.floor(i / w) - top;
    return x >= 0 && y >= 0 && x < c.w && y < c.h && c.terrain[y * c.w + x] === LAND;
  };
  const queue = [...maybe].filter((i) => [i - 1, i + 1, i - w, i + w].some(old));
  const seen = new Set(queue);
  while (queue.length) {
    const i = queue.pop()!;
    out.push(i);
    for (const n of [i - 1, i + 1, i - w, i + w]) {
      if (!maybe.has(n) || seen.has(n) || n < 0 || n >= w * h) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return out;
}

/** 1 nas células longe o bastante do continente para uma ilha: o canal acompanha a curva das duas praias. */
function away(map: GameMap, cfg: Balance): Uint8Array {
  const { w, h, terrain } = map;
  const out = new Uint8Array(w * h).fill(1);
  const r = cfg.isles.channel;
  const n = Math.ceil(r);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (terrain[y * w + x] === WATER) continue;
      for (let yy = Math.max(0, y - n); yy <= Math.min(h - 1, y + n); yy++) {
        for (let xx = Math.max(0, x - n); xx <= Math.min(w - 1, x + n); xx++) if ((xx - x) * (xx - x) + (yy - y) * (yy - y) < r * r) out[yy * w + xx] = 0;
      }
    }
  }
  return out;
}

/** Água fora do continente: é nela que o bando entra na jangada junto com o herói. */
export function openSea(map: GameMap, x: number, y: number): boolean {
  const { main } = map;
  return x < main.x + 2 || y < main.y + 2 || x >= main.x + main.w - 2 || y >= main.y + main.h - 2;
}

/** Distância ao quadrado do meio da ilha, com 1 na beira da elipse. */
function reach(k: Isle, x: number, y: number): number {
  const dx = (x + 0.5 - k.x) / k.rx;
  const dy = (y + 0.5 - k.y) / k.ry;
  return dx * dx + dy * dy;
}

/** Onde fica cada ilha: a pré-histórica numa ponta do mapa, outra na ponta oposta e o resto dos lados. */
function plan(main: GameMap['main'], w: number, h: number, cfg: Balance, rng: Rng): Isle[] {
  const c = cfg.isles;
  const out: Isle[] = [];
  if (!c.on) return out;
  const north = rng.chance(0.5);
  // Gelo e deserto vêm primeiro na fila, e todos aparecem antes de algum repetir.
  const kinds: number[] = [];
  const next = (): number => {
    if (kinds.length === 0) kinds.push(...rng.shuffle([JUNGLE, LAVA, DESERT, SNOW]), ...rng.shuffle([SNOW, DESERT]));
    return kinds.pop()!;
  };
  const across = Math.max(1, Math.round(main.w / 62));
  for (const up of [true, false]) {
    for (let i = 0; i < across; i++) {
      const old = up === north && i === 0;
      const s = old ? c.ancient : c.end;
      const lane = main.w / across;
      const free = Math.max(0, lane / 2 - s.rx);
      out.push({
        biome: old ? ANCIENT : next(),
        x: main.x + lane * (i + 0.5) + rng.range(-free, free) * 0.7,
        y: up ? main.y - c.gap - s.ry : main.y + main.h + c.gap + s.ry,
        rx: s.rx,
        ry: s.ry,
      });
    }
  }
  const down = Math.max(1, Math.round(main.h / c.every));
  for (const left of [true, false]) {
    for (let i = 0; i < down; i++) {
      const lane = main.h / down;
      const free = Math.max(0, lane / 2 - c.flank.ry - 2);
      out.push({
        biome: next(),
        x: left ? main.x - c.gap - c.flank.rx : main.x + main.w + c.gap + c.flank.rx,
        y: main.y + lane * (i + 0.5) + rng.range(-free, free),
        rx: c.flank.rx,
        ry: c.flank.ry,
      });
    }
  }
  // Nunca fora do mapa.
  for (const k of out) {
    k.x = Math.min(w - k.rx - 1, Math.max(k.rx + 1, k.x));
    k.y = Math.min(h - k.ry - 1, Math.max(k.ry + 1, k.y));
  }
  return out;
}

/** O contorno da ilha e os terrenos de posto dela. `salt` muda o desenho da costa. */
function shape(map: GameMap, k: Isle, cfg: Balance, rng: Rng, salt: number, off: Uint8Array): { mask: Uint8Array; sites: GameMap['sites']; cells: number } {
  const { w, h } = map;
  const mask = new Uint8Array(w * h).fill(WATER);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!off[y * w + x]) continue;
      const d = reach(k, x, y);
      if (d + (valueNoise(salt, x * 0.3, y * 0.3) - 0.5) * 0.72 < 1) mask[y * w + x] = d < 0.62 && valueNoise(salt + 9, x * 0.31, y * 0.31) > 0.8 ? MOUNTAIN : LAND;
    }
  }
  // O vulcão velho, no meio da ilha pré-histórica: três células de largura por duas de fundo.
  if (k.biome === ANCIENT) {
    const cx = Math.floor(k.x);
    const cy = Math.floor(k.y);
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) mask[y * w + x] = y >= cy - 1 && y <= cy && Math.abs(x - cx) <= 1 ? MOUNTAIN : LAND;
  }
  keepBiggest(mask, w, h);
  // Ponta de praia que nenhum posto alcança vira mar: toda a terra da ilha dá para conquistar.
  const r2 = cfg.post.claimRadius * cfg.post.claimRadius;
  const spots = placeSites(mask, w, h, cfg, rng, []);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== LAND) continue;
    const x = i % w;
    const y = (i - x) / w;
    if (!spots.some((s) => (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) <= r2)) mask[i] = WATER;
  }
  keepBiggest(mask, w, h);
  let cells = 0;
  for (const c of mask) if (c === LAND) cells++;
  return { mask, sites: spots.filter((s) => mask[s.cy * w + s.cx] === LAND), cells };
}

/** Ergue a ilha: costa torta, um pouco de rocha, terrenos, recursos e animais. */
function raise(map: GameMap, k: Isle, cfg: Balance, rng: Rng, off: Uint8Array): void {
  const { w, h } = map;
  const c = cfg.isles;
  const salt = map.seed + 401 + map.isles.length * 97;
  // Costa que comeu ilha demais é desenhada de novo.
  let best = shape(map, k, cfg, rng, salt, off);
  for (let t = 1; t < 5 && best.cells < c.fill * 3.1416 * k.rx * k.ry; t++) {
    const next = shape(map, k, cfg, rng, salt + t * 1009, off);
    if (next.cells > best.cells) best = next;
  }
  const { mask, sites } = best;
  const land = map.isles.length + 2;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === WATER) continue;
    map.terrain[i] = mask[i];
    map.biome[i] = k.biome;
    if (mask[i] !== LAND) continue;
    map.land[i] = land;
    map.conquerable++;
  }
  const nodes = placeNodes(mask, w, h, sites, [], cfg, rng, [c.nodesMin, c.nodesMax]);
  map.sites.push(...sites);
  map.nodes.push(...nodes);
  const old = k.biome === ANCIENT;
  const homes: { x: number; y: number }[] = [];
  const want = (old ? c.densAncient + 1 : c.dens);
  for (let t = 0; t < 900 && homes.length < want; t++) {
    const x = Math.floor(k.x + rng.range(-k.rx, k.rx));
    const y = Math.floor(k.y + rng.range(-k.ry, k.ry));
    let free = true;
    for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (xx < 0 || yy < 0 || xx >= w || yy >= h || mask[yy * w + xx] !== LAND) free = false;
    if (!free || sites.some((s) => (s.cx - x) * (s.cx - x) + (s.cy - y) * (s.cy - y) < 6)) continue;
    if (homes.some((d) => (d.x - x) * (d.x - x) + (d.y - y) * (d.y - y) < (t < 500 ? 16 : 6))) continue;
    // O primeiro da ilha pré-histórica é o gigante dela.
    const giant = old && homes.length === 0;
    homes.push({ x, y });
    map.dens.push({ x: x + 0.5, y: y + 0.5, species: speciesOf(k.biome, giant), giant, isle: true });
  }
  map.isles.push({ land, biome: k.biome, x: k.x, y: k.y });
}

/** Só o maior pedaço fica: ilhota solta não conta como terra. A rocha encostada nele também fica. */
function keepBiggest(mask: Uint8Array, w: number, h: number): void {
  const group = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  for (let s = 0; s < mask.length; s++) {
    if (mask[s] !== LAND || group[s] >= 0) continue;
    const id = sizes.length;
    const list = [s];
    group[s] = id;
    for (let k = 0; k < list.length; k++) {
      const x = list[k] % w;
      const y = (list[k] - x) / w;
      for (const n of [x > 0 ? list[k] - 1 : -1, x < w - 1 ? list[k] + 1 : -1, y > 0 ? list[k] - w : -1, y < h - 1 ? list[k] + w : -1]) {
        if (n < 0 || mask[n] !== LAND || group[n] >= 0) continue;
        group[n] = id;
        list.push(n);
      }
    }
    sizes.push(list.length);
  }
  const best = sizes.indexOf(Math.max(...sizes));
  for (let i = 0; i < mask.length; i++) if (mask[i] === LAND && group[i] !== best) mask[i] = WATER;
  for (let i = 0; i < mask.length; i++) if (mask[i] === MOUNTAIN && ![i - 1, i + 1, i - w, i + w].some((n) => mask[n] !== WATER)) mask[i] = WATER;
}
