import { BALANCE } from '../config/balance';
import { EMPIRE_LOOKS } from '../config/empires';
import { MEET_SEC } from '../config/game';
import type { Session } from '../game/session';
import type { LandId } from '../config/lands';
import { MODES } from '../config/modes';
import { t, type TextId } from '../i18n';
import { landOf } from '../sim/map';
import { allied, mateOf } from '../sim/team';
import { heroName, levelName, styleName } from '../i18n/names';
import { Gallery, portraitTag } from '../render/art/atlas';
import { symbolSvg } from '../render/art/icons';
import { el } from './hud';
import './rivals.css';

const LAND_NAME: Record<LandId, TextId> = { rio: 'landRiver', lago: 'landLake', serra: 'landRidge', rios: 'landRivers', campo: 'landPlain' };

/** Quadro mais curto que isto já é jogo andando; e quanto esperar por ele, no máximo, em milissegundos. */
const SMOOTH_MS = 70;
const MAX_WAIT = 1200;

/**
 * Apresentação dos rivais, entre o botão de jogar e o primeiro passo. A partida espera parada enquanto o mapa é
 * desenhado por baixo. Qualquer toque ou tecla começa na hora, e o mesmo toque já serve para andar.
 */
export class MeetScreen {
  readonly root = el('div', 'meet');
  onDone: () => void = () => {};
  private readonly gallery = new Gallery();
  private timer = 0;
  private frame = 0;

  constructor() {
    // O toque que fecha a apresentação já vale para andar, mas não aperta o botão que estava por baixo dela.
    let used = -1;
    const go = (e: Event) => {
      const id = (e as PointerEvent).pointerId ?? -1;
      used = this.isOpen ? id : -1;
      if (!this.isOpen) return;
      if (e.type === 'pointerdown' && (e.target as Element).closest?.('button')) e.stopPropagation();
      this.close();
    };
    window.addEventListener(
      'click',
      (e) => {
        if (used < 0 || (e as PointerEvent).pointerId !== used) return;
        used = -1;
        e.stopPropagation();
        e.preventDefault();
      },
      { capture: true },
    );
    window.addEventListener('pointerdown', go, { capture: true });
    window.addEventListener('keydown', (e) => !e.repeat && e.code !== 'Escape' && go(e), { capture: true });
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  /** `shift`: por que o automático mudou o nível, quando mudou. */
  open(session: Session, me: number, news = '', shift: 'up' | 'down' | null = null, name = ''): void {
    const { empires } = session.match;
    const mate = mateOf(session.match, me);
    const mode = session.plan.mode ?? 'normal';
    const face = (i: number) => {
      const look = EMPIRE_LOOKS[i];
      const mine = i === me;
      const pal = i === mate;
      return `<li class="${mine ? 'me' : ''}" style="--c:${look.color};--d:${look.dark};--l:${look.light};--i:${i}"><i>${symbolSvg(look.symbol)}</i>${portraitTag(empires[i].hero, empires[i].outfit, i)}<b${mine && name.length > 8 ? ' class="long"' : ''}>${mine ? name || t('you') : session.names[i]}</b><small>${mine && name ? `${t('you')} · ` : ''}${heroName(empires[i].hero)}</small>${pal ? `<span class="way">${t('mate')}</span>` : mine || session.plan.seats ? '' : `<span class="way">${styleName(session.styles[i])}</span>`}</li>`;
    };
    // Nas duplas os parceiros ficam lado a lado.
    const rivals = empires.filter((e) => !allied(session.match, e.id, me)).sort((a, b) => a.team - b.team || a.id - b.id).map((e) => face(e.id));
    const level = levelName(session.plan.difficulty);
    const say = shift ? t(shift === 'up' ? 'levelUp' : 'levelDown', { level: level.toLowerCase() }) : t('levelLine', { level: level.toLowerCase() });
    this.root.innerHTML = `<ul class="mine${mate >= 0 ? ' duo' : ''}">${face(me)}${mate >= 0 ? face(mate) : ''}</ul><h2>${t('meetVs')}</h2><ul class="foes">${rivals.join('')}</ul>
      <footer>${news ? `<p class="news"><b>${t('newsNow')}</b>${news}</p>` : ''}<p><b class="where">${t('minutes', { n: session.match.cfg.match.durationSec / 60 })} · ${t(LAND_NAME[landOf(session.plan.mapSeed, MODES[mode].cfg)])}</b>${t('goalLine', { goal: BALANCE.match.winShare * 100 })}${session.plan.seats ? `<small>${t('netRivals')}</small>` : `<small>${mate >= 0 ? t('duoLine') : t('rivals', { n: rivals.length })}</small><small class="level">${say}</small>`}</p><span class="bar"><i style="animation-duration:${MEET_SEC}s"></i></span><em>${t(session.plan.seats ? 'netSoon' : 'meetTap')}</em></footer>`;
    this.gallery.hang(this.root);
    this.root.classList.add('on');
    clearTimeout(this.timer);
    this.root.classList.remove('go');
    const now = performance.now();
    this.settle(now, now + MAX_WAIT);
  }

  /** Em celular lento o mapa ainda está sendo desenhado por trás: os segundos só contam quando os quadros já andam. */
  private settle(last: number, until: number): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame((now) => {
      if (!this.isOpen) return;
      if (now - last > SMOOTH_MS && now < until) return this.settle(now, until);
      this.root.classList.add('go');
      this.timer = window.setTimeout(() => this.close(), MEET_SEC * 1000);
    });
  }

  private close(): void {
    this.drop();
    this.onDone();
  }
  /** Fecha sem avisar ninguém. */
  drop(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    if (!this.isOpen) return;
    this.root.classList.remove('on');
    this.root.replaceChildren();
    this.gallery.clear();
  }
}
