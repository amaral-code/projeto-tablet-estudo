import type { HeroId } from '../config/heroes';
import { weaponOf } from '../config/weapons';
import { t } from '../i18n';
import { weaponName, weaponPerks } from '../i18n/names';
import { iconSvg } from '../render/art/icons';
import { weapon, WEAPON_BOX } from '../render/art/weapons';
import type { RewardedAds } from '../services/ads';
import { el } from './hud';

/** Carta da arma de herói, com a partida parada. "Agora não" tem o mesmo tamanho do botão do anúncio. */
export class WeaponScreen {
  readonly root = el('div', 'armory');
  /** `true` só quando o anúncio foi visto até o fim. */
  onDone: (got: boolean) => void = () => {};
  private watching = false;

  constructor(private readonly ads: RewardedAds) {
    this.root.setAttribute('role', 'dialog');
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(hero: HeroId): void {
    const spec = weaponOf(hero);
    const card = el(
      'div',
      'card arm-card',
      `<div class="arm-pic" style="--c:${spec.color}"><i></i></div>
      <div class="arm-say"><small>${t('weaponTitle')}</small><h2>${weaponName(hero)}</h2>
      <ul>${weaponPerks(hero).map((p) => `<li>${p}</li>`).join('')}</ul></div>
      <div class="arm-pair"><button class="cta watch">${this.ads.none ? iconSvg('weapon') : iconSvg('ad')}<span>${t(this.ads.none ? 'weaponTake' : 'weaponWatch')}</span></button><button class="lang no">${t('weaponNo')}</button></div>
      <p>${t('weaponNote')}${this.ads.demo ? ` <b>${t('adDemo')}</b>` : ''}</p>`,
    );
    card.querySelector('.arm-pic')!.append(picture(hero, 170));
    (card.querySelector('.watch') as HTMLButtonElement).onclick = () => void this.watch();
    (card.querySelector('.no') as HTMLButtonElement).onclick = () => this.close(false);
    this.root.setAttribute('aria-label', t('weaponTitle'));
    this.root.replaceChildren(card);
    this.root.classList.add('on');
  }

  /** Fecha sem pegar. Com o anúncio na tela, quem fecha é o botão do anúncio. */
  back(): void {
    if (this.isOpen && !this.watching) this.close(false);
  }
  /** A partida saiu de cena: some sem avisar ninguém. */
  drop(): void {
    this.root.classList.remove('on');
  }

  private async watch(): Promise<void> {
    if (this.watching) return;
    this.watching = true;
    const end = await this.ads.show().catch(() => 'none' as const);
    this.watching = false;
    if (!this.isOpen) return;
    // Sem anúncio para mostrar, a carta fica: a arma não se perde por falta de internet.
    if (end === 'none') this.root.querySelector('.card > p')!.textContent = t('adNone');
    else this.close(end === 'seen');
  }
  private close(got: boolean): void {
    this.root.classList.remove('on');
    this.onDone(got);
  }
}

/** A arma desenhada num quadro da página, com `px` pontos por célula. */
function picture(hero: HeroId, px: number): HTMLCanvasElement {
  const [x0, y0, x1, y1] = WEAPON_BOX;
  const canvas = el('canvas', '');
  canvas.width = Math.ceil((x1 - x0) * px);
  canvas.height = Math.ceil((y1 - y0) * px);
  const c = canvas.getContext('2d')!;
  c.scale(px, px);
  c.translate(-x0, -y0);
  weapon(c, hero);
  return canvas;
}
