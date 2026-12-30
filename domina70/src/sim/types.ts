import type { Balance, Tool } from '../config/balance';
import type { CivId } from '../config/civs';
import type { DisasterId, PrizeId } from '../config/disasters';
import type { HeroId } from '../config/heroes';
import type { PowerId } from '../config/powers';
import type { ComboId, RelicId } from '../config/relics';
import type { ItemId, RareId, StormCall } from '../config/items';
import type { BossId, SpeciesId } from '../config/species';
import type { Rng } from './rng';
import type { PathFinder } from './path';

export const LAND = 0;
export const WATER = 1;
export const MOUNTAIN = 2;
export const NEUTRAL = -1;

export type ResourceKind = 'wood' | 'stone' | 'food';
export const RESOURCES: readonly ResourceKind[] = ['wood', 'stone', 'food'];

/** O que se gasta e se ganha: os recursos do mapa e o dinheiro. */
export type Good = ResourceKind | 'coin';

/** A única entrada do jogo, igual para pessoa e bot: direção (tamanho de 0 a 1) e o que levar na mão. */
export interface Command {
  dx: number;
  dy: number;
  tool?: Tool;
  /** Usar o poder do herói, se já estiver pronto. */
  power?: boolean;
  /** Trocar o poder do botão por outro já achado, pela posição em `Empire.powers`. */
  use?: number;
  /** Pegar a arma de herói do ponto em que está parado. A tela só manda depois do anúncio. */
  arm?: boolean;
  /** Arrancada na direção do movimento. Parado ao lado de um animal grande, monta ou desce. */
  dash?: boolean;
  /** Carta escolhida (0, 1 ou 2), quando há relíquias na mesa. */
  pick?: number;
  /** Trocar as três cartas por moedas, uma vez por partida. */
  swap?: boolean;
  /** Usar um consumível. A tela só manda o que a pessoa tem no inventário, e desconta quando a regra confirma. */
  item?: ItemId;
  /** Jogar um desastre guardado, no lugar escolhido. */
  storm?: StormCall;
  /** Girar a roda da sorte, quando ela está aberta. A tela só manda na volta grátis ou depois do anúncio. */
  spin?: boolean;
}
export type { Tool };

export interface GameMap {
  seed: number;
  w: number;
  h: number;
  terrain: Uint8Array;
  /** Região de cada célula: ver `config/biomes.ts`. */
  biome: Uint8Array;
  /** O que é cada célula de água: ver `water.ts`. */
  water: Uint8Array;
  /** Lugares do rio onde cabe uma ponte, com um terreno de obra em cada margem. */
  bridges: { cells: number[]; pads: { x: number; y: number }[] }[];
  /** Células de terra: as que contam para a porcentagem. */
  conquerable: number;
  sites: { cx: number; cy: number }[];
  thrones: number[];
  nodes: { kind: ResourceKind; cx: number; cy: number }[];
  /** `isle`: mora numa ilha; esses nascem sempre. */
  dens: { x: number; y: number; species: SpeciesId; giant: boolean; isle?: boolean; fera?: boolean }[];
  /** Onde o continente fica dentro do mapa. Fora daqui é mar aberto. */
  main: { x: number; y: number; w: number; h: number };
  /** Número da terra firme de cada célula: 0 água e montanha, 1 continente, 2 em diante cada ilha. */
  land: Uint8Array;
  isles: { land: number; biome: number; x: number; y: number }[];
}

