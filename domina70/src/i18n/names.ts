import { BALANCE, type Balance } from '../config/balance';
import type { Difficulty, StyleId } from '../config/bots';
import type { DisasterId, PrizeId } from '../config/disasters';
import type { HeroId, Rarity } from '../config/heroes';
import type { PowerId } from '../config/powers';
import { weaponIdOf, weaponOf, type WeaponId } from '../config/weapons';
import type { ItemId, RareId } from '../config/items';
import { COMBOS, RELICS, type ComboId, type RelicId } from '../config/relics';
import type { SpeciesId } from '../config/species';
import { getLang, t, type Lang } from './index';

/** Nome de cada animal domado, na mesma ordem nas duas línguas. */
const PETS = {
  pt: ['Faísca', 'Duna', 'Trovão', 'Canela', 'Pipoca', 'Sombra', 'Biscoito', 'Lasca', 'Tâmara', 'Cacau', 'Neblina', 'Sardento', 'Bolota', 'Brisa', 'Trigo', 'Relâmpago'],
  en: ['Spark', 'Dune', 'Thunder', 'Cinnamon', 'Popcorn', 'Shadow', 'Biscuit', 'Flint', 'Date', 'Cocoa', 'Misty', 'Freckles', 'Acorn', 'Breeze', 'Wheat', 'Lightning'],
  es: ['Chispa', 'Duna', 'Trueno', 'Canela', 'Palomita', 'Sombra', 'Galleta', 'Astilla', 'Dátil', 'Cacao', 'Niebla', 'Pecas', 'Bellota', 'Brisa', 'Trigo', 'Relámpago'],
};
export function petName(id: number): string {
  const list = PETS[getLang()];
  return list[(id * 7) % list.length];
}

const SPECIES_NAMES: Record<Lang, Record<SpeciesId, [small: string, giant: string]>> = {
  pt: {
    lobo: ['lobo', 'lobo gigante'],
    escorpiao: ['escorpião', 'escorpião gigante'],
    urso: ['urso-polar', 'urso-polar gigante'],
    aranha: ['aranha', 'aranha gigante'],
    dragao: ['dragãozinho', 'dragão gigante'],
    tricera: ['tricerátopo', 'tricerátopo gigante'],
    rex: ['tiranossauro', 'tiranossauro'],
    colosso: ['Colosso de Pedra', 'Colosso de Pedra'],
    geleira: ['Titã de Gelo', 'Titã de Gelo'],
    brasa: ['Rei Dragão', 'Rei Dragão'],
    mamute: ['mamute', 'mamute'],
    gorila: ['gorila', 'gorila'],
    naja: ['naja', 'naja'],
    kraken: ['Kraken', 'Kraken'],
    verme: ['Verme das Dunas', 'Verme das Dunas'],
  },
  en: {
    lobo: ['wolf', 'giant wolf'],
    escorpiao: ['scorpion', 'giant scorpion'],
    urso: ['polar bear', 'giant polar bear'],
    aranha: ['spider', 'giant spider'],
    dragao: ['baby dragon', 'giant dragon'],
    tricera: ['triceratops', 'giant triceratops'],
    rex: ['tyrannosaurus', 'tyrannosaurus'],
    colosso: ['Stone Colossus', 'Stone Colossus'],
    geleira: ['Ice Titan', 'Ice Titan'],
    brasa: ['Dragon King', 'Dragon King'],
    mamute: ['mammoth', 'mammoth'],
    gorila: ['gorilla', 'gorilla'],
    naja: ['king cobra', 'king cobra'],
    kraken: ['Kraken', 'Kraken'],
    verme: ['Dune Worm', 'Dune Worm'],
  },
  es: {
    lobo: ['lobo', 'lobo gigante'],
    escorpiao: ['escorpión', 'escorpión gigante'],
    urso: ['oso polar', 'oso polar gigante'],
    aranha: ['araña', 'araña gigante'],
    dragao: ['dragoncito', 'dragón gigante'],
    tricera: ['triceratops', 'triceratops gigante'],
    rex: ['tiranosaurio', 'tiranosaurio'],
    colosso: ['Coloso de Piedra', 'Coloso de Piedra'],
    geleira: ['Titán de Hielo', 'Titán de Hielo'],
    brasa: ['Rey Dragón', 'Rey Dragón'],
    mamute: ['mamut', 'mamut'],
    gorila: ['gorila', 'gorila'],
    naja: ['cobra real', 'cobra real'],
    kraken: ['Kraken', 'Kraken'],
    verme: ['Gusano de las Dunas', 'Gusano de las Dunas'],
  },
};
/** Lugar na disputa: 2º, 2nd. */
export function placeText(n: number): string {
  if (getLang() === 'pt') return `${n}º lugar`;
  if (getLang() === 'es') return `${n}.º lugar`;
  return `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} place`;
}

export function speciesName(id: SpeciesId, giant: boolean): string {
  return SPECIES_NAMES[getLang()][id][giant ? 1 : 0];
}

