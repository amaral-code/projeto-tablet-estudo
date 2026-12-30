import { TICK_RATE } from '../config/balance';
import { FEAT_WINS, HERO_IDS, HEROES, isSecret, OUTFITS, PACK, type Feat, type HeroId } from '../config/heroes';
import { ITEM_IDS, ITEM_MAX, ITEMS, type ItemId } from '../config/items';
import { SHOP } from '../config/shop';
import { lookOf, pieceKey, SLOTS, type Piece, type Slot, type Worn } from '../config/wear';
import type { SaveData } from '../services/storage';
import type { Match } from '../sim/types';
import type { Loadout } from './session';

/** O Passe da Tempestade fica junto das peças, para ir com a conta de um aparelho a outro. */
const PASS = 'passe-0';

/** Regras da loja: o que a pessoa tem, quanto custa e o que cada anúncio libera. Não sabe nada de tela. */
export class Wardrobe {
  /** `full`: conta de quem é dono do jogo. Tudo liberado e ouro sem fim, por cima do progresso de verdade, que continua o mesmo por baixo. */
  constructor(
    private readonly save: SaveData,
    private readonly full: () => boolean = () => false,
  ) {
    this.mend();
  }
  /** Salvamento estragado, antigo ou vindo de outro aparelho nunca deixa a pessoa sem herói. */
  mend(): void {
    const { save } = this;
    if (!save.owned.includes(key('novato', 0))) save.owned.push(key('novato', 0));
    // Quem já tinha as vitórias antes de o secreto existir também leva.
    if (save.wins >= FEAT_WINS) this.feat('vitorias');
    if (!HERO_IDS.includes(save.hero as HeroId) || !this.has(save.hero as HeroId, save.outfit)) {
      save.hero = 'novato';
      save.outfit = 0;
    }
    for (const slot of SLOTS) if (save.worn[slot] && !this.hasPiece({ slot, id: save.worn[slot] })) this.dress(slot, null);
  }

  // ---------------------------------------------------------- peças do Passe de Estilo

  hasPiece(p: Piece): boolean {
    return this.free || this.save.owned.includes(pieceKey(p));
  }
  /** Veste a peça, ou tira a que está (`null`). */
  dress<S extends Slot>(slot: S, id: Worn[S]): boolean {
    if (id && !this.hasPiece({ slot, id })) return false;
    this.save.worn = { ...this.save.worn, [slot]: id };
    return true;
  }
  /** Como a pessoa fica com esta peça, sem vestir de verdade. */
  wearing({ slot, id }: Piece): number {
    return lookOf(this.save.outfit, { ...this.save.worn, [slot]: id });
  }
  /** A aparência de um personagem com as peças que a pessoa está usando. */
  look(outfit: number): number {
    return lookOf(outfit, this.save.worn);
  }

  /** Já terminou uma partida: antes disso não se fala de coleção. */
  get played(): boolean {
    return this.save.matches > 0;
  }
  get free(): boolean {
    return this.full();
  }
  get gold(): number {
    return this.free ? Infinity : this.save.gold;
  }
  /** O ouro como aparece na tela. */
  get purse(): string {
    return this.free ? '∞' : String(this.save.gold);
  }
  private pay(price: number): boolean {
    if (this.gold < price) return false;
    if (!this.free) this.save.gold -= price;
    return true;
  }
  get ads(): number {
    return this.save.ads;
  }
  get fast(): boolean {
    return this.free || this.save.ads >= SHOP.adsForSkin + SHOP.adsForSpeed;
  }
  get loadout(): Loadout {
    return { hero: this.save.hero as HeroId, outfit: this.save.outfit, look: this.look(this.save.outfit), fast: this.fast, storms: this.pass ? 1 : 0 };
  }