export interface Site {
  id: number;
  cx: number;
  cy: number;
  /** Centro em unidades de célula. */
  x: number;
  y: number;
  owner: number;
  /** Terreno do mapa, casa do império ou canto da base (só para torre). */
  kind: 'post' | 'house' | 'corner';
  /** Casa a que o canto pertence, ou -1. */
  base: number;
  /** 0 vazio, 1 posto, 2 torre. A casa também usa 2. */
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
  /** Quanto apanhou há pouco: a casa só deixa passar uma parte por segundo. */
  strain: number;
  readyAt: number;
  /** Torre recém-derrubada: apanha mais até este passo. */
  exposedUntil: number;
  /** Quem derrubou o posto que havia aqui, e até quando constrói mais barato. */
  spoilBy: number;
  spoilUntil: number;
  /** Um desastre limpou aqui: até este passo o posto sai mais barato para qualquer um. */
  richUntil: number;
  /** Terreno ao lado, para a estrada. Nulo quando não há espaço. */
  side: { x: number; y: number } | null;
  /** Já tem estrada saindo daqui. */
  road: boolean;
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

/** Um pedaço de muralha: ocupa uma célula inteira. */
export interface Wall {
  id: number;
  empire: number;
  cell: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  lastHit: number;
}

export type UnitKind = 'hero' | 'soldier' | 'beast';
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
  /** Só animais. */
  species: SpeciesId;
  giant: boolean;
  /** Congelado até este passo. */
  frozenUntil: number;
  /** O que o herói leva na mão. */
  tool: Tool;
  /** Arrancada em curso, direção, quando pode de novo e até quando não leva dano. */
  dashUntil: number;
  dashX: number;
  dashY: number;
  dashAt: number;
  safeUntil: number;
  /** Escudo: até quando, e a parte do dano que ele segura. */
  wardUntil: number;
  ward: number;
  /** Para onde o herói vem andando, em média: é o que diz onde fica o "atrás" do bando. */
  headX: number;
  headY: number;
  /** Lugar deste ajudante no bando. */
  slot: number;
  /** Embalo: passos em linha reta e a direção que vinha seguindo. */
  straight: number;
  dirX: number;
  dirY: number;
  /** Empurrão que ainda resta, em células por segundo. */
  kx: number;
  ky: number;
  pushAt: number;
  /** 0 em terra, 1 embarcando, 2 na água. */
  raft: 0 | 1 | 2;
  /** Passos seguidos parado na própria cama. A partir de `bed.lieSec` está dormindo. */
  nap: number;
  /** Ajudante que pode entrar na água atrás do herói. */
  sail: boolean;
  shove: number;
  /** Herói: animal montado, ou -1. Animal: herói em cima dele, ou -1. */
  mount: number;
  rider: number;
  mountHits: number;
  /** Herói: passo em que o fôlego do voo acaba, e 0 no chão. Dragão: passo em que ele volta a poder voar. */
  air: number;
  /** Dragão: o fôlego que sobrava, em passos, quando pousou. */
  wind: number;
  /** Vezes que este animal evoluiu. */
  evolved: number;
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
  /** Quem tem o mesmo número joga junto. */
  team: number;
  civ: CivId;
  bot: boolean;
  alive: boolean;
  heroId: number;
  hero: HeroId;
  outfit: number;
  fast: boolean;
  /** Poder do botão e todos os que já tem, na ordem em que achou. O primeiro é o de nascença. */
  power: PowerId;
  powers: PowerId[];
  /** Já pegou a arma de herói nesta partida. `picks` conta a coleta dela. */
  armed: boolean;
  picks: number;
  /** Roda da sorte: se há uma volta esperando, quantas já foram e quando pode abrir outra. */
  spin: { open: boolean; used: number; readyAt: number };
  /** Consumíveis usados nesta partida e quando pode o próximo. */
  items: { used: number; readyAt: number };
  /** Desastres guardados para jogar onde quiser. */
  storms: number;
  /** Coroa do Gigante: bate mais forte até este passo. */
  mightUntil: number;
  /** Asas e Coração de rubi: correm à parte dos poderes, para um não apagar o outro. */
  wingsUntil: number;
  heartUntil: number;
  /** Postos de graça que a roda deu e ainda não foram usados. */
  freePosts: number;
  /** Passo em que o poder fica pronto de novo, até quando dura a pressa e de quanto ela é. */
  powerAt: number;
  hasteUntil: number;
  hasteBy: number;
  /** Poder perigoso já mirado, esperando a hora. */
  cast: Cast | null;
  /** Banquete: o bando bate mais forte até este passo. */
  feastUntil: number;
  /** Nível da tropa de elite, de 0 a 5. */
  elite: number;
  /** Obras pagas em parte, de 0 a 1, pela chave de `works.ts`. */
  works: Record<string, number>;
  throneSite: number;
  wood: number;
  stone: number;
  food: number;
  coin: number;
  /** Nível da casa (1 a 5), da muralha (0 a 3) e a porta escolhida (0 esquerda, 1 meio, 2 direita). */
  house: number;
  wall: number;
  door: number;
  /** Obras da base em andamento, de 0 a 1. */
  work: { house: number; wall: number; doors: [number, number, number] };
  cells: number;
  posts: number;
  soldiers: number;
  pets: number;
  tamed: number;
  recruit: number;
  /** Desde quando o herói pisa no terreno atual. */
  padSince: number;
  padKey: number;
  /** Passos com o herói parado dentro da base; passando do ponto, a tropa está de guarda. */
  guard: number;
  bestShare: number;
  /** Relíquias desta partida, na ordem em que chegaram. */
  relics: RelicId[];
  /** Cartas na mesa, e quantas escolhas ainda esperam a vez. */
  offer: Offer | null;
  owed: number;
  swapped: boolean;
  /** Contas das relíquias: golpes até o raio, coletas até o extra e quando a segunda chance volta. */
  charge: { hits: number; picks: number; chanceAt: number };
  /** Quantas vezes já comprou cada coisa do mercador: o preço sobe. */
  bought: Record<Ware, number>;
  /** Colocação final, preenchida quando é eliminado ou no fim. */
  place: number;
  /** Nas duplas: o parceiro está perto, chamando até este passo, e a segunda casa que a chama já devolveu. */
  close: boolean;
  callUntil: number;
  again: boolean;
  /** Passos parado num portal; -1 depois de sair, até pisar fora. */
  gate: number;
  stats: EmpireStats;
}