interface HeroText {
  name: string;
  /** As três primeiras roupas. A épica e a lendária têm o mesmo estilo, e o mesmo nome, para todo mundo. */
  looks: [string, string?, string?];
}
const STYLES = { pt: ['', 'Folha nova', 'Pôr do sol', 'Noite estrelada', 'Ouro real'], en: ['', 'Fresh leaf', 'Sunset', 'Starry night', 'Royal gold'], es: ['', 'Hoja nueva', 'Atardecer', 'Noche estrellada', 'Oro real'] };
const HERO_TEXT: Record<Lang, Record<HeroId, HeroText>> = {
  pt: {
    novato: { name: 'Novato', looks: ['Roupa de novato', 'Aventureiro', 'Cabeça de balde'] },
    lenhadora: { name: 'Lenhadora', looks: ['Flanela vermelha', 'Flanela verde', 'Lenhadora da neve'] },
    gladiador: { name: 'Gladiador', looks: ['Arena', 'Cavaleiro de aço', 'Armadura negra'] },
    arqueira: { name: 'Arqueira', looks: ['Guarda da mata', 'Caçadora do gelo', 'Sombra roxa'] },
    maga: { name: 'Maga do Gelo', looks: ['Manto azul', 'Bruxa da noite', 'Algodão-doce'] },
    domador: { name: 'Domador', looks: ['Pele de lobo', 'Pele de urso', 'Pele de tigre'] },
    demolidor: { name: 'Demolidor', looks: ['Capacete amarelo', 'Exército', 'Metaleiro'] },
    ventania: { name: 'Ventania', looks: ['Corredora do mar', 'Ninja vermelha', 'Ninja da noite'] },
    padeiro: { name: 'Padeiro', looks: ['Avental branco'] },
    pescadora: { name: 'Pescadora', looks: ['Capa de chuva'] },
    carteiro: { name: 'Carteiro', looks: ['Farda azul'] },
    ferreira: { name: 'Ferreira', looks: ['Avental de couro'] },
    pirata: { name: 'Pirata', looks: ['Camisa listrada'] },
    alquimista: { name: 'Alquimista', looks: ['Jaleco roxo'] },
    cavaleira: { name: 'Cavaleira', looks: ['Armadura clara'] },
    cogumelo: { name: 'Rei Cogumelo', looks: ['Chapéu vermelho'] },
    robo: { name: 'Robô Antigo', looks: ['Lata original'] },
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
    padeiro: { name: 'Baker', looks: ['White apron'] },
    pescadora: { name: 'Fisher', looks: ['Raincoat'] },
    carteiro: { name: 'Mail Carrier', looks: ['Blue uniform'] },
    ferreira: { name: 'Blacksmith', looks: ['Leather apron'] },
    pirata: { name: 'Pirate', looks: ['Striped shirt'] },
    alquimista: { name: 'Alchemist', looks: ['Purple coat'] },
    cavaleira: { name: 'Knight', looks: ['Bright armor'] },
    cogumelo: { name: 'Mushroom King', looks: ['Red cap'] },
    robo: { name: 'Old Robot', looks: ['Original tin'] },
  },
  es: {
    novato: { name: 'Novato', looks: ['Ropa de novato', 'Aventurero', 'Cabeza de balde'] },
    lenhadora: { name: 'Leñadora', looks: ['Franela roja', 'Franela verde', 'Leñadora de la nieve'] },
    gladiador: { name: 'Gladiador', looks: ['Arena', 'Caballero de acero', 'Armadura negra'] },
    arqueira: { name: 'Arquera', looks: ['Guardia del bosque', 'Cazadora del hielo', 'Sombra morada'] },
    maga: { name: 'Maga del Hielo', looks: ['Manto azul', 'Bruja de la noche', 'Algodón de azúcar'] },
    domador: { name: 'Domador', looks: ['Piel de lobo', 'Piel de oso', 'Piel de tigre'] },
    demolidor: { name: 'Demoledor', looks: ['Casco amarillo', 'Ejército', 'Metalero'] },
    ventania: { name: 'Ventisca', looks: ['Corredora del mar', 'Ninja roja', 'Ninja de la noche'] },
    padeiro: { name: 'Panadero', looks: ['Delantal blanco'] },
    pescadora: { name: 'Pescadora', looks: ['Impermeable'] },
    carteiro: { name: 'Cartero', looks: ['Uniforme azul'] },
    ferreira: { name: 'Herrera', looks: ['Delantal de cuero'] },
    pirata: { name: 'Pirata', looks: ['Camisa a rayas'] },
    alquimista: { name: 'Alquimista', looks: ['Bata morada'] },
    cavaleira: { name: 'Caballera', looks: ['Armadura clara'] },
    cogumelo: { name: 'Rey Hongo', looks: ['Sombrero rojo'] },
    robo: { name: 'Robot Antiguo', looks: ['Lata original'] },
  },
};
export const heroName = (id: HeroId): string => HERO_TEXT[getLang()][id].name;
export const outfitName = (id: HeroId, outfit: number): string => HERO_TEXT[getLang()][id].looks[outfit] ?? STYLES[getLang()][outfit];

