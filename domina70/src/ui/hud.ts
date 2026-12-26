import { EMPIRE_LOOKS, type EmpireLook } from '../config/empires';
import { t } from '../i18n';
import { iconSvg, symbolSvg } from '../render/art/icons';
import { Miniature } from '../render/miniature';
import { soldierCap } from '../sim/pads';
import { share } from '../sim/territory';
import { secondsLeft } from '../sim/match';
import type { Match } from '../sim/types';
import { heroOf } from '../sim/units';
import type { Hint } from './guide';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function empireName(id: number): string {
  return EMPIRE_LOOKS[id].name || t('you');
}
/** Nome com a etiqueta BOT: ninguém confunde bot com pessoa. */
export function empireTag(id: number, bot: boolean): string {
  const l = EMPIRE_LOOKS[id];
  return `<b class="tag" style="--c:${l.color};--d:${l.dark}">${symbolSvg(l.symbol)}${empireName(id)}${bot ? `<em>${t('bot')}</em>` : ''}</b>`;
}

/** Placar da partida: porcentagem grande, corrida até 70%, recursos, tempo, minimapa, dica e avisos. */
export class Hud {
  readonly root = el('div', 'hud');
  readonly pauseButton = el('button', 'pause', '<i></i><i></i>');
  private readonly race = el('div', 'race');
  private readonly bars: HTMLElement[] = [];
  private readonly pct = el('div', 'pct', '<strong>0</strong><span>%</span>');
  private readonly goal = el('div', 'goal-text');
  private readonly clock = el('div', 'clock');
  private readonly res: Record<'wood' | 'stone' | 'food' | 'soldier' | 'wolf', HTMLElement>;
  private readonly hint = el('div', 'hint');
  private readonly toasts = el('div', 'toasts');
  private readonly map = el('canvas', 'minimap');
  private mini: Miniature | null = null;
  private hintKey = '';
  private last: Record<string, string> = {};
  private slow = 0;
  private toastKeys = new Map<string, number>();

  constructor(looks: readonly EmpireLook[]) {
    const box = (id: 'wood' | 'stone' | 'food' | 'soldier' | 'wolf') => el('div', `res ${id}`, `${iconSvg(id)}<b>0</b>`);
    this.res = { wood: box('wood'), stone: box('stone'), food: box('food'), soldier: box('soldier'), wolf: box('wolf') };
    const left = el('div', 'left');
    left.append(this.res.wood, this.res.stone, this.res.food, this.res.soldier, this.res.wolf);
    const right = el('div', 'right');
    right.append(this.clock, this.map);
    const middle = el('div', 'middle');
    middle.append(this.pct, this.goal, this.hint);
    const row = el('div', 'row');
    row.append(left, middle, right);
    for (const l of looks) {
      const b = el('i', 'lane', symbolSvg(l.symbol));
      b.style.setProperty('--c', l.color);
      b.style.setProperty('--d', l.dark);
      this.bars.push(b);
      this.race.append(b);
    }
    this.race.append(el('u', 'finish', iconSvg('crown')));
    this.root.append(this.race, row, this.toasts, this.pauseButton);
  }

  open(m: Match): void {
    this.mini = new Miniature(this.map, m.map.terrain, m.map.w, m.map.h, 3, EMPIRE_LOOKS);
    this.race.style.setProperty('--goal', `${m.cfg.match.winShare * 100}%`);
    this.goal.textContent = t('ofGoal', { goal: Math.round(m.cfg.match.winShare * 100) });
    this.pauseButton.setAttribute('aria-label', t('pause'));
    this.toasts.replaceChildren();
    this.toastKeys.clear();
    this.hint.className = 'hint';
    this.hintKey = '';
    this.last = {};
    this.slow = 0;
    this.update(m, 0, 1);
  }

  /** Números mudam só quando o valor muda. Minimapa e corrida, quatro vezes por segundo. */
  update(m: Match, me: number, dt: number): void {
    const e = m.empires[me];
    this.text('wood', this.res.wood, String(e.wood));
    this.text('stone', this.res.stone, String(e.stone));
    this.text('food', this.res.food, String(e.food));
    this.text('soldier', this.res.soldier, `${e.soldiers}/${soldierCap(m, me)}`);
    this.text('wolf', this.res.wolf, String(e.wolves));
    this.res.wolf.hidden = e.wolves === 0;
    const pct = String(Math.floor(share(m, me) * 100));
    if (this.last.pct !== pct) {
      const up = Number(pct) > Number(this.last.pct ?? 0);
      this.last.pct = pct;
      this.pct.firstElementChild!.textContent = pct;
      if (up) replay(this.pct, 'bump');
    }
    const s = Math.ceil(secondsLeft(m));
    const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.last.clock !== clock) {
      this.last.clock = clock;
      this.clock.textContent = clock;
      this.clock.classList.toggle('late', s <= 60);
    }

    this.slow -= dt;
    if (this.slow > 0) return;
    this.slow = 0.25;
    // A faixa da pessoa começa à esquerda, os outros vêm do maior para o menor.
    const order = m.empires.filter((o) => o.id !== me).sort((a, b) => b.cells - a.cells);
    this.bars[me].style.order = '0';
    order.forEach((o, i) => (this.bars[o.id].style.order = String(i + 1)));
    for (const o of m.empires) {
      const part = share(m, o.id) * 100;
      this.bars[o.id].style.width = `${part}%`;
      this.bars[o.id].classList.toggle('thin', part < 6);
    }
    this.mini!.paint(m.owner);
    const h = heroOf(m, me);
    if (h.alive) this.mini!.dot(h.x, h.y);
  }

  setHint(h: Hint | null): void {
    const key = h ? h.text : '';
    if (key !== this.hintKey) {
      this.hintKey = key;
      if (h) {
        this.hint.innerHTML = `${iconSvg(h.icon)}<span>${t(h.text)}</span>${h.need ? '<b></b>' : ''}`;
        this.hint.classList.add('on');
        replay(this.hint, 'pop');
      } else this.hint.classList.remove('on');
      this.last.hint = '';
    }
    if (h?.need) this.text('hint', this.hint, `${h.have}/${h.need}`);
  }

  /** Aviso curto. A mesma chave não repete antes de alguns segundos. */
  toast(html: string, kind: 'good' | 'bad' | 'info', key = html, quietSec = 0): void {
    const now = performance.now();
    if ((this.toastKeys.get(key) ?? 0) > now) return;
    this.toastKeys.set(key, now + quietSec * 1000);
    const n = el('div', `toast ${kind}`, html);
    this.toasts.append(n);
    while (this.toasts.children.length > 2) this.toasts.firstElementChild!.remove();
    setTimeout(() => n.remove(), 2600);
  }

  private text(key: string, box: HTMLElement, value: string): void {
    if (this.last[key] === value) return;
    const up = parseInt(value, 10) > parseInt(this.last[key] ?? '0', 10);
    this.last[key] = value;
    box.querySelector('b')!.textContent = value;
    if (up && key !== 'hint') replay(box, 'bump');
  }
}

function replay(e: HTMLElement, cls: string): void {
  e.classList.remove(cls);
  void e.offsetWidth;
  e.classList.add(cls);
}