export interface Offer {
  cards: RelicId[];
  at: number;
  /** Passo em que a primeira carta é escolhida sozinha. 0 espera o quanto for preciso. */
  until: number;
}

/** Ponto que se pega no mapa: cristal de poder, presente de desastre e item forte, para todos, ou arma de herói, só para a pessoa. */
export interface Orb {
  id: number;
  kind: 'power' | 'weapon' | 'gift' | 'rare';
  /** Qual item forte é. */
  item?: RareId;
  x: number;
  y: number;
  /** Passo em que nasceu. */
  at: number;
}

/** Um desastre, do aviso ao fim. */
export interface Disaster {
  kind: DisasterId;
  /** Quem chamou, ou NEUTRAL quando veio sozinho. */
  by: number;
  /** Desenha a beira irregular da região. */
  seed: number;
  /** Passos do aviso, do começo e do fim. */
  warnAt: number;
  from: number;
  until: number;
  /** Meio da região; no tornado, onde ele está agora. */
  x: number;
  y: number;
  radius: number;
  /** Tsunami: de onde vem (0 cima, 1 baixo, 2 esquerda, 3 direita) e a caixa que alaga. Na manada a caixa é a reta: começo e fim. */
  side: number;
  box: [number, number, number, number];
  /** Tornado: velocidade e próximos pontos da rota. */
  vx: number;
  vy: number;
  path: { x: number; y: number }[];
  /** Meteoros já marcados no chão, com o passo da queda, e quantos ainda vêm. */
  marks: { x: number; y: number; at: number }[];
  left: number;
  nextAt: number;
  /** Postos no ar. */
  flying: { empire: number; from: number; to: number; at: number }[];
  /** Construções que já foram atingidas uma vez, e quantos postos se foram. */
  touched: number[];
  swept: number;
}

