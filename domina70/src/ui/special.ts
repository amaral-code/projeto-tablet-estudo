import './special.css';
import { full, PAGE_IDS, PAGES, STICKERS, type PageId, type StickerId } from '../config/album';
import { DAY, dayMap } from '../config/day';
import { MODES } from '../config/modes';
import { dayOf, today } from '../game/day';
import { t } from '../i18n';
import { pageName, palName, stickerName, twistName, twistText } from '../i18n/special';
import { critterTag } from '../render/art/atlas';
import { iconSvg } from '../render/art/icons';
import type { SaveData } from '../services/storage';
import { el } from './hud';

/** O mapa de hoje ainda não foi jogado: a ficha dos especiais mostra a bolinha. */
export const dayWaits = (save: SaveData): boolean => today(save, dayOf(new Date())).plays === 0;
export const albumCount = (save: SaveData): string => `${save.album.length}/${STICKERS.length}`;

/** As duas partidas especiais, cada uma no seu cartão: a noite dos cinco chefes e o mapa de hoje. */
export function specialCard(save: SaveData, play: (what: 'noite' | 'dia') => void, close: () => void): HTMLElement {
  const n = dayOf(new Date());
  const map = dayMap(n);
  const done = today(save, n);
  const min = (id: 'noite' | 'rapida') => t('minutes', { n: MODES[id].cfg.match.durationSec / 60 });
  const card = el(
    'div',
    'card special',
    `<h2>${t('special')}</h2>
    <button class="event day" data-go="dia"><i>${iconSvg('day')}</i><span><b>${t('dayMap')}</b><strong>${twistName(map.twist)}</strong><small>${twistText(map.twist)}</small><em>${done.plays ? t('dayBest', { pct: done.best }) : `${iconSvg('coin')}${t('dayGold', { gold: DAY.gold })}`} · ${min('rapida')}</em></span></button>
    <button class="event night" data-go="noite"><i>${iconSvg('moon')}</i><span><b>${t('bossNight')}</b><small>${t('bossNightInfo')}</small><em>${min('noite')}</em></span></button>
    <button class="lang go-back">${t('back')}</button>`,
  );
  for (const b of card.querySelectorAll<HTMLButtonElement>('.event')) b.onclick = () => play(b.dataset.go as 'noite' | 'dia');
  card.querySelector<HTMLButtonElement>('.go-back')!.onclick = close;
  return card;
}

/** O álbum. Figura que falta é só a sombra; página cheia deixa escolher o filhote. */
export function albumCard(save: SaveData, change: () => void, close: () => void): HTMLElement {
  const card = el('div', 'card album', '');
  const paint = () => {
    const page = (id: PageId) => {
      const { stickers, gold, pal } = PAGES[id];
      const have = stickers.filter((s) => save.album.includes(s)).length;
      const ready = full(save, id);
      const spot = (s: StickerId) => {
        const got = save.album.includes(s);
        return `<li class="${got ? 'got' : ''}">${critterTag(s)}<small>${got ? stickerName(s) : id === 'maravilhas' ? stickerName(s) : '?'}</small></li>`;
      };
      const prize = ready
        ? `<button class="pal${save.pal === pal ? ' on' : ''}" data-pal="${pal}" aria-pressed="${save.pal === pal}">${critterTag(pal)}<b>${t(save.pal === pal ? 'palOn' : 'palTake')}</b></button>`
        : `<p class="pays">${iconSvg('coin')}${gold} + ${palName(pal)}</p>`;
      return `<section class="${ready ? 'ready' : ''}"><h3>${pageName(id)}<em>${have}/${stickers.length}</em></h3><ul>${stickers.map(spot).join('')}</ul>${prize}</section>`;
    };
    card.innerHTML = `<h2>${t('album')} <em>${albumCount(save)}</em></h2><p class="hush">${t('albumInfo')}</p>${PAGE_IDS.map(page).join('')}<button class="cta">${t('done')}</button>`;
    card.querySelector<HTMLButtonElement>('.cta')!.onclick = close;
    for (const b of card.querySelectorAll<HTMLButtonElement>('.pal')) {
      b.onclick = () => {
        const pal = PAGE_IDS.map((p) => PAGES[p].pal).find((p) => p === b.dataset.pal)!;
        save.pal = save.pal === pal ? null : pal;
        change();
        paint();
      };
    }
    // A pintura vem de quem mostra o cartão: refeito por dentro, ele pede de novo.
    card.dispatchEvent(new Event('paint'));
  };
  paint();
  return card;
}
