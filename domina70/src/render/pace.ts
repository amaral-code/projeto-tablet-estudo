/** Um quadro acima disto, em média, já se nota: menos de 42 por segundo. */
const SLOW_MS = 24;
/** Degraus de nitidez, da melhor para a mais leve. */
const STEPS = [1, 0.8, 0.65];
/** Quadros de cada medida, e quantos se jogam fora logo depois de trocar. */
const WINDOW = 90;
const SETTLE = 12;
/** Pausa do navegador ou troca de aba não é lentidão do jogo. */
const GAP_MS = 250;

/**
 * Nitidez que se ajusta ao aparelho. Se o jogo está lento, desce um degrau e mede de novo:
 * ganhou pelo menos um décimo, fica; não ganhou, volta e não tenta mais. Nunca sobe sozinha,
 * para a imagem não ficar indo e vindo.
 */
export class Pace {
  private step = 0;
  private sum = 0;
  private count = -SETTLE;
  private before = 0;
  private done = false;

  /** `lowest` é a menor fração permitida da nitidez cheia. */
  constructor(private readonly lowest: number) {}

  get scale(): number {
    return STEPS[this.step];
  }

  /** Recebe a duração de cada quadro. Devolve verdadeiro quando a nitidez mudou. */
  frame(ms: number): boolean {
    if (this.done || ms > GAP_MS) return false;
    if (++this.count <= 0) return false;
    this.sum += ms;
    if (this.count < WINDOW) return false;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (this.before > 0 && mean > this.before * 0.9) {
      this.step--;
      this.done = true;
      return true;
    }
    this.before = 0;
    if (mean <= SLOW_MS) return false;
    if (this.step + 1 >= STEPS.length || STEPS[this.step + 1] < this.lowest) {
      this.done = true;
      return false;
    }
    this.before = mean;
    this.step++;
    this.count = -SETTLE;
    return true;
  }
}
