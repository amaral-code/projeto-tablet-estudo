/** Todo número de regra do jogo mora aqui. Distâncias em células, tempos em segundos. */
export const BALANCE = {
  match: {
    durationSec: 480,
    winShare: 0.7,
    minEmpires: 2,
    maxEmpires: 30,
  },
  map: {
    /** Área por império: o mapa cresce com o número de impérios. */
    cellsPerEmpire: 400,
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
    damage: 9,
    attackEverySec: 0.38,
    reach: 1.15,
    respawnSec: 5,
    healPerSec: 9,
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
    capBase: 4,
    capPerPost: 1,
    capMax: 28,
    /** Coleta de ajudante, quando não há briga por perto. */
    gatherEverySec: 1.5,
    gatherRange: 3.2,
  },
  wolf: {
    hp: 55,
    speed: 7,
    radius: 0.34,
    damage: 7,
    attackEverySec: 0.55,
    reach: 0.95,
    healPerSec: 5,
    sight: 6.5,
    leash: 9,
    /** Lobo domado desmaia e volta ao trono. */
    reviveSec: 14,
    wildDamage: 4,
    wildAttackEverySec: 0.9,
    wildSpeed: 3.4,
    calmSpeed: 0.9,
    angrySec: 6,
    /** Abaixo desta fração da vida o lobo se rende e a escolha aparece. */
    weakAt: 0.34,
    weakSec: 12,
    huntFood: 8,
    huntSec: 0.7,
    tameCostBase: 6,
    tameCostStep: 2,
    tameSec: 0.9,
    choiceOffset: 1.75,
    choiceRadius: 0.95,
    perEmpire: 1.6,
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
    hp: 200,
    /** Madeira que cai quando o posto é derrubado: ajuda quem venceu a erguer o seu no lugar. */
    lootWood: 14,
    claimRadius: 5,
    costWood: 12,
    costWoodStep: 1.8,
    costWoodMax: 26,
    buildSec: 1,
    regenPerSec: 5,
    /** Cada posto rende um recurso por vez, alternando madeira e comida. Quem é maior cresce mais rápido. */
    incomeEverySec: 3.5,
  },
  tower: {
    hp: 420,
    costStone: 12,
    buildSec: 1,
    damage: 7,
    attackEverySec: 0.95,
    range: 4.8,
  },
  throne: {
    /** O trono é tão forte quanto o império: fogueira frágil no começo, palácio com muitos postos. */
    hp: 520,
    hpPerPost: 80,
    hpMax: 1700,
    damage: 12,
    attackEverySec: 0.75,
    range: 5.2,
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
export const TICK_RATE = 30;
