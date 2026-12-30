import type { BotMemory } from '../ai/bot';
import { TICK_RATE } from '../config/balance';
import type { Match } from '../sim/types';
import { Session, type Plan } from './session';

/** Muda quando o formato muda. Partida guardada em outro formato é descartada. */
const FORMAT = 14;

type Grid = Int8Array | Int16Array | Uint8Array | Uint16Array | Int32Array;
/** Listas por célula que mudam durante a partida. O resto do mapa nasce de novo da semente. */
const CELLS = ['owner', 'claim', 'nodeAt', 'nearBlocked', 'wallAt', 'road', 'tide'] as const;
const PATHS = ['blocked', 'float', 'building'] as const;
const PLAIN = ['tick', 'walls', 'bridges', 'rams', 'sites', 'nodes', 'units', 'empires', 'nextUnitId', 'wildRespawns', 'fires', 'orbs', 'orbNext', 'merchant', 'disaster', 'storm', 'boss', 'bossAt', 'hoard', 'hoardAt', 'wave', 'sharks', 'fallen', 'ship', 'shipAt', 'portals', 'portalAt', 'tatu', 'tatuAt', 'bossNth'] as const;

/** Listas de peças iguais entre si: a primeira conta a forma de todas. */
const PIECES = ['empires', 'units', 'sites', 'nodes'] as const;

/**
 * O que foi guardado tem tudo que esta versão espera? Campo novo nas regras, sem mudar `FORMAT`, abriria a partida com conta
 * quebrada (`undefined` vira `NaN`) e ninguém ficaria sabendo. Aqui ela é recusada, e o ouro dela é pago.
 */
function covers(now: unknown, kept: unknown): boolean {
  if (now === undefined || now === null || typeof now !== 'object' || Array.isArray(now)) return kept !== undefined || now === undefined;
  if (!kept || typeof kept !== 'object') return false;
  return Object.entries(now).every(([k, v]) => v === undefined || covers(v, (kept as Record<string, unknown>)[k]));
}

interface Packed {
  format: number;
  plan: Plan;
  /** Impressão digital do mapa: se uma versão nova desenhar outro mapa com a mesma semente, a partida não serve mais. */
  map: number;
  rng: number;
  cells: Record<string, string>;
  plain: Record<string, unknown>;
  bots: (BotMemory | null)[];
  history: { start: string; tick: string; cell: string; owner: string; last: number };
}

/** O que a tela inicial mostra sem abrir a partida. */
export interface Peek {
  sec: number;
  pct: number;
}

/** A partida inteira num texto: guardar e abrir de novo não muda nem um passo do que vem depois. */
export function pack(s: Session): string {
  const m = s.match;
  const cells: Record<string, string> = {};
  for (const k of CELLS) cells[k] = toText(squeeze(m[k]));
  for (const k of PATHS) cells[k] = toText(squeeze(m.paths[k]));
  const plain: Record<string, unknown> = {};
  for (const k of PLAIN) plain[k] = m[k];
  const h = s.history;
  const data: Packed = {
    format: FORMAT,
    plan: s.plan,
    map: mapPrint(m),
    rng: m.rng.state,
    cells,
    plain,
    bots: s.bots.map((b) => b?.dump() ?? null),
    history: { start: toText(h.start), tick: toText(gaps(h.tick)), cell: toText(Uint16Array.from(h.cell)), owner: toText(Int8Array.from(h.owner)), last: h.lastTick },
  };
  return JSON.stringify(data);
}

/** Devolve nulo se o texto estiver estragado ou for de outro formato. */
export function unpack(text: string): Session | null {
  try {
    const d = JSON.parse(text) as Packed;
    if (d.format !== FORMAT) return null;
    const s = new Session(d.plan);
    const m = s.match;
    if (d.map !== mapPrint(m)) return null;
    for (const k of PIECES) if (!covers(m[k][0], (d.plain[k] as object[])[0])) return null;
    for (const k of CELLS) fill(m[k], d.cells[k]);
    for (const k of PATHS) fill(m.paths[k], d.cells[k]);
    for (const k of PLAIN) {
      if (d.plain[k] === undefined) throw new Error(`falta ${k}`);
      (m as unknown as Record<string, unknown>)[k] = d.plain[k];
    }
    if (m.sites.length === 0 || m.empires.length !== d.plan.empires || m.bridges.length !== m.map.bridges.length) throw new Error('mapa diferente');
    if ([m.sites, m.nodes, m.units, m.empires].some((list) => list.some((x: unknown) => !x || typeof x !== 'object'))) throw new Error('peça estragada');
    m.byId = new Map(m.units.map((u) => [u.id, u]));
    if (m.empires.some((e) => !m.byId.has(e.heroId))) throw new Error('falta herói');
    m.rng.state = d.rng;
    d.bots.forEach((b, i) => b && s.bots[i]?.recall(b));
    const h = s.history;
    h.start = new Int8Array(bytes(d.history.start).buffer);
    h.tick = ungap(bytes(d.history.tick));
    h.cell = [...new Uint16Array(bytes(d.history.cell).buffer)];
    h.owner = [...new Int8Array(bytes(d.history.owner).buffer)];
    h.lastTick = d.history.last;
    return s;
  } catch {
    return null;
  }
}

