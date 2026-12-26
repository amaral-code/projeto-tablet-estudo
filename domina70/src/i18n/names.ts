import type { HeroId } from '../config/heroes';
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
  },
  en: {
    lobo: ['wolf', 'giant wolf'],
    escorpiao: ['scorpion', 'giant scorpion'],
    urso: ['polar bear', 'giant polar bear'],
    aranha: ['spider', 'giant spider'],
    dragao: ['baby dragon', 'giant dragon'],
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
