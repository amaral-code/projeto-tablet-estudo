import { RELIC_RULES, RELICS, type RelicId } from '../config/relics';
import { t } from '../i18n';
import { comboName, relicName, relicText } from '../i18n/names';
import { tone } from '../render/art/brush';
import { iconSvg } from '../render/art/icons';
import { comboWith } from '../sim/relics';
import type { Empire } from '../sim/types';
import { el } from './hud';

/** Toque que já vinha do jogo não pode escolher uma carta sem querer. */
const GUARD_MS = 420;

/** As três cartas. Com a partida parada ocupam a tela; sem pausa, viram uma faixa estreita com o tempo correndo. */
export class RelicScreen {
  readonly root = el('div', 'relics');
  onPick: (card: number, ms: number) => void = () => {};
  onSwap: () => void = () => {};
  private openedAt = 0;
  private cards: readonly RelicId[] = [];
  private swapButton: HTMLButtonElement | null = null;
  private bar: HTMLElement | null = null;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen || e.repeat) return;
      const slot = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (slot >= 0) this.pick(slot);
      else if (e.code === 'KeyR') this.swap();
    });
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(e: Empire, hurry: boolean): void {
    this.cards = e.offer!.cards.slice();
    this.openedAt = performance.now();
    const list = el('div', 'relic-list');
    this.cards.forEach((id, i) => list.append(this.card(e, id, i)));
    const head = el('header', '', `<h2>${t('relicTitle')}</h2><p>${t(e.relics.length > 0 ? 'relicSub' : 'relicFirst')}</p>`);
    this.bar = el('div', 'relic-time', '<i></i>');
    this.swapButton = null;
    const parts: HTMLElement[] = [head, this.bar, list];
    if (!e.swapped) {
      const can = e.coin >= RELIC_RULES.swapCoin;
      this.swapButton = el('button', 'relic-swap', `${iconSvg('swap')}<span>${t('relicSwap')}</span><em>${iconSvg('coin')}${RELIC_RULES.swapCoin}</em><kbd>R</kbd>`);
      this.swapButton.disabled = !can;
      if (!can) this.swapButton.title = t('relicSwapNeed', { n: RELIC_RULES.swapCoin });
      this.swapButton.onclick = () => this.swap();
      parts.push(this.swapButton);
    }
    if (e.relics.length > 0) parts.push(el('div', 'relic-mine', `<small>${t('relicMine')}</small>${e.relics.map((r) => `<span>${iconSvg(`r-${r}`)}</span>`).join('')}`));
    this.root.replaceChildren(...parts);
    this.root.classList.toggle('hurry', hurry);
    this.root.classList.add('on');
  }

  close(): void {
    this.root.classList.remove('on');
  }

  /** Tempo que resta, de 1 a 0, só no modo sem pausa. */
  setTime(part: number): void {
    if (this.bar) (this.bar.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, part))})`;
  }

  private card(e: Empire, id: RelicId, i: number): HTMLButtonElement {
    const { color, family } = RELICS[id];
    const combo = comboWith(e, id);
    const b = el(
      'button',
      `relic ${family}`,
      `<span class="plate"><i></i>${iconSvg(`r-${id}`, 8)}</span><span class="say"><b>${relicName(id)}</b><span>${relicText(id)}</span></span>${combo ? `<em>${iconSvg(`c-${combo}`)}${t('relicMakes', { combo: comboName(combo) })}</em>` : ''}<kbd>${i + 1}</kbd>`,
    );
    b.style.setProperty('--c', tone(color, 0.55));
    b.style.setProperty('--d', color);
    b.style.animationDelay = `${i * 60}ms`;
    b.onclick = () => this.pick(i);
    return b;
  }

  private pick(i: number): void {
    const ms = Math.round(performance.now() - this.openedAt);
    if (!this.isOpen || ms < GUARD_MS || !this.cards[i]) return;
    this.close();
    this.onPick(i, ms);
  }
  private swap(): void {
    if (!this.isOpen || !this.swapButton || this.swapButton.disabled || performance.now() - this.openedAt < GUARD_MS) return;
    this.swapButton.disabled = true;
    this.onSwap();
  }
}
