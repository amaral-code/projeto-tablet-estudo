// O Andarilho sem tela: o herói tenta pisar em todas as células de terra usando só { dx, dy },
// e uma varredura geométrica procura bolsões, terrenos marcados e recursos fora de alcance.
// Exemplo: npx tsx tools/qa/andarilho.ts            (mapa oficial + sementes 1 a 5)
//          npx tsx tools/qa/andarilho.ts 7 12 99    (só essas sementes)
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { CIVS } from '../../src/config/civs';
import { PHASE1 } from '../../src/config/empires';
import { createMatch, step } from '../../src/sim/match';
import { LAND, NEUTRAL, type Command, type Match, type Unit } from '../../src/sim/types';
import { heroOf, padOf, settle } from '../../src/sim/units';

const civs = Object.keys(CIVS) as (keyof typeof CIVS)[];
const args = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n));
const seeds = args.length ? args : [PHASE1.mapSeed, 1, 2, 3, 4, 5];
// Sem relógio nem vitória: o passeio não pode acabar no meio.
const cfg = { ...BALANCE, match: { ...BALANCE.match, durationSec: 1e9, winShare: 2 } };
const RES = 10;
const R = BALANCE.hero.radius;
const NODE_R = BALANCE.nodes.radius + R;
const SITE_R = BALANCE.building.solidRadius + R;
const REACH = BALANCE.hero.reach;
const PAD_R = BALANCE.pad.radius;

const make = (mapSeed: number): Match =>
  createMatch(
    { mapSeed, seed: mapSeed, empires: Array.from({ length: PHASE1.empires }, (_, i) => ({ civ: civs[i % civs.length], bot: i > 0 })) },
    cfg,
  );
const f = (v: number) => v.toFixed(2);

// ------------------------------------------------------------ passeio

