import { TICK_RATE } from '../config/balance';
import { HERO_IDS, HEROES, OUTFITS, type HeroId } from '../config/heroes';
import { SHOP } from '../config/shop';
import type { SaveData } from '../services/storage';
import type { Match } from '../sim/types';
import type { Loadout } from './session';

/** Regras da loja: o que a pessoa tem, quanto custa e o que cada anúncio libera. Não sabe nada de tela. */
export class Wardrobe {
  constructor(private readonly save: SaveData) {
    this.mend();
  }
  /** Salvamento estragado, antigo ou vindo de outro aparelho nunca deixa a pessoa sem herói. */
  mend(): void {
    const { save } = this;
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

  /** O que leva quem sai agora: o mesmo cálculo, na proporção do tempo jogado e sem o prêmio da vitória. */
  leaving(m: Match, me: number): number {
    return Math.round(this.worth(m, me, false) * Math.min(1, m.tick / TICK_RATE / SHOP.goldFullSec));
  }
  leave(m: Match, me: number): number {
    const gold = this.leaving(m, me);
    this.save.gold += gold;
    return gold;
  }

  /** Partida guardada que uma versão nova do jogo não abre mais: paga como quem saiu naquele ponto. */
  refund(old: { tick: number; best: number; houses: number }): number {
    const gold = Math.round((SHOP.goldBase + old.best * 100 * SHOP.goldPerPercent + old.houses * SHOP.goldPerHouse) * Math.min(1, old.tick / TICK_RATE / SHOP.goldFullSec));
    this.save.gold += gold;
    return gold;
  }

  /** Ouro da partida: joga-se bem, ganha-se mais; perder também rende. */
  reward(m: Match, me: number, won: boolean): number {
    const gold = this.worth(m, me, won);
    this.save.gold += gold;
    return gold;
  }
  private worth(m: Match, me: number, won: boolean): number {
    const e = m.empires[me];
    return Math.round(SHOP.goldBase + e.bestShare * 100 * SHOP.goldPerPercent + e.stats.thronesTaken * SHOP.goldPerHouse + (won ? SHOP.goldWin : 0));
  }
}

function key(hero: HeroId, outfit: number): string {
  return `${hero}-${outfit}`;
}