/** O que o chefe marcou no chão. `at`: quando cai a primeira mancha; cada uma tem a sua hora e o seu raio. */
export interface BossMark {
  from: number;
  at: number;
  special: boolean;
  spots: BossSpot[];
}
export interface BossSpot {
  x: number;
  y: number;
  r: number;
  at: number;
}

/** Chefe secreto, do aviso ao fim. */
export interface Boss {
  kind: BossId;
  /** A unidade dele, ou -1 enquanto só há o aviso. */
  unit: number;
  /** Onde vai levantar. */
  x: number;
  y: number;
  warnAt: number;
  from: number;
  until: number;
  /** Base para onde anda, as que já visitou e quando sai da atual. */
  to: number;
  seen: number[];
  leaveAt: number;
  /** Pisão já marcado no chão. */
  mark: BossMark | null;
  nextAt: number;
  /** Golpes que já deu, mergulhos seguidos que ainda faltam ao Verme, e se já ficou furioso. */
  blows: number;
  chain: number;
  fury: boolean;
  /** Dano que cada império deu, e quanto cada um já pagou para domar, de 0 a 1. */
  hurt: number[];
  tame: number[];
}

/** Baú com a guarda dele. `free`: a guarda já caiu e ele espera um herói. */
export interface Hoard {
  x: number;
  y: number;
  at: number;
  until: number;
  guards: number[];
  free: boolean;
}

/** Pedaço de chão pegando fogo. */
export interface Fire {
  empire: number;
  x: number;
  y: number;
  until: number;
}

/** O que o mercador vende. */
export type Ware = 'relic' | 'heal' | 'trade';
export const WARES: readonly Ware[] = ['relic', 'heal', 'trade'];

/** Vendedor que anda pelo mapa. Ninguém o ataca. */
export interface Merchant {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  path: number[];
  at: number;
  /** Parado vendendo até este passo. 0 = andando. */
  until: number;
}

/** Onda de cor do fim: pinta o mapa a partir de onde a última casa caiu. */
export interface Wave {
  empire: number;
  x: number;
  y: number;
  from: number;
  /** Células a pintar, da mais perto para a mais longe, e quantas já foram. */
  cells: number[];
  done: number;
}

/** Área marcada no chão antes do poder valer. */
export interface Cast {
  power: PowerId;
  at: number;
  x: number;
  y: number;
  radius: number;
  /** Alvos separados, quando o poder não é um círculo só. */
  marks: { x: number; y: number }[];
}

/** Aríete batendo sozinho num trecho de muralha. */
export interface Ram {
  empire: number;
  foe: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  hits: number;
  nextAt: number;
}

export interface EmpireStats {
  /** Vezes que usou o poder do herói. */
  powers: number;
  gathered: Record<ResourceKind, number>;
  postsBuilt: number;
  towersBuilt: number;
  recruited: number;
  hunted: number;
  tamed: number;
  towersTaken: number;
  postsTaken: number;
  thronesTaken: number;
  coins: number;
  looted: number;
  heroDeaths: number;
  roads: number;
  bridges: number;
  rams: number;
  feasts: number;
  evolved: number;
  /** Níveis que a tropa treinou. */
  drills: number;
  dashes: number;
  rides: number;
  rafts: number;
  /** Postos que a natureza levou e presentes de desastre que pegou. */
  swept: number;
  gifts: number;
  /** Chefes que domou ou venceu, itens fortes que pegou e desastres que jogou. */
  bosses: number;
  rares: number;
  storms: number;
  /** Voos no dragão, voltas pela chama, navios tomados, portais usados e tatus pegos. */
  flights: number;
  flames: number;
  ships: number;
  portals: number;
  tatus: number;
}

export type EndCause = 'share' | 'time' | 'last' | 'throne';

