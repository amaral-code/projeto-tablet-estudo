import { EMPIRE_LOOKS, type EmpireLook } from '../../config/empires';
import { BIOMES } from '../../config/biomes';
import type { HeroId } from '../../config/heroes';
import { ITEM_IDS, RARE_IDS, RARES, type RareId } from '../../config/items';
import { BOSS_IDS, isBoss, SPECIES_IDS, type SpeciesId } from '../../config/species';
import { beast } from './beasts';
import { BOSS_BOX } from './bosses';
import { KING_BOX } from './rei';
import { buffalo, hoardChest } from './manada';
import { burrow, KRAKEN_BOX, slammer, stake } from './monstros';
import { INK, type IconId } from './icons';
import { RELIC_ICONS, type RelicIconId } from './relicIcons';
import * as N from './nature';
import { bed, hero, heroOuch, merchant, napper, paddler, rower, ROWS, soldier, STRIDE, strider } from './people';
import { bam, swoosh } from './blow';
import { BEAST_FACE, beastScream, HERO_FACE, SOLDIER_FACE } from './pain';
import * as P from './pieces';
import { fin, shark } from './shark';
import { floating, SWIM } from './afloat';
import { POWER_ICONS, type PowerIconId } from './powerIcons';
import { holder, HOLD_IDS, prop, PROP_IDS } from './props';
import { HERO_IDS } from '../../config/heroes';
import type { HatId, PantsId, Piece as WearPiece, ShoesId } from '../../config/wear';
import { hat, shoe, trousers } from './gear';
import type { StickerId, WonderId } from '../../config/album';
import * as S from './storms';
import { flame, lamp, mark, portal, ship, SHIP_BOX, tatu, TATU_BOX, wings, WINGS_BOX } from './surpresas';
import { orb, orbRing, pedestal, weapon, WEAPON_BOX } from './weapons';

/** Pixels por célula dentro do atlas. A tela mostra entre 34 e 110, então 80 fica nítido sem gastar memória. */
export const ART = 80;

/** Lado das folhas. A altura foge da potência de dois de propósito: assim a placa não guarda cópias menores de cada uma. */
const PAGE = { w: 1024, h: 1020 };
/** Respiro entre as peças, para uma não aparecer na beira da outra. */
const GAP = 4;