/** Uma frase por carta. Os números saem da configuração, para o texto nunca mentir. */
const pc = (v: number) => Math.round(Math.abs(v) * 100);
const food = BALANCE.soldier.costFood;
const RELIC_TEXT: Record<Lang, Record<RelicId, [name: string, text: () => string]>> = {
  pt: {
    corrente: ['Corrente', () => `A cada ${RELICS.corrente.every} golpes, um raio acerta ${RELICS.corrente.jumps} inimigos.`],
    rastro: ['Rastro de fogo', () => 'Sua arrancada deixa fogo no chão.'],
    estouro: ['Soldado-bomba', () => 'Seus soldados explodem quando caem.'],
    espinhos: ['Espinhos', () => 'Quem bate de perto também se machuca.'],
    chance: ['Segunda chance', () => `Ao cair, você levanta na hora, a cada ${RELICS.chance.everySec} s.`],
    vampiro: ['Vampiro', () => 'Você recupera vida quando bate.'],
    furia: ['Fúria', () => `Com pouca vida, você bate ${pc(RELICS.furia.mods[0].add)}% mais forte.`],
    pressa: ['Pressa', () => `Seu poder volta ${pc(RELICS.pressa.mods[0].add)}% mais rápido.`],
    alcateia: ['Alcateia', () => `Seus animais batem ${pc(RELICS.alcateia.mods[0].add)}% mais forte.`],
    enxame: ['Enxame', () => `Soldado custa ${Math.round(food * (1 + RELICS.enxame.mods[0].add))} comidas em vez de ${food}.`],
    torre: ['Torre forte', () => `Suas torres causam ${pc(RELICS.torre.mods[0].add)}% mais dano.`],
    marreta: ['Marreta', () => `Seu time quebra construções ${pc(RELICS.marreta.mods[0].add)}% mais rápido.`],
    colheita: ['Colheita', () => `Ganhe ${RELICS.colheita.extra} recurso extra a cada ${RELICS.colheita.every} golpes de coleta.`],
    terra: ['Terra viva', () => 'Na sua terra, o time corre e se cura mais.'],
  },
  en: {
    corrente: ['Chain', () => `Every ${RELICS.corrente.every} hits, lightning strikes ${RELICS.corrente.jumps} enemies.`],
    rastro: ['Fire Trail', () => 'Your dash leaves fire on the ground.'],
    estouro: ['Soldier Bomb', () => 'Your soldiers explode when they fall.'],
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
  es: {
    corrente: ['Cadena', () => `Cada ${RELICS.corrente.every} golpes, un rayo alcanza a ${RELICS.corrente.jumps} enemigos.`],
    rastro: ['Rastro de fuego', () => 'Tu impulso deja fuego en el suelo.'],
    estouro: ['Soldado bomba', () => 'Tus soldados explotan cuando caen.'],
    espinhos: ['Espinas', () => 'Quien golpea de cerca también se lastima.'],
    chance: ['2.ª oportunidad', () => `Al caer, te levantas al instante, cada ${RELICS.chance.everySec} s.`],
    vampiro: ['Vampiro', () => 'Recuperas vida cuando golpeas.'],
    furia: ['Furia', () => `Con poca vida, golpeas ${pc(RELICS.furia.mods[0].add)}% más fuerte.`],
    pressa: ['Prisa', () => `Tu poder vuelve ${pc(RELICS.pressa.mods[0].add)}% más rápido.`],
    alcateia: ['Manada', () => `Tus animales golpean ${pc(RELICS.alcateia.mods[0].add)}% más fuerte.`],
    enxame: ['Enjambre', () => `Cada soldado cuesta ${Math.round(food * (1 + RELICS.enxame.mods[0].add))} comidas, no ${food}.`],
    torre: ['Torre fuerte', () => `Tus torres hacen ${pc(RELICS.torre.mods[0].add)}% más daño.`],
    marreta: ['Mazo', () => `Rompes construcciones ${pc(RELICS.marreta.mods[0].add)}% más rápido.`],
    colheita: ['Cosecha', () => `Gana ${RELICS.colheita.extra} recurso extra cada ${RELICS.colheita.every} golpes.`],
    terra: ['Tierra viva', () => 'En tu tierra, corren y se curan más.'],
  },
};
export const relicName = (id: RelicId): string => RELIC_TEXT[getLang()][id][0];
export const relicText = (id: RelicId): string => RELIC_TEXT[getLang()][id][1]();

const COMBO_TEXT: Record<Lang, Record<ComboId, [name: string, text: string]>> = {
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
  es: {
    fogos: ['Fuegos artificiales', 'Una explosión enciende otra.'],
    cometa: ['Cometa', 'Acertar con fuego adelanta tu impulso.'],
    tempestade: ['Tormenta', `El rayo ahora salta a ${COMBOS.tempestade.jumps}.`],
    fortaleza: ['Fortaleza viva', 'Tus torres devuelven parte del daño.'],
    matilha: ['Manada hambrienta', 'Tus animales también se curan golpeando.'],
  },
};
export const comboName = (id: ComboId): string => COMBO_TEXT[getLang()][id][0];
export const comboText = (id: ComboId): string => COMBO_TEXT[getLang()][id][1];

const POWER_TEXT: Record<Lang, Record<PowerId, [name: string, text: string]>> = {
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
    nevasca: ['Sopro gelado', 'Congela por 3 segundos quem está perto.'],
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
    fornada: ['Fornada', 'Pão quente: o bando bate mais forte.'],
    farinha: ['Nuvem de farinha', 'Ninguém em volta sai do lugar por um instante.'],
    bolo: ['Bolo de festa', 'Cura você e o bando.'],
    rede: ['Rede de pesca', 'Prende no chão quem está em volta.'],
    mare: ['Maré cheia', 'Uma onda empurra quem está perto.'],
    peixada: ['Peixada', 'Cura você e o bando.'],
    entrega: ['Entrega rápida', 'Você e o bando correm muito mais.'],
    cartas: ['Chuva de cartas', 'Acerta até 5 inimigos de longe.'],
    encomenda: ['Encomenda', 'Chegam 2 soldados novos na hora.'],
    bigorna: ['Bigorna', 'Machuca em volta e racha construções.'],
    brasas: ['Brasas', 'Um anel de fogo nasce em volta de você.'],
    remendo: ['Remendo', 'Conserta as construções em volta e cura o bando.'],
    canhao: ['Tiro de canhão', 'Duas balas caem nos inimigos mais perto.'],
    gancho: ['Gancho', 'Puxa os inimigos para perto e machuca.'],
    tripulacao: ['Tripulação', 'Chegam 3 soldados novos na hora.'],
    frasco: ['Frasco quente', 'Um anel de fogo nasce em volta de você.'],
    gelatina: ['Gelatina', 'Gruda no chão quem está em volta.'],
    elixir: ['Elixir', 'Cura muito você e o bando.'],
    fumaca: ['Fumaça', 'Você e o bando levam menos dano.'],
    carga: ['Carga', 'Você e o bando correm muito mais.'],
    escudao: ['Escudão', 'Você e o bando levam menos dano.'],
    lanca: ['Lança giratória', 'Machuca e empurra quem está perto.'],
    estandarte: ['Estandarte', 'O bando bate mais forte.'],
    esporos: ['Esporos', 'Uma nuvem faz todo mundo em volta dormir.'],
    brotos: ['Brotos', 'Brotam 3 soldados novos do chão.'],
    jardim: ['Jardim', 'Cura muito você e o bando.'],
    raiz: ['Raiz faminta', 'Colhe tudo o que está em volta.'],
    pulo: ['Pulo de cogumelo', 'Machuca e joga longe quem está perto.'],
    laser: ['Raio laser', 'Quatro raios caem nos inimigos mais perto.'],
    ima: ['Ímã', 'Puxa os inimigos para perto e machuca.'],
    blindagem: ['Blindagem', 'Você e o bando levam menos dano.'],
    oficina: ['Oficina', 'Conserta as construções em volta e cura o bando.'],
    turbo: ['Turbo', 'Você e o bando correm muito mais.'],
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
    nevasca: ['Frost Breath', 'Freezes nearby enemies for 3 seconds.'],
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
    fornada: ['Fresh Batch', 'Hot bread: your pack hits harder.'],
    farinha: ['Flour Cloud', 'Nobody around can move for a moment.'],
    bolo: ['Party Cake', 'Heals you and your pack.'],
    rede: ['Fishing Net', 'Pins everyone around you to the ground.'],
    mare: ['High Tide', 'A wave pushes everyone nearby.'],
    peixada: ['Fish Stew', 'Heals you and your pack.'],
    entrega: ['Fast Delivery', 'You and your pack run much faster.'],
    cartas: ['Letter Rain', 'Hits up to 5 enemies from afar.'],
    encomenda: ['Parcel', '2 new soldiers show up at once.'],
    bigorna: ['Anvil', 'Hurts all around and cracks buildings.'],
    brasas: ['Embers', 'A ring of fire rises around you.'],
    remendo: ['Patch Up', 'Repairs buildings around you and heals your pack.'],
    canhao: ['Cannon Shot', 'Two cannonballs fall on the nearest enemies.'],
    gancho: ['Hook', 'Pulls enemies in and hurts them.'],
    tripulacao: ['Crew', '3 new soldiers show up at once.'],
    frasco: ['Hot Flask', 'A ring of fire rises around you.'],
    gelatina: ['Jelly', 'Glues everyone around you to the ground.'],
    elixir: ['Elixir', 'Heals you and your pack a lot.'],
    fumaca: ['Smoke', 'You and your pack take less damage.'],
    carga: ['Cavalry', 'You and your pack run much faster.'],
    escudao: ['Great Shield', 'You and your pack take less damage.'],
    lanca: ['Spinning Lance', 'Hurts and pushes everyone nearby.'],
    estandarte: ['Banner', 'Your pack hits harder.'],
    esporos: ['Spores', 'A cloud puts everyone around to sleep.'],
    brotos: ['Sprouts', '3 new soldiers sprout from the ground.'],
    jardim: ['Garden', 'Heals you and your pack a lot.'],
    raiz: ['Hungry Root', 'Gathers everything around you.'],
    pulo: ['Mushroom Hop', 'Hurts and throws back everyone nearby.'],
    laser: ['Laser Beam', 'Four beams fall on the nearest enemies.'],
    ima: ['Magnet', 'Pulls enemies in and hurts them.'],
    blindagem: ['Plating', 'You and your pack take less damage.'],
    oficina: ['Workshop', 'Repairs buildings around you and heals your pack.'],
    turbo: ['Turbo', 'You and your pack run much faster.'],
  },
  es: {
    lanche: ['Bocadillo', 'Recupera tu vida y la del grupo.'],
    panelaco: ['Sartenazo', 'Golpea la olla y lanza a todos lejos.'],
    piquenique: ['Picnic', 'Tu grupo come y golpea más fuerte.'],
    turma: ['Llamar amigos', 'Llegan 2 soldados nuevos al instante.'],
    cascadura: ['Cáscara dura', 'Tú y tu grupo reciben menos daño.'],
    machadada: ['Hachazo', 'Corta todo lo que está alrededor de una vez.'],
    tora: ['Tronco rodante', 'Un tronco golpea y empuja a quien está cerca.'],
    casca: ['Corteza', 'Tú y tu grupo reciben menos daño.'],
    mutirao: ['Trabajo en equipo', 'Repara las construcciones cercanas y cura al grupo.'],
    trilha: ['Sendero abierto', 'Tú y tu grupo corren más.'],
    giro: ['Giro de espada', 'Golpea a todos los enemigos alrededor.'],
    grito: ['Grito de guerra', 'Tu grupo golpea más fuerte.'],
    muralha: ['Muro de escudos', 'Tú y tu grupo reciben menos daño.'],
    terremoto: ['Terremoto', 'Agrieta construcciones y atrapa a quien está cerca.'],
    investida: ['Embestida', 'Una carrera corta y muy rápida.'],
    flechas: ['Lluvia de flechas', 'Alcanza a 8 enemigos de lejos.'],
    flechona: ['Megaflecha', 'Una flecha enorme al enemigo más cercano.'],
    flechafogo: ['Flechas de fuego', 'Deja fuego bajo 4 enemigos.'],
    armadilha: ['Trampas', 'Atrapa en el suelo a quien está alrededor.'],
    passoleve: ['Paso ligero', 'Tú y tu grupo corren más.'],
    nevasca: ['Soplo helado', 'Congela por 3 segundos a quien está cerca.'],
    cometa: ['Cometa de hielo', 'Tres cometas caen en los enemigos más cercanos.'],
    bolha: ['Burbuja', 'Tú y tu grupo reciben menos daño.'],
    fogofrio: ['Fuego frío', 'Un anillo de fuego nace a tu alrededor.'],
    aurora: ['Aurora', 'La luz los cura a ti y a tu grupo.'],
    amizade: ['Amistad', 'El animal más cercano se calma al instante.'],
    uivo: ['Aullido', 'Tu grupo golpea más fuerte.'],
    mel: ['Tarro de miel', 'Los cura a ti y a tu grupo.'],
    manada: ['Estampida', 'Los animales atropellan y empujan a quien está cerca.'],
    faro: ['Olfato', 'Tú y tu grupo corren más.'],
    bomba: ['Bomba', 'Revienta muralla, torre y casa.'],
    rojao: ['Cohetes', 'Tres cohetes caen en los enemigos más cercanos.'],
    polvora: ['Pólvora', 'Un anillo de fuego nace a tu alrededor.'],
    reforma: ['Reforma', 'Repara las construcciones cercanas y cura al grupo.'],
    estouro: ['Estallido', 'Lanza a todos lejos y agrieta construcciones.'],
    vento: ['Viento a favor', 'Tú y tu grupo corren mucho más.'],
    redemoinho: ['Remolino', 'Atrae a los enemigos y los lastima.'],
    rajada: ['Ráfaga', 'El viento lanza a todos lejos.'],
    folhas: ['Hojas al viento', 'Recolecta todo lo que está alrededor.'],
    brisa: ['Brisa buena', 'Los cura a ti y a tu grupo.'],
    fornada: ['Hornada', 'Pan caliente: tu grupo golpea más fuerte.'],
    farinha: ['Nube de harina', 'Nadie alrededor se mueve por un instante.'],
    bolo: ['Pastel de fiesta', 'Los cura a ti y a tu grupo.'],
    rede: ['Red de pesca', 'Atrapa en el suelo a quien está alrededor.'],
    mare: ['Marea alta', 'Una ola empuja a quien está cerca.'],
    peixada: ['Guiso de pescado', 'Los cura a ti y a tu grupo.'],
    entrega: ['Entrega rápida', 'Tú y tu grupo corren mucho más.'],
    cartas: ['Lluvia de cartas', 'Alcanza a 5 enemigos de lejos.'],
    encomenda: ['Paquete', 'Llegan 2 soldados nuevos al instante.'],
    bigorna: ['Yunque', 'Lastima alrededor y agrieta construcciones.'],
    brasas: ['Brasas', 'Un anillo de fuego nace a tu alrededor.'],
    remendo: ['Remiendo', 'Repara las construcciones cercanas y cura al grupo.'],
    canhao: ['Cañonazo', 'Dos balas caen en los enemigos más cercanos.'],
    gancho: ['Gancho', 'Atrae a los enemigos y los lastima.'],
    tripulacao: ['Tripulación', 'Llegan 3 soldados nuevos al instante.'],
    frasco: ['Frasco caliente', 'Un anillo de fuego nace a tu alrededor.'],
    gelatina: ['Gelatina', 'Pega al suelo a quien está alrededor.'],
    elixir: ['Elixir', 'Cura mucho a ti y a tu grupo.'],
    fumaca: ['Humo', 'Tú y tu grupo reciben menos daño.'],
    carga: ['Carga', 'Tú y tu grupo corren mucho más.'],
    escudao: ['Gran escudo', 'Tú y tu grupo reciben menos daño.'],
    lanca: ['Lanza giratoria', 'Lastima y empuja a quien está cerca.'],
    estandarte: ['Estandarte', 'Tu grupo golpea más fuerte.'],
    esporos: ['Esporas', 'Una nube duerme a todos alrededor.'],
    brotos: ['Brotes', 'Brotan 3 soldados nuevos del suelo.'],
    jardim: ['Jardín', 'Cura mucho a ti y a tu grupo.'],
    raiz: ['Raíz hambrienta', 'Recolecta todo lo que está alrededor.'],
    pulo: ['Salto de hongo', 'Lastima y lanza lejos a quien está cerca.'],
    laser: ['Rayo láser', 'Cuatro rayos caen en los enemigos más cercanos.'],
    ima: ['Imán', 'Atrae a los enemigos y los lastima.'],
    blindagem: ['Blindaje', 'Tú y tu grupo reciben menos daño.'],
    oficina: ['Taller', 'Repara las construcciones cercanas y cura al grupo.'],
    turbo: ['Turbo', 'Tú y tu grupo corren mucho más.'],
  },
};
export const powerName = (id: PowerId): string => POWER_TEXT[getLang()][id][0];
export const powerText = (id: PowerId): string => POWER_TEXT[getLang()][id][1];

