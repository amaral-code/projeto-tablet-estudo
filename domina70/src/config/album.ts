import type { SpeciesId } from './species';

/**
 * Álbum: cada bicho domado ou caçado, e cada maravilha encontrada, ganha uma figura. Página cheia paga ouro e solta o filhote
 * dela, que acompanha o herói. O filhote é só enfeite: não luta, não conta e ninguém mais o vê.
 */
export type WonderId = 'voo' | 'chama' | 'navio' | 'portal' | 'tatu';
export type StickerId = SpeciesId | WonderId;
export type PageId = 'terra' | 'feras' | 'ilhas' | 'maravilhas' | 'chefes';
export type PalId = 'lobo' | 'mamute' | 'dragao' | 'tatu' | 'colosso';

export const PAGES: Record<PageId, { stickers: readonly StickerId[]; gold: number; pal: PalId }> = {
  terra: { stickers: ['lobo', 'escorpiao', 'urso', 'aranha'], gold: 50, pal: 'lobo' },
  feras: { stickers: ['mamute', 'gorila', 'naja'], gold: 70, pal: 'mamute' },
  ilhas: { stickers: ['dragao', 'tricera', 'rex'], gold: 70, pal: 'dragao' },
  maravilhas: { stickers: ['voo', 'chama', 'portal', 'tatu', 'navio'], gold: 80, pal: 'tatu' },
  chefes: { stickers: ['colosso', 'geleira', 'brasa', 'kraken', 'verme'], gold: 150, pal: 'colosso' },
};
export const PAGE_IDS = Object.keys(PAGES) as PageId[];
export const STICKERS: readonly StickerId[] = PAGE_IDS.flatMap((p) => PAGES[p].stickers);
/** Tamanho do filhote perto do bicho crescido. */
export const PAL_SIZE: Record<PalId, number> = { lobo: 0.62, mamute: 0.46, dragao: 0.52, tatu: 0.62, colosso: 0.36 };

/** O que o álbum da pessoa tem de completo, e os filhotes que isso soltou. */
export const full = (save: { album: readonly string[] }, page: PageId): boolean => PAGES[page].stickers.every((s) => save.album.includes(s));
export const pals = (save: { album: readonly string[] }): PalId[] => PAGE_IDS.filter((p) => full(save, p)).map((p) => PAGES[p].pal);
