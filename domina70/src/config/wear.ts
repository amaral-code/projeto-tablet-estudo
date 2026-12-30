/**
 * Peças do Passe de Estilo: chapéu, calça e tênis, que servem em qualquer personagem e só mudam a aparência.
 * Uma peça nunca dá força, velocidade nem ouro.
 */
export const HATS = ['bone', 'gorro', 'palha', 'festa', 'cartola', 'viking', 'astro', 'coroa', 'dragao'] as const;
export const PANTS = ['jeans', 'moletom', 'xadrez', 'camuflada', 'gelo', 'lava', 'dourada'] as const;
export const SHOES = ['branco', 'vermelho', 'galocha', 'cano', 'neon', 'foguete', 'dourado'] as const;
export type HatId = (typeof HATS)[number];
export type PantsId = (typeof PANTS)[number];
export type ShoesId = (typeof SHOES)[number];

export const SLOTS = ['hat', 'pants', 'shoes'] as const;
export type Slot = (typeof SLOTS)[number];
export const WEAR = { hat: HATS, pants: PANTS, shoes: SHOES } as const;
/** O que a pessoa está usando. Nulo é o de sempre do personagem. */
export interface Worn {
  hat: HatId | null;
  pants: PantsId | null;
  shoes: ShoesId | null;
}
export const PLAIN: Worn = { hat: null, pants: null, shoes: null };

export interface Piece {
  slot: Slot;
  id: HatId | PantsId | ShoesId;
}
/** Como a peça fica guardada, junto das roupas da pessoa: `hat-1`. O número é o lugar na lista, por isso peça nova entra sempre no fim. */
export const pieceKey = ({ slot, id }: Piece): string => `${slot}-${(WEAR[slot] as readonly string[]).indexOf(id) + 1}`;
export const PIECES: readonly Piece[] = SLOTS.flatMap((slot) => WEAR[slot].map((id) => ({ slot, id })));

/**
 * A aparência inteira num número só: a roupa do personagem nos três primeiros bits e quatro bits para cada peça. Assim retrato,
 * partida guardada e partida entre pessoas levam tudo no lugar em que já levavam a roupa. Sem peça, o número é o da roupa.
 */
const OUTFIT = 8;
const PART = 16;
export const LOOKS = OUTFIT * PART * PART * PART;
export function lookOf(outfit: number, w: Worn): number {
  const n = SLOTS.reduceRight((a, s) => a * PART + (WEAR[s] as readonly (string | null)[]).indexOf(w[s]) + 1, 0);
  return outfit + n * OUTFIT;
}
export const outfitIn = (look: number): number => look % OUTFIT;
export function wornIn(look: number): Worn {
  let n = Math.floor(look / OUTFIT);
  const take = <T>(list: readonly T[]): T | null => {
    const at = n % PART;
    n = Math.floor(n / PART);
    return at ? (list[at - 1] ?? null) : null;
  };
  return { hat: take(HATS), pants: take(PANTS), shoes: take(SHOES) };
}
/** A aparência que chegou de fora: número estranho vira a roupa de sempre. */
export function cleanLook(v: unknown, outfits: number): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n < LOOKS && outfitIn(n) < outfits ? lookOf(outfitIn(n), wornIn(n)) : 0;
}