/** O pouco que ainda se lê de uma partida guardada em formato antigo: o bastante para pagar o ouro dela. */
export function salvage(text: string, me: number): Pick<Match, 'tick'> & { best: number; houses: number } | null {
  try {
    const { plain } = JSON.parse(text) as { plain: { tick: number; empires: { bestShare: number; stats: { thronesTaken: number } }[] } };
    const e = plain.empires[me];
    const out = { tick: plain.tick, best: e.bestShare, houses: e.stats.thronesTaken };
    const sane = out.tick >= 0 && out.best >= 0 && out.best <= 1 && out.houses >= 0 && out.houses < 6;
    return sane ? out : null;
  } catch {
    return null;
  }
}

function mapPrint(m: Match): number {
  let h = 7;
  const mix = (v: number) => (h = (Math.imul(h, 31) + v) | 0);
  for (const c of m.map.terrain) mix(c);
  for (const s of m.map.sites) mix(s.cx * 1000 + s.cy);
  for (const n of m.map.nodes) mix(n.cx * 1000 + n.cy);
  return h;
}

export function peek(m: Match, me: number): Peek {
  return { sec: Math.floor(m.tick / TICK_RATE), pct: Math.floor((m.empires[me].cells / m.map.conquerable) * 100) };
}

/**
 * O mapa é quase todo de trechos iguais: guarda "tantas vezes este valor" em vez de célula por célula. São 216 mil letras a
 * menos em cada gravação, e a partida é gravada com o jogo andando.
 */
function squeeze(a: Grid): Uint8Array {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const wide = a.BYTES_PER_ELEMENT;
  const out: number[] = [];
  for (let i = 0; i < a.length; ) {
    let n = 1;
    while (n < 255 && i + n < a.length && a[i + n] === a[i]) n++;
    out.push(n);
    for (let k = 0; k < wide; k++) out.push(b[i * wide + k]);
    i += n;
  }
  return Uint8Array.from(out);
}
/** Lista que só cresce: guarda de quanto em quanto ela anda. Quase sempre cabe numa letra, em vez de quatro. */
function gaps(list: readonly number[]): Uint8Array {
  const out: number[] = [];
  let last = 0;
  for (const v of list) {
    let d = v - last;
    last = v;
    for (; d > 127; d >>= 7) out.push((d & 127) | 128);
    out.push(d);
  }
  return Uint8Array.from(out);
}
function ungap(b: Uint8Array): number[] {
  const out: number[] = [];
  let last = 0;
  let d = 0;
  let shift = 0;
  for (const v of b) {
    d |= (v & 127) << shift;
    shift += 7;
    if (v > 127) continue;
    out.push((last += d));
    d = shift = 0;
  }
  return out;
}
function toText(a: Grid): string {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = '';
  // Em pedaços: passar tudo de uma vez estoura a pilha em aparelho fraco.
  // E com `apply`, bem mais leve que espalhar a lista: a partida é guardada com o jogo andando.
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192) as unknown as number[]);
  return btoa(s);
}
function bytes(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
function fill(into: Int8Array | Int16Array | Uint8Array, text: string): void {
  const b = bytes(text);
  const wide = into.BYTES_PER_ELEMENT;
  const out = new Uint8Array(into.byteLength);
  let at = 0;
  for (let i = 0; i < b.length; i += 1 + wide) {
    const end = at + b[i] * wide;
    if (end > out.length || i + wide >= b.length) throw new Error('tamanho diferente');
    for (; at < end; at++) out[at] = b[i + 1 + (at % wide)];
  }
  if (at !== out.length) throw new Error('tamanho diferente');
  new Uint8Array(into.buffer, into.byteOffset, into.byteLength).set(out);
}
