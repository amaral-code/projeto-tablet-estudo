import { EMPIRE_LOOKS } from '../config/empires';
import { HERO_IDS, HEROES, OUTFITS, SPEED_PERK, type HeroId } from '../config/heroes';
import { powerOf, powersOf, type PowerId } from '../config/powers';
import { SHOP } from '../config/shop';
import type { Wardrobe } from '../game/wardrobe';
import { t } from '../i18n';
import { heroName, outfitName, powerName, powerText } from '../i18n/names';
import { Gallery, portraitTag } from '../render/art/atlas';
import { iconSvg } from '../render/art/icons';
import type { RewardedAds } from '../services/ads';
import type { Metrics } from '../services/metrics';
import { el } from './hud';


/** Loja fora da partida: heróis, roupas e anúncios opcionais. */
export class ShopScreen {
  readonly root = el('div', 'shop');
  onClose: () => void = () => {};
  /** Chamado a cada compra, troca ou anúncio, para salvar. */
  onChange: () => void = () => {};
  private readonly gallery = new Gallery(EMPIRE_LOOKS[0]);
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

  open(): void {
    this.hero = this.w.loadout.hero;
    this.outfit = this.w.loadout.outfit;
    this.note = '';
    this.paint();
    this.root.classList.add('on');
    this.metrics.send('store_open');
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  close(): void {
    this.root.classList.remove('on');
    this.root.replaceChildren();
    this.gallery.clear();
    this.onClose();
  }

  private paint(): void {
    const { w, hero, outfit } = this;
    const top = el('header', 'shop-top', `<button class="back" aria-label="${t('back')}"><i></i></button><h2>${t('shop')}</h2><b class="gold">${iconSvg('coin')}${w.gold}</b>`);
    top.querySelector('button')!.onclick = () => this.close();

    const stage = el('section', 'shop-stage');
    const looks = Array.from({ length: OUTFITS }, (_, i) => {
      const owned = w.has(hero, i);
      return `<button class="look ${i === outfit ? 'on' : ''}" data-i="${i}" aria-pressed="${i === outfit}" aria-label="${outfitName(hero, i)}">${portraitTag(hero, i)}${owned ? '' : '<i class="lock"></i>'}</button>`;
    }).join('');
    // Os cinco poderes: tocar em um mostra o que ele faz.
    if (powerOf(this.power).hero !== hero) this.power = powersOf(hero)[0];
    const kit = powersOf(hero)
      .map((p, i) => `<button data-id="${p}" class="${p === this.power ? 'on' : ''}" aria-pressed="${p === this.power}" aria-label="${powerName(p)}">${iconSvg(`p-${powerOf(p).icon}`)}${i > 0 ? `<i>${iconSvg('orb')}</i>` : ''}</button>`)
      .join('');
    stage.innerHTML = `
      <div class="figure">${portraitTag(hero, outfit)}</div>
      <div class="about">
        <h3>${heroName(hero)}</h3>
        <small>${outfitName(hero, outfit)}</small>
        <div class="kit" role="group" aria-label="${t('powersOf')}">${kit}</div>
        <p class="power"><span><b>${powerName(this.power)}</b>${powerText(this.power)}<em>${t('recharge', { sec: powerOf(this.power).cooldownSec })}. ${t(this.power === powersOf(hero)[0] ? 'powerBorn' : 'powerFound')}</em></span></p>
        <div class="looks">${looks}</div>
      </div>`;
    for (const b of stage.querySelectorAll<HTMLButtonElement>('.kit button')) {
      b.onclick = () => {
        this.power = b.dataset.id as PowerId;
        this.paint();
      };
    }
    for (const b of stage.querySelectorAll<HTMLButtonElement>('.look')) {
      b.onclick = () => {
        this.outfit = Number(b.dataset.i);
        this.metrics.send('item_view', { item: `${this.hero}-${this.outfit}` });
        this.note = '';
        this.paint();
      };
    }
    const act = this.action();

    const grid = el('section', 'shop-grid');
    for (const id of HERO_IDS) {
      const owned = w.has(id);
      const using = w.loadout.hero === id;
      const b = el(
        'button',
        `card-hero ${id === hero ? 'on' : ''}`,
        `${portraitTag(id, using ? w.loadout.outfit : 0)}<span>${using ? t('using') : owned ? heroName(id) : `${iconSvg('coin')}${HEROES[id].price}`}</span>`,
      );
      b.setAttribute('aria-label', heroName(id));
      b.dataset.hero = id;
      b.onclick = () => {
        this.hero = id;
        this.outfit = using ? w.loadout.outfit : 0;
        this.metrics.send('item_view', { item: `${id}-${this.outfit}` });
        this.note = '';
        this.paint();
      };
      grid.append(b);
    }
    const kept = this.root.scrollTop;
    this.root.replaceChildren(top, stage, act, grid, this.adCard());
    this.root.scrollTop = kept;
    this.gallery.hang(this.root);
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
    if (this.note) box.append(el('p', 'note', this.note));
    return box;
  }

  private adCard(): HTMLElement {
    const { w } = this;
    const next = w.nextAd;
    const done = Math.min(SHOP.adsForSpeed, Math.max(0, w.ads - SHOP.adsForSkin));
    const percent = Math.round((SPEED_PERK - 1) * 100);
    const box = el(
      'section',
      'shop-ad',
      `<div><b>${t(next === 'skin' ? 'adSkinTitle' : next === 'speed' ? 'adSpeedTitle' : 'adGoldTitle', { percent, gold: SHOP.adGold })}</b>
       <p>${next === 'skin' ? t('adSkinText') : next === 'speed' ? t('adSpeedText') : t('adSpeedOn', { percent })}</p>
       ${next === 'speed' ? `<div class="dots" role="img" aria-label="${done}/${SHOP.adsForSpeed}">${Array.from({ length: SHOP.adsForSpeed }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>
       <button class="cta small watch">${t('watch')}</button>
       ${this.ads.demo ? `<small>${t('adDemoNote')}</small>` : ''}`,
    );
    const b = box.querySelector<HTMLButtonElement>('.watch')!;
    b.onclick = async () => {
      if (this.busy) return;
      this.busy = true;
      const ok = await this.ads.show().catch(() => false);
      this.busy = false;
      if (!ok) return this.changed(t('adClosed'));
      const got = w.adWatched();
      this.metrics.send('ad_complete', { demo: this.ads.demo, reward: got });
      if (got === 'skin') {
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