export type SimEvent =
  | { type: 'gather'; empire: number; unit: number; node: number; kind: ResourceKind; amount: number; extra: number; depleted: boolean }
  | { type: 'regrow'; node: number }
  | { type: 'pay'; empire: number; kind: Good; x: number; y: number }
  /** `flown`: posto que o tornado soltou aqui. */
  | { type: 'built'; empire: number; site: number; level: 1 | 2; flown?: boolean }
  /** `wave`: a onda final já dá o ritmo, então a cor entra na hora. */
  | { type: 'claim'; empire: number; x: number; y: number; cells: number[]; wave?: boolean }
  | { type: 'income'; empire: number; site: number; kind: Good }
  | { type: 'loot'; empire: number; from: number; x: number; y: number; coin: number }
  | { type: 'house'; empire: number; level: number; x: number; y: number }
  | { type: 'wall'; empire: number; level: number; door: number; x: number; y: number }
  /** `hero`: golpe da mão do herói de `by`, e não da tropa, de poder ou de aríete. */
  | { type: 'hitWall'; wall: number; by: number; damage: number; hero: boolean }
  | { type: 'wallDown'; empire: number; by: number; x: number; y: number }
  | { type: 'towerDown'; empire: number; by: number; site: number }
  | { type: 'postDown'; empire: number; by: number; site: number }
  /** Terra que perdeu o dono. */
  | { type: 'free'; empire: number; x: number; y: number; cells: number[] }
  | { type: 'arrow'; unit: number; x: number; y: number; power?: PowerId }
  | { type: 'aim'; empire: number; power: PowerId; x: number; y: number; radius: number; marks: { x: number; y: number }[] }
  /** O poder pediu um alvo e não havia nenhum: nada foi gasto. */
  | { type: 'noTarget'; empire: number }
  | { type: 'dash'; empire: number; x: number; y: number; dx: number; dy: number }
  | { type: 'mount'; empire: number; unit: number; on: boolean; thrown: boolean }
  | { type: 'raft'; empire: number; on: boolean; x: number; y: number }
  /** Tubarão da beirada: apareceu perto, pulou no barco, comeu. */
  | { type: 'shark'; stage: 'near' | 'leap' | 'eat'; empire: number; x: number; y: number }
  /** Dragão: levantou voo ou pousou, e baforada. */
  | { type: 'fly'; empire: number; on: boolean; x: number; y: number }
  | { type: 'breath'; empire: number; x: number; y: number; fromX: number; fromY: number }
  /** Fantasma: a chama nasceu; alguém voltou por ela ou pela mão do parceiro (`by`). */
  | { type: 'flame'; empire: number; x: number; y: number; lost: boolean }
  | { type: 'rise'; empire: number; by: number; how: 'flame' | 'mate' | 'house'; x: number; y: number }
  /** Nas duplas: "Vem cá!". */
  | { type: 'call'; empire: number; x: number; y: number }
  /** Navio pirata: apareceu, parou, mirou, acertou, foi tomado e foi embora. */
  | { type: 'ship'; x: number; y: number }
  | { type: 'shipAim'; x: number; y: number; owner: number; spots: { x: number; y: number }[]; sec: number }
  | { type: 'shipHit'; x: number; y: number; radius: number }
  | { type: 'shipTaken'; empire: number; x: number; y: number; coin: number; goods: number }
  | { type: 'shipGone'; x: number; y: number }
  | { type: 'portals'; open: boolean; ax: number; ay: number; bx: number; by: number }
  | { type: 'gate'; empire: number; x: number; y: number; toX: number; toY: number }
  | { type: 'tatu'; x: number; y: number }
  | { type: 'tatuGone'; empire: number; x: number; y: number; coin: number }
  | { type: 'nap'; empire: number; on: boolean; x: number; y: number }
  | { type: 'road'; empire: number; site: number; cells: number[] }
  | { type: 'bridge'; empire: number; bridge: number }
  | { type: 'ram'; empire: number; foe: number; x: number; y: number }
  | { type: 'ramHit'; empire: number; x: number; y: number }
  | { type: 'feast'; empire: number; x: number; y: number }
  | { type: 'elite'; empire: number; level: number; x: number; y: number }
  | { type: 'evolve'; empire: number; unit: number; level: number; x: number; y: number }
  | { type: 'power'; empire: number; hero: HeroId; power: PowerId; x: number; y: number; radius: number }
  /** Pegou um cristal. `power` nulo: já tinha os cinco, então o poder só recarregou. */
  | { type: 'orb'; empire: number; power: PowerId | null; x: number; y: number }
  | { type: 'orbBorn'; kind: Orb['kind']; item?: RareId; x: number; y: number }
  | { type: 'gift'; empire: number; x: number; y: number; kind: ResourceKind; amount: number; coin: number }
  /** Desastre: aviso, começo e fim. */
  | { type: 'warn'; disaster: DisasterId; x: number; y: number; sec: number; by: number }
  | { type: 'strike'; disaster: DisasterId; x: number; y: number }
  | { type: 'calm'; disaster: DisasterId; x: number; y: number }
  /** Células que alagaram (1), congelaram (2) ou voltaram ao normal (0). */
  | { type: 'tide'; state: 0 | 1 | 2; cells: number[] }
  | { type: 'meteor'; x: number; y: number; radius: number; sec: number }
  | { type: 'impact'; x: number; y: number; radius: number }
  | { type: 'tossed'; unit: number; x: number; y: number }
  /** Um desastre ou o chefe (nulo) levou um posto; a madeira volta para o dono. */
  | { type: 'swept'; disaster: DisasterId | null; empire: number; site: number; x: number; y: number; wood: number }
  | { type: 'flew'; empire: number; from: number; to: number; sec: number }
  /** Chefe secreto: aviso, chegada, pisão marcado, pisão, rendição, moedas de quem ajudou e fim. */
  | { type: 'bossWarn'; boss: BossId; x: number; y: number; sec: number }
  | { type: 'bossBorn'; boss: BossId; x: number; y: number }
  | { type: 'stomp'; boss: BossId; spots: { x: number; y: number }[]; special: boolean; sec: number }
  | { type: 'crash'; boss: BossId; x: number; y: number; radius: number; special: boolean }
  | { type: 'bossFury'; boss: BossId; x: number; y: number }
  | { type: 'bossWeak'; boss: BossId; x: number; y: number }
  | { type: 'bossShare'; empire: number; coin: number }
  | { type: 'bossOver'; boss: BossId; how: 'tame' | 'hunt' | 'gone'; empire: number; x: number; y: number }
  /** Tesouro guardado: apareceu, a guarda caiu, alguém abriu, ou foi embora. */
  | { type: 'hoard'; x: number; y: number }
  | { type: 'hoardFree'; x: number; y: number }
  | { type: 'hoardOpen'; empire: number; x: number; y: number; coin: number; goods: number }
  | { type: 'hoardGone'; x: number; y: number }
  /** Consumível usado e item forte achado. */
  | { type: 'item'; empire: number; item: ItemId; x: number; y: number }
  | { type: 'rare'; empire: number; item: RareId; x: number; y: number }
  /** Roda da sorte: abriu, e o que saiu. */
  | { type: 'spinOpen'; empire: number; why: 'fallen' | 'storm' | 'house' }
  | { type: 'spin'; empire: number; prize: PrizeId; x: number; y: number }
  | { type: 'armed'; empire: number; x: number; y: number }
  | { type: 'sweep'; empire: number; x: number; y: number }
  | { type: 'wrongTool'; empire: number; node: number; kind: ResourceKind }
  | { type: 'recruit'; empire: number; unit: number }
  | { type: 'hit'; unit: number; by: number; x: number; y: number; damage: number; relic?: RelicId }
  | { type: 'offer'; empire: number; cards: RelicId[] }
  | { type: 'relic'; empire: number; relic: RelicId; combo: ComboId | null }
  | { type: 'bolt'; empire: number; x: number; y: number; to: { x: number; y: number }[]; storm: boolean }
  | { type: 'blast'; empire: number; x: number; y: number; radius: number; fireworks: boolean }
  | { type: 'drain'; empire: number; unit: number; x: number; y: number }
  | { type: 'chance'; empire: number; x: number; y: number }
  /** O mercador parou para vender, ou arrumou a barraca e saiu. */
  | { type: 'merchant'; x: number; y: number; open: boolean }
  | { type: 'trade'; empire: number; ware: Ware; x: number; y: number; kind: ResourceKind; amount: number }
  | { type: 'wave'; empire: number; x: number; y: number }
  | { type: 'hitSite'; site: number; by: number; damage: number; hero: boolean }
  | { type: 'shot'; site: number; x: number; y: number }
  | { type: 'down'; unit: number; kind: UnitKind; empire: number; by: number; foe: number; x: number; y: number; returns: boolean }
  | { type: 'back'; unit: number; empire: number }
  | { type: 'weak'; unit: number; empire: number }
  | { type: 'recovered'; unit: number }
  | { type: 'hunt'; unit: number; empire: number; x: number; y: number; food: number; coin: number }
  | { type: 'tame'; unit: number; empire: number; x: number; y: number }
  | { type: 'eliminated'; empire: number; by: number; x: number; y: number }
  | { type: 'end'; winner: number; cause: EndCause };

