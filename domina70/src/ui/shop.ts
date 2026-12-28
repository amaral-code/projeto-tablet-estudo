import { BALANCE } from '../config/balance';
import { DISASTER_IDS } from '../config/disasters';
import { FEAT_WINS, HERO_IDS, HEROES, isSecret, OUTFITS, PACK, RARITIES, RARITY, SPEED_PERK, type HeroId } from '../config/heroes';
import { ITEM_IDS, ITEM_MAX, ITEMS } from '../config/items';
import { MODES } from '../config/modes';
import { powerOf, powersOf, type PowerId } from '../config/powers';
import { SHOP } from '../config/shop';
import type { Wardrobe } from '../game/wardrobe';
import { t, type TextId } from '../i18n';
import { heroName, itemName, itemText, outfitName, powerName, powerText, rarityName } from '../i18n/names';
import { Gallery, portraitTag } from '../render/art/atlas';
import { iconSvg, type IconId } from '../render/art/icons';
import { heroesPicture, stormsPicture, wareTag } from '../render/art/wares';
import type { RewardedAds } from '../services/ads';
import type { Metrics } from '../services/metrics';
import { collectionLine } from './goals';
import { el } from './hud';

export type Tab = 'heroes' | 'items' | 'offers';
const TABS: readonly Tab[] = ['heroes', 'items', 'offers'];
const TAB_TEXT: Record<Tab, TextId> = { heroes: 'tabHeroes', items: 'tabItems', offers: 'tabOffers' };
const TAB_ICON: Record<Tab, IconId> = { heroes: 'person', items: 'bag', offers: 'star' };
/** A vitrine vai do mais forte ao mais simples; os secretos têm o canto deles. */
const GROUPS = [
  { name: () => rarityName('lendario'), color: RARITY.lendario.color, list: PACK },
  { name: () => t('secret'), color: '#2A1636', list: HERO_IDS.filter(isSecret) },
  ...(['epico', 'raro', 'incomum', 'comum'] as const).map((r) => ({ name: () => rarityName(r), color: RARITY[r].color, list: HERO_IDS.filter((id) => HEROES[id].rarity === r && !isSecret(id)) })),
];

/** Loja fora da partida: personagens, roupas, consumíveis, pacotes e anúncios opcionais. */
export class ShopScreen {
  readonly root = el('div', 'shop');
  onClose: () => void = () => {};
  /** Chamado a cada compra, troca ou anúncio, para salvar. */
  onChange: () => void = () => {};
  private readonly gallery = new Gallery();
  private readonly pictures = new Map<string, HTMLCanvasElement>();
  private tab: Tab = 'heroes';
  private hero: HeroId = 'novato';
  private outfit = 0;
  /** Poder que está explicado embaixo dos cinco. */
  private power: PowerId = 'lanche';
  private note = '';
  private busy = false;

  constructor(
    private readonly w: Wardrobe,
    private readonly ads: RewardedAds,
    private readonly metrics: Metrics,
  ) {}