function walk(mapSeed: number) {
  const m = make(mapSeed);
  const { w, h, terrain } = m.map;
  const hero = heroOf(m, 0);
  const visited = new Uint8Array(w * h);
  const gaveUp = new Uint8Array(w * h);
  const stuck: string[] = [];
  const underSite = (x: number, y: number) => m.sites.some((s) => s.owner !== NEUTRAL && Math.hypot(s.x - x, s.y - y) < SITE_R);
  // Célula toda debaixo de construção não é alvo: ninguém pisa no centro dela.
  for (let c = 0; c < w * h; c++) if (underSite((c % w) + 0.5, Math.floor(c / w) + 0.5)) gaveUp[c] = 1;
  let trapped = 0;
  let wet = 0;
  let maxPen = 0;
  let penWhere = '';
  let meters = 0;
  const trail: [number, number][] = [];

  const tick = (cmd: Command): void => {
    const e = m.empires[0];
    // Vida cheia e bolso vazio: não morre e não gasta em obra ao passar.
    hero.hp = hero.maxHp;
    e.wood = e.stone = e.food = 0;
    for (const s of m.sites) if (s.owner !== NEUTRAL) s.hp = s.maxHp;
    const x0 = hero.x;
    const y0 = hero.y;
    step(m, [cmd]);
    meters += Math.hypot(hero.x - x0, hero.y - y0);
    const cx = Math.floor(hero.x);
    const cy = Math.floor(hero.y);
    visited[cy * w + cx] = 1;
    if (terrain[cy * w + cx] !== LAND) wet++;
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h || terrain[y * w + x] === LAND) continue;
        const pen = R - Math.hypot(hero.x - Math.min(x + 1, Math.max(x, hero.x)), hero.y - Math.min(y + 1, Math.max(y, hero.y)));
        if (pen > maxPen) {
          maxPen = pen;
          penWhere = `(${f(hero.x)}, ${f(hero.y)})`;
        }
      }
    }
  };

  /** Célula de terra não visitada mais próxima, andando pela terra. */
  const nextTarget = (): number => {
    const start = Math.floor(hero.y) * w + Math.floor(hero.x);
    const seen = new Uint8Array(w * h);
    const q = [start];
    seen[start] = 1;
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      if (terrain[c] === LAND && !visited[c] && !gaveUp[c]) return c;
      for (const n of [c - w, c + w, c - 1, c + 1]) {
        if (n < 0 || n >= w * h || seen[n] || terrain[n] !== LAND) continue;
        seen[n] = 1;
        q.push(n);
      }
    }
    return -1;
  };

  /** Quanto anda em cada uma das 8 direções, numa cópia do herói: zero em todas é prisão. */
  const escapes = (): number => {
    let open = 0;
    for (let k = 0; k < 8; k++) {
      const u: Unit = { ...hero };
      const dx = Math.cos((k * Math.PI) / 4);
      const dy = Math.sin((k * Math.PI) / 4);
      for (let t = 0; t < TICK_RATE; t++) {
        u.px = u.x;
        u.py = u.y;
        u.x += (dx * BALANCE.hero.speed) / TICK_RATE;
        u.y += (dy * BALANCE.hero.speed) / TICK_RATE;
        settle(m, u);
      }
      if (Math.hypot(u.x - hero.x, u.y - hero.y) > 1) open++;
    }
    return open;
  };

  const blocker = (): string => {
    const near: string[] = [];
    for (const n of m.nodes) if (n.left > 0 && Math.hypot(n.x - hero.x, n.y - hero.y) < NODE_R + 0.1) near.push(`recurso ${n.kind} (${n.cx},${n.cy})`);
    for (const s of m.sites) if (s.owner !== NEUTRAL && Math.hypot(s.x - hero.x, s.y - hero.y) < SITE_R + 0.1) near.push(`${s.throne ? 'trono' : 'posto'} (${s.cx},${s.cy})`);
    return near.join(' + ') || 'nada sólido ao lado';
  };

  for (let target = nextTarget(); target >= 0 && m.tick < 200000; target = nextTarget()) {
    const tx = (target % w) + 0.5;
    const ty = Math.floor(target / w) + 0.5;
    const path = m.paths.find(hero.x, hero.y, tx, ty);
    let at = 0;
    let dodge = 0;
    let side = 1;
    trail.length = 0;
    const limit = m.tick + TICK_RATE * (6 + (path?.length ?? 0) / 3);
    while (!visited[target] && m.tick < limit) {
      let gx = tx;
      let gy = ty;
      while (path && at < path.length) {
        const px = (path[at] % w) + 0.5;
        const py = Math.floor(path[at] / w) + 0.5;
        if (Math.hypot(px - hero.x, py - hero.y) > 0.45) {
          gx = px;
          gy = py;
          break;
        }
        at++;
      }
      let dx = gx - hero.x;
      let dy = gy - hero.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      if (dodge > 0) {
        dodge--;
        [dx, dy] = [-dy * side, dx * side];
      }
      tick({ dx, dy });
      // Parado colhendo ou brigando com bicho é esperado: não conta como prisão.
      if (m.events.some((e) => (e.type === 'gather' && e.empire === 0) || (e.type === 'hit' && e.by === hero.id))) {
        trail.length = 0;
        continue;
      }
      trail.push([hero.x, hero.y]);
      if (trail.length > TICK_RATE * 2) {
        const [ox, oy] = trail.shift()!;
        if (Math.hypot(hero.x - ox, hero.y - oy) < 0.5) {
          const open = escapes();
          if (open === 0) trapped++;
          stuck.push(`(${f(hero.x)}, ${f(hero.y)}) indo a (${target % w},${Math.floor(target / w)}), encostado em ${blocker()}, ${open}/8 direções saem`);
          trail.length = 0;
          side = -side;
          dodge = 18;
        }
      }
    }
    if (!visited[target]) gaveUp[target] = 1;
  }

  // O que sobrou: debaixo de construção, debaixo de recurso, ou sem explicação.
  let land = 0;
  let got = 0;
  const under = { building: 0, node: 0, other: [] as string[] };
  for (let c = 0; c < w * h; c++) {
    if (terrain[c] !== LAND) continue;
    land++;
    if (visited[c]) {
      got++;
      continue;
    }
    const x = (c % w) + 0.5;
    const y = Math.floor(c / w) + 0.5;
    if (m.sites.some((s) => s.owner !== NEUTRAL && Math.hypot(s.x - x, s.y - y) < SITE_R)) under.building++;
    else if (m.nodeAt[c] >= 0) under.node++;
    else under.other.push(`(${c % w},${Math.floor(c / w)})`);
  }
  return { m, land, got, visited, under, stuck, trapped, wet, maxPen, penWhere, meters, sec: m.tick / TICK_RATE };
}

// ------------------------------------------------------------ varredura geométrica

