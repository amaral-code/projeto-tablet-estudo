import { TICK_RATE } from '../config/balance';
import { t } from '../i18n';
import { iconSvg, type IconId } from '../render/art/icons';
import { bossIcon } from '../render/art/itemIcons';
import { bossUnit } from '../sim/boss';
import { inside } from '../sim/disasters';
import { mateOf } from '../sim/team';
import { NEUTRAL, type Match, type Unit } from '../sim/types';
import { heroOf } from '../sim/units';
import { el } from './hud';

/** Até que distância o item forte ganha placa, em passos. Longe demais seria só mais uma coisa na tela. */
const RARE_NEAR = 30;
/** Desastre mais longe que isto fica só no mapinha, com o tempo que falta. */
const STORM_NEAR = 40;
/** Espaço que os botões e o placar ocupam em volta, em pixels: a placa nunca fica debaixo deles. */
const EDGE = { side: 46, top: 150, bottom: 118 };
const EDGE_LOW = { side: 74, top: 92, bottom: 74 };

/** Quanto tempo a placa da casa fica depois do último golpe, em segundos, e a partir de quantos passos ela faz falta. */
const HOME_HOLD = 4;
const HOME_FAR = 6;

/** Tesouro guardado: mais longe que isto ele fica só no mapinha. */
const HOARD_NEAR = 34;
const SHIP_NEAR = 44;
const TATU_NEAR = 26;

type PinId = 'storm' | 'boss' | 'rare' | 'home' | 'hoard' | 'flame' | 'mate' | 'ship' | 'tatu';
interface Pin {
  box: HTMLElement;
  icon: HTMLElement;
  arrow: HTMLElement;
  text: HTMLElement;
  last: string;
  drawn: string;
  /** Metade da largura da frase, para ela nunca sair da tela. */
  half: number;
}

/** De onde a câmera olha: onde um ponto do mapa cai na tela, em pixels de CSS. */
export type ToScreen = (x: number, y: number) => { x: number; y: number };

/**
 * Placas de aviso: dizem para que lado fica o desastre, o chefe e o item forte, a quantos passos e em quanto tempo, sem
 * abrir o mapa. Fora da tela a placa anda pela borda com uma seta; dentro da tela ela pousa em cima do lugar.
 */
export class Pins {
  readonly root = el('div', 'signs');
  private readonly pins: Record<PinId, Pin>;
  private low = 0;

  constructor() {
    const make = (id: PinId): Pin => {
      const box = el('div', `sign ${id}`);
      const arrow = el('i', '');
      const icon = el('span', '');
      const text = el('b', '');
      box.append(arrow, icon, text);
      this.root.append(box);
      return { box, icon, arrow, text, last: '', drawn: '', half: 0 };
    };
    this.pins = { rare: make('rare'), storm: make('storm'), boss: make('boss'), hoard: make('hoard'), ship: make('ship'), tatu: make('tatu'), mate: make('mate'), flame: make('flame'), home: make('home') };
  }

  update(m: Match, hero: Unit, to: ToScreen, wide: number, high: number, low: number): void {
    this.low = low;
    const d = m.disaster;
    if (d) {
      const wait = Math.ceil((d.from - m.tick) / TICK_RATE);
      // A onda não tem um centro: a placa aponta para a parte mais perto dela.
      const x = d.kind === 'tsunami' ? Math.min(d.box[2] - 1, Math.max(d.box[0] + 1, hero.x)) : d.x;
      const y = d.kind === 'tsunami' ? Math.min(d.box[3] - 1, Math.max(d.box[1] + 1, hero.y)) : d.y;
      // Dentro da área a faixa vermelha e a trilha verde já dizem tudo, e na base, que a onda não toma, o herói está a salvo:
      // nos dois casos a placa só tapava o rosto dele.
      const far = steps(x, y, hero);
      if (far > STORM_NEAR || far < 2 || inside(m, d, hero.x, hero.y)) this.hide('storm');
      else this.place('storm', `d-${d.kind}`, x, y, wait > 0 ? wait : null, hero, to, wide, high);
    } else this.hide('storm');

    // A casa apanhando longe do herói: para que lado correr e quanto ela ainda aguenta.
    const house = m.sites[m.empires[hero.owner].throneSite];
    const struck = house.owner === hero.owner && house.lastHit > 0 && m.tick - house.lastHit < HOME_HOLD * TICK_RATE;
    if (struck && steps(house.x, house.y, hero) > HOME_FAR) this.place('home', 'house', house.x, house.y, null, hero, to, wide, high, `${Math.max(1, Math.ceil((house.hp / house.maxHp) * 100))}%`);
    else this.hide('home');

    const b = m.boss;
    if (b) {
      const u = bossUnit(m);
      const at = u ?? b;
      const wait = b.unit < 0 ? Math.max(1, Math.ceil((b.from - m.tick) / TICK_RATE)) : null;
      if (b.unit < 0 || u) this.place('boss', bossIcon(b.kind), at.x, at.y - (u ? 2.6 : 0), wait, hero, to, wide, high);
      else this.hide('boss');
    } else this.hide('boss');

    const g = m.hoard;
    if (g && steps(g.x, g.y, hero) <= HOARD_NEAR) this.place('hoard', 'hoard', g.x, g.y - 1.2, null, hero, to, wide, high);
    else this.hide('hoard');

    // Fantasma: para que lado fica a chama. Senão, o parceiro caído ou chamando.
    const mine = m.fallen.find((f) => f.empire === hero.owner);
    if (mine && !hero.alive && m.tick >= mine.at) this.place('flame', 'flame', mine.x, mine.y - 1, null, hero, to, wide, high);
    else this.hide('flame');
    const mate = mateOf(m, hero.owner);
    const down = mate >= 0 ? m.fallen.find((f) => f.empire === mate && !f.lost && f.bodyX >= 0) : undefined;
    const pal = mate >= 0 ? heroOf(m, mate) : null;
    if (down && hero.alive) this.place('mate', 'heart', down.bodyX, down.bodyY - 1.2, null, hero, to, wide, high);
    else if (pal?.alive && m.tick < m.empires[mate].callUntil) this.place('mate', 'call', pal.x, pal.y - 2, null, hero, to, wide, high);
    else this.hide('mate');
    const s = m.ship;
    if (s && s.owner === NEUTRAL && steps(s.x, s.y, hero) <= SHIP_NEAR) this.place('ship', 'ship', s.x, s.y - 2, null, hero, to, wide, high);
    else this.hide('ship');
    if (m.tatu && steps(m.tatu.x, m.tatu.y, hero) <= TATU_NEAR) this.place('tatu', 'tatu', m.tatu.x, m.tatu.y - 0.8, null, hero, to, wide, high);
    else this.hide('tatu');

    const o = m.orbs.find((k) => k.kind === 'rare');
    if (o && steps(o.x, o.y, hero) <= RARE_NEAR) this.place('rare', `r-${o.item!}`, o.x, o.y - 1, null, hero, to, wide, high);
    else this.hide('rare');
  }

