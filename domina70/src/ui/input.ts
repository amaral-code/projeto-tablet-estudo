import { TOOLS } from '../config/balance';
import type { Command, Tool } from '../sim/types';

const REACH = 56;
const DEAD = 7;
/** Folga em volta do analógico: o polegar que erra a borda ainda pega. Fora disto o toque não anda. */
const GRAB = 96;

/** Analógico preso no canto de baixo: só anda quem começa o toque nele. No computador a pessoa escolhe: teclado ou mouse, nunca os dois. */
export class Controls {
  readonly command: Command & { tool: Tool } = { dx: 0, dy: 0, tool: 'axe' };
  /** Avisa a tela quando a ferramenta muda pelo teclado. */
  onTool: (tool: Tool) => void = () => {};
  /** Tecla E: usa o poder. Espaço: arrancada. Shift não, porque cinco toques abrem um aviso do Windows. */
  onPower: () => void = () => {};
  onDash: () => void = () => {};
  /** Teclas 1 a 4: usam cada poder direto, sem levar o mouse até o botão. */
  onSlot: (i: number) => void = () => {};
  /** Tecla R: põe o próximo poder no botão. Tecla M: abre o mapa inteiro. */
  onNext: () => void = () => {};
  onMap: () => void = () => {};
  onBag: () => void = () => {};
  onCall: () => void = () => {};
  /** O que a pessoa escolheu para andar no computador. Sem escolha, os dois valem. */
  steer: 'keys' | 'mouse' | null = null;
  /** Com a ferramenta automática Z, X, C e Q não fazem nada. */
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
    // O polegar que ficou no analógico enquanto um painel abriu e fechou continua valendo.
    if (on && this.finger >= 0) this.push(this.lastX, this.lastY);
  }
  private finger = -1;
  private lastX = 0;
  private lastY = 0;
  /** O toque nasceu num painel que rola: aí o dedo é da página, não do jogo. */
  private scrolling = false;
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
      // Primeiro dedo na tela: se havia outro guardado, o aviso de que ele subiu se perdeu.
      if (e.isPrimary) this.finger = -1;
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
      this.ring.classList.remove('fresh');
      this.push(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.aim(e);
      else if (e.pointerId === this.finger) this.push(e.clientX, e.clientY);
    });
    const drop = () => {
      this.finger = -1;
      this.release();
    };
    const lift = (e: PointerEvent) => {
      if (e.pointerId === this.finger) drop();
    };
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    document.addEventListener('pointerleave', () => (this.mouse = null));
    document.addEventListener('visibilitychange', () => document.hidden && drop());
    window.addEventListener('blur', () => {
      drop();
      this.keys.clear();
      this.mouse = null;
    });
    window.addEventListener('keydown', (e) => {
      // Atalho do navegador ou do sistema, como Ctrl+Shift+S: a letra não é do jogo.
      if (e.ctrlKey || e.metaKey || e.altKey) {
        this.keys.clear();
        return;
      }
      const slot = ['KeyZ', 'KeyX', 'KeyC'].indexOf(e.code);
      const power = ['1', '2', '3', '4'].indexOf(e.code.replace(/^(Digit|Numpad)/, ''));
      if (this.enabled && !e.repeat && power >= 0) this.onSlot(power);
      if (this.enabled && this.manual && !e.repeat && (slot >= 0 || e.code === 'KeyQ')) {
        this.command.tool = TOOLS[slot >= 0 ? slot : (TOOLS.indexOf(this.command.tool) + 1) % TOOLS.length];
        this.onTool(this.command.tool);
      }
      if (this.enabled && !e.repeat && e.code === 'KeyE') this.onPower();
      if (this.enabled && !e.repeat && e.code === 'KeyR') this.onNext();
      if (this.enabled && !e.repeat && e.code === 'KeyM') this.onMap();
      if (this.enabled && !e.repeat && e.code === 'KeyB') this.onBag();
      if (this.enabled && !e.repeat && e.code === 'KeyF') this.onCall();
      if (this.enabled && e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.onDash();
      }
      if (KEYS[e.code]) {
        if (!e.repeat) this.keys.delete(e.code);
        this.keys.add(e.code);
        if (this.enabled) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    // Segurar o dedo não pode abrir menu nem arrastar a página. Painel que não cabe na tela (loja, pausa, mochila) rola.
    area.addEventListener('contextmenu', (e) => e.preventDefault());
    area.addEventListener('touchstart', (e) => (this.scrolling = scrolls(e.target as Element, area)), { capture: true, passive: true });
    area.addEventListener('touchmove', (e) => !this.scrolling && e.preventDefault(), { passive: false });
  }

  /** Atualiza o comando uma vez por quadro. */
  read(): Command {
    if (!this.enabled) {
      this.command.dx = this.command.dy = 0;
      return this.command;
    }
    let kx = 0;
    let ky = 0;
    if (this.steer !== 'mouse') for (const k of this.keys) {
      // As teclas vêm na ordem em que foram apertadas: entre duas opostas vale a última, e ninguém para no meio da troca.
      kx = KEYS[k][0] || kx;
      ky = KEYS[k][1] || ky;
    }
    if (kx || ky) {
      const d = Math.sqrt(kx * kx + ky * ky);
      this.command.dx = kx / d;
      this.command.dy = ky / d;
    } else if (this.finger < 0) {
      this.command.dx = this.command.dy = 0;
      const h = this.mouse && this.steer !== 'keys' ? this.hero() : null;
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

  /** Para de andar. O dedo que ainda está no analógico volta a valer quando os comandos voltarem. */
  release(): void {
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
    // Em cima de um botão o ponteiro é para clicar: o herói para, em vez de correr para o canto da tela.
    this.mouse = (e.target as Element | null)?.closest?.('button') ? null : { x: e.clientX, y: e.clientY };
  }

  private push(x: number, y: number): void {
    this.lastX = x;
    this.lastY = y;
    if (!this.on) return;
    this.ring.classList.add('held');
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

/** Algum pai deste elemento, até o jogo, tem conteúdo que passa da altura e rola? */
function scrolls(from: Element | null, area: Element): boolean {
  for (let e = from; e && e !== area; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return true;
  return false;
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
