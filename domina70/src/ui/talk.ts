import { TICK_RATE } from '../config/balance';
import { EMPIRE_LOOKS } from '../config/empires';
import type { Session } from '../game/session';
import { t } from '../i18n';
import { styleShout } from '../i18n/names';
import { faceSvg, type Mood } from '../render/art/faces';
import { heroOf } from '../sim/units';
import type { SimEvent } from '../sim/types';
import { el } from './hud';
import type { ToScreen } from './pins';

/** Descanso entre um balão e outro, quanto cada um dura, e de quanto em quanto tempo o mesmo rival fala, em segundos. */
const REST = 20;
const SHOW = 2.4;
const SAME = 60;
/** De quanto em quanto tempo olha o que os rivais vão fazer, em segundos. */
const LOOK = 0.4;
/** A que distância da construção da pessoa o ataque já está na cara, em células. */
const NEAR = 15;
/** Acima do apelido e das relíquias que ficam em cima da cabeça, em células. */
const ABOVE = 3.5;
/** Espaço do placar, da dica e dos botões, em pixels: o balão encosta ali e não passa. */
const EDGE = { side: 92, top: 250, bottom: 130 };
const EDGE_LOW = { side: 110, top: 140, bottom: 40 };

interface Say {
  who: number;
  mood: Mood;
  text: string;
  /** Lugar fixo, quando o herói já não está lá. */
  at: { x: number; y: number } | null;
}

/**
 * Balão dos rivais: uma cara e até três palavras, só quando há motivo e quem fala está na tela. É o personagem falando, e
 * não uma conversa: não há resposta, nome de gente nem nada que pareça alguém digitando.
 */
export class Talk {
  readonly root = el('div', 'talk');
  private readonly box = el('div', 'say');
  private now: Say | null = null;
  private left = 0;
  private rest = 6;
  private lookIn = 0;
  /** Quem já estava vindo para cima da pessoa na última olhada, e há quanto tempo cada um falou. */
  private coming: boolean[] = [];
  private quiet: number[] = [];
  /** Quem já avisou nesta investida. Só conta se a pessoa viu: quem fala fora da tela tenta de novo ao chegar perto. */
  private told: boolean[] = [];
  private led = false;
  private to: ToScreen | null = null;

  constructor() {
    this.root.append(this.box);
    this.root.setAttribute('aria-hidden', 'true');
  }

  clear(): void {
    this.hide();
    this.rest = 6;
    this.lookIn = 0;
    this.coming = [];
    this.told = [];
    this.quiet = [];
    this.led = false;
  }

  /** Casa que caiu e chefe vencido. */
  hear(events: readonly SimEvent[], s: Session, me: number): void {
    for (const e of events) {
      if (e.type === 'eliminated' && e.empire !== me) this.want({ who: e.empire, mood: 'sad', text: t('sayHouse'), at: { x: e.x, y: e.y } }, s);
      else if (e.type === 'bossOver' && e.how !== 'gone' && e.empire !== me && e.empire >= 0) this.want({ who: e.empire, mood: 'joy', text: t(e.how === 'tame' ? 'sayTame' : 'sayBoss'), at: null }, s);
    }
  }

  update(s: Session, me: number, to: ToScreen, dt: number): void {
    this.to = to;
    this.rest -= dt;
    this.lookIn -= dt;
    if (this.lookIn <= 0) {
      this.lookIn = LOOK;
      this.look(s, me);
    }
    if (!this.now) return;
    this.left -= dt;
    const spot = this.place(this.now, s, to);
    if (this.left <= 0 || !spot) return this.hide();
    this.box.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
  }

  /** Quem começou agora a vir para cima da pessoa, e quem desistiu no meio. */
  private look(s: Session, me: number): void {
    const m = s.match;
    if (!m.empires[me].alive || m.wave) return;
    s.bots.forEach((b, i) => {
      if (!b || !m.empires[i].alive) return;
      const h = heroOf(m, i);
      const g = b.goal;
      const site = g.kind === 'attack' ? m.sites[g.id] : null;
      const near = site !== null && (site.x - h.x) * (site.x - h.x) + (site.y - h.y) * (site.y - h.y) < NEAR * NEAR;
      const comes = near && site!.owner === me && h.alive;
      const was = this.coming[i] === true;
      if (!comes) this.told[i] = false;
      if (comes && !this.told[i]) {
        // Com a pessoa disparada na frente, a aliança de todos contra o líder é dita com todas as letras.
        const all = b.target === me && !this.led;
        this.told[i] = this.want({ who: i, mood: 'angry', text: all ? t('sayLeader') : styleShout(s.styles[i]), at: null }, s);
        if (all && this.told[i]) this.led = true;
      } else if (was && g.kind === 'home' && h.alive) this.want({ who: i, mood: 'scared', text: t('sayRetreat'), at: null }, s);
      // Quem só trocou de alvo dentro da mesma investida não começa outra.
      if (comes || g.kind !== 'attack') this.coming[i] = comes;
    });
  }

  /** Um balão por vez, com descanso entre eles. Sem vaga, a fala se perde: guardada, chegaria fora de hora. */
  private want(say: Say, s: Session): boolean {
    const sec = s.match.tick / TICK_RATE;
    if (this.now || this.rest > 0 || !s.match.empires[say.who] || sec - (this.quiet[say.who] ?? -SAME) < SAME) return false;
    // Fora da tela ninguém veria, e a fala gastaria o descanso à toa.
    if (!this.to || !this.place(say, s, this.to)) return false;
    const look = EMPIRE_LOOKS[say.who];
    this.left = SHOW;
    this.rest = REST;
    this.quiet[say.who] = sec;
    this.now = say;
    this.box.innerHTML = `<b>${faceSvg(say.mood, look.color)}${say.text}</b>`;
    this.box.style.setProperty('--c', look.color);
    this.box.classList.add('on');
    return true;
  }

  /** Em cima da cabeça de quem fala, encostado no placar se ela estiver debaixo dele. Nulo se quem fala não está na tela. */
  private place({ who, at }: Say, s: Session, to: ToScreen): { x: number; y: number } | null {
    const h = heroOf(s.match, who);
    if (!at && !h.alive) return null;
    const foot = at ?? h;
    const body = to(foot.x, foot.y - 0.8);
    if (body.x < 0 || body.x > innerWidth || body.y < 40 || body.y > innerHeight) return null;
    const p = to(foot.x, foot.y - (at ? 1.6 : ABOVE));
    const edge = innerHeight < 520 ? EDGE_LOW : EDGE;
    p.x = Math.min(innerWidth - edge.side, Math.max(edge.side, p.x));
    p.y = Math.min(innerHeight - edge.bottom, Math.max(Math.min(edge.top, innerHeight * 0.44), p.y));
    return p;
  }

  private hide(): void {
    this.now = null;
    this.left = 0;
    this.box.classList.remove('on');
  }
}
