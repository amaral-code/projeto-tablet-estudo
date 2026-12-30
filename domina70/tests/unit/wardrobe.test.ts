import { describe, expect, it } from 'vitest';
import { FEAT_WINS, HERO_IDS, HEROES, isSecret, OUTFITS, PACK } from '../../src/config/heroes';
import { ITEM_IDS, ITEM_MAX, ITEMS } from '../../src/config/items';
import { SHOP } from '../../src/config/shop';
import { planMatch, Session } from '../../src/game/session';
import { Wardrobe } from '../../src/game/wardrobe';
import { cleanProgress, progressOf } from '../../src/services/progress';
import { migrate, type SaveData } from '../../src/services/storage';

const fresh = (extra: Partial<SaveData> = {}): SaveData => ({ ...migrate({}), ...extra });

describe('loja', () => {
  it('todo mundo começa de novato', () => {
    expect(new Wardrobe(fresh()).loadout).toEqual({ hero: 'novato', outfit: 0, look: 0, fast: false, storms: 0 });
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
    expect(w.loadout).toEqual({ hero: 'novato', outfit: 1, look: 1, fast: false, storms: 0 });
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
    // As nove vitórias valem o secreto das vitórias.
    expect(s.owned).toEqual(['novato-0', 'maga-0', 'robo-0']);
    expect(w.loadout.hero).toBe('novato');
  });
  it('salvamento estragado volta para o novato', () => {
    expect(new Wardrobe(fresh({ owned: [], hero: 'xyz', outfit: 9 })).loadout).toEqual({ hero: 'novato', outfit: 0, look: 0, fast: false, storms: 0 });
  });

  it('cada personagem e cada roupa: cobra o preço uma vez, fica guardado e entra vestido na partida', () => {
    for (const hero of HERO_IDS) {
      const s = fresh({ gold: 5000 });
      if (isSecret(hero)) s.owned.push(`${hero}-0`);
      let w = new Wardrobe(s);
      for (let outfit = 0; outfit < OUTFITS; outfit++) {
        const gold = s.gold;
        const had = w.has(hero, outfit);
        expect(w.buy(hero, outfit)).toBe(!had);
        expect(gold - s.gold).toBe(had ? 0 : w.price(hero, outfit));
        // Comprar de novo não cobra nada.
        const after = s.gold;
        expect(w.buy(hero, outfit)).toBe(false);
        expect(s.gold).toBe(after);
        // Fecha e abre o jogo: continua lá, e a partida começa com ela.
        w = new Wardrobe(migrate(JSON.parse(JSON.stringify(s))));
        expect(w.has(hero, outfit)).toBe(true);
        w.wear(hero, outfit);
        const me = new Session(planMatch(outfit, 'normal', w.loadout)).match.empires[0];
        expect([me.hero, me.outfit]).toEqual([hero, outfit]);
        w = new Wardrobe(s);
      }
    }
  }, 120_000);

  it('secreto não está à venda: só a façanha entrega, inclusive para quem já tinha as vitórias', () => {
    const s = fresh({ gold: 99_999, wins: FEAT_WINS - 1 });
    const w = new Wardrobe(s);
    for (const id of HERO_IDS.filter(isSecret)) expect(w.buy(id, 0)).toBe(false);
    expect(s.gold).toBe(99_999);
    expect(w.has('robo')).toBe(false);
    expect(w.winsLeft).toBe(1);
    expect(w.feat('chefe')).toEqual(['cogumelo']);
    expect(w.feat('chefe')).toEqual([]);
    expect(new Wardrobe(fresh({ wins: FEAT_WINS })).has('robo')).toBe(true);
    expect(w.buy('cogumelo', 1)).toBe(true);
  });

  it('pacote: todos os heróis com 30% de desconto, e quem já tem alguns paga só o que falta', () => {
    const s = fresh({ gold: 10_000 });
    const w = new Wardrobe(s);
    const full = PACK.reduce((a, id) => a + HEROES[id].price, 0);
    expect(w.packFull).toBe(full);
    expect(w.packPrice).toBe(Math.round((full * SHOP.packPart) / 10) * 10);
    w.buy('demolidor', 0);
    const price = w.packPrice;
    expect(price).toBeLessThan(full * SHOP.packPart);
    const gold = s.gold;
    expect(w.buyPack()).toBe(true);
    expect(gold - s.gold).toBe(price);
    for (const id of PACK) expect(w.has(id)).toBe(true);
    expect(w.has('cogumelo')).toBe(false);
    expect(w.buyPack()).toBe(false);
    expect(new Set(s.owned).size).toBe(s.owned.length);
    const poor = new Wardrobe(fresh({ gold: 10 }));
    expect(poor.buyPack()).toBe(false);
    expect(poor.has('lenhadora')).toBe(false);
  });

  it('passe da tempestade: compra uma vez, e toda partida começa com um desastre guardado', () => {
    const s = fresh({ gold: SHOP.passPrice });
    const w = new Wardrobe(s);
    expect(w.loadout.storms).toBe(0);
    expect(w.buyPass()).toBe(true);
    expect(w.buyPass()).toBe(false);
    expect(s.gold).toBe(0);
    const again = new Wardrobe(migrate(JSON.parse(JSON.stringify(s))));
    expect(new Session(planMatch(1, 'normal', again.loadout)).match.empires[0].storms).toBe(1);
  });

  it('inventário: cada consumível soma, gasta e fica guardado', () => {
    const s = fresh({ gold: 1000 });
    const w = new Wardrobe(s);
    for (const id of ITEM_IDS) {
      const gold = s.gold;
      expect(w.buyItem(id) && w.buyItem(id)).toBe(true);
      expect(gold - s.gold).toBe(ITEMS[id].price * 2);
      expect(w.count(id)).toBe(2);
    }
    expect(w.bag).toBe(ITEM_IDS.length * 2);
    w.spend('pocao');
    w.spend('isca');
    w.spend('isca');
    const again = new Wardrobe(migrate(JSON.parse(JSON.stringify(s))));
    expect([again.count('pocao'), again.count('isca'), again.count('cesta')]).toEqual([1, 0, 2]);
    again.spend('isca');
    expect(again.count('isca')).toBe(0);
    s.items.bolha = ITEM_MAX;
    expect(w.buyItem('bolha')).toBe(false);
    expect(new Wardrobe(fresh({ gold: 5 })).buyItem('pocao')).toBe(false);
  });

  it('salvamento de antes do inventário abre com tudo o que tinha', () => {
    const old = { v: 3, gold: 77, owned: ['novato-0', 'maga-0', 'maga-2'], hero: 'maga', outfit: 2, matches: 9, wins: 1, ads: 2 } as Partial<SaveData>;
    const s = migrate(old);
    expect(s).toMatchObject({ gold: 77, hero: 'maga', outfit: 2, matches: 9, wins: 1, ads: 2, items: {} });
    expect(new Wardrobe(s).loadout).toMatchObject({ hero: 'maga', outfit: 2 });
  });
});

describe('conta de quem é dono do jogo', () => {
  it('tem todos os heróis, secretos e roupas, o passe, o pé ligeiro e ouro sem fim, sem mexer no progresso de verdade', () => {
    const s = migrate({ gold: 12, owned: ['novato-0'] });
    let on = true;
    const w = new Wardrobe(s, () => on);
    for (const id of HERO_IDS) for (let o = 0; o < OUTFITS; o++) expect(w.has(id, o), `${id}-${o}`).toBe(true);
    expect([w.pass, w.fast, w.purse, w.nextHero]).toEqual([true, true, '∞', null]);
    const secret = HERO_IDS.find(isSecret)!;
    expect(w.wear(secret, 2)).toBe(true);
    expect(w.loadout).toMatchObject({ hero: secret, outfit: 2, fast: true });
    for (const id of ITEM_IDS) expect(w.buyItem(id)).toBe(true);
    expect([s.gold, s.owned]).toEqual([12, ['novato-0']]);
    // Saiu da conta: volta a ter só o que ganhou.
    on = false;
    w.mend();
    expect([w.purse, s.hero, w.has(secret)]).toEqual(['12', 'novato', false]);
  });
});
