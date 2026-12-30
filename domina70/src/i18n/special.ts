import type { PageId, PalId, StickerId, WonderId } from '../config/album';
import type { TwistId } from '../config/day';
import { SPECIES } from '../config/species';
import { getLang, type Lang } from './index';
import { speciesName } from './names';

const TWISTS: Record<Lang, Record<TwistId, [name: string, text: string]>> = {
  pt: {
    dragao: ['Dia do Dragão', 'Todo mundo começa com um dragão gigante. Monte e voe!'],
    pirata: ['Dia dos Piratas', 'O navio chega cedo e volta toda hora.'],
    tatu: ['Corrida do Tatu', 'Sempre há um Tatu de Ouro à solta no mapa.'],
    portal: ['Dia dos Portais', 'Os portais abrem logo e mudam de lugar.'],
    tropa: ['Dia da Tropa', 'Soldado mais barato e exército maior.'],
    tesouro: ['Dia do Tesouro', 'Um tesouro guardado atrás do outro.'],
    ligeiro: ['Dia Ligeiro', 'A arrancada volta em menos da metade do tempo.'],
  },
  en: {
    dragao: ['Dragon Day', 'Everyone starts with a giant dragon. Hop on and fly!'],
    pirata: ['Pirate Day', 'The ship comes early and keeps coming back.'],
    tatu: ['Armadillo Rush', 'There is always a Golden Armadillo on the loose.'],
    portal: ['Portal Day', 'Portals open early and keep moving around.'],
    tropa: ['Army Day', 'Cheaper soldiers and a bigger army.'],
    tesouro: ['Treasure Day', 'One guarded treasure after another.'],
    ligeiro: ['Speedy Day', 'Your dash is back in less than half the time.'],
  },
  es: {
    dragao: ['Día del Dragón', 'Todos empiezan con un dragón gigante. ¡Móntalo y vuela!'],
    pirata: ['Día de los Piratas', 'El barco llega pronto y vuelve a cada rato.'],
    tatu: ['Carrera del Armadillo', 'Siempre hay un Armadillo de Oro suelto en el mapa.'],
    portal: ['Día de los Portales', 'Los portales se abren pronto y cambian de lugar.'],
    tropa: ['Día de la Tropa', 'Soldados más baratos y un ejército mayor.'],
    tesouro: ['Día del Tesoro', 'Un tesoro custodiado tras otro.'],
    ligeiro: ['Día Veloz', 'El impulso vuelve en menos de la mitad del tiempo.'],
  },
};
const WONDERS: Record<Lang, Record<WonderId, string>> = {
  pt: { voo: 'Voar no dragão', chama: 'Chama da Vida', navio: 'Navio pirata', portal: 'Portal', tatu: 'Tatu de Ouro' },
  en: { voo: 'Dragon flight', chama: 'Flame of Life', navio: 'Pirate ship', portal: 'Portal', tatu: 'Golden Armadillo' },
  es: { voo: 'Volar en dragón', chama: 'Llama de la Vida', navio: 'Barco pirata', portal: 'Portal', tatu: 'Armadillo de Oro' },
};
const PAGE_NAMES: Record<Lang, Record<PageId, string>> = {
  pt: { terra: 'Bichos da terra', feras: 'Feras', ilhas: 'Terras distantes', maravilhas: 'Maravilhas', chefes: 'Chefes' },
  en: { terra: 'Land animals', feras: 'Beasts', ilhas: 'Far lands', maravilhas: 'Wonders', chefes: 'Bosses' },
  es: { terra: 'Animales de tierra', feras: 'Fieras', ilhas: 'Tierras lejanas', maravilhas: 'Maravillas', chefes: 'Jefes' },
};
const PALS: Record<Lang, Record<PalId, string>> = {
  pt: { lobo: 'filhote de lobo', mamute: 'filhote de mamute', dragao: 'filhote de dragão', tatu: 'tatuzinho de ouro', colosso: 'pedrinha viva' },
  en: { lobo: 'wolf pup', mamute: 'baby mammoth', dragao: 'baby dragon', tatu: 'little golden armadillo', colosso: 'living pebble' },
  es: { lobo: 'cachorro de lobo', mamute: 'cría de mamut', dragao: 'cría de dragón', tatu: 'armadillito de oro', colosso: 'piedrita viva' },
};
export const twistName = (id: TwistId): string => TWISTS[getLang()][id][0];
export const twistText = (id: TwistId): string => TWISTS[getLang()][id][1];
export const pageName = (id: PageId): string => PAGE_NAMES[getLang()][id];
export const palName = (id: PalId): string => PALS[getLang()][id];
export function stickerName(id: StickerId): string {
  const wonder = WONDERS[getLang()][id as WonderId];
  return wonder ?? speciesName(id as keyof typeof SPECIES, false);
}
