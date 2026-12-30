import { isGhost } from '../sim/ghost';
import { allied } from '../sim/team';
import { EMPIRE_LOOKS } from '../config/empires';
import { DISASTER_IDS, type DisasterId } from '../config/disasters';
import type { StormCall } from '../config/items';
import { growth } from '../game/growth';
import type { Session } from '../game/session';
import { t } from '../i18n';
import { disasterName, rareName, speciesName } from '../i18n/names';
import { iconSvg, symbolSvg } from '../render/art/icons';
import { bossIcon } from '../render/art/itemIcons';
import { Chart } from '../render/chart';
import { bossUnit } from '../sim/boss';
import { aimArea } from '../sim/disasters';
import { heroOf } from '../sim/units';
import { el, empireTag } from './hud';

/** Pontos por célula do mapa grande: o que a tela mostra, sem passar do que um celular fraco pinta num instante. */
export const sharp = (w: number) => Math.min(12, Math.max(5, Math.round((Math.min(innerWidth, innerHeight * 0.8) * devicePixelRatio) / w)));

/** O mapa inteiro, com a partida parada: de quem é cada terra, quem cresceu e onde estão os pontos. */
export class MapScreen {
  readonly root = el('div', 'bigmap');
  onClose: () => void = () => {};
  /** Desastre guardado: qual e onde. */
  onStorm: (call: StormCall) => void = () => {};

  constructor() {
    this.root.setAttribute('role', 'dialog');
    // Tocar fora do mapa fecha. Mirando um desastre, não: seria fácil perder a mira sem querer.
    this.root.addEventListener('click', (e) => {
      const at = e.target as HTMLElement;
      if (!this.root.classList.contains('aim') && (at === this.root || at.classList.contains('map-frame'))) this.close();
    });
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  /** `aim`: em vez de só olhar, a pessoa escolhe o desastre e toca onde ele vai cair. */
  open(s: Session, me: number, names: readonly string[], aim = false): void {
    const m = s.match;
    const { list, fresh } = growth(s);
    const { w, h } = m.map;

    const canvas = el('canvas', '');
    const mini = new Chart(canvas, m, fresh, sharp(w));
    for (const o of m.orbs) if (o.kind === 'power') mini.icon('orb', o.x, o.y, 4);
    if (m.merchant) mini.icon('merchant', m.merchant.x, m.merchant.y, 7);
    if (m.disaster) mini.icon(`d-${m.disaster.kind}`, m.disaster.x, m.disaster.y, 12);
    for (const o of m.orbs) if (o.kind === 'weapon') mini.icon('weapon', o.x, o.y, 7.5);
    if (m.hoard) mini.icon('hoard', m.hoard.x, m.hoard.y, 6);
    for (const o of m.orbs) if (o.kind === 'gift') mini.icon('gift', o.x, o.y, 4.2);
    const rare = m.orbs.find((o) => o.kind === 'rare');
    if (rare) mini.icon(`r-${rare.item!}`, rare.x, rare.y, 7.5);
    if (m.ship) mini.icon('ship', m.ship.x, m.ship.y, 10);
    if (m.tatu) mini.icon('tatu', m.tatu.x, m.tatu.y, 6.5);
    if (m.portals) for (const p of m.portals.ends) mini.icon('portal', p.x, p.y, 7);
    const flames = m.fallen.filter((f) => allied(m, f.empire, me) && m.tick >= f.at);
    for (const f of flames) mini.icon('flame', f.x, f.y, 8);
    const boss = m.boss && (bossUnit(m) ?? (m.boss.unit < 0 ? m.boss : null));
    if (boss) mini.icon(bossIcon(m.boss!.kind), boss.x, boss.y, 11);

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
    if (hero.alive || isGhost(m, me)) {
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
        return `<li class="${allied(m, g.id, me) ? 'me' : ''}${g.alive ? '' : ' out'}"><i style="--c:${l.color};--d:${l.dark}">${symbolSvg(l.symbol)}</i><span>${names[g.id]}</span><b>${Math.floor(g.pct)}%</b>${move}</li>`;
      })
      .join('');
    const key: [string, string][] = [[`<i class="fresh"></i>`, t('mapFresh')]];
    if (m.orbs.some((o) => o.kind === 'power')) key.push([iconSvg('orb'), t('mapOrbs')]);
    if (m.orbs.some((o) => o.kind === 'weapon')) key.push([iconSvg('weapon'), t('mapWeapon')]);
    if (m.merchant) key.push([iconSvg('merchant'), t('mapMerchant')]);
    if (m.disaster) key.push([iconSvg(`d-${m.disaster.kind}`), disasterName(m.disaster.kind)]);
    if (m.orbs.some((o) => o.kind === 'gift')) key.push([iconSvg('gift'), t('mapGift')]);
    if (m.hoard) key.push([iconSvg('hoard'), t('mapHoard')]);
    if (m.ship) key.push([iconSvg('ship'), t('mapShip')]);
    if (m.portals) key.push([iconSvg('portal'), t('mapPortals')]);
    if (m.tatu) key.push([iconSvg('tatu'), t('mapTatu')]);
    if (flames.length) key.push([iconSvg('flame'), t('mapFlame')]);
    if (rare) key.push([iconSvg(`r-${rare.item!}`), rareName(rare.item!)]);
    if (boss) key.push([iconSvg(bossIcon(m.boss!.kind)), speciesName(m.boss!.kind, true)]);

    const top = el('header', '', `<h2>${t(aim ? 'aimTitle' : 'mapTitle')}</h2><button class="map-close" aria-label="${t('close')}">×</button>`);
    top.querySelector('button')!.onclick = () => this.close();
    const side = aim ? this.aimer(s, sheet) : el('aside', '', `<p>${t('mapGrow')}</p><ol>${rows}</ol><ul>${key.map(([i, n]) => `<li>${i}${n}</li>`).join('')}</ul>`);
    const frame = el('div', 'map-frame');
    frame.append(sheet);
    this.root.replaceChildren(top, frame, side);
    this.root.setAttribute('aria-label', t('mapTitle'));
    this.root.classList.toggle('aim', aim);
    this.root.classList.add('on');
  }

