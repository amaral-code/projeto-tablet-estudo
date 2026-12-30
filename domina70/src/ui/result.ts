import { TICK_RATE } from '../config/balance';
import { EMPIRE_LOOKS } from '../config/empires';
import type { HeroId } from '../config/heroes';
import type { Fall } from '../game/fall';
import type { History } from '../game/history';
import type { MissionRow } from '../game/missions';
import { t } from '../i18n';
import { heroName } from '../i18n/names';
import { Gallery, portraitTag } from '../render/art/atlas';
import { iconSvg } from '../render/art/icons';
import { Miniature } from '../render/miniature';
import type { EndCause, Match } from '../sim/types';
import { allied, mateOf, teamShare } from '../sim/team';
import { el, empireTag } from './hud';
import { fallText, lossTip, leagueRow, prizeRow, scoreBox, shareButton, type EndExtra } from './end';
import { missionList } from './missions';

export interface Outcome {
  won: boolean;
  cause: EndCause;
  /** Quem venceu ou quem derrubou o trono da pessoa. */
  by: number;
  /** Como a casa da pessoa caiu, quando foi assim que acabou. */
  fall?: Fall;
}

const REPLAY_SEC = 7;

/** Tela final: resultado, melhor porcentagem, replay do mapa mudando de cor e jogar de novo. */
export class ResultScreen {
  readonly root = el('div', 'result');
  onAgain: () => void = () => {};
  onShop: () => void = () => {};
  onFresh: () => void = () => {};
  /** Tocou no próximo personagem. */
  onPrize: (hero: HeroId, outfit: number) => void = () => {};
  onShared: (way: 'sistema' | 'baixar') => void = () => {};
  private raf = 0;
  private readonly gallery = new Gallery();

