import { BALANCE } from '../config/balance';
import type { DisasterId, PrizeId } from '../config/disasters';
import type { HeroId } from '../config/heroes';
import type { PowerId } from '../config/powers';
import { WEAPONS } from '../config/weapons';
import { COMBOS, RELICS, type ComboId, type RelicId } from '../config/relics';
import type { SpeciesId } from '../config/species';
import { getLang } from './index';

/** Nome de cada animal domado, na mesma ordem nas duas línguas. */
const PETS = {
  pt: ['Faísca', 'Duna', 'Trovão', 'Canela', 'Pipoca', 'Sombra', 'Biscoito', 'Lasca', 'Tâmara', 'Cacau', 'Neblina', 'Sardento', 'Bolota', 'Brisa', 'Trigo', 'Relâmpago'],
  en: ['Spark', 'Dune', 'Thunder', 'Cinnamon', 'Popcorn', 'Shadow', 'Biscuit', 'Flint', 'Date', 'Cocoa', 'Misty', 'Freckles', 'Acorn', 'Breeze', 'Wheat', 'Lightning'],
};
export function petName(id: number): string {
  const list = PETS[getLang()];
  return list[(id * 7) % list.length];
}

const SPECIES_NAMES: Record<'pt' | 'en', Record<SpeciesId, [small: string, giant: string]>> = {
  pt: {
    lobo: ['lobo', 'lobo gigante'],
    escorpiao: ['escorpião', 'escorpião gigante'],
    urso: ['urso-polar', 'urso-polar gigante'],
    aranha: ['aranha', 'aranha gigante'],
    dragao: ['dragãozinho', 'dragão gigante'],
    tricera: ['tricerátopo', 'tricerátopo gigante'],
    rex: ['tiranossauro', 'tiranossauro'],
  },
  en: {
    lobo: ['wolf', 'giant wolf'],
    escorpiao: ['scorpion', 'giant scorpion'],
    urso: ['polar bear', 'giant polar bear'],
    aranha: ['spider', 'giant spider'],
    dragao: ['baby dragon', 'giant dragon'],
    tricera: ['triceratops', 'giant triceratops'],
    rex: ['tyrannosaurus', 'tyrannosaurus'],
  },
};
export function speciesName(id: SpeciesId, giant: boolean): string {
  return SPECIES_NAMES[getLang()][id][giant ? 1 : 0];
}

interface HeroText {
  name: string;
  looks: [string, string, string];
}
const HERO_TEXT: Record<'pt' | 'en', Record<HeroId, HeroText>> = {
  pt: {
    novato: { name: 'Novato', looks: ['Roupa de novato', 'Aventureiro', 'Cabeça de balde'] },
    lenhadora: { name: 'Lenhadora', looks: ['Flanela vermelha', 'Flanela verde', 'Lenhadora da neve'] },
    gladiador: { name: 'Gladiador', looks: ['Arena', 'Cavaleiro de aço', 'Armadura negra'] },
    arqueira: { name: 'Arqueira', looks: ['Guarda da mata', 'Caçadora do gelo', 'Sombra roxa'] },
    maga: { name: 'Maga do Gelo', looks: ['Manto azul', 'Bruxa da noite', 'Algodão-doce'] },
    domador: { name: 'Domador', looks: ['Pele de lobo', 'Pele de urso', 'Pele de tigre'] },
    demolidor: { name: 'Demolidor', looks: ['Capacete amarelo', 'Exército', 'Metaleiro'] },
    ventania: { name: 'Ventania', looks: ['Corredora do mar', 'Ninja vermelha', 'Ninja da noite'] },
  },
  en: {
    novato: { name: 'Rookie', looks: ['Rookie clothes', 'Adventurer', 'Buckethead'] },
    lenhadora: { name: 'Lumberjill', looks: ['Red flannel', 'Green flannel', 'Snow lumberjill'] },
    gladiador: { name: 'Gladiator', looks: ['Arena', 'Steel knight', 'Black armor'] },
    arqueira: { name: 'Archer', looks: ['Forest guard', 'Ice hunter', 'Purple shadow'] },
    maga: { name: 'Ice Mage', looks: ['Blue robe', 'Night witch', 'Cotton candy'] },
    domador: { name: 'Tamer', looks: ['Wolf pelt', 'Bear pelt', 'Tiger pelt'] },
    demolidor: { name: 'Demolisher', looks: ['Yellow helmet', 'Army', 'Metalhead'] },
    ventania: { name: 'Gale', looks: ['Sea runner', 'Red ninja', 'Night ninja'] },
  },
};
export const heroName = (id: HeroId): string => HERO_TEXT[getLang()][id].name;
export const outfitName = (id: HeroId, outfit: number): string => HERO_TEXT[getLang()][id].looks[outfit];