/** Nome da arma de cada herói. O que ela faz sai dos números da configuração. */
const WEAPON_NAME: Record<Lang, Record<WeaponId, string>> = {
  pt: { novato: 'Frigideira gigante', lenhadora: 'Machado de duas luas', gladiador: 'Espadão do trovão', arqueira: 'Arco de cristal', maga: 'Cajado da aurora', domador: 'Clava de osso', demolidor: 'Marreta meteoro', ventania: 'Lança-pipa' },
  en: { novato: 'Giant Frying Pan', lenhadora: 'Twin Moon Axe', gladiador: 'Thunder Blade', arqueira: 'Crystal Bow', maga: 'Aurora Staff', domador: 'Bone Club', demolidor: 'Meteor Hammer', ventania: 'Kite Lance' },
  es: { novato: 'Sartén gigante', lenhadora: 'Hacha de dos lunas', gladiador: 'Espadón del trueno', arqueira: 'Arco de cristal', maga: 'Báculo de la aurora', domador: 'Garrote de hueso', demolidor: 'Mazo meteoro', ventania: 'Lanza cometa' },
};
export const weaponName = (id: HeroId): string => WEAPON_NAME[getLang()][weaponIdOf(id)];
/** Uma linha por bônus: "Você bate 25% mais forte". */
export function weaponPerks(id: HeroId): string[] {
  const say = (pt: string, en: string, es: string) => ({ pt, en, es })[getLang()];
  const out = weaponOf(id).mods.map((k) => {
    const v = pc(k.add);
    if (k.stat === 'cooldown') return say(`Poderes ${v}% mais rápidos`, `Powers ${v}% faster`, `Poderes ${v}% más rápidos`);
    if (k.stat === 'speed') return say(`Você anda ${v}% mais rápido`, `You move ${v}% faster`, `Caminas ${v}% más rápido`);
    if (k.site) return say(`+${v}% contra construções`, `+${v}% against buildings`, `+${v}% contra construcciones`);
    if (k.who === 'band') return say(`+${v}% na força do bando`, `+${v}% pack strength`, `+${v}% de fuerza del grupo`);
    if (k.who === 'beast') return say(`+${v}% na força dos animais`, `+${v}% animal strength`, `+${v}% de fuerza de los animales`);
    return say(`+${v}% na sua força`, `+${v}% to your strength`, `+${v}% de tu fuerza`);
  });
  out.unshift(say('O golpe acerta quem está em volta', 'Hits strike everyone around', 'El golpe alcanza a quien está alrededor'));
  const every = weaponOf(id).gatherEvery;
  if (every) out.push(say(`+1 recurso a cada ${every} coletas`, `+1 resource every ${every} gathers`, `+1 recurso cada ${every} recolecciones`));
  return out;
}

