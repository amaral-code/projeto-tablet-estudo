import { BALANCE } from '../config/balance';
import type { HeroId } from '../config/heroes';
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
  power: string;
  text: string;
  looks: [string, string, string];
}
const HERO_TEXT: Record<'pt' | 'en', Record<HeroId, HeroText>> = {
  pt: {
    novato: { name: 'Novato', power: 'Lanche', text: 'Recupera a sua vida e a do bando.', looks: ['Roupa de novato', 'Aventureiro', 'Cabeça de balde'] },
    lenhadora: { name: 'Lenhadora', power: 'Machadada', text: 'Corta tudo o que está em volta de uma vez.', looks: ['Flanela vermelha', 'Flanela verde', 'Lenhadora da neve'] },
    gladiador: { name: 'Gladiador', power: 'Giro da espada', text: 'Acerta todos os inimigos em volta.', looks: ['Arena', 'Cavaleiro de aço', 'Armadura negra'] },
    arqueira: { name: 'Arqueira', power: 'Chuva de flechas', text: 'Acerta até 8 inimigos de longe.', looks: ['Guarda da mata', 'Caçadora do gelo', 'Sombra roxa'] },
    maga: { name: 'Maga do Gelo', power: 'Nevasca', text: 'Congela por 3 segundos quem está perto.', looks: ['Manto azul', 'Bruxa da noite', 'Algodão-doce'] },
    domador: { name: 'Domador', power: 'Amizade', text: 'O animal mais próximo se acalma na hora.', looks: ['Pele de lobo', 'Pele de urso', 'Pele de tigre'] },
    demolidor: { name: 'Demolidor', power: 'Bomba', text: 'Arrebenta muralha, torre e casa.', looks: ['Capacete amarelo', 'Exército', 'Metaleiro'] },
    ventania: { name: 'Ventania', power: 'Vento a favor', text: 'Você e o bando correm muito mais.', looks: ['Corredora do mar', 'Ninja vermelha', 'Ninja da noite'] },
  },
  en: {
    novato: { name: 'Rookie', power: 'Snack', text: 'Heals you and your pack.', looks: ['Rookie clothes', 'Adventurer', 'Buckethead'] },
    lenhadora: { name: 'Lumberjill', power: 'Big Chop', text: 'Chops everything around you at once.', looks: ['Red flannel', 'Green flannel', 'Snow lumberjill'] },
    gladiador: { name: 'Gladiator', power: 'Sword Spin', text: 'Hits every enemy around you.', looks: ['Arena', 'Steel knight', 'Black armor'] },
    arqueira: { name: 'Archer', power: 'Arrow Rain', text: 'Hits up to 8 enemies from afar.', looks: ['Forest guard', 'Ice hunter', 'Purple shadow'] },
    maga: { name: 'Ice Mage', power: 'Blizzard', text: 'Freezes nearby enemies for 3 seconds.', looks: ['Blue robe', 'Night witch', 'Cotton candy'] },
    domador: { name: 'Tamer', power: 'Friendship', text: 'The nearest animal calms down at once.', looks: ['Wolf pelt', 'Bear pelt', 'Tiger pelt'] },
    demolidor: { name: 'Demolisher', power: 'Bomb', text: 'Blasts walls, towers and houses.', looks: ['Yellow helmet', 'Army', 'Metalhead'] },
    ventania: { name: 'Gale', power: 'Tailwind', text: 'You and your pack run much faster.', looks: ['Sea runner', 'Red ninja', 'Night ninja'] },
  },
};
export const heroName = (id: HeroId): string => HERO_TEXT[getLang()][id].name;
export const powerName = (id: HeroId): string => HERO_TEXT[getLang()][id].power;
export const powerText = (id: HeroId): string => HERO_TEXT[getLang()][id].text;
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
