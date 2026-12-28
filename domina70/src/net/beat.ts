import { NET } from '../config/net';

const { least, most, spare, start, span: SPAN, buckets, ease, slow, fast } = NET.beat;
/** Rodada adiantada assim, em ms, não é oscilação da ligação. */
const JUMP = 600;
const TICK_MS = NET.turnMs / NET.turnTicks;

/**
 * O compasso da partida entre pessoas. As rodadas saem do servidor de décimo em décimo de segundo, mas chegam adiantadas ou
 * atrasadas, conforme a ligação de cada um. Aqui se mede quanto elas oscilam e se escolhe a menor folga que esconde isso: ligação
 * boa fica quase ao vivo, ligação ruim espera um pouco mais, e em nenhuma a tela para. A distância até a região não importa: o
 * que conta é só o quanto o atraso varia.
 */
export class Beat {
  private now = 0;
  /** Rodadas já contadas; -1: a próxima leva só marca de onde recomeçar. */
  private known = 0;
  private readonly early: number[] = [];
  private readonly late: number[] = [];
  private slot = -1;
  /** Folga usada agora, em ms: sobe depressa, desce devagar. */
  delay: number = start;

  /** Esquece o que mediu: a ligação caiu e voltou, ou a partida correu para alcançar. */
  clear(): void {
    this.early.length = this.late.length = 0;
    this.slot = -1;
    this.known = -1;
  }

  /**
   * Recebe o tempo do quadro, quantas rodadas já chegaram e em que passo a tela está. Devolve a velocidade: 1 é o normal, e a
   * correção é pequena o bastante para o olho não notar.
   */
  pace(sec: number, known: number, at: number): number {
    this.now += sec * 1000;
    // A tela ficou parada (aba escondida, aparelho ocupado) e o relógio daqui perdeu tempo: a medida velha não vale mais.
    if (known > this.known && this.now - (known - 1) * NET.turnMs < Math.min(...this.early) - JUMP) this.clear();
    const slot = Math.floor(this.now / (SPAN / buckets));
    if (slot !== this.slot) {
      this.slot = slot;
      this.early.push(Infinity);
      this.late.push(-Infinity);
      if (this.early.length > buckets) {
        this.early.shift();
        this.late.shift();
      }
    }
    if (known > this.known) {
      // Chegaram várias juntas: a primeira é a que mais esperou, a última é a mais fresca.
      const i = this.early.length - 1;
      this.late[i] = Math.max(this.late[i], this.now - (this.known < 0 ? known - 1 : this.known) * NET.turnMs);
      this.early[i] = Math.min(this.early[i], this.now - (known - 1) * NET.turnMs);
      this.known = known;
    }
    const base = Math.min(...this.early);
    const peak = Math.max(...this.late);
    if (base === Infinity) return 1;
    const want = Math.min(most, Math.max(least, peak - base + spare));
    this.delay += (want - this.delay) * Math.min(1, sec * (want > this.delay ? ease.up : ease.down));
    const err = (this.now - base - this.delay) / TICK_MS - at;
    return 1 + Math.min(fast, Math.max(-slow, err * ease.pull));
  }
}