const DISASTER_NAME: Record<Lang, Record<DisasterId, string>> = {
  pt: { tsunami: 'Tsunami', meteoros: 'Chuva de meteoros', tornado: 'Tornado', nevasca: 'Nevasca', manada: 'Estouro da manada' },
  en: { tsunami: 'Tsunami', meteoros: 'Meteor shower', tornado: 'Tornado', nevasca: 'Blizzard', manada: 'Stampede' },
  es: { tsunami: 'Tsunami', meteoros: 'Lluvia de meteoros', tornado: 'Tornado', nevasca: 'Tormenta de nieve', manada: 'Estampida' },
};
export const disasterName = (id: DisasterId): string => DISASTER_NAME[getLang()][id];

/** Prêmios da roda: nome curto e o que entrega. Os números vêm da configuração da partida (na rápida são menores). */
const PRIZE_TEXT = (W: Balance['wheel']): Record<Lang, Record<PrizeId, [string, string]>> => ({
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
  es: {
    tropa: ['Refuerzo', `${W.soldiers} ayudantes llegan a tu lado`],
    carga: ['Carga', `+${W.goods} de madera, piedra y comida`],
    moedas: ['Monedas', `+${W.coin} monedas`],
    cura: ['Cura total', 'Tú, tu grupo, la casa y la muralla quedan como nuevos'],
    escudo: ['Escudo', `Tú y tu grupo reciben mucho menos daño por ${W.shieldSec} segundos`],
    poder: ['Poder nuevo', 'Un poder que te faltaba, listo para usar'],
    postos: ['Puestos gratis', `Los próximos ${W.posts} puestos no cuestan nada`],
    gigante: ['¡T-Rex!', 'Un dinosaurio gigante ahora pelea por ti'],
  },
});
export const prizeName = (id: PrizeId): string => PRIZE_TEXT(BALANCE.wheel)[getLang()][id][0];
export const prizeText = (id: PrizeId, cfg: Balance['wheel']): string => PRIZE_TEXT(cfg)[getLang()][id][1];

