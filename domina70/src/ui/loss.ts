import './loss.css';
import { FEEL } from '../config/feel';

/** "-3" no contador da tropa: soma quem caiu há pouco, para a briga cheia mostrar um número só. */
export class Loss {
  readonly root = document.createElement('strong');
  private count = 0;
  private left = 0;

  constructor() {
    this.root.className = 'loss';
  }

  add(): void {
    this.count++;
    this.left = FEEL.lossSec;
    this.root.textContent = `-${this.count}`;
    this.root.classList.add('on');
    this.root.animate?.([{ transform: 'scale(1.35)' }, { transform: 'none' }], 180);
  }

  update(dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) this.clear();
  }

  clear(): void {
    this.count = this.left = 0;
    this.root.classList.remove('on');
  }
}
