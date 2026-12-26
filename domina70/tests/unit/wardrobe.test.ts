import { describe, expect, it } from 'vitest';
import { SHOP } from '../../src/config/shop';
import { Wardrobe } from '../../src/game/wardrobe';
import type { SaveData } from '../../src/services/storage';

const fresh = (extra: Partial<SaveData> = {}): SaveData => ({ v: 2, matches: 0, wins: 0, best: 0, lang: null, shake: false, gold: 0, owned: ['novato-0'], hero: 'novato', outfit: 0, ads: 0, ...extra });

describe('loja', () => {
  it('todo mundo começa de novato', () => {
    expect(new Wardrobe(fresh()).loadout).toEqual({ hero: 'novato', outfit: 0, fast: false });
  });
  it('só compra com ouro, e roupa extra só depois do herói', () => {
    const s = fresh({ gold: 340 });
    const w = new Wardrobe(s);
    expect(w.buy('maga', 0)).toBe(false);
    expect(w.buy('gladiador', 1)).toBe(false);
    expect(w.buy('gladiador', 0)).toBe(true);
    expect(s.gold).toBe(90);
    expect(w.buy('gladiador', 0)).toBe(false);
    expect(w.buy('gladiador', 1)).toBe(true);
    expect(s).toMatchObject({ gold: 0, hero: 'gladiador', outfit: 1 });
  });
  it('1 anúncio dá a roupa, mais 5 dão velocidade, depois rende ouro', () => {
    const s = fresh();
    const w = new Wardrobe(s);
    expect(w.adWatched()).toBe('skin');
    expect(w.loadout).toEqual({ hero: 'novato', outfit: 1, fast: false });
    for (let i = 0; i < 4; i++) expect(w.adWatched()).toBe('progress');
    expect(w.fast).toBe(false);
    expect(w.adWatched()).toBe('speed');
    expect(w.loadout.fast).toBe(true);
    expect(w.adWatched()).toBe('gold');
    expect(s.gold).toBe(SHOP.adGold);
  });
  it('salvamento estragado volta para o novato', () => {
    expect(new Wardrobe(fresh({ owned: [], hero: 'xyz', outfit: 9 })).loadout).toEqual({ hero: 'novato', outfit: 0, fast: false });
  });
});