const RARITY_NAME: Record<Lang, Record<Rarity, string>> = {
  pt: { comum: 'Comum', incomum: 'Incomum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário' },
  en: { comum: 'Common', incomum: 'Uncommon', raro: 'Rare', epico: 'Epic', lendario: 'Legendary' },
  es: { comum: 'Común', incomum: 'Poco común', raro: 'Raro', epico: 'Épico', lendario: 'Legendario' },
};
export const rarityName = (id: Rarity): string => RARITY_NAME[getLang()][id];

/** Consumíveis: o nome e o que fazem, com o número da configuração da partida. */
const ITEM_TEXT = (I: Balance['items']): Record<Lang, Record<ItemId, [name: string, text: string]>> => ({
  pt: {
    pocao: ['Poção de vida', `Cura ${pc(I.heal)}% da vida, sua e do bando`],
    tonico: ['Tônico de força', `Você e o bando batem mais forte por ${I.rallySec} s`],
    bolha: ['Bolha protetora', `Você e o bando levam menos dano por ${I.shieldSec} s`],
    cesta: ['Cesta cheia', `+${I.goods} de madeira, pedra e comida`],
    corneta: ['Corneta', `Chegam ${I.soldiers} soldados na hora`],
    isca: ['Isca mágica', 'O animal mais perto vira seu amigo'],
  },
  en: {
    pocao: ['Health potion', `Heals ${pc(I.heal)}% of health, for you and your pack`],
    tonico: ['Strength tonic', `You and your pack hit harder for ${I.rallySec}s`],
    bolha: ['Safety bubble', `You and your pack take less damage for ${I.shieldSec}s`],
    cesta: ['Full basket', `+${I.goods} wood, stone and food`],
    corneta: ['Horn', `${I.soldiers} soldiers show up at once`],
    isca: ['Magic bait', 'The nearest animal becomes your friend'],
  },
  es: {
    pocao: ['Poción de vida', `Cura ${pc(I.heal)}% de la vida, tuya y del grupo`],
    tonico: ['Tónico de fuerza', `Tú y tu grupo golpean más fuerte por ${I.rallySec} s`],
    bolha: ['Burbuja protectora', `Tú y tu grupo reciben menos daño por ${I.shieldSec} s`],
    cesta: ['Canasta llena', `+${I.goods} de madera, piedra y comida`],
    corneta: ['Corneta', `Llegan ${I.soldiers} soldados al instante`],
    isca: ['Carnada mágica', 'El animal más cercano se hace tu amigo'],
  },
});
export const itemName = (id: ItemId): string => ITEM_TEXT(BALANCE.items)[getLang()][id][0];
export const itemText = (id: ItemId, cfg: Balance['items'] = BALANCE.items): string => ITEM_TEXT(cfg)[getLang()][id][1];

