import './chest.css';
import { STARS } from '../config/pass';
import type { SoundId } from '../audio/synth';
import type { Chest } from '../game/pass';
import type { Wardrobe } from '../game/wardrobe';
import { t } from '../i18n';
import { itemName } from '../i18n/names';
import { pieceName, pt } from '../i18n/pass';
import { Gallery, pieceTag, portraitTag } from '../render/art/atlas';
import { iconSvg } from '../render/art/icons';
import { CHEST_COLORS, CHEST_TIME, drawChest, starAt } from '../render/art/prizeChest';
import { el } from './hud';

export interface ChestDeps {
  w: Wardrobe;
  /** Abre o próximo e já guarda. Nada quando acabaram. */
  next(): Chest | null;
  left(): number;
  play(id: SoundId, pitch?: number): void;
  /** Vestiu ou tirou. */
  change(): void;
}

/** A abertura do baú: ele cai, as estrelas acendem uma a uma, a pessoa toca, ele estoura e o prêmio aparece. */
export class ChestShow {
  readonly root = el('div', 'chestbox', '');
  private readonly canvas = document.createElement('canvas');
  private readonly panel = el('div', 'chest-panel');
  private readonly gallery = new Gallery();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private frame = 0;
  private from = 0;
  private burst = -1;
  private rung = 0;
  private shown = false;
  private chest: Chest | null = null;
  onClose: () => void = () => {};

  constructor(private readonly d: ChestDeps) {
    this.root.append(this.canvas, this.panel);
    this.canvas.onclick = () => this.tap();
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  open(): void {
    this.chest = this.d.next();
    if (!this.chest) return this.close();
    this.root.classList.add('on');
    this.burst = -1;
    this.rung = 0;
    this.shown = false;
    this.panel.replaceChildren();
    this.panel.className = 'chest-panel';
    this.root.style.setProperty('--glow', CHEST_COLORS[1][0]);
    this.from = performance.now();
    cancelAnimationFrame(this.frame);
    this.loop();
  }
  /** Botão voltar: primeiro mostra o prêmio, depois fecha. */
  back(): void {
    if (this.shown) this.close();
    else this.reveal();
  }
  close(): void {
    cancelAnimationFrame(this.frame);
    this.root.classList.remove('on');
    this.panel.replaceChildren();
    this.gallery.clear();
    this.canvas.width = this.canvas.height = 0;
    this.onClose();
  }

  private get age(): number {
    return (performance.now() - this.from) / 1000;
  }
  private get ready(): number {
    return starAt(this.chest!.stars - 1) + 0.6;
  }
  private tap(): void {
    if (!this.chest || this.burst >= 0) return;
    // Com pressa: o primeiro toque acende o que falta, o segundo abre.
    if (this.age < this.ready) this.from = performance.now() - this.ready * 1000;
    else this.blow();
  }
  private blow(): void {
    this.burst = performance.now();
    this.panel.replaceChildren();
    this.d.play('offer');
  }
  private loop(): void {
    const { canvas, chest } = this;
    if (!chest) return;
    const k = Math.min(2, devicePixelRatio || 1);
    const { clientWidth: w, clientHeight: h } = this.root;
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) {
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
    }
    const age = this.age;
    while (this.rung < chest.stars && age >= starAt(this.rung)) {
      this.rung++;
      this.root.style.setProperty('--glow', CHEST_COLORS[STARS[this.rung - 1]][0]);
      this.d.play('crystal', 0.8 + this.rung * 0.13);
      if (this.rung === chest.stars) this.offer();
    }
    const burst = this.burst < 0 ? -1 : (performance.now() - this.burst) / 1000;
    const c = canvas.getContext('2d')!;
    c.setTransform(k, 0, 0, k, 0, 0);
    drawChest(c, w, h, age, chest.stars, burst, this.calm);
    if (burst >= CHEST_TIME.charge && !this.shown) this.reveal();
    // Parado depois do estouro: não há mais o que desenhar.
    if (burst < 3 || !this.calm) this.frame = requestAnimationFrame(() => this.loop());
  }
  private offer(): void {
    const b = el('button', 'cta', pt('tapOpen'));
    b.onclick = () => this.tap();
    this.panel.replaceChildren(el('h2', '', pt(`chest${this.chest!.stars}`)), b);
  }

  private reveal(): void {
    const { d } = this;
    const chest = this.chest!;
    const { piece, item, gold, stars } = chest;
    this.shown = true;
    if (this.burst < 0) {
      this.from = performance.now() - this.ready * 1000;
      this.burst = performance.now() - CHEST_TIME.charge * 1000;
      this.rung = stars;
      this.root.style.setProperty('--glow', CHEST_COLORS[stars][0]);
    }
    d.play('treasure');
    if (stars >= 4) d.play('cheer');
    const { hero } = d.w.loadout;
    const name = piece ? pieceName(piece) : pt('gold', { n: gold }) + (item ? ` + ${itemName(item)}` : '');
    const art = piece ? portraitTag(hero, d.w.wearing(piece)) : iconSvg(item ? `t-${item}` : 'coin');
    const prize = el('div', `chest-prize s${stars}`, `<div class="on-hero">${art}${piece ? `<i class="alone">${pieceTag(piece)}</i>` : ''}</div>
      <div class="chest-card"><span class="rate" aria-label="${pt(`chest${stars}`)}">${iconSvg('star').repeat(stars)}</span><h2>${name}</h2></div>`);
    const row = el('div', 'chest-row');
    if (piece) {
      const put = el('button', 'lang put', pt('put'));
      put.onclick = () => {
        d.w.dress(piece.slot, piece.id as never);
        d.change();
        put.textContent = pt('on');
        put.disabled = true;
      };
      row.append(put);
    }
    const more = d.left();
    const go = el('button', 'cta', more ? `${pt('more')} (${more})` : t('done'));
    go.onclick = () => (more ? this.open() : this.close());
    row.append(go);
    if (more) {
      const stop = el('button', 'plain', t('done'));
      stop.onclick = () => this.close();
      row.append(stop);
    }
    this.panel.className = 'chest-panel out';
    this.panel.replaceChildren(prize, row);
    this.gallery.hang(this.panel);
  }
}
