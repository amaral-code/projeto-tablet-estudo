import { t } from '../i18n';

/** Tempo da saída suave, em milissegundos; o mesmo da transição em `index.html`. */
const FADE = 350;

/**
 * Tela de carregar. Mora em `index.html`, para aparecer antes de o código do jogo chegar; daqui para a frente cada parte
 * pronta pinta mais um pedaço da ilha. Volta quando montar a partida vai demorar.
 */
export class Loading {
  private readonly box = document.getElementById('carga')!;
  private away = 0;

  /** De 0 a 5: página, código, letras, desenho, telas, pronto. */
  step(n: number): void {
    this.box.dataset.p = String(n);
  }
  show(): void {
    clearTimeout(this.away);
    this.say(t('loading'));
    this.box.querySelector('small')!.textContent = '';
    this.step(3);
    this.box.hidden = false;
    this.box.classList.remove('fim');
  }
  say(text: string): void {
    this.box.querySelector('b')!.textContent = text;
  }
  hide(): void {
    if (this.box.hidden) return;
    this.step(5);
    this.box.classList.add('fim');
    this.away = window.setTimeout(() => (this.box.hidden = true), FADE);
  }
  /** A imagem não voltou sozinha: um toque abre a página de novo. */
  gone(note: string): void {
    this.fail();
    this.say(t('imageGone'));
    const small = this.box.querySelector('small')!;
    small.textContent = note;
    // O aviso de demora só aparece depois de 20 s; este é para ler já.
    small.style.cssText = 'animation: none; opacity: 1';
  }
  /** O jogo não abriu: em vez de tela vazia, diz isso e deixa tentar de novo. */
  fail(): void {
    this.box.classList.remove('fim');
    this.box.hidden = false;
    this.say(t('bootFail'));
    this.box.querySelector('small')!.textContent = '';
    this.box.onclick = () => location.reload();
  }
}
