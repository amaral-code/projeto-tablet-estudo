import type { LandId } from './lands';
import type { SpeciesId } from './species';

/** Todo número de regra do jogo mora aqui. Distâncias em células, tempos em segundos. */
export const BALANCE = {
  match: {
    durationSec: 960,
    winShare: 0.8,
    /** Hora do cerco: a partir daqui o dano em construção cresce até `siegeMax`, e a partida caminha para o fim. */
    /** No começo as casas são mais firmes: ninguém é eliminado antes de aprender a jogar. */
    siegeStart: 0.45,
    siegeFromSec: 560,
    siegeFullSec: 900,
    siegeMax: 4,
    /** Parte do ouro que a partida paga: a rápida paga menos, porque dura menos. */
    pay: 1,
    minEmpires: 2,
    maxEmpires: 30,
  },
  /** O que cada império já tem no bolso no primeiro passo. */
  start: { wood: 12, stone: 0, food: 10, coin: 0 },
  /** Primeira partida da vida, para todos os impérios: o que muda no começo, e a distância mínima dos gigantes até uma casa. */
  gentle: { start: { wood: 12, food: 10 }, giantFar: 26 },
  map: {
    /** Área por império: o mapa cresce com o número de impérios. */
    cellsPerEmpire: 950,
    /** Jeitos do mapa em rodízio, pela semente (`config/lands.ts`). */
    lands: ['rio'] as readonly LandId[],
    /** Parte da terra que os postos têm de alcançar, e o mínimo quando a costa não ajuda. */
    cover: 0.95,
    coverSpare: 0.92,
    /** Células livres entre as muralhas de duas casas. */
    homeLane: 3,
    /** Quanto do lugar de uma casa já tem de ser chão firme; o resto é aterrado. */
    homeLand: 0.86,
    /** Recursos em volta de cada casa no começo: quantos, e entre que distâncias. */
    start: {
      wood: { count: 8, from: 8.2, to: 11.6 },
      food: { count: 3, from: 8.2, to: 12 },
      stone: { count: 3, from: 8.2, to: 12.4 },
    },
    /** Árvores que toda casa tem por perto, no mínimo. */
    treesNearHome: 8,
    /** Até onde fica o primeiro animal de cada casa, contando da muralha. */
    denReach: 7,
    /** Largura dividida por altura. Em pé, como o celular e o vídeo vertical. */
    aspect: 2 / 3,
    siteSpacing: 6.9,
    riverHalfWidth: 1.15,
    /** Passagens a pé pelo rio. Entre uma e outra só de jangada ou de ponte. */
    fordEvery: 19,
    fordWidth: 3,
    /** Pontes possíveis por mapa, só onde a volta a pé passa de tantas células. */
    bridgesMax: 6,
    bridgeDetour: 13,
    mountainLevel: 0.735,
    nodesPerSiteMin: 2,
    nodesPerSiteMax: 4,
  },
  /** Ilhas em volta do continente. Chega-se de jangada, e o bando vai junto. */
  isles: {
    on: true,
    /** Faixa de mar que envolve o continente: dos lados, em cima e embaixo. */
    side: 18,
    top: 17,
    /** Do continente original até a elipse da ilha, e a largura do canal que sempre sobra entre as duas praias. */
    gap: 2.4,
    channel: 3.2,
    /** Quanto a costa do continente pode avançar sobre o mar: sem isto ela seria uma régua. */
    coast: 2.8,
    /** Meia largura e meia altura: ilha dos lados, das pontas e a pré-histórica. */
    flank: { rx: 6.3, ry: 9.6 },
    end: { rx: 11, ry: 5.9 },
    ancient: { rx: 15, ry: 6.3 },
    /** Parte da elipse que a ilha tem de cobrir. */
    fill: 0.8,
    /** Uma ilha de cada lado a cada tantas células de costa. */
    every: 46,
    nodesMin: 3,
    nodesMax: 5,
    /** Animais por ilha comum e na pré-histórica, fora o gigante. */
    dens: 2,
    densAncient: 4,
  },
  /**
   * Tubarões no mar aberto da beirada (`sim/shark.ts`). A zona fica a `shore` células de qualquer terra e a no máximo `edge` da borda
   * do mapa: nenhum caminho entre continente e ilha passa lá. `rise`: a que distância a barbatana aparece; `ring`: o cerco.
   */
  shark: { count: 4, shore: 4, edge: 8, cruise: 1.5, hunt: 5.2, rise: 5, ring: 2.1, biteSec: 3.2, reach: 0.9, leapSec: 0.55, restSec: 6 },
  hero: {
    hp: 100,
    speed: 5.2,
    radius: 0.36,
    reach: 1.15,
    respawnSec: 5,
    healPerSec: 9,
  },
  /** Movimento do herói. Os bots usam exatamente as mesmas regras. */
  move: {
    dash: { cells: 2.6, sec: 0.22, coolSec: 3.5, safeSec: 0.15 },
    /** Embalo: correr em linha reta acelera aos poucos. Virar forte ou apanhar zera. */
    run: { afterSec: 1.5, growSec: 1.5, bonus: 0.12, turn: 0.86 },
    road: 0.15,
    mount: { bonus: 0.25, hits: 3, reach: 2.6, againSec: 1.5 },
    /** `rowSec`: uma remada inteira. O desenho e o som seguem o mesmo compasso. */
    raft: { speed: 0.6, boardSec: 0.2, hurt: 1.5, rowSec: 1.15 },
    /** Golpe a partir de `minDamage` empurra; pesado empurra leve. Distância em células. */
    push: { minDamage: 12, cells: 0.55, everySec: 0.45 },
  },
  /** Bando em meia-lua atrás e dos lados do herói, em anéis. Distâncias em células. */
  formation: { first: 1.35, ring: 0.8, gap: 0.86, still: 0.22 },
  weight: { hero: 1.5, soldier: 1, mounted: 4 },
  /** Poder perigoso mostra a área no chão antes de valer. */
  aim: { sec: 0.5, slow: 0.45, markRadius: 1.1 },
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
    /** Vida do posto sem torre: dá uns segundos para o dono chegar. Quando acaba, o posto some e a terra fica livre. */
    hp: 700,
    claimRadius: 5,
    /** Os primeiros são baratos e cada um encarece o próximo: a terra cresce logo, e no meio da partida custa o de sempre. */
    costWood: 8,
    costWoodStep: 1.2,
    costWoodMax: 20,
    buildSec: 1,
    regenPerSec: 14,
    /** Cada posto rende uma coisa por vez, na ordem de `INCOME`. Pouco de propósito: recurso se busca com as mãos. */
    incomeEverySec: 13,
    /** Quem derrubou um posto ergue o seu no lugar por `spoilFactor` do preço, durante este tempo. */
    spoilSec: 12,
    spoilFactor: 0.5,
    /** A mesma promoção na terra que sobra quando uma casa cai: é mais chão, então dura mais. */
    fallSpoilSec: 40,
    /** Torre derrubada vira posto exposto: apanha mais e não se conserta. */
    exposedSec: 10,
    exposedFactor: 2,
  },
  tower: {
    hp: 1000,
    costStone: 12,
    /** Torre de canto da base: custa dinheiro. */
    costCoin: 25,
    lootCoin: 10,
    buildSec: 1,
    damage: 7,
    attackEverySec: 0.95,
    range: 4.8,
  },
  /** Obras que dão destino ao que sobra. Cada uma só aparece quando serve para alguma coisa. */
  works: {
    road: { wood: 14, reach: 12, sec: 0.9, fromPosts: 4 },
    bridge: { wood: 30, sec: 1.4 },
    ram: { wood: 24, sec: 1.1, hits: 6, everySec: 0.9, damage: 150, gap: 2.1 },
    /** Banquete: o bando bate mais forte por um tempo. */
    feast: { food: 30, sec: 1, lastSec: 20, bonus: 0.3, minBand: 3 },
    /** Evolução: o animal mais forte do bando sobe de nível, até dois. */
    evolve: { food: [24, 48], sec: 1.1, hp: 0.45, damage: 0.3 },
    /**
     * Tropa de elite: a moeda vira ataque, em vez de só virar casa. Vale para os soldados de agora e para os próximos.
     * Aparece a partir do segundo nível da casa. `x` e `y` são o lugar do terreno a partir dela.
     */
    elite: { coin: [50, 100, 170, 260, 360], sec: 1.3, damage: 0.07, hp: 0.1, fromHouse: 2, x: -3.4, y: 3.7 },
  },
  /** A casa do império. Cair é perder tudo, então cada nível vale mais que um posto. */
  throne: {
    hp: [1050, 1580, 2230, 3030, 3950],
    damage: [12, 14, 17, 20, 24],
    costCoin: [30, 80, 170, 300],
    buildSec: 1.4,
    attackEverySec: 0.75,
    range: 5.2,
    claimRadius: 9.8,
    /** Segundos entre uma moeda e outra no nível 1. No nível 4 vem quatro vezes mais rápido. */
    coinEverySec: 9,
    /** Parte da terra que passa para quem derruba a casa. O resto fica livre e vira disputa. */
    landToWinner: 0.5,
    /** Parte do cofre que cai a cada pancada na casa. */
    lootPerHit: 0.02,
    /**
     * Por maior que seja o bando, a casa cheia aguenta uns `holdSec` segundos: é o tempo de ver o aviso e voltar.
     * `burst`: a parte da vida que ainda pode sair de uma vez só.
     */
    holdSec: 9,
    burst: 0.12,
  },
  /**
   * Muralha em volta da casa, em células a partir dela. São duas portas, sempre abertas: a da frente fica no lado de baixo,
   * à esquerda, no meio ou à direita, e a dos fundos no meio do lado de cima. `backHalf` negativo: sem porta dos fundos.
   */
  wall: {
    side: 7,
    up: 6,
    down: 7,
    doorHalf: 2,
    doors: [-4, 0, 4],
    backHalf: 2,
    hp: [180, 320, 520],
    /** A primeira muralha é paliçada e custa moeda. Reforçar é com pedra. */
    costCoin: 35,
    costStone: [40, 80],
    buildSec: 1.2,
    regenPerSec: 4,
    /** Torres nos cantos de dentro, longe de qualquer uma das portas. */
    corners: [
      [-6, -5],
      [6, -5],
      [-6, 4],
      [6, 4],
    ],
    /** Terrenos de obra dos lados da casa: um par na linha dela e outro mais para cima. */
    padSide: 3.4,
    padUp: 3,
  },
  /** Cama dentro da base, em células a partir da casa. Dormindo, a cura vale `heal` vezes; inimigo a menos de `alert` acorda. */
  bed: { x: 3.2, y: 3.4, radius: 0.85, lieSec: 0.6, heal: 3, alert: 6 },
  /** Guarda da base: o dono parou lá dentro por `afterSec` e a tropa vai para perto da muralha. */
  guard: { afterSec: 0.8, inset: 1.15, step: 1.3, clear: 1.5 },
  /** O mercador anda pelo mapa vendendo por moeda. Preço em moedas; cada compra encarece a próxima igual. */
  merchant: {
    firstSec: 95,
    speed: 2.6,
    staySec: 24,
    /** Distância de uma parada à próxima, em células. */
    hop: [9, 26],
    /** Folga entre os terrenos dele e postos, bases e obras. */
    clear: 1.7,
    /** Folga aceita quando o mapa não tem nenhum lugar com a de cima. */
    clearTight: 1.3,
    rise: 0.6,
    relic: { coin: 90, sec: 1.4 },
    heal: { coin: 25, sec: 0.8, radius: 9 },
    trade: { coin: 20, sec: 0.8, amount: 18 },
    /** Terrenos em volta dele: relíquia, cura e troca. */
    pads: [
      [0, 1.95],
      [-2.05, 0.85],
      [2.05, 0.85],
    ],
  },
  /** Cristais de poder e pontos de arma: nascem em qualquer lugar livre do mapa, sempre em lugar novo. */
  orbs: {
    /** Cristais no mapa ao mesmo tempo, quando aparecem e quanto demora para nascer outro. */
    count: 12,
    firstSec: 20,
    againSec: 7,
    /** A que distância o herói pega, em células. */
    reach: 1,
    /** Folga para posto e obra, para outro ponto e para um herói que esteja por perto. */
    clear: 1.9,
    apart: 9,
    hero: 6,
    /** Quantos poderes cabem no herói de uma vez: no computador, um por tecla, de 1 a 4. */
    kit: 4,
    /** Cada poder a mais faz todos voltarem mais rápido. */
    faster: 0.05,
    /** Pontos de arma: só para a pessoa e só contra o computador. */
    weapon: { on: true, count: 3, firstSec: 75, againSec: 12, reach: 1.1, safeSec: 2 },
  },
  /** Item forte do mapa: um de cada vez, para quem chegar primeiro. `chance` é peso no sorteio. */
  rares: {
    on: true,
    count: 1,
    firstSec: 110,
    againSec: 75,
    reach: 1.1,
    chance: { coroa: 26, asas: 22, coracao: 22, totem: 18, ovo: 12 },
    /** Coroa: dano a mais do herói e do bando. Asas: vezes a velocidade. Coração: parte do dano que não entra. */
    might: 0.35,
    mightSec: 40,
    haste: 1.28,
    hasteSec: 35,
    shield: 0.45,
    shieldSec: 30,
    /** Desastres guardados ao mesmo tempo, no máximo. */
    storms: 2,
  },
  /** Tesouro guardado: quando vem, por quanto tempo espera, e o que tem dentro além de um item forte. */
  hoard: {
    on: true,
    firstSec: [150, 210],
    againSec: [130, 190],
    staySec: 150,
    /** Distância das bases, da guarda até o baú, e a que distância ela ataca. */
    clear: 5,
    ring: 1.5,
    watch: 4.6,
    reach: 1.2,
    coin: 45,
    goods: 12,
  },
  /** Consumíveis: quantos por partida, de quanto em quanto tempo, e o que cada um faz. */
  items: {
    perMatch: 3,
    againSec: 12,
    radius: 6,
    heal: 0.6,
    goods: 18,
    soldiers: 3,
    rallySec: 18,
    shield: 0.6,
    shieldSec: 8,
    baitRadius: 7,
  },
  /**
   * Chefe secreto: aparece no meio de algumas partidas, sempre avisado, e vai de base em base quebrando tudo. Posto e
   * torre caem, casa fica por um fio e nunca cai. Perto dele há trégua: todos batem nele, e não uns nos outros.
   */
  boss: {
    on: true,
    /** Chance de aparecer numa partida e entre que segundos. */
    chance: 0.85,
    /** Noite dos Chefes: os cinco, um depois do outro, com este descanso em segundos. 0 é a partida comum, com um chefe só. */
    paradeSec: 0,
    fromSec: [260, 440],
    warnSec: 10,
    staySec: 190,
    /** Teto do tempo a mais de quem caiu, não foi levado e levantou. */
    extraSec: 40,
    /** Distância das casas ao nascer. */
    clear: 9,
    hp: { colosso: 4200, geleira: 3600, brasa: 3200, kraken: 4500, verme: 3700 },
    weakAt: 0.1,
    weakSec: 22,
    /** Ninguém quis: levanta com esta parte da vida. */
    wakeAt: 0.35,
    /** Quanto fica quebrando cada base, e até que distância da casa ele procura postos. */
    baseSec: 20,
    yard: 10.8,
    /** Pisão: de quanto em quanto tempo, aviso no chão, raio, e o dano em gente, posto, torre e muralha. */
    stomp: { everySec: 2.4, aimSec: 0.75, radius: 2.5, reach: 2.6, site: 380, tower: 330, wall: 150, house: 0.045 },
    /** Gelo de quem é acertado pela Geleira, em segundos, e as marcas a mais da Brasa. */
    chill: 0.9,
    flames: 2,
    /** O Kraken bate com tentáculos a mais, longe do corpo, e na água anda mais depressa. O Verme mergulha e sai embaixo do alvo. */
    arms: { count: 3, reach: 7.5, swim: 2 },
    /** `upSec`: quanto ele fica de fora, parado, depois de cada golpe. */
    dive: { reach: 4.6, restSec: 3.4, upSec: 2 },
    /**
     * Golpe especial, só de cada um, no lugar de um golpe comum a cada `every` (na fúria, a cada `furyEvery`). O aviso é
     * mais longo que o do pisão e cada mancha cai na sua hora. Só pega gente: quem quebra construção é o golpe comum.
     */
    special: {
      every: 3,
      furyEvery: 2,
      aimSec: 1.05,
      /** Distância de quem está ao alcance para ele escolher o especial. */
      sight: 7,
      /** Colosso: fila de pedras que corre até o alvo. */
      colosso: { count: 5, step: 1.8, radius: 1.3, gapSec: 0.14 },
      /** Titã: roda de espinhos de gelo em volta; colado nele ou longe, ninguém se fere. */
      geleira: { ring: 3.6, radius: 1.35, freeze: 1.3 },
      /** Rei Dragão: sopro em leque, uma fileira depois da outra. */
      brasa: { rows: 3, from: 2.4, step: 1.9, wide: 1.9, radius: 1.15, gapSec: 0.2 },
      /** Kraken: cinco tentáculos fecham a roda no alvo, com uma saída, e o último cai no meio. */
      kraken: { ring: 2.7, radius: 1.35, gapSec: 0.11, lastSec: 0.45 },
      /** Verme: mergulhos seguidos sem descansar. */
      verme: { dives: 2, restSec: 0.3 },
    },
    /** Fúria: abaixo desta parte da vida, uma vez só. `pace`: o intervalo entre golpes multiplica por isto. */
    fury: { at: 0.5, pace: 0.82 },
    houseFloor: 0.25,
    truce: 7,
    /** Moedas divididas entre todos que bateram, conforme o dano, e a pressa para domar. */
    coin: 150,
    tameSec: 3,
    /** Parte do tempo de gelo dos poderes que vale nele. */
    freeze: 0.25,
  },
  /**
   * Desastres naturais: um por vez, em região sorteada e sempre avisado. Posto de madeira pode ir embora (a madeira
   * volta para o dono), torre de pedra aguenta e casa nunca cai.
   */
  disasters: {
    on: true,
    firstSec: 150,
    /** Descanso entre o fim de um e o aviso do próximo. */
    gapSec: [45, 75],
    warnSec: 12,
    /** Parte do preço do posto que volta. */
    refund: 1,
    /** Terra que o desastre limpou: posto por parte do preço para qualquer um, durante este tempo. */
    richSec: 40,
    richFactor: 0.5,
    /** Vida que casa e torre sempre guardam, e a parte que a casa perde por pancada. */
    houseFloor: 0.3,
    towerFloor: 0.15,
    house: 0.05,
    /** O que fica no chão depois. */
    gift: { count: 5, coin: 12, good: 12, reach: 1 },
    /** `area`: parte do continente que alaga. De lado, `sideDepth` da largura. */
    tsunami: { area: 0.24, sideDepth: 0.4, riseSec: 9, holdSec: 22, fallSec: 8 },
    meteoros: { radius: 10, count: 18, everySec: 0.85, aimSec: 1.3, hit: 1.7, unit: 26, site: 320, hunt: 0.35, giftEvery: 4 },
    tornado: {
      area: 7, clear: 11, sec: 28, speed: 2.5, pull: 5.5, pullSpeed: 2.4, core: 1.2, fling: 2, damage: 10,
      /** Alcance que arranca posto, dano na torre, voo e distância da queda. */
      lift: 2, tower: 0.35, flySec: 1.6, hop: [7, 26], giftSec: 6,
    },
    /** Estouro da manada: faixa reta por onde ela passa correndo, `runs` vezes. `half`: metade da largura; `tail`: comprimento do bando. */
    manada: { long: 34, half: 2.7, tail: 7, runs: 3, everySec: 8, speed: 7, unit: 15, site: 420, fling: 1.5, hitSec: 1.1 },
    nevasca: { radius: 12.5, sec: 30, spreadSec: 3, slow: 0.62, bite: 0.025, floor: 0.35, water: 70 },
  },
  /** Roda da sorte: só da pessoa, só contra o computador. Toda volta ganha, e as chances aparecem antes. */
  wheel: {
    on: true,
    perMatch: 3,
    /** Voltas sem anúncio por partida. */
    free: 1,
    againSec: 60,
    safeSec: 2,
    chance: { tropa: 20, carga: 18, moedas: 15, cura: 15, escudo: 10, poder: 10, postos: 8, gigante: 4 },
    soldiers: 5,
    goods: 25,
    coin: 60,
    shieldSec: 15,
    shield: 0.6,
    posts: 3,
    giant: 'rex' as SpeciesId,
  },
  /**
   * Fantasma: quem cai passeia pelo mapa até voltar. A Chama da Vida nasce longe de onde ele caiu; encostou nela, levanta ali
   * mesmo. Nas duplas o parceiro também pode encostar, ou levantar o caído ficando ao lado. Vale igual para pessoa e rival.
   */
  ghost: {
    speed: 7.5,
    flame: { far: [12, 17], afterSec: 0.8, reach: 1.1, hp: 0.6 },
    safeSec: 1.5,
    /** Parceiro ao lado do caído, em segundos. */
    lift: { reach: 1.7, sec: 2.5, hp: 0.5 },
    /** Casa da dupla que caiu: uma vez por partida nasce uma chama grande perto da casa do parceiro. */
    lost: { afterSec: 14, near: 24, house: 0.6, wood: 12, food: 10 },
  },
  /** Dupla: perto do parceiro os dois batem mais forte, e o chamado dura isto. */
  duo: { near: 8, bonus: 0.12, callSec: 7, callEverySec: 5 },
  /** Voo no dragão: quanto dura o fôlego, quanto ele descansa, e a baforada que solta sozinho no que estiver embaixo. */
  fly: { breathSec: { small: 8, giant: 14, boss: 18 }, restSec: 9, speed: 1.18, hits: 7, fire: { everySec: 0.9, reach: 2.7, radius: 1.5, damage: 11, site: 24 } },
  /** Navio pirata: dá a volta no continente, para perto da praia e atira onde marcou. Quem sobe nele fica com o tesouro e com os canhões. */
  ship: {
    on: true,
    firstSec: [150, 230],
    againSec: [150, 210],
    speed: 2.3,
    stops: 3,
    stopSec: 13,
    boardReach: 4.7,
    boardSec: 2.6,
    coin: 60,
    goods: 10,
    /** Tempo em que os canhões ficam de quem subiu. */
    ownSec: 45,
    cannon: { everySec: 3.4, aimSec: 1.2, shots: 3, reach: 11, radius: 1.45, damage: 20, site: 150 },
  },
  /** Par de portais: parou em cima de um, sai no outro com quem estava junto. */
  portal: { on: true, firstSec: [75, 110], againSec: [45, 75], staySec: 60, far: 0.42, reach: 0.95, sec: 0.7, band: 5 },
  /** Tatu de Ouro: foge de quem chega perto, cansa, e quem encostar leva as moedas. */
  tatu: { on: true, firstSec: [55, 95], againSec: [80, 130], staySec: 45, sight: 6.5, speed: 6.3, calm: 1.1, runSec: 2.6, tiredSec: 1.7, tired: 2.4, reach: 0.95, coin: 35, food: 8 },
  /** Onda de cor do fim. A fatia final fica entre `floor` e 100%, conforme o que já era do vencedor. */
  wave: { sec: 4, floor: 0.8 },
  pad: {
    radius: 1.15,
    /** Só gasta quem está parado, ou quase: passar por cima andando não paga nada. Em células por segundo. */
    slow: 2,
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