/** Uma frase por carta. Os números saem da configuração, para o texto nunca mentir. */
const pc = (v: number) => Math.round(Math.abs(v) * 100);
const food = BALANCE.soldier.costFood;
const RELIC_TEXT: Record<'pt' | 'en', Record<RelicId, [name: string, text: () => string]>> = {
  pt: {
    corrente: ['Corrente', () => `A cada ${RELICS.corrente.every} golpes, um raio acerta ${RELICS.corrente.jumps} inimigos.`],
    rastro: ['Rastro de fogo', () => 'Sua arrancada deixa fogo no chão.'],
    estouro: ['Estouro', () => 'Seus soldados explodem quando caem.'],
    espinhos: ['Espinhos', () => 'Quem bate de perto também se machuca.'],
    chance: ['Segunda chance', () => `Ao cair, você levanta na hora, a cada ${RELICS.chance.everySec} s.`],
    vampiro: ['Vampiro', () => 'Você recupera vida quando bate.'],
    furia: ['Fúria', () => `Com pouca vida, você bate ${pc(RELICS.furia.mods[0].add)}% mais forte.`],
    pressa: ['Pressa', () => `Seu poder volta ${pc(RELICS.pressa.mods[0].add)}% mais rápido.`],
    alcateia: ['Alcateia', () => `Seus animais batem ${pc(RELICS.alcateia.mods[0].add)}% mais forte.`],
    enxame: ['Enxame', () => `Soldado custa ${Math.round(food * (1 + RELICS.enxame.mods[0].add))} comidas em vez de ${food}.`],
    torre: ['Torre dobrada', () => `Suas torres causam ${pc(RELICS.torre.mods[0].add)}% mais dano.`],
    marreta: ['Marreta', () => `Seu time quebra construções ${pc(RELICS.marreta.mods[0].add)}% mais rápido.`],
    colheita: ['Colheita', () => `Ganhe ${RELICS.colheita.extra} recurso extra a cada ${RELICS.colheita.every} golpes de coleta.`],
    terra: ['Terra viva', () => 'Na sua terra, o time corre e se cura mais.'],
  },
  en: {
    corrente: ['Chain', () => `Every ${RELICS.corrente.every} hits, lightning strikes ${RELICS.corrente.jumps} enemies.`],
    rastro: ['Fire Trail', () => 'Your dash leaves fire on the ground.'],
    estouro: ['Pop', () => 'Your soldiers explode when they fall.'],
    espinhos: ['Thorns', () => 'Close attackers get hurt too.'],
    chance: ['Second Chance', () => `When you fall, you get right up, every ${RELICS.chance.everySec}s.`],
    vampiro: ['Vampire', () => 'You heal when you hit.'],
    furia: ['Fury', () => `On low health, you hit ${pc(RELICS.furia.mods[0].add)}% harder.`],
    pressa: ['Haste', () => `Your power comes back ${pc(RELICS.pressa.mods[0].add)}% faster.`],
    alcateia: ['Wolfpack', () => `Your animals hit ${pc(RELICS.alcateia.mods[0].add)}% harder.`],
    enxame: ['Swarm', () => `Soldiers cost ${Math.round(food * (1 + RELICS.enxame.mods[0].add))} food instead of ${food}.`],
    torre: ['Mighty Towers', () => `Your towers deal ${pc(RELICS.torre.mods[0].add)}% more damage.`],
    marreta: ['Sledgehammer', () => `Your team breaks buildings ${pc(RELICS.marreta.mods[0].add)}% faster.`],
    colheita: ['Harvest', () => `Get ${RELICS.colheita.extra} extra resource every ${RELICS.colheita.every} gathering hits.`],
    terra: ['Living Land', () => 'On your land, your team runs and heals faster.'],
  },
};
export const relicName = (id: RelicId): string => RELIC_TEXT[getLang()][id][0];
export const relicText = (id: RelicId): string => RELIC_TEXT[getLang()][id][1]();

