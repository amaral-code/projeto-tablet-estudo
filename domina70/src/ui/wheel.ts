import type { Balance } from '../config/balance';
import type { PrizeId } from '../config/disasters';
import { t, type TextId } from '../i18n';
import { prizeName, prizeText } from '../i18n/names';
import { iconSvg, type IconId } from '../render/art/icons';
import type { RewardedAds } from '../services/ads';
import type { Need, Slice } from '../sim/wheel';
import { el } from './hud';

/** Desenho e cor de cada fatia. */
const LOOK: Record<PrizeId, [IconId, string]> = {
  tropa: ['soldier', '#4F8DF7'],
  moedas: ['coin', '#FFC21A'],
  escudo: ['shield', '#9C6BF2'],
  carga: ['crate', '#F2914A'],
  gigante: ['rex', '#F2574A'],
  cura: ['heart', '#FF8FB4'],
  poder: ['orb', '#35C6C0'],
  postos: ['hammer', '#5DBB4C'],
};
const REASON: Record<Need, TextId> = { fallen: 'wheelFallen', storm: 'wheelStorm', house: 'wheelHouse' };
const SPIN_SEC = 4.4;
const TURNS = 5;

export interface WheelView {
  why: Need;
  slices: readonly Slice[];
  free: boolean;
  /** Voltas que restam na partida, contando esta. */
  left: number;
  /** Números desta partida: na rápida o prêmio é menor. */
  cfg: Balance['wheel'];
}

/**
 * Roda da sorte, com a partida parada. A chance de cada prêmio aparece antes do botão e as fatias têm o tamanho dela.
 * O prêmio vem da regra: a roda só gira até ele e para bem dentro da fatia, sem fingir que quase saiu outro.
 */
export class WheelScreen {
  readonly root = el('div', 'fortune');
  /** Pode girar: a volta é de graça ou o anúncio foi visto até o fim. `ad`: houve anúncio. */
  onTurn: (ad: boolean) => void = () => {};
  /** `won`: fechou depois de ganhar. */
  onClose: (won: boolean) => void = () => {};
  /** Cada fatia que passa pelo ponteiro, e o prêmio. */
  onTick: () => void = () => {};
  onPrize: () => void = () => {};
  private step: 'ask' | 'busy' | 'won' = 'ask';
  private view!: WheelView;
  private card = el('div', '');
  private frame = 0;
  private prizeIn = 0;
  private skip = false;

  constructor(private readonly ads: RewardedAds) {
    this.root.setAttribute('role', 'dialog');
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(view: WheelView): void {
    this.view = view;
    this.step = 'ask';
    const { slices, left } = view;
    const { none } = this.ads;
    const free = view.free || none;
    const odds = [...slices].sort((a, b) => b.chance - a.chance);
    this.card = el(
      'div',
      'card spin-card',
      `<div class="wheel">${disc(slices)}<i class="pin"></i><div class="burst"></div></div>
      <div class="spin-say"><h2>${t('wheelTitle')}</h2><p>${t(REASON[view.why])}</p></div>
      <ul class="odds" aria-label="${t('wheelOdds')}">${odds.map((s) => `<li>${iconSvg(LOOK[s.prize][0])}<span>${prizeName(s.prize)}</span><b>${percent(s.chance)}</b></li>`).join('')}</ul>
      <div class="arm-pair"><button class="cta go">${free ? iconSvg('wheel') : iconSvg('ad')}<span>${t(none ? 'wheelGo' : free ? 'wheelFree' : 'wheelWatch')}</span></button><button class="lang no">${t('wheelNo')}</button></div>
      <small>${left > 1 ? t('wheelLeft', { n: left - 1 }) : t('wheelLast')} ${t('wheelNote')}${!free && this.ads.demo ? ` <b>${t('adDemo')}</b>` : ''}</small>`,
    );
    (this.card.querySelector('.go') as HTMLButtonElement).onclick = () => void this.go();
    (this.card.querySelector('.no') as HTMLButtonElement).onclick = () => this.shut(false);
    (this.card.querySelector('.wheel') as HTMLElement).onclick = () => (this.skip = true);
    this.root.setAttribute('aria-label', t('wheelTitle'));
    this.root.replaceChildren(this.card);
    this.root.classList.add('on');
  }

  /** Botão voltar: antes de girar é "agora não"; depois do prêmio, fecha. No meio da volta, espera. */
  back(): void {
    if (this.step === 'ask') this.shut(false);
    else if (this.step === 'won') this.shut(true);
  }
  /** A partida saiu de cena: some sem avisar ninguém. */
  drop(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.prizeIn);
    this.root.classList.remove('on');
  }

