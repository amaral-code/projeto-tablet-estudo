import type { Command, Match, Unit } from '../sim/types';
import { heroPace, walls } from '../sim/units';

/** Até onde o desenho pode ir na frente da regra, em segundos de corrida. Passou disto, a ligação está ruim demais. */
const FAR_SEC = 0.9;
const EASE = 8;

/**
 * O herói da pessoa anda na tela no instante do comando, sem esperar a regra. Entre pessoas o comando vai ao servidor e volta, e
 * isso levava três décimos de segundo. Aqui guarda-se só a distância entre o desenho e a regra: ela cresce quando a pessoa manda
 * andar, some quando a regra alcança, e nada disto entra na conta da partida.
 */
export class Lead {
  x = 0;
  y = 0;
  /** Para onde a pessoa está mandando agora, em células por segundo. */
  vx = 0;
  vy = 0;
  private oldX = 0;
  private oldY = 0;
  private id = -1;
  /** Cópia usada só para não atravessar parede. */
  private ghost: Unit | null = null;

  clear(): void {
    this.x = this.y = this.vx = this.vy = 0;
    this.id = -1;
  }

  update(m: Match, u: Unit, want: Command, alpha: number, dt: number, free: boolean): void {
    const px = u.px + (u.x - u.px) * alpha;
    const py = u.py + (u.y - u.py) * alpha;
    const dx = px - this.oldX;
    const dy = py - this.oldY;
    this.oldX = px;
    this.oldY = py;
    this.vx = this.vy = 0;
    // Partida nova, renasceu ou foi levado para longe: recomeça junto.
    if (this.id !== u.id || dx * dx + dy * dy > 1) {
      this.id = u.id;
      this.x = this.y = 0;
      return;
    }
    // Arrancada, tombo e empurrão são da regra: o desenho só acompanha.
    const thrown = m.tick <= u.dashUntil || u.kx !== 0 || u.ky !== 0 || !u.alive || m.tick < u.frozenUntil || m.over;
    if (!free || thrown) {
      this.fade(dt);
      return;
    }
    let wx = want.dx;
    let wy = want.dy;
    const len = Math.sqrt(wx * wx + wy * wy);
    const speed = heroPace(m, u);
    if (len > 0.05) {
      const k = speed / Math.max(1, len);
      wx *= k;
      wy *= k;
    } else wx = wy = 0;
    this.vx = wx;
    this.vy = wy;
    this.x += wx * dt - dx;
    this.y += wy * dt - dy;
    // Parou a pessoa e parou a regra: o que sobrou some devagar.
    if (wx === 0 && wy === 0 && dx * dx + dy * dy < 1e-6) this.fade(dt);
    const far = speed * FAR_SEC;
    const d = Math.sqrt(this.x * this.x + this.y * this.y);
    if (d > far) {
      this.x *= far / d;
      this.y *= far / d;
    }
    const g = (this.ghost ??= { ...u });
    g.kind = u.kind;
    g.id = u.id;
    g.owner = u.owner;
    g.radius = u.radius;
    g.raft = u.raft;
    g.sail = u.sail;
    g.air = u.air;
    g.px = px;
    g.py = py;
    g.x = px + this.x;
    g.y = py + this.y;
    walls(m, g);
    this.x = g.x - px;
    this.y = g.y - py;
  }
  private fade(dt: number): void {
    const k = Math.exp(-EASE * dt);
    this.x *= k;
    this.y *= k;
  }
}