  private place(id: PinId, icon: IconId, x: number, y: number, wait: number | null, hero: Unit, to: ToScreen, wide: number, high: number, life = ''): void {
    const p = this.pins[id];
    const far = steps(x, y, hero);
    const say = `${wait === null ? '' : `${wait}s`}|${far}|${life}`;
    if (p.drawn !== icon) {
      p.drawn = icon;
      p.icon.innerHTML = iconSvg(icon);
    }
    if (p.last !== say) {
      const longer = p.last.length !== say.length;
      p.last = say;
      p.text.textContent = [life, wait === null ? '' : `${wait} s`, far < 1 ? '' : far === 1 ? t('pinStep') : t('pinSteps', { n: far })].filter(Boolean).join(' · ');
      p.box.classList.toggle('soon', wait !== null || life !== '');
      // Medir obriga o navegador a refazer a página: só quando o texto muda de tamanho.
      if (longer) p.half = 0;
    }
    const edge = high < 520 ? EDGE_LOW : EDGE;
    const at = to(x, y);
    const left = edge.side;
    const right = wide - edge.side;
    const top = high < 520 ? edge.top : Math.max(edge.top, this.low + 38);
    const bottom = high - edge.bottom;
    // A elipse foge dos cantos, onde ficam os botões.
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const rx = (right - left) / 2;
    const ry = (bottom - top) / 2;
    const dx = at.x - cx;
    const dy = at.y - cy;
    const out = Math.sqrt((dx / rx) * (dx / rx) + (dy / ry) * (dy / ry));
    const off = out > 1;
    // O chefe é grande: com um pedaço dele à vista, a placa só repetiria.
    if (id === 'boss' && wait === null && at.x > 0 && at.x < wide && at.y > -30 && at.y < high) return this.hide(id);
    if (id === 'ship' && at.x > -20 && at.x < wide + 20 && at.y > 0 && at.y < high) return this.hide(id);
    // Já dá para ver o chefe ou o item: a placa só taparia. Lugar que ainda vai acontecer continua marcado.
    if (!off && wait === null && id !== 'storm') return this.hide(id);
    const px = off ? cx + dx / out : at.x;
    const py = off ? cy + dy / out : at.y - 34;
    p.box.classList.add('on');
    p.half ||= p.text.offsetWidth / 2;
    // O nome fica do lado contrário ao da seta.
    p.box.classList.toggle('up', !off || dy / out > ry * 0.35);
    p.text.style.marginLeft = `${Math.round(Math.max(0, p.half + 6 - px) - Math.max(0, px + p.half + 6 - wide))}px`;
    p.box.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    p.arrow.style.transform = `rotate(${off ? Math.atan2(dy, dx) : Math.PI / 2}rad)`;
  }

  private hide(id: PinId): void {
    const p = this.pins[id];
    if (p.box.classList.contains('on')) p.box.classList.remove('on');
  }
  clear(): void {
    for (const id of Object.keys(this.pins) as PinId[]) this.hide(id);
  }
}

export function steps(x: number, y: number, hero: { x: number; y: number }): number {
  return Math.round(Math.sqrt((x - hero.x) * (x - hero.x) + (y - hero.y) * (y - hero.y)));
}