const COMBO_TEXT: Record<'pt' | 'en', Record<ComboId, [name: string, text: string]>> = {
  pt: {
    fogos: ['Fogos de artifício', 'Uma explosão acende outra.'],
    cometa: ['Cometa', 'Acertar com o fogo adianta a sua arrancada.'],
    tempestade: ['Tempestade', `O raio agora salta em ${COMBOS.tempestade.jumps}.`],
    fortaleza: ['Fortaleza viva', 'Suas torres devolvem parte do dano.'],
    matilha: ['Matilha faminta', 'Seus animais também se curam batendo.'],
  },
  en: {
    fogos: ['Fireworks', 'One explosion sets off another.'],
    cometa: ['Comet', 'Hitting with fire speeds up your dash.'],
    tempestade: ['Thunderstorm', `Lightning now jumps to ${COMBOS.tempestade.jumps}.`],
    fortaleza: ['Living Fortress', 'Your towers send back part of the damage.'],
    matilha: ['Hungry Pack', 'Your animals also heal when they hit.'],
  },
};
export const comboName = (id: ComboId): string => COMBO_TEXT[getLang()][id][0];
export const comboText = (id: ComboId): string => COMBO_TEXT[getLang()][id][1];

const POWER_TEXT: Record<'pt' | 'en', Record<PowerId, [name: string, text: string]>> = {
  pt: {
    lanche: ['Lanche', 'Recupera a sua vida e a do bando.'],
    panelaco: ['Panelaço', 'Bate a panela e joga todo mundo para longe.'],
    piquenique: ['Piquenique', 'O bando come e bate mais forte.'],
    turma: ['Chamar a turma', 'Chegam 2 soldados novos na hora.'],
    cascadura: ['Casca dura', 'Você e o bando levam menos dano.'],
    machadada: ['Machadada', 'Corta tudo o que está em volta de uma vez.'],
    tora: ['Tora rolando', 'Um tronco derruba e empurra quem está perto.'],
    casca: ['Casca de árvore', 'Você e o bando levam menos dano.'],
    mutirao: ['Mutirão', 'Conserta as construções em volta e cura o bando.'],
    trilha: ['Trilha aberta', 'Você e o bando correm mais.'],
    giro: ['Giro da espada', 'Acerta todos os inimigos em volta.'],
    grito: ['Grito de guerra', 'O bando bate mais forte.'],
    muralha: ['Muralha de escudos', 'Você e o bando levam menos dano.'],
    terremoto: ['Terremoto', 'Racha construções e prende quem está perto.'],
    investida: ['Investida', 'Uma corrida curta e muito rápida.'],
    flechas: ['Chuva de flechas', 'Acerta até 8 inimigos de longe.'],
    flechona: ['Flechona', 'Uma flecha enorme no inimigo mais perto.'],
    flechafogo: ['Flechas de fogo', 'Deixa fogo embaixo de até 4 inimigos.'],
    armadilha: ['Armadilhas', 'Prende no chão quem está em volta.'],
    passoleve: ['Passo leve', 'Você e o bando correm mais.'],
    nevasca: ['Nevasca', 'Congela por 3 segundos quem está perto.'],
    cometa: ['Cometa de gelo', 'Três cometas caem nos inimigos mais perto.'],
    bolha: ['Bolha', 'Você e o bando levam menos dano.'],
    fogofrio: ['Fogo frio', 'Um anel de fogo nasce em volta de você.'],
    aurora: ['Aurora', 'A luz cura você e o bando.'],
    amizade: ['Amizade', 'O animal mais próximo se acalma na hora.'],
    uivo: ['Uivo', 'O bando bate mais forte.'],
    mel: ['Pote de mel', 'Cura você e o bando.'],
    manada: ['Manada', 'Os bichos atropelam e empurram quem está perto.'],
    faro: ['Faro', 'Você e o bando correm mais.'],
    bomba: ['Bomba', 'Arrebenta muralha, torre e casa.'],
    rojao: ['Rojões', 'Três rojões caem nos inimigos mais perto.'],
    polvora: ['Pólvora', 'Um anel de fogo nasce em volta de você.'],
    reforma: ['Reforma', 'Conserta as construções em volta e cura o bando.'],
    estouro: ['Estouro', 'Joga todo mundo para longe e racha construções.'],
    vento: ['Vento a favor', 'Você e o bando correm muito mais.'],
    redemoinho: ['Redemoinho', 'Puxa os inimigos para perto e machuca.'],
    rajada: ['Rajada', 'O vento joga todo mundo para longe.'],
    folhas: ['Folhas ao vento', 'Colhe tudo o que está em volta.'],
    brisa: ['Brisa boa', 'Cura você e o bando.'],
  },
  en: {
    lanche: ['Snack', 'Heals you and your pack.'],
    panelaco: ['Pan Bash', 'A loud pan sends everyone flying.'],
    piquenique: ['Picnic', 'Your pack eats and hits harder.'],
    turma: ['Call Friends', '2 new soldiers show up at once.'],
    cascadura: ['Tough Shell', 'You and your pack take less damage.'],
    machadada: ['Big Chop', 'Chops everything around you at once.'],
    tora: ['Rolling Log', 'A log knocks back everyone nearby.'],
    casca: ['Tree Bark', 'You and your pack take less damage.'],
    mutirao: ['Work Party', 'Repairs buildings around you and heals your pack.'],
    trilha: ['Open Trail', 'You and your pack run faster.'],
    giro: ['Sword Spin', 'Hits every enemy around you.'],
    grito: ['War Cry', 'Your pack hits harder.'],
    muralha: ['Shield Wall', 'You and your pack take less damage.'],
    terremoto: ['Earthquake', 'Cracks buildings and pins enemies nearby.'],
    investida: ['Charge', 'A short and very fast run.'],
    flechas: ['Arrow Rain', 'Hits up to 8 enemies from afar.'],
    flechona: ['Mega Arrow', 'One huge arrow at the nearest enemy.'],
    flechafogo: ['Fire Arrows', 'Leaves fire under up to 4 enemies.'],
    armadilha: ['Traps', 'Pins everyone around you to the ground.'],
    passoleve: ['Light Step', 'You and your pack run faster.'],
    nevasca: ['Blizzard', 'Freezes nearby enemies for 3 seconds.'],
    cometa: ['Ice Comet', 'Three comets fall on the nearest enemies.'],
    bolha: ['Bubble', 'You and your pack take less damage.'],
    fogofrio: ['Cold Fire', 'A ring of fire rises around you.'],
    aurora: ['Aurora', 'Light heals you and your pack.'],
    amizade: ['Friendship', 'The nearest animal calms down at once.'],
    uivo: ['Howl', 'Your pack hits harder.'],
    mel: ['Honey Pot', 'Heals you and your pack.'],
    manada: ['Stampede', 'Animals trample and push everyone nearby.'],
    faro: ['Good Nose', 'You and your pack run faster.'],
    bomba: ['Bomb', 'Blasts walls, towers and houses.'],
    rojao: ['Rockets', 'Three rockets fall on the nearest enemies.'],
    polvora: ['Gunpowder', 'A ring of fire rises around you.'],
    reforma: ['Renovation', 'Repairs buildings around you and heals your pack.'],
    estouro: ['Burst', 'Throws everyone back and cracks buildings.'],
    vento: ['Tailwind', 'You and your pack run much faster.'],
    redemoinho: ['Whirlwind', 'Pulls enemies in and hurts them.'],
    rajada: ['Gust', 'The wind throws everyone back.'],
    folhas: ['Leaf Storm', 'Gathers everything around you.'],
    brisa: ['Kind Breeze', 'Heals you and your pack.'],
  },
};
export const powerName = (id: PowerId): string => POWER_TEXT[getLang()][id][0];
export const powerText = (id: PowerId): string => POWER_TEXT[getLang()][id][1];

