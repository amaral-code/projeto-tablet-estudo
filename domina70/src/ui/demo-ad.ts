import { SHOP } from '../config/shop';
import { t } from '../i18n';
import type { AdEnd, RewardedAds } from '../services/ads';
import { el } from './hud';

/** Lugar onde o anúncio de verdade vai entrar no aplicativo. Diz na tela que é demonstração e fecha quando a pessoa quiser. */
export class DemoAds implements RewardedAds {
  readonly demo = true;
  readonly none = false;
  constructor(private readonly root: HTMLElement) {}

  show(): Promise<AdEnd> {
    return new Promise((done) => {
      const box = el(
        'div',
        'ad',
        `<div class="ad-top"><b>${t('adDemo')}</b><span></span><button class="ad-close" aria-label="${t('close')}">×</button></div><p>${t('adDemoText')}</p><div class="ad-bar"><i></i></div>`,
      );
      box.setAttribute('role', 'dialog');
      box.addEventListener('pointerdown', (e) => e.stopPropagation());
      const left = box.querySelector('span')!;
      const bar = box.querySelector('i')!;
      const begin = performance.now();
      const seen = () => (performance.now() - begin) / 1000;
      const end = (ok: boolean) => {
        clearInterval(timer);
        box.remove();
        done(ok ? 'seen' : 'closed');
      };
      const tick = () => {
        const s = seen();
        const rest = Math.max(0, Math.ceil(SHOP.demoAdSec - s));
        left.textContent = rest > 0 ? t('adRest', { sec: rest }) : '';
        bar.style.width = `${Math.min(100, (s / SHOP.demoAdSec) * 100)}%`;
        if (s >= SHOP.demoAdSec) end(true);
      };
      const timer = setInterval(tick, 100);
      tick();
      box.querySelector('button')!.onclick = () => end(false);
      this.root.append(box);
    });
  }
}