  has(hero: HeroId, outfit = 0): boolean {
    return this.save.owned.includes(key(hero, outfit)) || (this.free && HERO_IDS.includes(hero) && outfit >= 0 && outfit < OUTFITS);
  }
  price(hero: HeroId, outfit: number): number {
    return outfit === 0 ? HEROES[hero].price : SHOP.outfitPrice[outfit];
  }
  /** Roupa extra só depois de ter o personagem. Secreto não se compra: só as roupas dele. */
  canBuy(hero: HeroId, outfit: number): boolean {
    return !this.has(hero, outfit) && !(outfit === 0 && isSecret(hero)) && (outfit === 0 || this.has(hero)) && this.gold >= this.price(hero, outfit);
  }
  buy(hero: HeroId, outfit: number): boolean {
    if (outfit < 0 || outfit >= OUTFITS || !this.canBuy(hero, outfit)) return false;
    this.pay(this.price(hero, outfit));
    this.save.owned.push(key(hero, outfit));
    return this.wear(hero, outfit);
  }
  wear(hero: HeroId, outfit: number): boolean {
    if (!this.has(hero, outfit)) return false;
    this.save.hero = hero;
    this.save.outfit = outfit;
    return true;
  }

  // ---------------------------------------------------------- coleção e o próximo dela

  /** Quantos personagens a pessoa já tem, contando os secretos. */
  get heroes(): number {
    return HERO_IDS.filter((id) => this.has(id)).length;
  }
  /** O próximo personagem: o mais caro que o ouro já paga; sem ouro para nenhum, o mais barato. */
  get nextHero(): HeroId | null {
    const left = HERO_IDS.filter((id) => !this.has(id) && !isSecret(id)).sort((a, b) => HEROES[a].price - HEROES[b].price);
    return left.filter((id) => HEROES[id].price <= this.gold).pop() ?? left[0] ?? null;
  }
  /** A próxima roupa de um personagem, na ordem em que a loja mostra. Zero quando ele já tem todas. */
  nextLook(hero: HeroId): number {
    return Math.max(0, Array.from({ length: OUTFITS }, (_, i) => i).findIndex((i) => !this.has(hero, i)));
  }

  // ---------------------------------------------------------- pacote de heróis e passe

  /** Heróis do pacote que ainda faltam. */
  get packLeft(): HeroId[] {
    return PACK.filter((id) => !this.has(id));
  }
  /** O que esses heróis custam um a um. */
  get packFull(): number {
    return this.packLeft.reduce((a, id) => a + HEROES[id].price, 0);
  }
  /** Quem já tem alguns paga só pelos que faltam, com o mesmo desconto. */
  get packPrice(): number {
    return Math.round((this.packFull * SHOP.packPart) / 10) * 10;
  }
  buyPack(): boolean {
    const left = this.packLeft;
    if (left.length === 0 || !this.pay(this.packPrice)) return false;
    this.save.owned.push(...left.map((id) => key(id, 0)));
    return true;
  }

  /** Passe da Tempestade: um desastre guardado em toda partida. */
  get pass(): boolean {
    return this.free || this.save.owned.includes(PASS);
  }
  buyPass(): boolean {
    if (this.pass || !this.pay(SHOP.passPrice)) return false;
    this.save.owned.push(PASS);
    return true;
  }

  // ---------------------------------------------------------- inventário de consumíveis

  count(item: ItemId): number {
    return this.save.items[item] ?? 0;
  }
  /** Quantos há ao todo. */
  get bag(): number {
    return ITEM_IDS.reduce((a, id) => a + this.count(id), 0);
  }
  buyItem(item: ItemId): boolean {
    const { price } = ITEMS[item];
    if (this.count(item) >= ITEM_MAX || !this.pay(price)) return false;
    this.save.items[item] = this.count(item) + 1;
    return true;
  }
  /** Tira um do inventário. Só depois que a partida confirmou o uso. */
  spend(item: ItemId): void {
    const n = this.count(item) - 1;
    if (n > 0) this.save.items[item] = n;
    else delete this.save.items[item];
  }

  /** Façanha cumprida: libera os secretos dela e devolve só os que são novidade. */
  feat(kind: Feat): HeroId[] {
    const won = HERO_IDS.filter((id) => HEROES[id].feat === kind && !this.save.owned.includes(key(id, 0)));
    this.save.owned.push(...won.map((id) => key(id, 0)));
    return this.free ? [] : won;
  }
  /** Vitórias que ainda faltam para o secreto das vitórias. */
  get winsLeft(): number {
    return Math.max(0, FEAT_WINS - this.save.wins);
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
    return Math.round((SHOP.goldBase + e.bestShare * 100 * SHOP.goldPerPercent + e.stats.thronesTaken * SHOP.goldPerHouse + (won ? SHOP.goldWin : 0)) * m.cfg.match.pay);
  }
}

function key(hero: HeroId, outfit: number): string {
  return `${hero}-${outfit}`;
}
