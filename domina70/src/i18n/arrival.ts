import type { BiomeId } from '../config/biomes';
import { getLang, type Lang } from './index';

const TEXT = {
  pt: { title: 'Onde você quer cair?', tap: 'Toque num lugar do mapa', here: 'Cair aqui!', near: 'Perto dali: {what}', calm: 'Por perto só bicho manso', skip: 'Pular', yours: 'Lá vou eu!', spot: 'Lugar {n}: {what}', taken: 'ocupado' },
  en: { title: 'Where will you land?', tap: 'Tap a spot on the map', here: 'Land here!', near: 'Close by: {what}', calm: 'Nothing fierce close by', skip: 'Skip', yours: 'Here I go!', spot: 'Spot {n}: {what}', taken: 'taken' },
  es: { title: '¿Dónde quieres caer?', tap: 'Toca un lugar del mapa', here: '¡Caer aquí!', near: 'Cerca de ahí: {what}', calm: 'Cerca no hay nada feroz', skip: 'Saltar', yours: '¡Allá voy!', spot: 'Lugar {n}: {what}', taken: 'ocupado' },
} satisfies Record<Lang, Record<string, string>>;
export function at(id: keyof (typeof TEXT)['pt'], values: Record<string, string | number> = {}): string {
  return TEXT[getLang()][id].replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}
const LANDS: Record<Lang, Record<BiomeId, string>> = {
  pt: { campo: 'Campo', deserto: 'Deserto', neve: 'Neve', selva: 'Selva', vulcao: 'Vulcão', prehistoria: 'Terra dos dinossauros' },
  en: { campo: 'Meadow', deserto: 'Desert', neve: 'Snow', selva: 'Jungle', vulcao: 'Volcano', prehistoria: 'Dinosaur land' },
  es: { campo: 'Campo', deserto: 'Desierto', neve: 'Nieve', selva: 'Selva', vulcao: 'Volcán', prehistoria: 'Tierra de dinosaurios' },
};
export const landName = (b: BiomeId): string => LANDS[getLang()][b];