/** Nome da arma de cada herói. O que ela faz sai dos números da configuração. */
const WEAPON_NAME: Record<'pt' | 'en', Record<HeroId, string>> = {
  pt: { novato: 'Frigideira gigante', lenhadora: 'Machado de duas luas', gladiador: 'Espadão do trovão', arqueira: 'Arco de cristal', maga: 'Cajado da aurora', domador: 'Clava de osso', demolidor: 'Marreta meteoro', ventania: 'Lança-pipa' },
  en: { novato: 'Giant Frying Pan', lenhadora: 'Twin Moon Axe', gladiador: 'Thunder Blade', arqueira: 'Crystal Bow', maga: 'Aurora Staff', domador: 'Bone Club', demolidor: 'Meteor Hammer', ventania: 'Kite Lance' },
};
export const weaponName = (id: HeroId): string => WEAPON_NAME[getLang()][id];
/** Uma linha por bônus: "Você bate 25% mais forte". */
export function weaponPerks(id: HeroId): string[] {
  const pt = getLang() === 'pt';
  const out = WEAPONS[id].mods.map((k) => {
    const v = pc(k.add);
    if (k.stat === 'cooldown') return pt ? `Poderes ${v}% mais rápidos` : `Powers ${v}% faster`;
    if (k.stat === 'speed') return pt ? `Você anda ${v}% mais rápido` : `You move ${v}% faster`;
    if (k.site) return pt ? `+${v}% contra construções` : `+${v}% against buildings`;
    if (k.who === 'band') return pt ? `+${v}% na força do bando` : `+${v}% pack strength`;
    if (k.who === 'beast') return pt ? `+${v}% na força dos animais` : `+${v}% animal strength`;
    return pt ? `+${v}% na sua força` : `+${v}% to your strength`;
  });
  out.unshift(pt ? 'O golpe acerta quem está em volta' : 'Hits strike everyone around');
  const every = WEAPONS[id].gatherEvery;
  if (every) out.push(pt ? `+1 recurso a cada ${every} coletas` : `+1 resource every ${every} gathers`);
  return out;
}

