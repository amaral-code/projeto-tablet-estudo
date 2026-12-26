import type { Balance } from '../config/balance';
import type { CivId } from '../config/civs';
import type { Rng } from './rng';
import type { PathFinder } from './path';

export const LAND = 0;
export const WATER = 1;
export const MOUNTAIN = 2;
export const NEUTRAL = -1;

export type ResourceKind = 'wood' | 'stone' | 'food';
export const RESOURCES: readonly ResourceKind[] = ['wood', 'stone', 'food'];

/** A única entrada do jogo, igual para pessoa e bot. Vetor com tamanho de 0 a 1. */
export interface Command {
  dx: number;
  dy: number;
}

export interface GameMap {
  seed: number;
  w: number;
  h: number;
  terrain: Uint8Array;
  /** Células de terra: as que contam para a porcentagem. */
  conquerable: number;
  sites: { cx: number; cy: number }[];
  thrones: number[];
  nodes: { kind: ResourceKind; cx: number; cy: number }[];
  dens: { x: number; y: number }[];
}

export interface Site {
  id: number;
  cx: number;
  cy: number;
  /** Centro em unidades de célula. */
  x: number;
  y: number;
  owner: number;
  /** 0 vazio, 1 posto, 2 torre. O trono também usa 2. */
  level: 0 | 1 | 2;
  throne: boolean;
  hp: number;
  maxHp: number;
  cells: number;
  /** Quem está pagando a obra e quanto já andou, de 0 a 1. */
  payer: number;
  progress: number;
  lastHit: number;
  lastHitBy: number;
  readyAt: number;
}

export interface ResourceNode {
  id: number;
  kind: ResourceKind;
  cx: number;
  cy: number;
  x: number;
  y: number;
  left: number;
  max: number;
  regrowAt: number;
}

export type UnitKind = 'hero' | 'soldier' | 'wolf';
export type Mood = 'calm' | 'angry' | 'weak';

export interface Unit {
  id: number;
  kind: UnitKind;
  /** Índice do império, ou NEUTRAL para animal selvagem. */
  owner: number;
  x: number;
  y: number;
  /** Posição no passo anterior, para a tela interpolar. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  /** Passo em que volta (herói e lobo domado). 0 = não volta. */
  reviveAt: number;
  readyAt: number;
  lastHurt: number;
  target: number;
  targetSite: number;
  path: number[] | null;
  pathAt: number;
  repathAt: number;
  // Só para animal selvagem.
  mood: Mood;
  moodUntil: number;
  foe: number;
  captor: number;
  huntX: number;
  huntY: number;
  tameX: number;
  tameY: number;
  hunt: number;
  tame: number;
  homeX: number;
  homeY: number;
  goX: number;
  goY: number;
}

export interface Empire {
  id: number;
  civ: CivId;
  bot: boolean;
  alive: boolean;
  heroId: number;
  throneSite: number;
  wood: number;
  stone: number;
  food: number;
  cells: number;
  posts: number;
  soldiers: number;
  wolves: number;
  tamed: number;
  recruit: number;
  /** Desde quando o herói pisa no terreno atual. */
  padSince: number;
  padKey: number;
  bestShare: number;
  /** Colocação final, preenchida quando é eliminado ou no fim. */
  place: number;
  stats: EmpireStats;
}

export interface EmpireStats {
  gathered: Record<ResourceKind, number>;
  postsBuilt: number;
  towersBuilt: number;
  recruited: number;
  hunted: number;
  tamed: number;
  postsTaken: number;
  thronesTaken: number;
  heroDeaths: number;
}

export type EndCause = 'share' | 'time' | 'last' | 'throne';

export type SimEvent =
  | { type: 'gather'; empire: number; unit: number; node: number; kind: ResourceKind; amount: number; depleted: boolean }
  | { type: 'regrow'; node: number }
  | { type: 'pay'; empire: number; kind: ResourceKind; x: number; y: number }
  | { type: 'built'; empire: number; site: number; level: 1 | 2 }
  | { type: 'claim'; empire: number; x: number; y: number; cells: number[] }
  | { type: 'release'; site: number; empire: number; by: number; cells: number[] }
  | { type: 'income'; empire: number; site: number; kind: ResourceKind }
  | { type: 'loot'; empire: number; x: number; y: number; wood: number }
  | { type: 'recruit'; empire: number; unit: number }
  | { type: 'hit'; unit: number; by: number; x: number; y: number; damage: number }
  | { type: 'hitSite'; site: number; by: number; damage: number }
  | { type: 'shot'; site: number; x: number; y: number }
  | { type: 'down'; unit: number; kind: UnitKind; empire: number; by: number; x: number; y: number; returns: boolean }
  | { type: 'back'; unit: number; empire: number }
  | { type: 'weak'; unit: number; empire: number }
  | { type: 'recovered'; unit: number }
  | { type: 'hunt'; unit: number; empire: number; x: number; y: number; food: number }
  | { type: 'tame'; unit: number; empire: number; x: number; y: number }
  | { type: 'eliminated'; empire: number; by: number; x: number; y: number }
  | { type: 'end'; winner: number; cause: EndCause };

export interface MatchSetup {
  mapSeed: number;
  seed: number;
  empires: { civ: CivId; bot: boolean }[];
}

export interface Match {
  cfg: Balance;
  setup: MatchSetup;
  tick: number;
  rng: Rng;
  map: GameMap;
  /** Dono de cada célula e o posto que a reivindicou. */
  owner: Int8Array;
  claim: Int16Array;
  /** Atalhos por célula: recurso, construção próxima, vizinho bloqueado. */
  nodeAt: Int16Array;
  siteNear: Int16Array;
  nearBlocked: Uint8Array;
  sites: Site[];
  nodes: ResourceNode[];
  units: Unit[];
  byId: Map<number, Unit>;
  empires: Empire[];
  paths: PathFinder;
  nextUnitId: number;
  wildRespawns: number[];
  events: SimEvent[];
  over: { winner: number; cause: EndCause } | null;
}
