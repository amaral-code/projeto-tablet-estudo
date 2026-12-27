import { FEEL } from '../config/feel';
import './herald.css';

/**
 * Desastre ou chefe a caminho: o nome aparece grande no meio da tela e, em um segundo, encolhe para o lugar dele embaixo
 * do placar, onde fica com a explicação. Mora na coluna da dica, então nunca cobre outra peça.
 */
export class Herald {
  readonly root = document.createElement('div');
  private readonly title = document.createElement('div');
  private readonly text = document.createElement('span');

  constructor() {
    this.root.className = 'herald';
    this.root.append(this.title, this.text);
    this.root.setAttribute('aria-live', 'polite');
    this.root.addEventListener('animationend', (e) => {
      if (e.target === this.root) this.root.classList.remove('on');
    });
  }

  show(kind: string, icon: string, big: string, small: string): void {
    this.title.innerHTML = `${icon}<b>${big}</b>`;
    this.text.textContent = small;
    this.root.className = `herald ${kind}`;
    this.root.classList.add('on');
    // De onde ele encolhe: o meio da tela, do maior tamanho que couber na largura e sem cobrir o herói, que fica no centro.
    const box = this.title.getBoundingClientRect();
    const c = FEEL.herald;
    const room = Math.max(1.3, (innerHeight / 2 - 40 - box.top) / Math.max(1, box.height));
    const size = Math.min(c.size, room, (innerWidth - 28) / Math.max(1, box.width));
    // Nunca acima do lugar de descanso dele: ali está o placar.
    const y = Math.max(innerHeight * c.at[innerHeight > innerWidth ? 0 : 1]!, box.top + (box.height * size) / 2);
    const { style } = this.root;
    style.setProperty('--dx', `${innerWidth / 2 - box.left - box.width / 2}px`);
    style.setProperty('--dy', `${y - box.top - box.height / 2}px`);
    style.setProperty('--size', String(size));
    style.setProperty('--sec', `${c.sec}s`);
    // Recomeça do zero mesmo quando um aviso chega em cima do outro.
    this.root.classList.remove('on');
    void this.root.offsetWidth;
    this.root.classList.add('on');
  }

  hide(): void {
    this.root.classList.remove('on');
  }
}
