/** Todo número de regra do jogo mora aqui. Distâncias em células, tempos em segundos. */
export const BALANCE = {
  match: {
    durationSec: 1200,
    winShare: 0.8,
    /** Hora do cerco: a partir daqui o dano em construção cresce até `siegeMax`, e a partida caminha para o fim. */
    /** No começo as casas são mais firmes: ninguém é eliminado antes de aprender a jogar. */
    siegeStart: 0.5,
    siegeFromSec: 480,
    siegeFullSec: 960,
    siegeMax: 4,
    minEmpires: 2,
    maxEmpires: 30,
  },
  map: {
    /** Área por império: o mapa cresce com o número de impérios. */
    cellsPerEmpire: 800,
    /** Largura dividida por altura. Em pé, como o celular e o vídeo vertical. */
    aspect: 2 / 3,
    siteSpacing: 6.9,
    riverHalfWidth: 1.15,
    fordEvery: 9,
    fordWidth: 3,
    mountainLevel: 0.735,
    nodesPerSiteMin: 2,
    nodesPerSiteMax: 4,
  },
  hero: {
    hp: 100,
    speed: 5.2,
    radius: 0.36,
    reach: 1.15,
    respawnSec: 5,
    healPerSec: 9,
  },
  /** O arsenal do herói. `site` é o dano em construção. Árvore e pedra só cedem ao machado. */
  tools: {
    axe: { damage: 6, site: 13, everySec: 0.38, range: 0 },
    sword: { damage: 13, site: 9, everySec: 0.38, range: 0 },
    bow: { damage: 9, site: 4, everySec: 0.62, range: 5.4 },
  },
  soldier: {
    hp: 42,
    speed: 5.7,
    radius: 0.3,
    damage: 5,
    attackEverySec: 0.7,
    reach: 0.95,
    healPerSec: 4,
    /** Até onde enxerga um alvo, e até onde se afasta do herói para brigar. */
    sight: 4.2,
    leash: 6,
    costFood: 5,
    recruitSec: 0.55,
    capBase: 2,
    capPerPost: 0.5,
    capPerHouseLevel: 3,
    capMax: 30,
    /** Coleta de ajudante, quando não há briga por perto. */
    gatherEverySec: 1.5,
    gatherRange: 3.2,
  },
  /** O que vale para todo animal. Vida, dano e preço de cada um ficam em `species.ts`. */
  beast: {
    healPerSec: 5,
    sight: 6.5,
    leash: 9,
    /** Animal domado desmaia e volta para casa. */
    reviveSec: 14,
    wildAttackEverySec: 0.9,
    calmSpeed: 0.9,
    angrySec: 6,
    /** Abaixo desta fração da vida o animal se rende e a escolha aparece. */
    weakAt: 0.34,
    weakSec: 12,
    huntSec: 0.7,
    /** Cada animal do bando encarece o próximo. */
    tameCostStep: 1.5,
    tameSec: 0.9,
    choiceOffset: 1.75,
    choiceRadius: 0.95,
    perEmpire: 2.8,
    respawnSec: 16,
  },
  nodes: {
    radius: 0.42,
    wood: { amount: 8 },
    stone: { amount: 8 },
    food: { amount: 7 },
    regrowSec: 26,
  },
  post: {
    /** Vida do posto sem torre. Quando acaba, o posto some e a terra dele fica livre. */
    hp: 200,
    claimRadius: 5,
    costWood: 12,
    costWoodStep: 1.8,
    costWoodMax: 26,
    buildSec: 1,
    regenPerSec: 5,
    /** Cada posto rende uma coisa por vez, na ordem de `INCOME`. Quem é maior cresce mais rápido. */
    incomeEverySec: 4,
    /** Quem derrubou um posto ergue o seu no lugar por `spoilFactor` do preço, durante este tempo. */
    spoilSec: 12,
    spoilFactor: 0.5,
    /** Torre derrubada vira posto exposto: apanha mais e não se conserta. */
    exposedSec: 10,
    exposedFactor: 2,
  },
  tower: {
    hp: 420,
    costStone: 12,
    /** Torre de canto da base: custa dinheiro. */
    costCoin: 25,
    lootCoin: 10,
    buildSec: 1,
    damage: 7,
    attackEverySec: 0.95,
    range: 4.8,
  },
  /** A casa do império. Cair é perder tudo, então cada nível vale mais que um posto. */
  throne: {
    hp: [800, 1200, 1700, 2300, 3000],
    damage: [12, 14, 17, 20, 24],
    costCoin: [30, 80, 170, 300],
    buildSec: 1.4,
    attackEverySec: 0.75,
    range: 5.2,
    claimRadius: 8.2,
    /** Segundos entre uma moeda e outra no nível 1. No nível 4 vem quatro vezes mais rápido. */
    coinEverySec: 6,
    /** Parte da terra que passa para quem derruba a casa. O resto fica livre e vira disputa. */
    landToWinner: 0.5,
    /** Parte do cofre que cai a cada pancada na casa. */
    lootPerHit: 0.02,
  },
  /**
   * Muralha em volta da casa, em células a partir dela. A porta fica sempre aberta, no lado de baixo:
   * esquerda, meio ou direita.
   */
  wall: {
    side: 5,
    up: 5,
    down: 6,
    doorHalf: 1,
    doors: [-3, 0, 3],
    hp: [180, 320, 520],
    costCoin: [35, 90, 180],
    buildSec: 1.2,
    regenPerSec: 4,
    /** Torres nos cantos de dentro, longe de qualquer uma das portas. */
    corners: [
      [-4, -4],
      [4, -4],
      [-4, 3],
      [4, 3],
    ],
    padSide: 2.75,
  },
  pad: {
    radius: 1,
    /** Distância do centro da construção até o terreno de melhoria ou de recrutar. */
    offset: 1.95,
    armSec: 0.12,
  },
  building: { solidRadius: 0.85, regenDelaySec: 6 },
  calmBeforeHealSec: 3,
};

export type Balance = typeof BALANCE;
export type Tool = keyof Balance['tools'];
export const TOOLS: readonly Tool[] = ['axe', 'sword', 'bow'];
export const INCOME = ['wood', 'food', 'coin', 'wood', 'food'] as const;
export const TICK_RATE = 30;