/** Pontos de 0,1 célula onde o centro do herói cabe, e a região ligada à frente do trono. */
function space(m: Match, built: boolean) {
  const { w, h, terrain } = m.map;
  const W = w * RES;
  const H = h * RES;
  const free = new Uint8Array(W * H).fill(1);
  const px = (i: number) => (i + 0.5) / RES;
  const block = (x0: number, y0: number, x1: number, y1: number, inside: (x: number, y: number) => boolean) => {
    for (let j = Math.max(0, Math.floor(y0 * RES)); j < Math.min(H, Math.ceil(y1 * RES)); j++) {
      for (let i = Math.max(0, Math.floor(x0 * RES)); i < Math.min(W, Math.ceil(x1 * RES)); i++) {
        if (inside(px(i), px(j))) free[j * W + i] = 0;
      }
    }
  };
  const disc = (cx: number, cy: number, r: number) => block(cx - r, cy - r, cx + r, cy + r, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < r * r);
  block(0, 0, w, h, (x, y) => x < 0.5 || y < 0.5 || x > w - 0.5 || y > h - 0.5);
  for (let c = 0; c < w * h; c++) {
    if (terrain[c] === LAND) continue;
    const x = c % w;
    const y = Math.floor(c / w);
    block(x - R, y - R, x + 1 + R, y + 1 + R, (a, b) => Math.hypot(a - Math.min(x + 1, Math.max(x, a)), b - Math.min(y + 1, Math.max(y, b))) < R);
  }
  for (const n of m.nodes) disc(n.x, n.y, NODE_R);
  for (const s of m.sites) if (built || s.owner !== NEUTRAL) disc(s.x, s.y, SITE_R);

  const comp = new Int32Array(W * H).fill(-1);
  const sizes: number[] = [];
  const first: number[] = [];
  for (let k = 0; k < W * H; k++) {
    if (!free[k] || comp[k] >= 0) continue;
    const id = sizes.length;
    const q = [k];
    comp[k] = id;
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      for (const n of [c - W, c + W, c % W ? c - 1 : -1, c % W < W - 1 ? c + 1 : -1]) {
        if (n < 0 || n >= W * H || !free[n] || comp[n] >= 0) continue;
        comp[n] = id;
        q.push(n);
      }
    }
    sizes.push(q.length);
    first.push(k);
  }
  const main = sizes.indexOf(Math.max(...sizes));
  /** Fração do disco que o herói alcança (e que passa na condição). */
  const cover = (cx: number, cy: number, r: number, ok: (x: number, y: number) => boolean): number => {
    let all = 0;
    let good = 0;
    for (let j = Math.floor((cy - r) * RES); j <= Math.ceil((cy + r) * RES); j++) {
      for (let i = Math.floor((cx - r) * RES); i <= Math.ceil((cx + r) * RES); i++) {
        if ((px(i) - cx) ** 2 + (px(j) - cy) ** 2 > r * r) continue;
        all++;
        if (i >= 0 && j >= 0 && i < W && j < H && comp[j * W + i] === main && ok(px(i), px(j))) good++;
      }
    }
    return good / all;
  };
  const pockets = sizes
    .map((n, id) => ({ area: n / (RES * RES), x: px(first[id] % W), y: px(Math.floor(first[id] / W)), id }))
    .filter((p) => p.id !== main && p.area >= 0.02);
  /** A célula tem algum ponto onde o centro do herói chega? */
  const reaches = (c: number): boolean => {
    const x = (c % w) * RES;
    const y = Math.floor(c / w) * RES;
    for (let j = y; j < y + RES; j++) for (let i = x; i < x + RES; i++) if (comp[j * W + i] === main) return true;
    return false;
  };
  const inMain = (x: number, y: number) => comp[Math.floor(y * RES) * W + Math.floor(x * RES)] === main;
  return { cover, pockets, reaches, inMain };
}

function geometry(m: Match) {
  const { w } = m.map;
  const nearIs = (id: number) => (x: number, y: number) => m.siteNear[Math.floor(y) * w + Math.floor(x)] === id;
  const out: Record<string, string[]> = {};
  for (const [label, built] of [['início', false], ['tudo construído', true]] as const) {
    const s = space(m, built);
    const bad: string[] = [];
    const res: string[] = [];
    for (const site of m.sites) {
      const p = padOf(m, site);
      // Terreno de posto só existe com o lugar vazio; o de torre e recrutar, com ele erguido.
      const pads: [string, number, number][] = [];
      if (!built && site.owner === NEUTRAL) pads.push(['posto', site.x, site.y]);
      if (built || site.owner !== NEUTRAL) pads.push(['torre/recrutar', p.x, p.y]);
      for (const [kind, x, y] of pads) {
        const part = s.cover(x, y, PAD_R, nearIs(site.id));
        if (part < 0.25) bad.push(`${kind} do lugar (${site.cx},${site.cy}): ${Math.round(part * 100)}% do disco serve`);
      }
    }
    for (const n of m.nodes) if (s.cover(n.x, n.y, REACH, () => true) === 0) res.push(`${n.kind} (${n.cx},${n.cy})`);
    out[`${label}: terrenos marcados ruins`] = bad;
    out[`${label}: recursos fora de alcance`] = res;
    const lost: string[] = [];
    for (let c = 0; c < m.map.terrain.length; c++) {
      const x = (c % w) + 0.5;
      const y = Math.floor(c / w) + 0.5;
      const covered = m.sites.some((q) => (built || q.owner !== NEUTRAL) && Math.hypot(q.x - x, q.y - y) < SITE_R);
      if (m.map.terrain[c] === LAND && !covered && m.nodeAt[c] < 0 && !s.reaches(c)) lost.push(`(${c % w},${Math.floor(c / w)})`);
    }
    out[`${label}: células livres sem acesso`] = lost;
    out[`${label}: bolsões isolados`] = s.pockets.map((p) => `(${f(p.x)}, ${f(p.y)}) área ${f(p.area)}`);
  }
  return out;
}