  private async go(): Promise<void> {
    if (this.step !== 'ask') return;
    this.step = 'busy';
    const free = this.view.free || this.ads.none;
    const end = free ? 'seen' : await this.ads.show().catch(() => 'none' as const);
    if (!this.isOpen) return;
    if (end !== 'seen') {
      // Desistiu do anúncio, ou não havia nenhum: a volta continua à espera.
      this.card.querySelector('small')!.textContent = t(end === 'none' ? 'adNone' : 'adClosed');
      this.step = 'ask';
      return;
    }
    this.card.classList.add('turning');
    this.onTurn(!free);
  }

  /** O prêmio já saiu: gira até ele. */
  land(prize: PrizeId): void {
    const { slices } = this.view;
    let from = 0;
    for (const s of slices) {
      if (s.prize === prize) break;
      from += s.chance;
    }
    const wide = slices.find((s) => s.prize === prize)!.chance;
    const stop = (from + wide * (0.28 + Math.random() * 0.44)) * 360;
    const total = TURNS * 360 - stop;
    const wheel = this.card.querySelector('.disc') as HTMLElement;
    const pin = this.card.querySelector('.pin') as HTMLElement;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let last = -1;
    this.skip = false;
    const turn = (now: number) => {
      const k = this.skip ? 1 : Math.min(1, (now - start) / 1000 / (calm ? 0.6 : SPIN_SEC));
      const angle = total * (1 - Math.pow(1 - k, 3.2));
      wheel.style.transform = `rotate(${angle}deg)`;
      const at = sliceAt(slices, (((-angle % 360) + 360) % 360) / 360);
      if (at !== last && k < 1) {
        last = at;
        this.onTick();
        pin.classList.toggle('tap');
      }
      if (k < 1) this.frame = requestAnimationFrame(turn);
      else this.prizeIn = window.setTimeout(() => this.win(prize), this.skip ? 0 : 260);
    };
    this.frame = requestAnimationFrame(turn);
  }

  private win(prize: PrizeId): void {
    if (!this.isOpen) return;
    this.step = 'won';
    this.onPrize();
    const [icon, color] = LOOK[prize];
    this.card.classList.remove('turning');
    this.card.classList.add('won');
    this.card.style.setProperty('--c', color);
    this.card.querySelector('.burst')!.innerHTML = `${iconSvg(icon, 7)}${Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5}deg;--k:${i % 4}"></i>`).join('')}`;
    this.card.querySelector('.spin-say')!.innerHTML = `<h2>${prizeName(prize)}</h2><p>${prizeText(prize, this.view.cfg)}</p>`;
    const take = el('button', 'cta take', t('wheelTake'));
    take.onclick = () => this.shut(true);
    this.card.querySelector('.arm-pair')!.replaceChildren(take);
  }

  private shut(won: boolean): void {
    this.drop();
    this.onClose(won);
  }
}

function sliceAt(slices: readonly Slice[], at: number): number {
  let sum = 0;
  for (let i = 0; i < slices.length; i++) {
    sum += slices[i].chance;
    if (at < sum) return i;
  }
  return slices.length - 1;
}

/** Sem arredondar para cima o que é raro: 4% aparece como 4%. */
function percent(p: number): string {
  const v = p * 100;
  return `${v < 10 && v % 1 > 0.05 ? v.toFixed(1) : Math.round(v)}%`;
}

const XY = (turn: number, r: number) => `${(Math.sin(turn * Math.PI * 2) * r).toFixed(2)} ${(-Math.cos(turn * Math.PI * 2) * r).toFixed(2)}`;

/** Roda de feira: aro parado com luzinhas, disco que gira com as fatias do tamanho da chance. */
function disc(slices: readonly Slice[]): string {
  let at = 0;
  let cuts = '';
  let icons = '';
  for (const s of slices) {
    const to = at + s.chance;
    cuts += `<path d="M0 0L${XY(at, 88)}A88 88 0 ${s.chance > 0.5 ? 1 : 0} 1 ${XY(to, 88)}Z" fill="${LOOK[s.prize][1]}"/>`;
    const small = Math.min(1, s.chance * 9);
    icons += `<span style="--at:${(((at + to) / 2) * 360).toFixed(2)}deg;--s:${(0.52 + small * 0.48).toFixed(2)}">${iconSvg(LOOK[s.prize][0], 5)}</span>`;
    at = to;
  }
  const lights = Array.from({ length: 16 }, (_, i) => `<circle cx="${XY(i / 16, 96).replace(' ', '" cy="')}" r="3.4" class="l${i % 2}"/>`).join('');
  return `<svg class="rim" viewBox="-104 -104 208 208"><circle r="100"/>${lights}</svg>
    <div class="disc"><svg viewBox="-104 -104 208 208">${cuts}</svg>${icons}</div><b class="hub">${iconSvg('wheel', 4)}</b>`;
}