const R = BALANCE.rares;
const RARE_TEXT: Record<Lang, Record<RareId, [name: string, text: string]>> = {
  pt: {
    coroa: ['Coroa do gigante', `Você e o bando batem ${pc(R.might)}% mais forte por ${R.mightSec} s`],
    asas: ['Botas de vento', `Você e o bando correm mais por ${R.hasteSec} s`],
    coracao: ['Coração de cristal', 'Vida cheia e um escudo para todo o time'],
    totem: ['Totem da tempestade', 'Escolha um desastre e onde ele cai'],
    ovo: ['Ovo raro', 'Nasce um animal que luta por você'],
  },
  en: {
    coroa: ['Giant crown', `You and your pack hit ${pc(R.might)}% harder for ${R.mightSec}s`],
    asas: ['Wind boots', `You and your pack run faster for ${R.hasteSec}s`],
    coracao: ['Crystal heart', 'Full health and a shield for the whole team'],
    totem: ['Storm totem', 'Pick a disaster and where it strikes'],
    ovo: ['Rare egg', 'A new animal hatches and fights for you'],
  },
  es: {
    coroa: ['Corona del gigante', `Tú y tu grupo golpean ${pc(R.might)}% más fuerte por ${R.mightSec} s`],
    asas: ['Botas de viento', `Tú y tu grupo corren más por ${R.hasteSec} s`],
    coracao: ['Corazón de cristal', 'Vida llena y un escudo para todo el equipo'],
    totem: ['Tótem de la tormenta', 'Elige un desastre y dónde cae'],
    ovo: ['Huevo raro', 'Nace un animal que pelea por ti'],
  },
};
export const rareName = (id: RareId): string => RARE_TEXT[getLang()][id][0];
export const rareText = (id: RareId): string => RARE_TEXT[getLang()][id][1];