function canLeave(m: Match, from: Unit, free: (u: Unit) => boolean): boolean {
  for (let k = 0; k < 16; k++) {
    const u: Unit = { ...from };
    for (let t = 0; t < TICK_RATE * 2; t++) {
      u.px = u.x;
      u.py = u.y;
      u.x += (Math.cos((k * Math.PI) / 8) * BALANCE.hero.speed) / TICK_RATE;
      u.y += (Math.sin((k * Math.PI) / 8) * BALANCE.hero.speed) / TICK_RATE;
      settle(m, u);
    }
    if (free(u) && Math.hypot(u.x - from.x, u.y - from.y) > 1) return true;
  }
  return false;
}

/** O posto nasce com o herói em cima: para onde ele é empurrado? */
function buildOnHero(m: Match): string[] {
  const bad: string[] = [];
  const { w, terrain } = m.map;
  for (const site of m.sites) {
    if (site.owner !== NEUTRAL) continue;
    site.owner = 0;
    const s = space(m, false);
    let n = 0;
    let where = '';
    for (let a = 0; a < 48; a++) {
      for (const d of [0.05, 0.3, 0.6, 0.95]) {
        const u: Unit = { ...heroOf(m, 0), x: site.x + Math.cos((a * Math.PI) / 24) * d, y: site.y + Math.sin((a * Math.PI) / 24) * d };
        u.px = u.x;
        u.py = u.y;
        for (let t = 0; t < 10; t++) {
          settle(m, u);
          u.px = u.x;
          u.py = u.y;
        }
        const wet = terrain[Math.floor(u.y) * w + Math.floor(u.x)] !== LAND;
        // Folga de um décimo para o arredondamento da grade.
        const free = (q: Unit) => [-0.1, 0, 0.1].some((ox) => [-0.1, 0, 0.1].some((oy) => s.inMain(q.x + ox, q.y + oy)));
        // Só conta como preso se, com a física do jogo, nenhuma de 16 direções o tira dali em 2 s.
        if (wet || (!free(u) && !canLeave(m, u, free))) {
          n++;
          where = `(${f(u.x)}, ${f(u.y)})${wet ? ' na água' : ''}`;
        }
      }
    }
    if (n) bad.push(`posto (${site.cx},${site.cy}): ${n}/192 posições acabam presas, ex. ${where}`);
    site.owner = NEUTRAL;
  }
  return bad;
}

const list = (name: string, l: string[], max = 6) => console.log(`  ${name}: ${l.length}${l.length ? ' → ' + l.slice(0, max).join(' | ') : ''}`);
const t0 = Date.now();
for (const seed of seeds) {
  const r = walk(seed);
  console.log(`\nSemente ${seed}${seed === PHASE1.mapSeed ? ' (oficial)' : ''} ${r.m.map.w}x${r.m.map.h}`);
  console.log(`  terra ${r.land}, pisadas ${r.got} (${f((100 * r.got) / r.land)}%), ${Math.round(r.meters)} células andadas em ${Math.round(r.sec)} s de jogo`);
  console.log(`  não pisadas: ${r.under.building} sob construção, ${r.under.node} com recurso em cima, ${r.under.other.length} sem explicação ${r.under.other.slice(0, 10).join(' ')}`);
  console.log(`  passos dentro de água/montanha: ${r.wet}; maior invasão do corpo na borda: ${r.maxPen.toFixed(3)} célula ${r.penWhere}`);
  const initial = space(make(seed), false);
  console.log(`  das sem explicação, alcançáveis na geometria: ${r.under.other.filter((t) => { const [x, y] = t.slice(1, -1).split(',').map(Number); return initial.reaches(y * r.m.map.w + x); }).join(' ') || 'nenhuma'}`);
  list('posto erguido sobre o herói o prende (física do jogo, 16 direções)', buildOnHero(make(seed)));
  list(`preso > 2 s (sem saída nenhuma: ${r.trapped})`, r.stuck);
  for (const [name, l] of Object.entries(geometry(make(seed)))) list(name, l);
}
console.log(`\ntempo total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
