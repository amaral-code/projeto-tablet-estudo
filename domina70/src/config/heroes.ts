/** Os heróis da loja. Cada um tem cinco poderes próprios; o resto (vida, velocidade, dano) é igual para todos. */
export type HeroId = 'novato' | 'lenhadora' | 'gladiador' | 'arqueira' | 'maga' | 'domador' | 'demolidor' | 'ventania';
export const HERO_IDS: readonly HeroId[] = ['novato', 'lenhadora', 'gladiador', 'arqueira', 'maga', 'domador', 'demolidor', 'ventania'];
export const OUTFITS = 3;

/** Preço na loja, em ouro ganho jogando. Zero é de graça. Os poderes de cada um estão em `powers.ts` e a arma em `weapons.ts`. */
export const HEROES: Record<HeroId, { price: number }> = {
  novato: { price: 0 },
  lenhadora: { price: 150 },
  gladiador: { price: 250 },
  arqueira: { price: 300 },
  maga: { price: 400 },
  domador: { price: 400 },
  demolidor: { price: 500 },
  ventania: { price: 350 },
};

/** Bônus de velocidade ganho na loja. Só vale contra bots: nunca decide partida entre pessoas. */
export const SPEED_PERK = 1.08;
