import { HERO_IDS, HEROES, OUTFITS, type HeroId } from '../config/heroes';
import { SHOP } from '../config/shop';
import type { SaveData } from '../services/storage';
import type { Match } from '../sim/types';
import type { Loadout } from './session';

/** Regras da loja: o que a pessoa tem, quanto custa e o que cada anúncio libera. Não sabe nada de tela. */
export class Wardrobe {
  constructor(private readonly save: SaveData) {
    // Salvamento estragado ou antigo nunca deixa a pessoa sem herói.
    if (!this.has('novato', 0)) save.owned.push(key('novato', 0));
    if (!HERO_IDS.includes(save.hero as HeroId) || !this.has(save.hero as HeroId, save.outfit)) {
      save.hero = 'novato';
      save.outfit = 0;
    }
  }

  get gold(): number {
    return this.save.gold;
  }
  get ads(): number {
    return this.save.ads;
  }
  get fast(): boolean {
    return this.save.ads >= SHOP.adsForSkin + SHOP.adsForSpeed;
  }
  get loadout(): Loadout {
    return { hero: this.save.hero as HeroId, outfit: this.save.outfit, fast: this.fast };
  }

  has(hero: HeroId, outfit = 0): boolean {
    return this.save.owned.includes(key(hero, outfit));
  }
  price(hero: HeroId, outfit: number): number {
    return outfit === 0 ? HEROES[hero].price : SHOP.outfitPrice[outfit];
  }
  /** Roupa extra só depois de ter o herói. */
  canBuy(hero: HeroId, outfit: number): boolean {
    return !this.has(hero, outfit) && (outfit === 0 || this.has(hero)) && this.save.gold >= this.price(hero, outfit);
  }
  buy(hero: HeroId, outfit: number): boolean {
    if (outfit < 0 || outfit >= OUTFITS || !this.canBuy(hero, outfit)) return false;
    this.save.gold -= this.price(hero, outfit);
    this.save.owned.push(key(hero, outfit));
    return this.wear(hero, outfit);
  }
  wear(hero: HeroId, outfit: number): boolean {
    if (!this.has(hero, outfit)) return false;
    this.save.hero = hero;
    this.save.outfit = outfit;
    return true;
  }

  /** O que o próximo anúncio dá. */
  get nextAd(): 'skin' | 'speed' | 'gold' {
    return this.save.ads < SHOP.adsForSkin ? 'skin' : this.fast ? 'gold' : 'speed';
  }
  /** Conta um anúncio visto até o fim e devolve o que ele liberou agora. */
  adWatched(): 'skin' | 'progress' | 'speed' | 'gold' {
    const kind = this.nextAd;
    this.save.ads++;
    if (kind === 'skin') {
      const { hero, outfit } = SHOP.adSkin;
      if (!this.has(hero, outfit)) this.save.owned.push(key(hero, outfit));
      this.wear(hero, outfit);
      return 'skin';
    }
    if (kind === 'gold') {
      this.save.gold += SHOP.adGold;
      return 'gold';
    }
    return this.fast ? 'speed' : 'progress';
  }

  /** Ouro da partida: joga-se bem, ganha-se mais; perder também rende. */
  reward(m: Match, me: number, won: boolean): number {
    const e = m.empires[me];
    const gold = Math.round(
      SHOP.goldBase + e.bestShare * 100 * SHOP.goldPerPercent + e.stats.thronesTaken * SHOP.goldPerHouse + (won ? SHOP.goldWin : 0),
    );
    this.save.gold += gold;
    return gold;
  }
}

function key(hero: HeroId, outfit: number): string {
  return `${hero}-${outfit}`;
}
