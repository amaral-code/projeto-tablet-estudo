import { FEEL } from '../config/feel';

/** Quem tem lugar na roda: `x, y` onde foi desenhado, `offX, offY` quanto saiu do lugar da regra. */
export interface Member {
  x: number;
  y: number;
  offX: number;
  offY: number;
  /** Herói e chefe empurram os outros e não saem do lugar. */
  fixed: boolean;
}

/**
 * Abre o bando só no desenho: quem está colado no vizinho dá um passo para o lado, e ninguém some atrás de ninguém.
 * A regra não sabe disso. O passo é macio e tem teto, então nada treme e o boneco nunca fica longe de onde ele vale.
 */
export class Crowd {
  private readonly list: Member[] = [];
  private count = 0;

  begin(): void {
    this.count = 0;
  }

  add(v: Member): void {
    this.list[this.count++] = v;
  }

  /** Usa as posições do quadro que acabou de ser desenhado. */
  settle(dt: number): void {
    const c = FEEL.crowd;
    const step = Math.min(dt, 0.033);
    for (let i = 0; i < this.count; i++) {
      const a = this.list[i]!;
      if (a.fixed) continue;
      let px = 0;
      let py = 0;
      for (let j = 0; j < this.count; j++) {
        if (j === i) continue;
        const b = this.list[j]!;
        const wide = b.fixed ? c.hero : c.wide;
        const dx = (a.x - b.x) / wide;
        if (dx > 1 || dx < -1) continue;
        const dy = (a.y - b.y) / (wide * c.flat);
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const d = Math.sqrt(d2);
        // Um em cima do outro: cada um vai para um lado, sempre o mesmo.
        px += d < 0.02 ? (i < j ? -1 : 1) : (dx / d) * (1 - d);
        py += d < 0.02 ? 0 : (dy / d) * (1 - d);
      }
      // O empurrão é igual para os dois lados: é isso que faz o bando parar quieto em vez de rodar sem fim.
      a.offX += (px * c.push - a.offX * c.home) * step;
      a.offY += (py * c.push - a.offY * c.home) * step;
      const far = Math.sqrt(a.offX * a.offX + a.offY * a.offY);
      if (far <= c.most) continue;
      a.offX *= c.most / far;
      a.offY *= c.most / far;
    }
  }
}
