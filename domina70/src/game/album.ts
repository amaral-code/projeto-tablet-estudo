import { full, PAGE_IDS, PAGES, STICKERS, type PageId, type StickerId } from '../config/album';
import type { SaveData } from '../services/storage';
import type { Match, SimEvent } from '../sim/types';

export const pageOf = (id: StickerId): PageId => PAGE_IDS.find((p) => PAGES[p].stickers.includes(id))!;

/** A figura que este acontecimento dá à pessoa, se der. */
export function stickerOf(m: Match, e: SimEvent, me: number): StickerId | null {
  if (!('empire' in e) || e.empire !== me) return null;
  switch (e.type) {
    case 'tame':
    case 'hunt':
      return m.byId.get(e.unit)?.species ?? null;
    case 'bossOver':
      return e.how === 'gone' ? null : e.boss;
    case 'fly':
      return e.on ? 'voo' : null;
    case 'rise':
      return e.how === 'flame' ? 'chama' : null;
    case 'gate':
      return 'portal';
    case 'shipTaken':
      return 'navio';
    case 'tatuGone':
      return 'tatu';
    default:
      return null;
  }
}

/** Cola a figura. `page` vem quando ela fechou a página, e o ouro já entrou. Nulo quando a figura já estava lá. */
export function stick(save: SaveData, id: StickerId): { page: PageId | null; gold: number } | null {
  if (save.album.includes(id) || !STICKERS.includes(id)) return null;
  save.album.push(id);
  const page = pageOf(id);
  if (!full(save, page)) return { page: null, gold: 0 };
  save.gold += PAGES[page].gold;
  // O primeiro filhote já vem junto; os outros a pessoa escolhe no álbum.
  save.pal ??= PAGES[page].pal;
  return { page, gold: PAGES[page].gold };
}
