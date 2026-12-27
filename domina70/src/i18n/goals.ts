import type { HeroId } from '../config/heroes';
import { getLang, t, type TextId } from './index';
import { heroName, outfitName } from './names';

/** Texto de duas metades separadas por barra: a primeira vale para 1, a segunda para mais. */
export function many(id: TextId, n: number, values: Record<string, string | number> = {}): string {
  const [one, more = one] = t(id, { n, ...values }).split('|');
  return n === 1 ? one : more;
}

/** Um personagem ou uma roupa dele (`outfit` maior que zero). */
interface Thing {
  hero: HeroId;
  outfit: number;
}
const SHE: readonly HeroId[] = ['pescadora', 'ferreira', 'cavaleira', 'lenhadora', 'arqueira', 'maga', 'ventania'];
/** O nome com o artigo: a Pescadora, o Pirata, the Pirate. Roupa diz que é roupa. */
export function prizeName({ hero, outfit }: Thing): string {
  if (getLang() === 'pt') return outfit ? `a roupa ${outfitName(hero, outfit)}` : `${SHE.includes(hero) ? 'a' : 'o'} ${heroName(hero)}`;
  if (getLang() === 'es') return outfit ? `la ropa ${outfitName(hero, outfit)}` : `${SHE.includes(hero) ? 'la' : 'el'} ${heroName(hero)}`;
  return outfit ? `the ${outfitName(hero, outfit)} outfit` : hero === 'ventania' ? heroName(hero) : `the ${heroName(hero)}`;
}
/** Quanto falta para levar, em uma frase. */
export function prizeText(prize: Thing & { left: number }): string {
  return prize.left ? many('goalGold', prize.left, { who: prizeName(prize) }) : t('goalReady', { who: prizeName(prize) });
}