  /** Os desastres para escolher, a área marcada no mapa onde o dedo tocar, e um botão que solta. */
  private aimer(s: Session, sheet: HTMLElement): HTMLElement {
    const m = s.match;
    const { w, h } = m.map;
    let kind: DisasterId = 'meteoros';
    let at: { x: number; y: number } | null = null;
    const mark = el('div', 'aim-mark');
    sheet.append(mark);
    const side = el('aside', 'aimer');
    const paint = () => {
      const pick = DISASTER_IDS.map((id) => `<button data-kind="${id}" class="${id === kind ? 'on' : ''}" aria-pressed="${id === kind}">${iconSvg(`d-${id}`)}<span>${disasterName(id)}</span></button>`).join('');
      side.innerHTML = `<div class="aim-kinds" role="group">${pick}</div><button class="cta fire"${at ? '' : ' disabled'}>${t(at ? 'aimFire' : 'aimTap')}</button><small>${t('aimWarn', { sec: m.cfg.disasters.warnSec })}</small>`;
      for (const b of side.querySelectorAll<HTMLButtonElement>('.aim-kinds button')) {
        b.onclick = () => {
          kind = b.dataset.kind as DisasterId;
          paint();
        };
      }
      (side.querySelector('.fire') as HTMLButtonElement).onclick = () => {
        if (!at) return;
        const call = { kind, x: at.x, y: at.y };
        this.close();
        this.onStorm(call);
      };
      mark.classList.toggle('on', at !== null);
      if (!at) return;
      const a = aimArea(m, kind, at);
      const [x0, y0, x1, y1] = a.radius ? [at.x - a.radius, at.y - a.radius, at.x + a.radius, at.y + a.radius] : a.box;
      mark.classList.toggle('disc', a.radius > 0);
      mark.style.left = `${(x0 / w) * 100}%`;
      mark.style.top = `${(y0 / h) * 100}%`;
      mark.style.width = `${((x1 - x0) / w) * 100}%`;
      mark.style.height = `${((y1 - y0) / h) * 100}%`;
      mark.innerHTML = iconSvg(`d-${kind}`);
    };
    sheet.onclick = (ev) => {
      const box = sheet.getBoundingClientRect();
      at = { x: ((ev.clientX - box.left) / box.width) * w, y: ((ev.clientY - box.top) / box.height) * h };
      paint();
    };
    paint();
    return side;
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
