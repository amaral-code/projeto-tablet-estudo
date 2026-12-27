import { FEEL } from '../config/feel';
import { t } from '../i18n';
import './gain.css';
import type { ToScreen } from './pins';

/**
 * A festa de ganhar terra: "+terreno!" em cima do posto e a porcentagem ganha, que voa até o placar. O número grande só
 * muda quando ela chega. Uma por vez: o que a pessoa ganhar no meio soma e aparece em seguida.
 */
export class Gain {
  readonly root = document.createElement('div');
  private readonly word = document.createElement('b');
  private readonly part = document.createElement('span');
  /** O que ainda vai aparecer: fração do mapa e onde foi. */
  private due = 0;
  private wait = 0;
  private x = 0;
  private y = 0;
  /** Segundos desde que esta começou, ou -1 com nada na tela. */
  private age = -1;
  private fromX = 0;
  private fromY = 0;
  private low = 0;
  private aimX = 0;
  private aimY = 0;
  private aimed = false;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    this.root.className = 'gain';
    this.root.append(this.word, this.part);
  }

  add(part: number, x: number, y: number): void {
    this.due += part;
    this.x = x;
    this.y = y;
  }

  /** A casa ainda está caindo: a festa espera ela terminar. */
  hold(sec: number): void {
    this.wait = sec;
  }

  /** O placar espera: o ganho ainda não chegou nele. */
  get flying(): boolean {
    return !this.still && (this.age >= 0 || this.due > 0);
  }

  /** `under`: o que está no topo da tela e não pode ser tapado, além do placar. */
  update(dt: number, to: ToScreen, score: HTMLElement, under: HTMLElement): void {
    if (this.age < 0) {
      this.wait = Math.max(0, this.wait - dt);
      if (this.due <= 0 || this.wait > 0) return;
      const p = this.due * 100;
      this.word.textContent = t('gainLand');
      // Menos de um por cento também conta: sai com uma casa, para não prometer mais do que veio.
      this.part.textContent = `+${p >= 1 ? Math.round(p) : (Math.ceil(p * 10) / 10).toLocaleString(document.documentElement.lang || undefined)}%`;
      this.due = 0;
      this.age = 0;
      this.aimed = false;
      this.root.classList.add('on');
    }
    // A dica pode aparecer no meio: olha de novo de tempo em tempo, e não a cada quadro.
    if (Math.floor(this.age * 5) !== Math.floor((this.age + dt) * 5) || this.age === 0) {
      const hint = under.getBoundingClientRect();
      this.low = Math.max(score.parentElement!.getBoundingClientRect().bottom, hint.top < innerHeight / 2 ? hint.bottom : 0);
    }
    this.age += dt;
    const { popSec, holdSec, flySec, lift } = FEEL.gain;
    const at = to(this.x, this.y - lift);
    // Nunca em cima do placar nem da dica, nem cortado na beira.
    const x = Math.min(innerWidth - 92, Math.max(92, at.x));
    const y = Math.min(innerHeight * 0.62, Math.max(this.low + 44, at.y));
    const pop = Math.min(1, this.age / popSec);
    const size = this.still ? 1 : pop < 1 ? 0.35 + 0.65 * back(pop) : 1;
    const fly = (this.age - popSec - holdSec) / flySec;
    const gone = Math.max(0, Math.min(1, fly * 2.4));
    this.word.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${size})`;
    this.word.style.opacity = String(1 - gone);
    if (fly <= 0 || this.still) {
      this.fromX = x;
      this.fromY = y + 4;
      this.part.style.transform = `translate(${x}px, ${y + 4}px) translate(-50%, 0) scale(${size})`;
      this.part.style.opacity = String(this.still ? 1 - gone : 1);
    } else {
      if (!this.aimed) {
        const box = score.getBoundingClientRect();
        this.aimX = box.left + box.width / 2;
        this.aimY = box.top + box.height / 2 - 14;
        this.aimed = true;
      }
      // Dá um passo para trás e dispara: chega no placar com pressa.
      const k = fly * fly * (2.2 * fly - 1.2);
      const bend = Math.sin(Math.min(1, fly) * Math.PI) * 46;
      const side = this.fromX < innerWidth / 2 ? -1 : 1;
      this.part.style.transform = `translate(${this.fromX + (this.aimX - this.fromX) * k + side * bend}px, ${this.fromY + (this.aimY - this.fromY) * k}px) translate(-50%, 0) scale(${1 - 0.25 * Math.max(0, k)})`;
      this.part.style.opacity = '1';
    }
    if (fly < 1) return;
    this.age = -1;
    this.root.classList.remove('on');
    score.classList.remove('took');
    void score.offsetWidth;
    score.classList.add('took');
  }

  clear(): void {
    this.due = this.wait = 0;
    this.age = -1;
    this.root.classList.remove('on');
  }
}

/** Passa um pouco do tamanho e volta. */
function back(k: number): number {
  const t1 = k - 1;
  return t1 * t1 * (2.9 * t1 + 1.9) + 1;
}