export interface Frame {
  /** Folha onde está pintada. */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Ponto que encosta no chão, de 0 a 1. */
  ox: number;
  oy: number;
  /** O lugar inteiro que ocupa, que pode ser maior que ela. */
  room: Room;
}
interface Room {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Page {
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  shelves: { y: number; h: number; x: number }[];
  end: number;
}
/** Quem leva as folhas para a placa de vídeo. */
export interface AtlasSink {
  page(i: number, canvas: HTMLCanvasElement): void;
  frame(name: string, f: Frame): void;
  drop(name: string, f: Frame): void;
  /** A folha inteira sai da placa de vídeo. */
  shut(i: number): void;
  /** Leva para a placa só um canto da folha: `part` tem o tamanho exato do que mudou. A folha inteira são 4 MB. */
  patch(i: number, part: HTMLCanvasElement, x: number, y: number): void;
}

interface Piece {
  name: string;
  /** Caixa em células em volta do ponto de apoio. */
  box: [left: number, top: number, right: number, bottom: number];
  paint: (c: CanvasRenderingContext2D) => void;
}

type Box = Piece['box'];
/** O vão do herói é sempre o mesmo: a cada partida o boneco é repintado nele. */
const HERO_BOX: Box = [-1.05, -2.45, 1.05, 0.12];
const HALO_BOX: Box = [-1.2, -2.6, 1.2, 0.27];
/** Quem rema: cabe o remo dos dois lados, com folga para o contorno. */
const ROW_BOX: Box = [-1.22, -2.5, 1.42, 1];
const CREW_BOX: Box = [-0.72, -1.45, 1.06, 0.72];
const PULLS = Array.from({ length: ROWS }, (_, k) => k);
/** Na água o corpo pode subir ou descer, e há a linha de espuma embaixo. */
const seaBox = (id: SpeciesId): Box => (id === 'kraken' ? [-2.75, -2.85, 2.75, 0.5] : id === 'brasa' ? [-2.3, -3.6, 2.35, 0.2] : isBoss({ species: id }) ? [-1.95, -3.4, 1.95, 0.36] : [-1.4, -2, 1.45, 0.36]);
const STEPS = Array.from({ length: STRIDE }, (_, k) => k);
const BEAST_BOX: Box = [-1.35, -1.86, 1.35, 0.12];

export const GLYPHS = '0123456789+-/x!';

/** Tudo que o jogo sabe desenhar. Aqui é só a lista: cada peça só é pintada quando alguém precisa dela. */
function catalog(looks: readonly EmpireLook[], cast: () => readonly Dressed[], mine: () => number): Map<string, Piece> {
  const pieces: Piece[] = [
    { name: 'stump', box: [-0.35, -0.4, 0.35, 0.2], paint: N.stump },
    { name: 'rubble', box: [-0.4, -0.2, 0.4, 0.2], paint: N.rubble },
    { name: 'twig', box: [-0.45, -0.35, 0.45, 0.2], paint: N.twig },
    { name: 'flake', box: [-0.12, -0.12, 0.12, 0.12], paint: P.flake },
    { name: 'ember', box: [-0.12, -0.12, 0.12, 0.12], paint: P.ember },
    { name: 'fire', box: [-0.66, -1.1, 0.66, 0.16], paint: (c) => P.fire(c, false) },
    { name: 'fireCool', box: [-0.66, -1.1, 0.66, 0.16], paint: (c) => P.fire(c, true) },
    { name: 'bam', box: [-0.62, -0.62, 0.62, 0.62], paint: bam },
    { name: 'arc', box: [-1.25, -1.25, 0.12, 0.35], paint: swoosh },
    { name: 'thorn', box: [-0.16, -0.28, 0.16, 0.2], paint: P.thorn },
    { name: 'drop', box: [-0.22, -0.3, 0.22, 0.3], paint: P.drop },
    { name: 'leaf', box: [-0.26, -0.26, 0.28, 0.18], paint: P.leaf },
    { name: 'merchant', box: [-0.98, -1.85, 0.75, 0.12], paint: (c) => merchant(c) },
    ...[1, -1].map((s, k): Piece => ({ name: `merchant-${k}`, box: [-0.98, -1.85, 0.75, 0.12], paint: (c) => merchant(c, s) })),
    { name: 'pad', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, 'rgba(255,248,231,.55)', 'rgba(42,22,54,.55)') },
    { name: 'padReady', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, 'rgba(255,214,74,.8)', INK) },
    { name: 'padTame', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, '#FF9BBB', INK) },
    { name: 'padHunt', box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => P.pad(c, '#FFB268', INK) },
    { name: 'arrow', box: [-0.6, -1.1, 0.6, 0.12], paint: P.arrowDown },
    { name: 'dart', box: [-0.45, -0.2, 0.5, 0.2], paint: P.dart },
    { name: 'puff', box: [-0.5, -0.5, 0.5, 0.5], paint: P.puff },
    { name: 'spark', box: [-0.45, -0.45, 0.45, 0.45], paint: P.spark },
    { name: 'heart', box: [-0.35, -0.35, 0.35, 0.35], paint: P.heart },
    { name: 'shadow', box: [-0.55, -0.25, 0.55, 0.25], paint: P.shadow },
    { name: 'tool-axe', box: [-0.35, -1.1, 0.75, 0.5], paint: P.toolAxe },
    { name: 'tool-sword', box: [-0.4, -1.3, 0.4, 0.45], paint: P.toolSword },
    { name: 'tool-bow', box: [-0.3, -0.95, 0.85, 0.85], paint: P.toolBow },
    { name: 'road', box: [-0.8, -0.72, 0.8, 0.72], paint: (c) => P.roadPatch(c, false) },
    { name: 'roadEdge', box: [-0.8, -0.72, 0.8, 0.72], paint: (c) => P.roadPatch(c, true) },
    { name: 'deck', box: [-0.6, -0.6, 0.6, 0.6], paint: (c) => P.bridgeDeck(c, false) },
    { name: 'deckDown', box: [-0.6, -0.6, 0.6, 0.6], paint: (c) => P.bridgeDeck(c, true) },
    ...[0, 1].map((k): Piece => ({ name: `fin-${k}`, box: [-1.5, -1.1, 1.1, 0.42], paint: (c) => fin(c, k) })),
    ...[0, 1].map((k): Piece => ({ name: `shark-${k}`, box: [-1.84, -1.2, 1.64, 1.06], paint: (c) => shark(c, k === 1) })),
    { name: 'raft', box: [-1.1, -0.5, 1.1, 0.55], paint: P.raft },
    { name: 'foam', box: [-0.46, -0.24, 0.46, 0.24], paint: P.foam },
    { name: 'zed', box: [-0.32, -0.34, 0.32, 0.34], paint: P.zed },
    { name: 'ram', box: [-1, -1.5, 1.2, 0.35], paint: (c) => P.ram(c, false) },
    { name: 'ramDown', box: [-0.75, -1, 0.75, 1.1], paint: (c) => P.ram(c, true) },
    { name: 'star', box: [-0.26, -0.26, 0.26, 0.26], paint: P.star },
    // Silhueta clara atrás do herói da pessoa.
    { name: 'halo', box: HALO_BOX, paint: (c) => halo(c, (s) => hero(s, looks[mine()], cast()[mine()].hero, cast()[mine()].outfit)) },
    { name: 'haloRow', box: ROW_BOX, paint: (c) => halo(c, (s) => rower(s, looks[mine()], cast()[mine()].hero, cast()[mine()].outfit), ROW_BOX) },
    ...PULLS.map((k): Piece => ({ name: `haloRow-${k}`, box: ROW_BOX, paint: (c) => halo(c, (s) => rower(s, looks[mine()], cast()[mine()].hero, cast()[mine()].outfit, k), ROW_BOX) })),
    ...STEPS.map((k): Piece => ({ name: `haloWalk-${k}`, box: HALO_BOX, paint: (c) => halo(c, (s) => strider(s, looks[mine()], cast()[mine()].hero, cast()[mine()].outfit, k)) })),
    { name: 'arrowShot', box: [-0.6, -0.25, 0.6, 0.25], paint: P.arrowShot },
    { name: 'chipWood', box: [-0.2, -0.2, 0.2, 0.2], paint: (c) => P.chip(c, '#D98F52') },
    { name: 'chipStone', box: [-0.2, -0.2, 0.2, 0.2], paint: (c) => P.chip(c, '#EDE8F5') },
    { name: 'chipFood', box: [-0.2, -0.2, 0.2, 0.2], paint: (c) => P.chip(c, '#E4563A') },
    {
      name: 'dot',
      box: [-0.06, -0.06, 0.06, 0.06],
      paint: (c) => {
        c.fillStyle = '#fff';
        c.fillRect(-0.1, -0.1, 0.2, 0.2);
      },
    },
  ];
  for (const id of ['wood', 'stone', 'food', 'coin', 'soldier', 'wolf', 'heart', 'tower', 'skull', 'hammer', 'axe', 'house', 'wall', 'door', 'road', 'bridge', 'ram', 'feast', 'evolve', 'elite', 'ad'] satisfies IconId[]) {
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) });
  }
  for (const id of Object.keys(POWER_ICONS).filter((k) => k.startsWith('p-')) as PowerIconId[]) {
    // Grande, para o poder que acontece no mundo ter o mesmo desenho do botão.
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) }, { name: `pw-${id.slice(2)}`, box: [-0.95, -0.95, 0.95, 0.95], paint: (c) => P.icon(c, id, 0, 0, 1.66) });
  }
  for (const id of PROP_IDS) pieces.push({ name: `mg-${id}`, box: [-1.05, -1.05, 1.05, 1.05], paint: (c) => prop(c, id) });
  for (const id of HOLD_IDS) pieces.push({ name: `preso-${id}`, box: [-0.95, -1.1, 0.95, 0.35], paint: (c) => holder(c, id) });
  for (const id of ['d-tsunami', 'd-meteoros', 'd-tornado', 'd-nevasca', 'd-manada', 'gift', 'wheel', 'boss', 'ghost', 'flame', 'ship', ...ITEM_IDS.map((i) => `t-${i}` as const)] satisfies IconId[]) {
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) });
  }
  for (const id of Object.keys(RELIC_ICONS) as RelicIconId[]) {
    pieces.push({ name: `i-${id}`, box: [-0.48, -0.48, 0.48, 0.48], paint: (c) => P.icon(c, id, 0, 0, 0.84) });
  }
  pieces.push(
    { name: 'orb', box: [-0.6, -1.45, 0.6, 0], paint: orb },
    { name: 'orbRing', box: [-0.8, -0.5, 0.8, 0.5], paint: orbRing },
    { name: 'pedestal', box: [-1.05, -0.55, 1.05, 0.7], paint: pedestal },
    ...RARE_IDS.map((id): Piece => ({ name: `rare-${id}`, box: [-0.95, -1.85, 0.95, 0.12], paint: (c) => rare(c, id) })),
    { name: 'gift', box: [-0.72, -1.3, 0.72, 0.12], paint: (c) => P.icon(c, 'gift', 0, -0.55, 1.2) },
    { name: 'bau', box: [-1.3, -1.65, 1.3, 0.4], paint: (c) => hoardChest(c, false) },
    { name: 'bau-livre', box: [-1.3, -1.95, 1.3, 0.4], paint: (c) => hoardChest(c, true) },
    ...[0, 1].map((k): Piece => ({ name: `bufalo~${k}`, box: [-1.42, -1.62, 1.72, 0.2], paint: (c) => buffalo(c, k) })),
    { name: 'asas-0', box: WINGS_BOX, paint: (c) => wings(c, '#FFB84D', '#D9382F') },
    { name: 'asas-1', box: WINGS_BOX, paint: (c) => wings(c, '#FF7A2B', '#4A2334') },
    { name: 'luz', box: [-1, -1, 1, 1], paint: lamp },
    { name: 'navio', box: SHIP_BOX, paint: (c) => ship(c, null) },
    ...looks.map((l, i): Piece => ({ name: `navio-${i}`, box: SHIP_BOX, paint: (c) => ship(c, l) })),
    ...[0, 1].map((k): Piece => ({ name: `chama-${k}`, box: [-0.72, -2.05, 0.72, 0.28], paint: (c) => flame(c, k) })),
    ...['#B9A2FF', '#FFB648'].map((color, k): Piece => ({ name: `portal-${k}`, box: [-1.28, -0.95, 1.28, 1.02], paint: (c) => portal(c, color) })),
    ...[0, 1, 2].map((k): Piece => ({ name: `tatu-${k}`, box: TATU_BOX, paint: (c) => tatu(c, k) })),
    ...looks.map((l, i): Piece => ({ name: `caido-${i}`, box: [-0.6, -1.1, 0.6, 0.22], paint: (c) => mark(c, l) })),
    { name: 'meteor', box: [-0.95, -2.8, 0.95, 0.68], paint: S.meteor },
    { name: 'crater', box: [-1.3, -0.85, 1.32, 0.95], paint: S.crater },
    { name: 'gust', box: [-1.06, -0.4, 1.06, 0.4], paint: S.gust },
  );
  for (const id of HERO_IDS) pieces.push({ name: `arm-${id}`, box: WEAPON_BOX, paint: (c) => weapon(c, id) });
  for (const level of [1, 2, 3]) {
    pieces.push({ name: `leaf${level}`, box: [-0.08, -1.2, 2.4, 0.5], paint: (c) => P.doorLeaf(c, level) });
    pieces.push({ name: `crack${level}`, box: [-0.75, -1.2, 0.75, 0.25], paint: (c) => P.crack(c, level) });
    for (const worn of [0, 1, 2, 3]) {
      pieces.push({ name: `wall${level}-${worn}`, box: [-0.6, -1.25, 0.6, 0.5], paint: (c) => P.wall(c, level, worn) });
    }
  }
  BIOMES.forEach((_, b) => {
    for (const v of [0, 1]) {
      pieces.push(
        { name: `tree${b}-${v}`, box: [-1.3, -2.15, 1.3, 0.2], paint: (c) => N.tree(c, b, v) },
        { name: `rock${b}-${v}`, box: [-0.8, -0.8, 0.8, 0.3], paint: (c) => N.rock(c, b, v) },
        { name: `bush${b}-${v}`, box: [-0.95, -1.25, 0.95, 0.2], paint: (c) => N.bush(c, b, v) },
        { name: `deco${b}-${v}`, box: [-0.45, -0.45, 0.45, 0.25], paint: (c) => N.deco(c, b, v) },
      );
    }
    for (const v of [0, 1, 2]) pieces.push({ name: `mesa${b}-${v}`, box: [-1, -1.4, 1, 0.55], paint: (c) => N.mesa(c, b, v) });
    pieces.push({ name: `shore${b}`, box: [-0.5, -1.25, 0.6, 0.2], paint: (c) => N.shore(c, b) });
  });
  for (const v of [0, 1]) {
    pieces.push({ name: `sand-${v}`, box: [-0.3, -0.3, 0.3, 0.25], paint: (c) => N.sand(c, v) }, { name: `coral-${v}`, box: [-0.4, -0.3, 0.4, 0.25], paint: (c) => N.coral(c, v) });
  }
  const boxOf = (id: SpeciesId) => (id === 'kraken' ? KRAKEN_BOX : id === 'brasa' ? KING_BOX : isBoss({ species: id }) ? BOSS_BOX : BEAST_BOX);
  const animals: readonly SpeciesId[] = [...SPECIES_IDS, ...BOSS_IDS];
  // `ai-` na frente do nome: o rosto de quem acabou de apanhar, por cima do corpo por um instante.
  const ouch = (c: CanvasRenderingContext2D, id: SpeciesId, look: EmpireLook | null) => {
    beast(c, id, look, true);
    beastScream(c, id);
  };
  for (const id of animals) pieces.push({ name: `wild-${id}`, box: boxOf(id), paint: (c) => beast(c, id, null) }, { name: `ai-wild-${id}`, box: BEAST_FACE[id], paint: (c) => ouch(c, id, null) });
  pieces.push(
    { name: 'verme-fundo', box: [-1.65, -1.1, 1.65, 0.24], paint: burrow },
    // Armando o golpe: punho, tentáculos ou asas no alto.
    ...(['colosso', 'geleira', 'brasa', 'kraken'] as const).map((id): Piece => ({ name: `arma-${id}`, box: boxOf(id), paint: (c) => beast(c, id, null, false, true) })),
    { name: 'arma-mar', box: seaBox('kraken'), paint: (c) => floating(c, 'kraken', null, 0, true) },
    ...(['pedra', 'gelo', 'fogo'] as const).map((k): Piece => ({ name: `estaca-${k}`, box: [-0.95, -2.05, 0.95, 0.3], paint: (c) => stake(c, k) })),
    { name: 'tentaculo', box: [-0.75, -3.1, 1.15, 0.3], paint: slammer },
    ...[0, 1, 2, 3].map((k): Piece => ({ name: `kraken-mar~${k}`, box: seaBox('kraken'), paint: (c) => floating(c, 'kraken', null, k) })),
  );
  looks.forEach((look, i) => {
    for (const id of animals) pieces.push({ name: `beast${i}-${id}`, box: boxOf(id), paint: (c) => beast(c, id, look) }, { name: `ai-beast${i}-${id}`, box: BEAST_FACE[id], paint: (c) => ouch(c, id, look) });
    // Na água cada bicho atravessa do seu jeito.
    for (const id of animals) for (let k = 0; k < SWIM; k++) pieces.push({ name: `beast${i}-${id}~${k}`, box: seaBox(id), paint: (c) => floating(c, id, look, k) });
    pieces.push(
      { name: `hero${i}`, box: HERO_BOX, paint: (c) => hero(c, look, cast()[i].hero, cast()[i].outfit, 'tool') },
      ...STEPS.map((k): Piece => ({ name: `walk${i}-${k}`, box: HERO_BOX, paint: (c) => strider(c, look, cast()[i].hero, cast()[i].outfit, k) })),
      ...[1, -1].flatMap((s, k): Piece[] => [
        { name: `soldier${i}-${k}`, box: [-0.65, -1.5, 0.75, 0.12], paint: (c) => soldier(c, look, false, false, s) },
        { name: `elite${i}-${k}`, box: [-0.65, -1.5, 0.75, 0.12], paint: (c) => soldier(c, look, true, false, s) },
      ]),
      { name: `row${i}`, box: ROW_BOX, paint: (c) => rower(c, look, cast()[i].hero, cast()[i].outfit) },
      ...PULLS.map((k): Piece => ({ name: `row${i}-${k}`, box: ROW_BOX, paint: (c) => rower(c, look, cast()[i].hero, cast()[i].outfit, k) })),
      ...[...PULLS.filter((k) => k % 2 === 0), ROWS].flatMap((k): Piece[] => [
        { name: `soldier${i}-r${k}`, box: CREW_BOX, paint: (c) => paddler(c, look, false, k) },
        { name: `elite${i}-r${k}`, box: CREW_BOX, paint: (c) => paddler(c, look, true, k) },
      ]),
      { name: `nap${i}`, box: [-1.05, -1.6, 1.05, 0.98], paint: (c) => napper(c, look, cast()[i].hero, cast()[i].outfit) },
      { name: `bed${i}`, box: [-0.98, -1.2, 0.98, 0.98], paint: (c) => bed(c, look) },
      { name: `ring${i}`, box: [-0.66, -0.36, 0.66, 0.36], paint: (c) => P.heroRing(c, look) },
      { name: `soldier${i}`, box: [-0.65, -1.5, 0.75, 0.12], paint: (c) => soldier(c, look) },
      { name: `elite${i}`, box: [-0.65, -1.5, 0.75, 0.12], paint: (c) => soldier(c, look, true) },
      { name: `ai-soldier${i}`, box: SOLDIER_FACE, paint: (c) => soldier(c, look, false, true) },
      { name: `ai-elite${i}`, box: SOLDIER_FACE, paint: (c) => soldier(c, look, true, true) },
      { name: `ai-hero${i}`, box: HERO_FACE, paint: (c) => heroOuch(c, look, cast()[i].hero, cast()[i].outfit) },
      { name: `post${i}`, box: [-1, -1.75, 1.4, 0.45], paint: (c) => P.post(c, look) },
      { name: `tower${i}`, box: [-1.05, -2.7, 1.1, 0.5], paint: (c) => P.tower(c, look) },
      { name: `house${i}-1`, box: [-1.05, -1.75, 1.6, 0.5], paint: (c) => P.house(c, look, 1) },
      { name: `house${i}-2`, box: [-1.1, -2.4, 1.1, 0.5], paint: (c) => P.house(c, look, 2) },
      { name: `house${i}-3`, box: [-1.3, -3, 1.3, 0.5], paint: (c) => P.house(c, look, 3) },
      { name: `house${i}-4`, box: [-1.5, -2.35, 1.7, 0.5], paint: (c) => P.house(c, look, 4) },
      { name: `house${i}-5`, box: [-1.6, -3.55, 1.6, 0.55], paint: (c) => P.house(c, look, 5) },
      { name: `gate${i}`, box: [-0.45, -1.75, 0.45, 0.5], paint: (c) => P.gate(c, look) },
    );
  });
  for (const ch of GLYPHS) {
    pieces.push({ name: `g${ch}`, box: [-0.36, -0.5, 0.36, 0.5], paint: (c) => glyph(c, ch) });
  }

  return new Map(pieces.map((p) => [p.name, p]));
}

