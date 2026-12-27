import { TICK_RATE } from '../config/balance';
import { ITEM_IDS, type ItemId } from '../config/items';
import { t } from '../i18n';
import { itemName, itemText } from '../i18n/names';
import { iconSvg } from '../render/art/icons';
import { wareTag } from '../render/art/wares';
import { canStorm, canUse, nearestWild } from '../sim/items';
import { heroOf } from '../sim/units';
import type { Match } from '../sim/types';
import { el } from './hud';

/** Mochila da partida: os consumíveis que a pessoa tem e o desastre guardado. Abre com o jogo parado. */
export class BagScreen {
  readonly root = el('div', 'bagbox');
  onUse: (item: ItemId) => void = () => {};
  onAim: () => void = () => {};
  onClose: () => void = () => {};

  constructor() {
    this.root.setAttribute('role', 'dialog');
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(m: Match, me: number, count: (item: ItemId) => number): void {
    const e = m.empires[me];
    const left = m.cfg.items.perMatch - e.items.used;
    const wait = Math.ceil((e.items.readyAt - m.tick) / TICK_RATE);
    const can = canUse(m, e);
    const card = el('div', 'card bag-card', `<h2>${t('bag')}</h2><p>${!heroOf(m, me).alive ? t('bagDown') : left <= 0 ? t('bagDone', { n: m.cfg.items.perMatch }) : wait > 0 ? t('bagWait', { sec: wait }) : t('bagInfo', { n: left })}</p>`);
    const list = el('ul', 'bag-list');
    const row = (icon: string, name: string, text: string, n: number, label: string, on: boolean, go: () => void, id: string) => {
      const li = el('li', '', `<span class="slot">${icon}<em>${n}</em></span><span><b>${name}</b>${text}</span>`);
      const b = el('button', 'lang', label);
      b.dataset.item = id;
      b.disabled = !on;
      b.onclick = go;
      li.append(b);
      list.append(li);
    };
    if (e.storms > 0) {
      row(iconSvg('r-totem'), t('bagStorm'), t(m.disaster ? 'bagStormBusy' : 'bagStormText'), e.storms, t('bagAim'), canStorm(m, e), () => {
        this.drop();
        this.onAim();
      }, 'storm');
    }
    for (const id of ITEM_IDS) {
      const n = count(id);
      if (n === 0) continue;
      // Isca sem animal por perto não serve para nada: diz antes de a pessoa tentar.
      const idle = id === 'isca' && !nearestWild(m, heroOf(m, me), m.cfg.items.baitRadius);
      row(wareTag(id), itemName(id), idle ? t('bagNoWild') : itemText(id, m.cfg.items), n, t('bagNow'), can && !idle, () => {
        this.drop();
        this.onUse(id);
      }, id);
    }
    const back = el('button', 'cta', t('resume'));
    back.onclick = () => this.close();
    card.append(list, back);
    this.root.setAttribute('aria-label', t('bag'));
    this.root.replaceChildren(card);
    this.root.classList.add('on');
  }

  close(): void {
    if (!this.isOpen) return;
    this.drop();
    this.onClose();
  }
  drop(): void {
    this.root.classList.remove('on');
  }
}
