import { DRAWING, QUALITY, QUALITY_IDS, type QualityId } from '../config/quality';

/** Quadros de cada medida, e quantos se jogam fora logo depois de trocar. */
const WINDOW = 90;
const SETTLE = 12;
/** Pausa do navegador ou troca de aba não é lentidão do jogo. */
const GAP_MS = 250;
/** Aparelho economizando bateria entrega 30 quadros redondos, e baixar a qualidade não muda isso. */
const CAPPED_MS = 34.5;

/**
 * Qualidade que se ajusta ao aparelho. Se o jogo está lento, desce um degrau e mede de novo. Nunca sobe
 * sozinha, para a imagem não ficar indo e vindo; quem quiser outra escolhe nas opções.
 */
export class Pace {
  private sum = 0;
  private count = -SETTLE;
  private before = 0;
  private done = false;
  private even = false;

  constructor(public level: QualityId) {}

  get scale(): number {
    return QUALITY[this.level].sharp;
  }

  get fps(): number {
    return this.even ? DRAWING.evenFps : QUALITY[this.level].fps;
  }

  /** Recebe a duração de cada quadro de partida. Devolve verdadeiro quando a qualidade mudou. */
  frame(ms: number): boolean {
    if (this.done || this.even || ms > GAP_MS) return false;
    if (++this.count <= 0) return false;
    this.sum += ms;
    if (this.count < WINDOW) return false;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    const { before } = this;
    this.before = 0;
    if (before > 0 && mean > before * 0.9 && mean <= CAPPED_MS) {
      // Não adiantou nada, e o que resta não é peso do jogo: volta e não insiste.
      this.level = 'high';
      this.done = true;
      return true;
    }
    if (mean <= DRAWING.slowMs[this.level]) return false;
    if (this.level === 'low') {
      this.even = true;
      return false;
    }
    if (this.level === 'high') this.before = mean;
    this.level = QUALITY_IDS[QUALITY_IDS.indexOf(this.level) - 1];
    this.count = -SETTLE;
    return true;
  }
}

/** Por onde começar, pelo que o navegador conta do aparelho. Quem não conta nada começa na alta e o ajuste decide. */
export function firstGuess(memoryGb: number | undefined, cores: number | undefined): QualityId {
  if (memoryGb !== undefined && memoryGb <= DRAWING.weak.memory) return 'low';
  if (cores !== undefined && cores <= DRAWING.weak.cores) return 'mid';
  return 'high';
}