/** O jeito de cada rival numa palavra, e o que ele diz quando vem para cima da pessoa, em até três. */
const WAYS: Record<Lang, Record<StyleId, [name: string, shout: string]>> = {
  pt: {
    terras: ['Conquista', 'Quero essa terra!'],
    fortaleza: ['Fortaleza', 'Minha vez!'],
    bichos: ['Bichos', 'Vai, bicharada!'],
    ataque: ['Ataque', 'Lá vou eu!'],
    emboscada: ['Emboscada', 'Te peguei!'],
    vinganca: ['Vingança', 'Hora do troco!'],
    ilhas: ['Ilhas', 'Terra à vista!'],
  },
  en: {
    terras: ['Expansion', 'I want that!'],
    fortaleza: ['Fortress', 'My turn!'],
    bichos: ['Beasts', 'Go, beasts!'],
    ataque: ['Attack', 'Here I come!'],
    emboscada: ['Ambush', 'Got you!'],
    vinganca: ['Revenge', 'Payback time!'],
    ilhas: ['Islands', 'Land ahead!'],
  },
  es: {
    terras: ['Conquista', '¡Quiero esa tierra!'],
    fortaleza: ['Fortaleza', '¡Mi turno!'],
    bichos: ['Animales', '¡Vamos, fieras!'],
    ataque: ['Ataque', '¡Allá voy!'],
    emboscada: ['Emboscada', '¡Te atrapé!'],
    vinganca: ['Venganza', '¡La revancha!'],
    ilhas: ['Islas', '¡Tierra a la vista!'],
  },
};
export const styleName = (id: StyleId): string => WAYS[getLang()][id][0];
export const styleShout = (id: StyleId): string => WAYS[getLang()][id][1];
export const levelName = (id: Difficulty): string => t(id === 'facil' ? 'levelEasy' : id === 'normal' ? 'levelNormal' : 'levelHard');

/** O nome de cada degrau de `LAND_RANKS`, do menor ao maior. */
const RANK_NAMES: Record<Lang, readonly string[]> = {
  pt: ['Acampamento', 'Aldeia', 'Vila', 'Cidade', 'Fortaleza', 'Condado', 'Ducado', 'Principado', 'Reino', 'Grande reino', 'Império'],
  en: ['Camp', 'Hamlet', 'Village', 'Town', 'Fortress', 'County', 'Duchy', 'Principality', 'Kingdom', 'Great kingdom', 'Empire'],
  es: ['Campamento', 'Aldea', 'Villa', 'Ciudad', 'Fortaleza', 'Condado', 'Ducado', 'Principado', 'Reino', 'Gran reino', 'Imperio'],
};
export function rankName(rank: number): string {
  return RANK_NAMES[getLang()][rank]!;
}