export interface EmpireSetup {
  civ: CivId;
  bot: boolean;
  hero?: HeroId;
  /** Roupa: só aparência. */
  outfit?: number;
  /** Bônus de velocidade ganho na loja. */
  fast?: boolean;
  /** Relíquias certas no lugar da primeira escolha. Usado pelo simulador e pelos testes. */
  gift?: RelicId[];
  /** Desastres guardados desde o começo: é o que o Passe da Tempestade dá. */
  storms?: number;
  /** Time, nas duplas. Sem isto, cada um por si. */
  team?: number;
}

export interface MatchSetup {
  mapSeed: number;
  seed: number;
  empires: EmpireSetup[];
  /** Escolha sem pausa: segundos até a primeira carta ser escolhida sozinha. Sem isto, espera. */
  choiceSec?: number;
  /** Falso tira as escolhas da partida. */
  choices?: boolean;
  /** Falso tira os cristais da partida. */
  orbs?: boolean;
  /** Liga os pontos de arma de herói. Só faz sentido com uma pessoa contra o computador. */
  weapons?: boolean;
  /** Falso tira os desastres da partida. */
  disasters?: boolean;
  /** Falso tira o chefe secreto, e falso tira os itens fortes do mapa. */
  boss?: boolean;
  rares?: boolean;
  /** Falso tira o tesouro guardado. */
  hoard?: boolean;
  /** Falso tira o navio pirata, os portais e o tatu. */
  ship?: boolean;
  portals?: boolean;
  tatu?: boolean;
  /** Todos começam com um dragão domado. */
  dragons?: boolean;
  /** Falso tira o mercador. */
  merchant?: boolean;
  /** Falso tira o bônus de raridade dos personagens: é assim entre pessoas. */
  ranks?: boolean;
  /** Liga a roda da sorte. Só faz sentido com uma pessoa contra o computador. */
  wheel?: boolean;
  /** Onde cada um pousou: o lugar de casa de cada império. Sem isto, ou com lugar que não serve, vale o sorteio. */
  homes?: readonly number[];
  /** Primeira partida da vida: todos começam com madeira e comida, e gigante não mora perto de casa. Vale para todos. */
  gentle?: boolean;
}

