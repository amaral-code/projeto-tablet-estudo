import type { HeroId } from '../config/heroes';
import type { Near, Prize } from '../game/goals';
import { getLang, t, type TextId } from './index';
import { heroName, outfitName } from './names';

/** Texto de duas metades separadas por barra: a primeira vale para 1, a segunda para mais. */
export function many(id: TextId, n: number, values: Record<string, string | number> = {}): string {
  const [one, more = one] = t(id, { n, ...values }).split('|');
  return n === 1 ? one : more;
}

const SHE: readonly HeroId[] = ['pescadora', 'ferreira', 'cavaleira', 'lenhadora', 'arqueira', 'maga', 'ventania'];
/** O nome com o artigo: a Pescadora, o Pirata, the Pirate. Roupa diz que é roupa. */
export function prizeName({ hero, outfit }: Pick<Prize, 'hero' | 'outfit'>): string {
  if (getLang() === 'pt') return outfit ? `a roupa ${outfitName(hero, outfit)}` : `${SHE.includes(hero) ? 'a' : 'o'} ${heroName(hero)}`;
  return outfit ? `the ${outfitName(hero, outfit)} outfit` : hero === 'ventania' ? heroName(hero) : `the ${heroName(hero)}`;
}
/** Quanto falta para levar, em uma frase. */
export function prizeText(prize: Prize): string {
  return prize.left ? many('goalGold', prize.left, { who: prizeName(prize) }) : t('goalReady', { who: prizeName(prize) });
}

/** A linha da tela de início. `what` é o texto da missão, que mora com a lista delas. */
export function nearText(near: Near, what: string): string {
  if (near.kind === 'secret') return t('goalSecret');
  if (near.kind === 'mission') return t('goalMission', { what, n: near.row.now, goal: near.row.goal });
  return near.kind === 'match' ? t('goalMatch', { who: prizeName(near.prize) }) : prizeText(near.prize);
}
