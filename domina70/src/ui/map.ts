import { EMPIRE_LOOKS } from '../config/empires';
import { growth } from '../game/growth';
import type { Session } from '../game/session';
import { t } from '../i18n';
import { disasterName } from '../i18n/names';
import { iconSvg, symbolSvg } from '../render/art/icons';
import { Chart } from '../render/chart';
import { heroOf } from '../sim/units';
import { el, empireTag } from './hud';

/** Pontos por célula do mapa grande: o que a tela mostra, sem passar do que um celular fraco pinta num instante. */
const sharp = (w: number) => Math.min(9, Math.max(5, Math.round((Math.min(innerWidth, innerHeight * 0.8) * devicePixelRatio) / w)));

/** O mapa inteiro, com a partida parada: de quem é cada terra, quem cresceu e onde estão os pontos. */
export class MapScreen {
  readonly root = el('div', 'bigmap');
  onClose: () => void = () => {};

  constructor() {
    this.root.setAttribute('role', 'dialog');
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(s: Session, me: number, names: readonly string[]): void {
    const m = s.match;
    const { list, fresh } = growth(s);
    const { w, h } = m.map;

    const canvas = el('canvas', '');
    const mini = new Chart(canvas, m, fresh, sharp(w));
    for (const e of m.empires) if (e.alive) mini.icon('house', m.sites[e.throneSite].x, m.sites[e.throneSite].y, 6.5);
    for (const o of m.orbs) if (o.kind === 'power') mini.icon('orb', o.x, o.y, 5);
    if (m.merchant) mini.icon('merchant', m.merchant.x, m.merchant.y, 7);
    if (m.disaster) mini.icon(`d-${m.disaster.kind}`, m.disaster.x, m.disaster.y, 12);
    for (const o of m.orbs) if (o.kind === 'weapon') mini.icon('weapon', o.x, o.y, 7.5);
    for (const o of m.orbs) if (o.kind === 'gift') mini.icon('gift', o.x, o.y, 5);

    const sheet = el('div', 'sheet');
    sheet.style.setProperty('--w', String(w));
    sheet.style.setProperty('--h', String(h));
    sheet.append(canvas);
    for (const e of m.empires) {
      if (!e.alive) continue;
      const home = m.sites[e.throneSite];
      const tag = el('span', `home${e.id === me ? ' me' : ''}`, empireTag(e.id, names[e.id]));
      // Nome de quem mora na beirada não sai do mapa.
      const x = (home.x / w) * 100;
      tag.style.left = `${x}%`;
      tag.style.top = `${(home.y / h) * 100}%`;
      tag.style.setProperty('--shift', `${-Math.min(85, Math.max(15, x))}%`);
      sheet.append(tag);
    }
    const hero = heroOf(m, me);
    if (hero.alive) {
      const dot = el('i', 'here');
      dot.style.left = `${(hero.x / w) * 100}%`;
      dot.style.top = `${(hero.y / h) * 100}%`;
      sheet.append(dot);
    }

    const rows = list
      .map((g) => {
        const l = EMPIRE_LOOKS[g.id];
        const v = Math.round(g.change * 10) / 10;
        const say = new Intl.NumberFormat(document.documentElement.lang || 'pt', { maximumFractionDigits: 1 }).format(Math.abs(v));
        const move = !g.alive ? `<em>${t('mapFell')}</em>` : v === 0 ? '<em>=</em>' : `<em class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '▲' : '▼'} ${say}%</em>`;
        return `<li class="${g.id === me ? 'me' : ''}${g.alive ? '' : ' out'}"><i style="--c:${l.color};--d:${l.dark}">${symbolSvg(l.symbol)}</i><span>${names[g.id]}</span><b>${Math.floor(g.pct)}%</b>${move}</li>`;
      })
      .join('');
    const key: [string, string][] = [[`<i class="fresh"></i>`, t('mapFresh')]];
    if (m.orbs.some((o) => o.kind === 'power')) key.push([iconSvg('orb'), t('mapOrbs')]);
    if (m.orbs.some((o) => o.kind === 'weapon')) key.push([iconSvg('weapon'), t('mapWeapon')]);
    if (m.merchant) key.push([iconSvg('merchant'), t('mapMerchant')]);
    if (m.disaster) key.push([iconSvg(`d-${m.disaster.kind}`), disasterName(m.disaster.kind)]);
    if (m.orbs.some((o) => o.kind === 'gift')) key.push([iconSvg('gift'), t('mapGift')]);

    const top = el('header', '', `<h2>${t('mapTitle')}</h2><button class="map-close" aria-label="${t('close')}">×</button>`);
    top.querySelector('button')!.onclick = () => this.close();
    const side = el('aside', '', `<p>${t('mapGrow')}</p><ol>${rows}</ol><ul>${key.map(([i, n]) => `<li>${i}${n}</li>`).join('')}</ul>`);
    // Tocar fora do quadro também fecha.
    const frame = el('div', 'map-frame');
    frame.append(sheet);
    this.root.replaceChildren(top, frame, side);
    this.root.setAttribute('aria-label', t('mapTitle'));
    this.root.classList.add('on');
  }

  close(): void {
    if (!this.isOpen) return;
    this.drop();
    this.onClose();
  }
  drop(): void {
    this.root.classList.remove('on');
    // O quadro grande só ocupa memória enquanto está à vista.
    const c = this.root.querySelector('canvas');
    if (c) c.width = 0;
    this.root.replaceChildren();
  }
}