/** Um tubarão. Não é unidade: ninguém acerta nem doma. */
export interface Shark {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  /** Quantos pontos do passeio já sorteou. */
  turns: number;
  /** O herói que está cercando, ou -1. */
  prey: number;
  since: number;
  /** Quando pulou, ou -1; e se já fechou a boca. */
  leapAt: number;
  fed: boolean;
  restUntil: number;
}

/** Quem caiu e pode voltar pela chama. `lost`: a casa dele também caiu, e a chama devolve a casa. */
export interface Fallen {
  empire: number;
  /** A Chama da Vida. */
  x: number;
  y: number;
  /** Passo em que ela aparece. */
  at: number;
  /** Onde o corpo ficou, ou -1 se foi na água. */
  bodyX: number;
  bodyY: number;
  /** O quanto o parceiro já levantou, de 0 a 1. */
  lift: number;
  lost: boolean;
}

/** Navio pirata. Não é unidade: ninguém bate nele, só se sobe nele. */
export interface Ship {
  x: number;
  y: number;
  px: number;
  py: number;
  face: 1 | -1;
  /** Células da volta, onde está nela e em quais ele para. */
  path: number[];
  at: number;
  stops: number[];
  restUntil: number;
  /** Tiros já marcados no chão. */
  mark: { from: number; at: number; spots: { x: number; y: number }[] } | null;
  nextAt: number;
  /** Quanto cada um já subiu, de 0 a 1, e de quem ele é. */
  board: number[];
  owner: number;
  ownUntil: number;
}