const DISASTER_NAME: Record<'pt' | 'en', Record<DisasterId, string>> = {
  pt: { tsunami: 'Tsunami', meteoros: 'Chuva de meteoros', tornado: 'Tornado', nevasca: 'Nevasca' },
  en: { tsunami: 'Tsunami', meteoros: 'Meteor shower', tornado: 'Tornado', nevasca: 'Blizzard' },
};
export const disasterName = (id: DisasterId): string => DISASTER_NAME[getLang()][id];

/** Prêmios da roda: nome curto e o que entrega. Os números vêm da configuração. */
const W = BALANCE.wheel;
const PRIZE_TEXT: Record<'pt' | 'en', Record<PrizeId, [string, string]>> = {
  pt: {
    tropa: ['Reforço', `${W.soldiers} ajudantes chegam do seu lado`],
    carga: ['Carga', `+${W.goods} de madeira, pedra e comida`],
    moedas: ['Moedas', `+${W.coin} moedas`],
    cura: ['Cura total', 'Você, o bando, a casa e a muralha ficam inteiros'],
    escudo: ['Escudo', `Você e o bando levam bem menos dano por ${W.shieldSec} segundos`],
    poder: ['Poder novo', 'Um poder que faltava, pronto para usar'],
    postos: ['Postos grátis', `Os próximos ${W.posts} postos não custam nada`],
    gigante: ['T-Rex!', 'Um dinossauro gigante passa a lutar por você'],
  },
  en: {
    tropa: ['Backup', `${W.soldiers} helpers show up at your side`],
    carga: ['Supplies', `+${W.goods} wood, stone and food`],
    moedas: ['Coins', `+${W.coin} coins`],
    cura: ['Full heal', 'You, your pack, house and wall are good as new'],
    escudo: ['Shield', `You and your pack take far less damage for ${W.shieldSec} seconds`],
    poder: ['New power', 'A power you were missing, ready to use'],
    postos: ['Free posts', `Your next ${W.posts} posts cost nothing`],
    gigante: ['T-Rex!', 'A giant dinosaur now fights for you'],
  },
};
export const prizeName = (id: PrizeId): string => PRIZE_TEXT[getLang()][id][0];
export const prizeText = (id: PrizeId): string => PRIZE_TEXT[getLang()][id][1];
