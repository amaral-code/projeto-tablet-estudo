import { getLang } from './index';

/** Nome de cada lobo domado, na mesma ordem nas duas línguas. */
const WOLVES = {
  pt: ['Faísca', 'Duna', 'Trovão', 'Canela', 'Pipoca', 'Sombra', 'Biscoito', 'Lasca', 'Tâmara', 'Cacau', 'Neblina', 'Sardento', 'Bolota', 'Brisa', 'Trigo', 'Relâmpago'],
  en: ['Spark', 'Dune', 'Thunder', 'Cinnamon', 'Popcorn', 'Shadow', 'Biscuit', 'Flint', 'Date', 'Cocoa', 'Misty', 'Freckles', 'Acorn', 'Breeze', 'Wheat', 'Lightning'],
};
export function wolfName(id: number): string {
  const list = WOLVES[getLang()];
  return list[(id * 7) % list.length];
}
