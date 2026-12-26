import { describe, expect, it } from 'vitest';
import { SHOP } from '../../src/config/shop';
import { Wardrobe } from '../../src/game/wardrobe';
import { cleanProgress, progressOf } from '../../src/services/progress';
import { migrate, type SaveData } from '../../src/services/storage';

const fresh = (extra: Partial<SaveData> = {}): SaveData => ({ ...migrate({}), ...extra });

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
  it('salvamento mexido à mão nunca trava a conta: tudo volta para dentro do que ela aceita', () => {
    const junk = JSON.parse('{"v":3,"gold":1e999,"matches":-4,"wins":"9","best":7,"ads":1e12,"outfit":2.5,"hero":"__proto__","owned":["novato-0","novato-0","<img src=x>",5,"maga-0"]}') as Partial<SaveData>;
    const s = migrate(junk);
    const w = new Wardrobe(s);
    expect(cleanProgress(progressOf(s))).not.toBeNull();
    expect(s.owned).toEqual(['novato-0', 'maga-0']);
    expect(w.loadout.hero).toBe('novato');
  });
  it('salvamento estragado volta para o novato', () => {
    expect(new Wardrobe(fresh({ owned: [], hero: 'xyz', outfit: 9 })).loadout).toEqual({ hero: 'novato', outfit: 0, fast: false });
  });
});