/** Item forte do mapa: anel no chão, raios da cor dele atrás e o desenho grande, para ler de longe. */
function rare(c: CanvasRenderingContext2D, id: RareId): void {
  const { color } = RARES[id];
  c.save();
  c.fillStyle = `${color}59`;
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 0.06;
  c.beginPath();
  c.ellipse(0, -0.08, 0.72, 0.32, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.translate(0, -0.98);
  c.beginPath();
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const r = k % 2 ? 0.52 : 0.86;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = `${color}B0`;
  c.fill();
  c.beginPath();
  c.arc(0, 0, 0.56, 0, Math.PI * 2);
  c.fillStyle = '#FFFBEA';
  c.fill();
  c.restore();
  P.icon(c, `r-${id}`, 0, -0.98, 1.12);
}

type Dressed = { hero: HeroId; outfit: number };

/**
 * As peças moram em folhas de 1024 pontos, pintadas na hora em que aparecem pela primeira vez. Uma partida usa
 * duas ou três folhas; o que ninguém viu não ocupa memória. Casa que sobe de nível devolve o lugar da antiga.
 */
export class Atlas {
  readonly frames = new Map<string, Frame>();
  private readonly pieces: Map<string, Piece>;
  private readonly pages: Page[] = [];
  private readonly free: Room[] = [];
  /** Prancheta do tamanho da peça: pinta aqui, copia para a folha e manda só isto para a placa. */
  private readonly part = document.createElement('canvas');
  private readonly partInk = this.part.getContext('2d', { willReadFrequently: true })!;
  private cast: readonly Dressed[] = [];
  /** Lugar da pessoa: é dela o contorno claro. */
  private mine = 0;

  constructor(
    looks: readonly EmpireLook[],
    private readonly sink: AtlasSink,
  ) {
    this.cast = looks.map(() => ({ hero: 'novato', outfit: 0 }));
    this.pieces = catalog(looks, () => this.cast, () => this.mine);
  }

  get size(): number {
    return this.pages.length;
  }

  /** A peça, pintada agora se for a primeira vez. */
  need(name: string): Frame {
    const old = this.frames.get(name);
    if (old) return old;
    const p = this.pieces.get(name);
    if (!p) throw new Error(`peça inexistente: ${name}`);
    const [left, top, right, bottom] = p.box;
    const f = this.place(name, Math.ceil((right - left) * ART), Math.ceil((bottom - top) * ART), -left / (right - left), -top / (bottom - top));
    this.paint(f, p);
    return f;
  }
  /** Guarda um desenho que não está na lista, como a plaquinha de um apelido. */
  put(name: string, canvas: HTMLCanvasElement): Frame {
    this.release(name);
    const f = this.place(name, canvas.width, canvas.height, 0.5, 0.5);
    this.part.width = f.room.w;
    this.part.height = f.room.h;
    this.partInk.drawImage(canvas, 0, 0);
    this.send(f);
    return f;
  }
  /** Devolve o lugar de uma peça que não vai mais aparecer. */
  release(name: string): void {
    const f = this.frames.get(name);
    if (!f) return;
    this.frames.delete(name);
    this.sink.drop(name, f);
    this.free.push(f.room);
  }
  /**
   * Joga fora todas as folhas. Entre uma partida e outra sobram peças de regiões e bichos que não voltam, e buracos que ninguém
   * preenche: depois de algumas partidas eram sete folhas para um jogo que usa três. Quem usa uma peça pede de novo.
   */
  renew(): void {
    for (const [name, f] of this.frames) this.sink.drop(name, f);
    this.frames.clear();
    this.free.length = 0;
    this.pages.forEach((_, i) => this.sink.shut(i));
    this.pages.length = 0;
  }
  /** Veste os heróis da partida: quem já estava pintado é repintado no mesmo lugar. */
  dress(cast: readonly Dressed[], mine = 0): void {
    this.mine = mine;
    this.cast = cast.map((e) => ({ hero: e.hero, outfit: e.outfit }));
    for (const name of ['halo', 'haloRow', ...PULLS.flatMap((k) => [`haloRow-${k}`, ...cast.map((_, i) => `row${i}-${k}`)]), ...STEPS.map((k) => `haloWalk-${k}`), ...cast.flatMap((_, i) => [...STEPS.map((k) => `walk${i}-${k}`), `hero${i}`, `ai-hero${i}`, `row${i}`, `nap${i}`])]) {
      const f = this.frames.get(name);
      if (f) this.paint(f, this.pieces.get(name)!);
    }
  }
  private paint(f: Frame, p: Piece): void {
    const c = this.partInk;
    // Mudar o tamanho já limpa a prancheta.
    this.part.width = f.room.w;
    this.part.height = f.room.h;
    c.beginPath();
    c.rect(0, 0, f.w, f.h);
    c.clip();
    c.translate(-p.box[0] * ART, -p.box[1] * ART);
    c.scale(ART, ART);
    p.paint(c);
    this.send(f);
  }
  private send(f: Frame): void {
    const { page, x, y, w, h } = f.room;
    this.pages[page].c.clearRect(x, y, w, h);
    this.pages[page].c.drawImage(this.part, x, y);
    this.sink.patch(page, this.part, x, y);
  }

  private place(name: string, w: number, h: number, ox: number, oy: number): Frame {
    const r = this.reuse(w, h) ?? this.fit(w, h);
    const f: Frame = { page: r.page, x: r.x, y: r.y, w, h, ox, oy, room: r };
    this.frames.set(name, f);
    this.sink.frame(name, f);
    return f;
  }
  /** O lugar vago que sobra menos, desde que não desperdice muito. */
  private reuse(w: number, h: number): Room | null {
    let best = -1;
    let waste = w * h * 0.7;
    this.free.forEach((r, i) => {
      if (r.w < w || r.h < h || r.w * r.h - w * h >= waste) return;
      waste = r.w * r.h - w * h;
      best = i;
    });
    return best < 0 ? null : this.free.splice(best, 1)[0];
  }
  /** Prateleiras: cada peça vai para a que tem a altura mais parecida; sem lugar, abre outra, ou outra folha. */
  private fit(w: number, h: number): Room {
    for (let page = 0; page < this.pages.length; page++) {
      const p = this.pages[page];
      let best: Page['shelves'][number] | null = null;
      for (const s of p.shelves) if (s.h >= h && s.h <= h * 1.35 + 8 && s.x + w + GAP <= PAGE.w && (!best || s.h < best.h)) best = s;
      if (!best && p.end + h + GAP <= PAGE.h) {
        best = { y: p.end, h: Math.min(PAGE.h - p.end - GAP, Math.ceil(h / 16) * 16), x: GAP };
        p.shelves.push(best);
        p.end += best.h + GAP;
      }
      if (!best) continue;
      const r = { page, x: best.x, y: best.y, w, h };
      best.x += w + GAP;
      return r;
    }
    const canvas = document.createElement('canvas');
    canvas.width = PAGE.w;
    canvas.height = PAGE.h;
    this.pages.push({ canvas, c: canvas.getContext('2d', { willReadFrequently: true })!, shelves: [], end: GAP });
    this.sink.page(this.pages.length - 1, canvas);
    return this.fit(w, h);
  }
}

/** Contorno claro: a silhueta do herói carimbada em volta dela mesma. */
function halo(c: CanvasRenderingContext2D, draw: (s: CanvasRenderingContext2D) => void, box = HALO_BOX): void {
  const shape = document.createElement('canvas');
  shape.width = Math.ceil((box[2] - box[0]) * ART);
  shape.height = Math.ceil((box[3] - box[1]) * ART);
  const s = shape.getContext('2d')!;
  s.translate(-box[0] * ART, -box[1] * ART);
  s.scale(ART, ART);
  draw(s);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = '#FFFFFF';
  s.fillRect(0, 0, shape.width, shape.height);
  c.scale(1 / ART, 1 / ART);
  const x = box[0] * ART;
  const y = box[1] * ART;
  for (let k = 0; k < 16; k++) c.drawImage(shape, x + Math.cos((k / 8) * Math.PI) * 7, y + Math.sin((k / 8) * Math.PI) * 7);
}

const PORTRAIT = { k: 110, w: Math.ceil((HERO_BOX[2] - HERO_BOX[0]) * 110), h: Math.ceil((HERO_BOX[3] - HERO_BOX[1]) * 110) };
/** Moldura vazia de um retrato, para o HTML das telas. Quem pinta é a `Gallery`. */
/** `empire` escolhe a cor do cinto e da capa. */
export function portraitTag(id: HeroId, outfit: number, empire = 0): string {
  return `<canvas class="portrait" data-empire="${empire}" data-face="${id}" data-outfit="${outfit}" width="${PORTRAIT.w}" height="${PORTRAIT.h}"></canvas>`;
}

/** Uma peça do Passe de Estilo sozinha. */
export function pieceTag({ slot, id }: WearPiece): string {
  return `<canvas class="portrait piece" data-piece="${slot}-${id}" width="${CRITTER.w}" height="${CRITTER.h}"></canvas>`;
}
function paintPiece(c: CanvasRenderingContext2D, name: string): void {
  const [slot, id] = name.split('-');
  const [k, x, y] = id === 'astro' ? [84, 0.04, -1.24] : slot === 'hat' ? [76, 0.03, id === 'festa' ? -1.86 : -1.7] : slot === 'pants' ? [150, 0, -0.19] : [185, 0, -0.07];
  c.translate(CRITTER.w / 2, CRITTER.h / 2);
  c.scale(k, k);
  c.translate(-x, -y);
  if (slot === 'hat') hat(c, EMPIRE_LOOKS[0], id as HatId);
  else if (slot === 'pants') trousers(c, id as PantsId);
  else for (const s of [-0.2, 0.15]) {
    c.save();
    c.translate(s, 0);
    shoe(c, id as ShoesId, -0.12, 0.1, 0.05);
    c.restore();
  }
}

/** Um bicho ou uma maravilha do mapa numa moldura, para o álbum. O `Gallery` pinta. */
export function critterTag(id: StickerId): string {
  return `<canvas class="portrait critter" data-critter="${id}" width="${CRITTER.w}" height="${CRITTER.h}"></canvas>`;
}
const CRITTER = { w: 156, h: 138 };
const WONDER_PIECE: Record<WonderId, string> = { voo: 'beast0-dragao~1', chama: 'chama-0', navio: 'navio', portal: 'portal-0', tatu: 'tatu-0' };
let pieces: Map<string, Piece> | null = null;
function paintCritter(c: CanvasRenderingContext2D, id: StickerId): void {
  const name = WONDER_PIECE[id as WonderId] ?? `wild-${id}`;
  pieces ??= catalog(EMPIRE_LOOKS, () => [], () => 0);
  const { box, paint } = pieces.get(name)!;
  const k = Math.min(CRITTER.w / (box[2] - box[0]), CRITTER.h / (box[3] - box[1]));
  c.translate((CRITTER.w - (box[2] - box[0]) * k) / 2 - box[0] * k, CRITTER.h - box[3] * k);
  c.scale(k, k);
  paint(c);
}

/** Pinta cada retrato só quando a moldura aparece na tela, e solta todos quando a tela fecha. */
export class Gallery {
  private readonly done = new Map<string, HTMLCanvasElement>();
  private readonly eye = new IntersectionObserver((seen) => {
    for (const s of seen) {
      if (!s.isIntersecting) continue;
      this.eye.unobserve(s.target);
      this.paint(s.target as HTMLCanvasElement);
    }
  });
  hang(root: HTMLElement): void {
    this.eye.disconnect();
    for (const c of root.querySelectorAll<HTMLCanvasElement>('canvas.portrait')) {
      // Já pintado nesta visita: entra na hora, sem piscar.
      if (this.done.has(key(c))) this.paint(c);
      else this.eye.observe(c);
    }
  }
  clear(): void {
    this.eye.disconnect();
    // Largura zero devolve a memória na hora, sem esperar a limpeza do navegador.
    for (const c of this.done.values()) c.width = 0;
    this.done.clear();
  }

  private paint(frame: HTMLCanvasElement): void {
    let art = this.done.get(key(frame));
    if (!art) {
      art = document.createElement('canvas');
      const critter = frame.dataset.critter as StickerId | undefined;
      art.width = frame.width;
      art.height = frame.height;
      const c = art.getContext('2d')!;
      if (critter) paintCritter(c, critter);
      else if (frame.dataset.piece) paintPiece(c, frame.dataset.piece);
      else {
      c.scale(PORTRAIT.k, PORTRAIT.k);
      c.translate(-HERO_BOX[0], -HERO_BOX[1]);
      hero(c, EMPIRE_LOOKS[Number(frame.dataset.empire)], frame.dataset.face as HeroId, Number(frame.dataset.outfit));
      }
      this.done.set(key(frame), art);
    }
    frame.getContext('2d')!.drawImage(art, 0, 0);
  }
}
const key = (c: HTMLCanvasElement): string => c.dataset.critter ?? c.dataset.piece ?? `${c.dataset.empire}-${c.dataset.face}-${c.dataset.outfit}`;

function glyph(c: CanvasRenderingContext2D, ch: string): void {
  c.save();
  c.scale(1 / 80, 1 / 80);
  c.font = '72px Lalezar, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  c.lineWidth = 14;
  c.strokeStyle = INK;
  const t = ch === 'x' ? '×' : ch;
  c.strokeText(t, 0, 24);
  c.fillStyle = '#fff';
  c.fillText(t, 0, 24);
  c.restore();
}

/** Faixa com os símbolos em branco, para o chão repetir a marca de cada império. */
export function buildSymbolStrip(looks: readonly EmpireLook[]): HTMLCanvasElement {
  // Largura fora de potência de 2: sem mipmap, que deixaria um risco na emenda da estampa.
  const cell = 60;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 32;
  canvas.height = cell;
  const c = canvas.getContext('2d')!;
  looks.forEach((look, i) => P.symbol(c, look, cell * (i + 0.5), cell / 2, cell * 0.62, '#fff'));
  return canvas;
}