  /** `tab` e `hero` abrem a loja já no que a pessoa tocou na vitrine da tela de início. */
  open(tab: Tab = 'heroes', hero: HeroId = this.w.loadout.hero, outfit = hero === this.w.loadout.hero ? this.w.loadout.outfit : 0): void {
    this.tab = tab;
    this.hero = hero;
    this.outfit = outfit;
    this.note = '';
    this.root.scrollTop = 0;
    this.paint();
    this.root.classList.add('on');
    this.metrics.send('store_open');
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  /** Botão voltar: com anúncio na frente, a loja espera ele acabar. */
  back(): void {
    if (!this.busy) this.close();
  }
  close(): void {
    this.root.classList.remove('on');
    this.root.replaceChildren();
    this.gallery.clear();
    for (const c of this.pictures.values()) c.width = 0;
    this.pictures.clear();
    this.onClose();
  }

  private paint(): void {
    const { w } = this;
    const top = el('header', 'shop-top', `<button class="back" aria-label="${t('back')}"><i></i></button><h2>${t('shop')}</h2><b class="gold">${iconSvg('coin')}${w.purse}</b>`);
    top.querySelector('button')!.onclick = () => this.close();
    const tabs = el('nav', 'shop-tabs');
    for (const id of TABS) {
      const b = el('button', id === this.tab ? 'on' : '', `${iconSvg(TAB_ICON[id])}${t(TAB_TEXT[id])}`);
      b.dataset.tab = id;
      b.setAttribute('aria-pressed', String(id === this.tab));
      b.onclick = () => {
        this.tab = id;
        this.note = '';
        this.paint();
        this.root.scrollTop = 0;
      };
      tabs.append(b);
    }
    const body = this.tab === 'heroes' ? this.heroes() : this.tab === 'items' ? this.items() : this.offers();
    const kept = this.root.scrollTop;
    this.root.replaceChildren(top, tabs, ...body, ...(this.ads.none ? [] : [this.adCard()]));
    this.root.scrollTop = kept;
    this.gallery.hang(this.root);
  }

  // ------------------------------------------------------------ personagens

  private heroes(): HTMLElement[] {
    const { w, hero, outfit } = this;
    const { rarity, feat } = HEROES[hero];
    // Secreto que ainda não foi ganho: só a sombra e a façanha.
    const veiled = feat !== undefined && !w.has(hero);
    const stage = el('section', `shop-stage${veiled ? ' veiled' : rarity === 'lendario' ? ' legend' : ''}`);
    stage.style.setProperty('--r', RARITY[rarity].color);
    if (powerOf(this.power).hero !== hero) this.power = powersOf(hero)[0];
    const kit = powersOf(hero)
      .map((p, i) => `<button data-id="${p}" class="${p === this.power ? 'on' : ''}" aria-pressed="${p === this.power}" aria-label="${powerName(p)}">${iconSvg(`p-${powerOf(p).icon}`)}${i > 0 ? `<i>${iconSvg('orb')}</i>` : ''}</button>`)
      .join('');
    const percent = Math.round(RARITY[rarity].bonus * 100);
    const bonus = `<p class="perk">${iconSvg('star')}<span>${percent ? t('rankBonus', { n: percent }) : t('rankNone')}</span></p>`;
    stage.innerHTML = `
      <div class="figure">${portraitTag(hero, outfit)}</div>
      <div class="about">
        <em class="rarity">${feat ? t('secret') : rarityName(rarity)}</em>
        <h3>${veiled ? '???' : heroName(hero)}</h3>
        ${
          veiled
            ? `<p class="how">${feat === 'chefe' ? t('secretBoss') : t('secretWins', { n: FEAT_WINS, left: w.winsLeft })}</p>${bonus}`
            : `<small>${outfitName(hero, outfit)}</small>${bonus}
        <div class="kit" role="group" aria-label="${t('powersOf')}">${kit}</div>
        <p class="power"><span><b>${powerName(this.power)}</b>${powerText(this.power)}<em>${t('recharge', { sec: powerOf(this.power).cooldownSec })}. ${t(this.power === powersOf(hero)[0] ? 'powerBorn' : 'powerFound')}</em></span></p>`
        }
      </div>`;
    for (const b of stage.querySelectorAll<HTMLButtonElement>('.kit button')) {
      b.onclick = () => {
        this.power = b.dataset.id as PowerId;
        this.paint();
      };
    }
    const out: HTMLElement[] = [stage];
    if (!veiled) {
      // Cinco roupas, uma de cada raridade: só aparência.
      const looks = el('div', 'looks');
      for (let i = 0; i < OUTFITS; i++) {
        const b = el('button', `look ${i === outfit ? 'on' : ''}`, `${portraitTag(hero, i)}${w.has(hero, i) ? '' : '<i class="lock"></i>'}`);
        b.style.setProperty('--r', RARITY[RARITIES[i]].color);
        b.dataset.i = String(i);
        b.setAttribute('aria-pressed', String(i === outfit));
        b.setAttribute('aria-label', `${outfitName(hero, i)}, ${rarityName(RARITIES[i])}`);
        b.onclick = () => {
          this.outfit = i;
          this.metrics.send('item_view', { item: `${hero}-${i}` });
          this.note = '';
          this.paint();
        };
        looks.append(b);
      }
      out.push(looks, this.action());
    }

    const grid = el('section', 'shop-grid');
    if (w.played) out.push(collectionLine(w));
    for (const { name, color, list } of GROUPS) {
      const part = el('div', `group${list.length > 2 ? ' wide' : ''}`, `<h4 style="--r:${color}">${name()}</h4>`);
      for (const id of list) part.append(this.card(id));
      grid.append(part);
    }
    out.push(grid, el('p', 'fine', t('rankNote')));
    return out;
  }

  private card(id: HeroId): HTMLElement {
    const { w } = this;
    const { rarity, price } = HEROES[id];
    const owned = w.has(id);
    const using = w.loadout.hero === id;
    const veiled = isSecret(id) && !owned;
    const label = using ? t('using') : owned ? heroName(id) : veiled ? iconSvg('lock') : `${iconSvg('coin')}${price}`;
    const b = el('button', `card-hero ${id === this.hero ? 'on' : ''}${veiled ? ' veiled' : ''}`, `${portraitTag(id, using ? w.loadout.outfit : 0)}<span${label === heroName(id) && label.length > 11 ? ' class="long"' : ''}>${label}</span>`);
    b.style.setProperty('--r', RARITY[rarity].color);
    b.setAttribute('aria-label', veiled ? t('secret') : `${heroName(id)}, ${rarityName(rarity)}`);
    b.dataset.hero = id;
    b.onclick = () => {
      this.hero = id;
      this.outfit = using ? w.loadout.outfit : 0;
      this.metrics.send('item_view', { item: `${id}-${this.outfit}` });
      this.note = '';
      this.paint();
      // Quem tocou lá embaixo vê a vitrine, que fica no alto.
      this.root.scrollTop = 0;
    };
    return b;
  }

  // ------------------------------------------------------------ consumíveis

  private items(): HTMLElement[] {
    const { w } = this;
    const list = el('ul', 'shop-items');
    for (const id of ITEM_IDS) {
      const { price, color } = ITEMS[id];
      const li = el('li', '', `<span class="slot" style="--r:${color}">${wareTag(id)}</span><span><b>${itemName(id)}</b>${itemText(id)}${id === 'cesta' ? t('halfQuick', { n: MODES.rapida.cfg.items.goods }) : ''}<em>${t('have', { n: w.count(id) })}</em></span>`);
      const b = this.price(price, () => w.buyItem(id), () => t('itemBought', { name: itemName(id) }), w.count(id) < ITEM_MAX);
      b.dataset.item = id;
      li.append(b);
      list.append(li);
    }
    const out: HTMLElement[] = [el('p', 'fine', t('itemsInfo', { n: BALANCE.items.perMatch }))];
    if (this.note) out.push(this.say());
    return [...out, list];
  }

  // ------------------------------------------------------------ pacotes

  /** Quadro grande: pintado uma vez por visita, e a memória volta quando a loja fecha. */
  private picture(id: string, paint: () => HTMLCanvasElement): HTMLCanvasElement {
    const old = this.pictures.get(id);
    if (old) return old;
    const art = paint();
    this.pictures.set(id, art);
    return art;
  }

  private offers(): HTMLElement[] {
    const { w } = this;
    const left = w.packLeft;
    const off = Math.round((1 - SHOP.packPart) * 100);
    const pack = el(
      'section',
      'offer pack',
      `<h3>${t('packTitle')}</h3><p>${left.length === 0 ? t('packOwned') : t(left.length === PACK.length ? 'packText' : 'packLeft', { n: left.length, off })}</p>`,
    );
    const faces = left.length ? left : PACK;
    pack.prepend(this.picture(`pack-${faces.join()}`, () => heroesPicture(faces)));
    if (left.length) {
      const b = this.price(w.packPrice, () => w.buyPack(), () => t('packBought'));
      b.dataset.item = 'pack';
      b.innerHTML = `<s>${w.packFull}</s> ${b.innerHTML}`;
      pack.append(b);
      this.short(pack, w.packPrice);
    } else pack.append(el('em', 'mine', t('owned')));
    const pass = el(
      'section',
      'offer pass',
      `<h3>${t('passTitle')}</h3><p>${t('passText')}</p>`,
    );
    pass.prepend(this.picture('pass', () => stormsPicture(DISASTER_IDS)));
    if (w.pass) pass.append(el('em', 'mine', t('owned')));
    else {
      const b = this.price(SHOP.passPrice, () => w.buyPass(), () => t('passBought'));
      b.dataset.item = 'pass';
      pass.append(b);
      this.short(pass, SHOP.passPrice);
    }
    const out: HTMLElement[] = this.note ? [this.say()] : [];
    return [...out, pack, pass, el('p', 'fine', t('goldNote'))];
  }

  /** Quanto falta de ouro, embaixo do preço. */
  private short(box: HTMLElement, price: number): void {
    if (this.w.gold < price) box.append(el('span', 'short', t('shortOf', { n: price - this.w.gold })));
  }

  private say(): HTMLElement {
    const p = el('p', 'note', this.note);
    p.setAttribute('role', 'status');
    return p;
  }

  /** Botão com preço em ouro. Sem ouro que chegue, ele fica apagado e o que falta aparece nele. */
  private price(price: number, buy: () => boolean, said: () => string, room = true): HTMLButtonElement {
    const b = el('button', 'cta small buy', `${iconSvg('coin')}${price}`);
    const short = price - this.w.gold;
    b.disabled = short > 0 || !room;
    b.setAttribute('aria-label', short > 0 ? t('needGold', { n: short }) : `${t('buy')}: ${price}`);
    b.onclick = () => {
      if (buy()) this.changed(said());
    };
    return b;
  }

  /** Um botão só, que diz o que dá para fazer com o que está na vitrine. */
  private action(): HTMLElement {
    const { w, hero, outfit } = this;
    const box = el('div', 'shop-act');
    const { loadout } = w;
    const b = el('button', 'cta');
    const price = w.price(hero, outfit);
    if (loadout.hero === hero && loadout.outfit === outfit) {
      b.textContent = t('using');
      b.disabled = true;
    } else if (w.has(hero, outfit)) {
      b.textContent = t('use');
      b.onclick = () => {
        w.wear(hero, outfit);
        this.changed('');
      };
    } else if (outfit > 0 && !w.has(hero)) {
      b.textContent = t('needHero');
      b.disabled = true;
    } else {
      b.innerHTML = `${t('buy')} ${iconSvg('coin')}${price}`;
      b.disabled = !w.canBuy(hero, outfit);
      if (b.disabled) this.note ||= t('needGold', { n: price - w.gold });
      b.onclick = () => {
        if (w.buy(hero, outfit)) this.changed(t('bought', { name: heroName(hero) }));
      };
    }
    box.append(b);
    if (this.note) box.append(this.say());
    return box;
  }

  private adCard(): HTMLElement {
    const { w } = this;
    const next = w.nextAd;
    const done = Math.min(SHOP.adsForSpeed, Math.max(0, w.ads - SHOP.adsForSkin));
    const percent = Math.round((SPEED_PERK - 1) * 100);
    // Conta de dono: não há o que liberar com anúncio, só o aviso de que está ligado.
    if (w.free) return el('section', 'shop-ad', `<div><b>${t('adSpeedTitle', { percent })}</b><p>${t('adSpeedOn', { percent })}</p></div>`);
    const box = el(
      'section',
      'shop-ad',
      `${next === 'skin' ? portraitTag(SHOP.adSkin.hero, SHOP.adSkin.outfit) : ''}<div><b>${t(next === 'skin' ? 'adSkinTitle' : next === 'speed' ? 'adSpeedTitle' : 'adGoldTitle', { percent, gold: SHOP.adGold })}</b>
       <p>${next === 'skin' ? t('adSkinText') : next === 'speed' ? t('adSpeedText') : t('adSpeedOn', { percent })}</p>
       ${next === 'speed' ? `<div class="dots" role="img" aria-label="${done}/${SHOP.adsForSpeed}">${Array.from({ length: SHOP.adsForSpeed }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>
       <button class="cta small watch">${t('watch')}</button>
       ${this.ads.demo ? `<small>${t('adDemoNote')}</small>` : ''}`,
    );
    const b = box.querySelector<HTMLButtonElement>('.watch')!;
    b.onclick = async () => {
      if (this.busy) return;
      this.busy = true;
      const end = await this.ads.show().catch(() => 'none' as const);
      this.busy = false;
      if (end !== 'seen') return this.changed(t(end === 'none' ? 'adNone' : 'adClosed'));
      const got = w.adWatched();
      this.metrics.send('ad_complete', { demo: this.ads.demo, reward: got });
      if (got === 'skin') {
        this.tab = 'heroes';
        this.hero = SHOP.adSkin.hero;
        this.outfit = SHOP.adSkin.outfit;
      }
      this.changed(got === 'skin' ? t('gotSkin') : got === 'speed' ? t('gotSpeed', { percent }) : got === 'gold' ? t('gotGold', { gold: SHOP.adGold }) : t('gotProgress', { n: SHOP.adsForSkin + SHOP.adsForSpeed - w.ads }));
    };
    return box;
  }

  private changed(note: string): void {
    this.note = note;
    this.onChange();
    if (this.root.classList.contains('on')) this.paint();
  }
}
