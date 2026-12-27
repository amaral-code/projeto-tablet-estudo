import { TOOLS } from '../config/balance';
import type { Command, Tool } from '../sim/types';

const REACH = 56;
const DEAD = 7;
/** Folga em volta do analógico: o polegar que erra a borda ainda pega. Fora disto o toque não anda. */
const GRAB = 96;

/** Analógico preso no canto de baixo: só anda quem começa o toque nele. No computador o herói segue o mouse, e WASD ou setas também andam. */
export class Controls {
  readonly command: Command & { tool: Tool } = { dx: 0, dy: 0, tool: 'axe' };
  /** Avisa a tela quando a ferramenta muda pelo teclado. */
  onTool: (tool: Tool) => void = () => {};
  /** Tecla E: usa o poder. Espaço: arrancada. Shift não, porque cinco toques abrem um aviso do Windows. */
  onPower: () => void = () => {};
  onDash: () => void = () => {};
  /** Tecla R: põe o próximo poder no botão. Tecla M: abre o mapa inteiro. */
  onNext: () => void = () => {};
  onMap: () => void = () => {};
  onBag: () => void = () => {};
  /** Com a ferramenta automática os números não fazem nada. */
  manual = false;
  /** Muda conforme o aparelho em uso, para a dica certa aparecer. */
  mode: 'touch' | 'mouse' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  private on = false;
  /** Partida correndo: o analógico aparece e os comandos valem. */
  get enabled(): boolean {
    return this.on;
  }
  set enabled(on: boolean) {
    this.on = on;
    this.show();
  }
  private finger = -1;
  private baseX = 0;
  private baseY = 0;
  private mouse: { x: number; y: number } | null = null;
  private readonly keys = new Set<string>();
  private readonly ring: HTMLElement;
  private readonly knob: HTMLElement;

  constructor(
    area: HTMLElement,
    private readonly hero: () => { x: number; y: number } | null,
  ) {
    this.ring = document.createElement('div');
    this.ring.className = 'stick fresh';
    this.knob = document.createElement('i');
    this.ring.append(this.knob);
    area.append(this.ring);

    area.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        this.aim(e);
        return;
      }
      this.mode = 'touch';
      this.mouse = null;
      this.show();
      if (this.finger >= 0 || !this.enabled) return;
      e.preventDefault();
      // O elemento tem tamanho zero: a caixa dele é o centro do analógico, onde quer que a tela o ponha.
      const at = this.ring.getBoundingClientRect();
      const dx = e.clientX - at.x;
      const dy = e.clientY - at.y;
      const corner = dx < 0 && dy > 0;
      if (!corner && dx * dx + dy * dy > GRAB * GRAB) return;
      this.finger = e.pointerId;
      this.baseX = at.x;
      this.baseY = at.y;
      this.ring.classList.add('held');
      this.ring.classList.remove('fresh');
      this.push(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.aim(e);
      else if (e.pointerId === this.finger) this.push(e.clientX, e.clientY);
    });
    const lift = (e: PointerEvent) => {
      if (e.pointerId === this.finger) this.release();
    };
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    document.addEventListener('pointerleave', () => (this.mouse = null));
    window.addEventListener('blur', () => {
      this.release();
      this.keys.clear();
      this.mouse = null;
    });
    window.addEventListener('keydown', (e) => {
      const slot = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (this.enabled && this.manual && !e.repeat && (slot >= 0 || e.code === 'KeyQ')) {
        this.command.tool = TOOLS[slot >= 0 ? slot : (TOOLS.indexOf(this.command.tool) + 1) % TOOLS.length];
        this.onTool(this.command.tool);
      }
      if (this.enabled && !e.repeat && e.code === 'KeyE') this.onPower();
      if (this.enabled && !e.repeat && e.code === 'KeyR') this.onNext();
      if (this.enabled && !e.repeat && e.code === 'KeyM') this.onMap();
      if (this.enabled && !e.repeat && e.code === 'KeyB') this.onBag();
      if (this.enabled && e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.onDash();
      }
      if (KEYS[e.code]) {
        this.keys.add(e.code);
        if (this.enabled) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    // Segurar o dedo não pode abrir menu nem rolar a página.
    area.addEventListener('contextmenu', (e) => e.preventDefault());
    area.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }

  /** Atualiza o comando uma vez por quadro. */
  read(): Command {
    if (!this.enabled) {
      this.command.dx = this.command.dy = 0;
      return this.command;
    }
    let kx = 0;
    let ky = 0;
    for (const k of this.keys) {
      kx += KEYS[k][0];
      ky += KEYS[k][1];
    }
    if (kx || ky) {
      const d = Math.sqrt(kx * kx + ky * ky);
      this.command.dx = kx / d;
      this.command.dy = ky / d;
    } else if (this.finger < 0) {
      this.command.dx = this.command.dy = 0;
      const h = this.mouse ? this.hero() : null;
      if (h && this.mouse) {
        const dx = this.mouse.x - h.x;
        const dy = this.mouse.y - h.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 26) {
          const k = Math.min(1, (d - 26) / 40 + 0.35);
          this.command.dx = (dx / d) * k;
          this.command.dy = (dy / d) * k;
        }
      }
    }
    return this.command;
  }

  release(): void {
    this.finger = -1;
    this.command.dx = this.command.dy = 0;
    this.ring.classList.remove('held');
    this.knob.style.transform = '';
  }

  private show(): void {
    this.ring.classList.toggle('on', this.on && this.mode === 'touch');
  }

  private aim(e: PointerEvent): void {
    if (this.mode !== 'mouse') {
      this.mode = 'mouse';
      this.show();
    }
    this.mouse = { x: e.clientX, y: e.clientY };
  }

  private push(x: number, y: number): void {
    let dx = x - this.baseX;
    let dy = y - this.baseY;
    const d = Math.sqrt(dx * dx + dy * dy);
    // A base não sai do lugar: o dedo pode passar da borda, e o botão para nela apontando para ele.
    if (d > REACH) {
      dx = (dx / d) * REACH;
      dy = (dy / d) * REACH;
    }
    const len = Math.min(REACH, d);
    if (len < DEAD) this.command.dx = this.command.dy = 0;
    else {
      const k = Math.min(1, 0.35 + (len / REACH) * 0.75) / len;
      this.command.dx = dx * k;
      this.command.dy = dy * k;
    }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