  /** `names`: apelido de cada império, com "Você" no lugar da pessoa. */
  show(m: Match, names: readonly string[], history: History, me: number, out: Outcome, record: boolean, gold: number, secrets: readonly HeroId[], missions: readonly MissionRow[], news: string, extra: EndExtra): void {
    const e = m.empires[me];
    const best = Math.floor(e.bestShare * 100);
    const sec = Math.floor(m.tick / TICK_RATE);
    const card = el('div', `card ${out.won ? 'won' : 'lost'}`);
    const canvas = el('canvas', 'replay');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', t('replay'));
    const rank = m.empires
      .slice()
      .sort((a, b) => a.place - b.place || Number(b.alive) - Number(a.alive) || b.cells - a.cells)
      .map((o) => `<li class="${allied(m, o.id, me) ? 'me' : ''}">${empireTag(o.id, names[o.id])}<span>${Math.floor((o.cells / m.map.conquerable) * 100)}%</span></li>`)
      .join('');
    const why = out.fall ? fallText(out.fall) : out.won ? '' : lossTip(e);
    const rematch = out.cause === 'throne' && !out.won && !extra.online;
    const again = el('button', 'cta', t(rematch ? 'rematch' : 'again'));
    again.onclick = () => this.onAgain();
    card.append(
      el('h1', '', `${title(out, e.place, names, mateOf(m, me) >= 0)}${why ? `<small>${why}</small>` : ''}`),
      scoreBox(e, out.won, best, record, extra.old, Math.floor(teamShare(m, me) * 100)),
    );
    const share = shareButton(m, me, out.won, best, (way) => this.onShared(way));
    if (share) card.querySelector('.best')!.append(share);
    const mid = el('div', 'mid');
    const stats = el(
      'div',
      'stats',
      [
        [`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, t('statTime')],
        [String(e.stats.postsBuilt), t('statPosts')],
        [String(e.stats.tamed), t('statTamed')],
        [String(e.stats.thronesTaken), t('statThrones')],
      ]
        .map(([n, label]) => `<p><b>${n}</b>${label}</p>`)
        .join(''),
    );
    const side = el('div', 'side');
    side.append(el('ol', 'rank', rank), stats);
    mid.append(canvas, side);
    // As que fecharam; sem nenhuma, a que ficou mais perto: a tela não vira lista.
    const near = missions.filter((r) => !r.done).sort((a, b) => b.now / b.goal - a.now / a.goal);
    const full = missions.filter((r) => r.done);
    // Nas primeiras partidas, o que vem de novo na próxima vale mais do que a missão que ainda falta.
    const shown = news ? full : [...full, ...near].slice(0, Math.max(1, full.length));
    const shop = el('button', 'plain', t('shopOpen'));
    shop.onclick = () => this.onShop();
    const links = el('div', 'links');
    if (rematch) {
      // Revanche repete o mapa e os rivais; daqui sai quem prefere outro mapa.
      const fresh = el('button', 'plain fresh', t('newMatch'));
      fresh.onclick = () => this.onFresh();
      links.append(fresh);
    }
    links.append(shop);
    const { prize } = extra;
    card.append(mid, ...(extra.league ? [leagueRow(extra.league)] : []), el('p', 'earned', `${iconSvg('coin')}${t('earned', { gold })}${extra.stars ?? ''}${extra.day ? `<small>${iconSvg('day')}${t('dayDone', { pct: extra.day.best })}${extra.day.record ? ` · ${t('record')}` : ''}${extra.day.gold ? ` · +${extra.day.gold}` : ''}</small>` : ''}`), ...(extra.chest ? [extra.chest] : prize ? [prizeRow(prize, extra.gained, () => this.onPrize(prize.hero, prize.outfit))] : []), ...secrets.map((id) => el('p', 'secret-won', `<span>${portraitTag(id, 0)}</span><b>${heroName(id)}</b>${t('secretWon')}`)), ...(shown.length ? [missionList(shown)] : []), ...(news ? [el('p', 'news', `<b>${t('newsNext')}</b>${news}`)] : []), again, links);
    this.root.replaceChildren(card);
    this.root.classList.add('on');
    this.gallery.hang(this.root);
    this.play(m, history, canvas);
    again.focus({ preventScroll: true });
    // Espaço também é a arrancada: quem ainda estava jogando não pode pular o resultado sem ver.
    const born = performance.now();
    card.addEventListener('keydown', (e) => (e.repeat || performance.now() - born < 700) && ['Space', 'Enter'].includes(e.code) && e.preventDefault(), true);
  }

  hide(): void {
    cancelAnimationFrame(this.raf);
    this.root.classList.remove('on');
    this.root.replaceChildren();
    this.gallery.clear();
  }

  private play(m: Match, history: History, canvas: HTMLCanvasElement): void {
    const mini = new Miniature(canvas, m.map, 5, EMPIRE_LOOKS);
    const owner = new Int8Array(history.start);
    const thrones = m.empires.map((e) => m.sites[e.throneSite]);
    let at = 0;
    let begin = performance.now();
    let lastPaint = 0;
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      if (now - lastPaint < 32) return;
      lastPaint = now;
      const k = (now - begin) / 1000 / REPLAY_SEC;
      if (k > 1.25) {
        // Segura o quadro final um instante e recomeça.
        owner.set(history.start);
        at = 0;
        begin = now;
        return;
      }
      at = history.play(owner, at, Math.min(1, k) * history.lastTick);
      mini.paint(owner);
      thrones.forEach((s, id) => {
        if (owner[s.cy * m.map.w + s.cx] === id) mini.mark(id, s.x, s.y, 4.4);
      });
    };
    this.raf = requestAnimationFrame(frame);
  }
}

function title(out: Outcome, place: number, names: readonly string[], duo = false): string {
  if (out.won && duo) return t('winDuo');
  if (out.won) return t(out.cause === 'share' ? 'winShare' : out.cause === 'last' ? 'winLast' : 'winTime');
  if (out.cause === 'throne') return t('loseThroneBy', { name: names[out.by] });
  if (out.cause === 'time') return t('loseTime', { place });
  return t('loseShare', { name: names[out.by] });
}