export interface Portals {
  at: number;
  until: number;
  ends: [{ x: number; y: number }, { x: number; y: number }];
}

/** Tatu de Ouro. Também não é unidade. */
export interface Tatu {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  until: number;
  /** Correndo ou cansado até este passo. */
  runUntil: number;
  tiredUntil: number;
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
  /** Muralha em cada célula, ou -1. */
  wallAt: Int16Array;
  walls: Wall[];
  /** Células com estrada. Só acelera o dono da terra. */
  road: Uint8Array;
  /** Pontes já erguidas, na ordem de `map.bridges`. */
  bridges: boolean[];
  rams: Ram[];
  sites: Site[];
  nodes: ResourceNode[];
  units: Unit[];
  byId: Map<number, Unit>;
  empires: Empire[];
  paths: PathFinder;
  nextUnitId: number;
  wildRespawns: { at: number; giant: boolean }[];
  fires: Fire[];
  orbs: Orb[];
  /** Quando pode nascer o próximo de cada tipo, e o próximo número. */
  orbNext: { power: number; weapon: number; rare: number; id: number };
  merchant: Merchant | null;
  disaster: Disaster | null;
  /** Quando vem o próximo desastre, o baralho dos que faltam, o último e o lado do último tsunami. */
  storm: { at: number; deck: DisasterId[]; last: DisasterId | null; side: number };
  boss: Boss | null;
  /** Quando vem o chefe secreto, ou -1 se não vem mais. */
  bossAt: number;
  /** Tesouro guardado que está no mapa, e quando vem o próximo. */
  hoard: Hoard | null;
  hoardAt: number;
  /** O que o desastre fez com cada célula: 0 nada, 1 alagada, 2 água congelada. */
  tide: Uint8Array;
  wave: Wave | null;
  sharks: Shark[];
  fallen: Fallen[];
  /** Navio, portais e tatu: o que está no mapa e quando vem o próximo. */
  ship: Ship | null;
  shipAt: number;
  portals: Portals | null;
  portalAt: number;
  tatu: Tatu | null;
  tatuAt: number;
  /** Quantos chefes já vieram: na Noite dos Chefes são cinco. */
  bossNth: number;
  /** Mar aberto da beirada, onde os tubarões caçam. Sai do mapa e não muda. */
  deep: Uint8Array;
  events: SimEvent[];
  over: { winner: number; cause: EndCause } | null;
}
