import { lookOf } from '../config/wear';
import { REGIONS, type RegionId } from '../config/net';
import { NICKS } from '../config/nicks';
import { t, type TextId } from '../i18n';
import { Link, type Go } from '../net/link';
import { hall, Nearby } from '../net/nearby';
import { homeRegion } from '../net/place';
import { NET_URL, ping, Socket } from '../net/socket';
import type { Seat } from '../net/table';
import { cleanCode, CODE_SIZE, NET_MODES, newCode, tagOf, type NetMode } from '../net/tag';
import { MODES } from '../config/modes';
import { leagueAt } from '../game/league';
import { HERO_IDS, type HeroId } from '../config/heroes';
import type { SaveData } from '../services/storage';
import { iconSvg, type IconId } from '../render/art/icons';
import type { SoundId } from '../audio/synth';
import { el } from './hud';
import { Trip } from './trip';
import './online.css';

const PLACE: Record<RegionId, [name: TextId, lands: TextId]> = {
  sam: ['netSam', 'netSamIn'],
  enam: ['netEnam', 'netEnamIn'],
  weur: ['netWeur', 'netWeurIn'],
  apac: ['netApac', 'netApacIn'],
  oc: ['netOc', 'netOcIn'],
  afr: ['netAfr', 'netAfrIn'],
};
/** Sem resposta da fila por este tempo, desiste e avisa. */
const GIVE_UP_MS = 12000;
/** Mesa que fechou no instante da chegada: tenta outra sem incomodar a pessoa. */
const RETRIES = 3;
/** Mesas que espera por um amigo: pouco mais de um minuto. */
const HUNTS = 6;
const KIND: Record<NetMode, { name: TextId; info: TextId; icon: IconId }> = {
  // Estes dois só se jogam entre pessoas em grupo de amigos, a partir da tela de início.
  normal: { name: 'online', info: 'netFill', icon: 'crown' },
  rapida: { name: 'online', info: 'netFill', icon: 'clock' },
  relampago: { name: 'netNormal', info: 'netNormalInfo', icon: 'clock' },
  ranqueada: { name: 'netRanked', info: 'netRankedInfo', icon: 'crown' },
  duplas: { name: 'duos', info: 'netDuosInfo', icon: 'soldier' },
  noite: { name: 'online', info: 'netFill', icon: 'boss' },
};

/** Escolher o servidor e o apelido, e esperar a mesa encher. */
export class OnlineScreen {
  readonly root = el('div', 'netbox');
  onReady: (go: Go, link: Link, mode: NetMode) => void = () => {};
  /** Trocar o nome: abre o cartão da conta por cima. */
  onName: () => void = () => {};
  /** Qual cena passa enquanto a mesa enche, ou nula para não passar nenhuma. */
  film: () => number | null = () => null;
  sound: (id: SoundId, o: { vol?: number; pitch?: number }) => void = () => {};
  private readonly reel = new Trip((id, o) => this.sound(id, o));
  private link: Link | null = null;
  private room: Awaited<ReturnType<typeof hall>> = null;
  private readonly speed = new Map<RegionId, number | null>();
  private note: TextId | null = null;
  private clock: ReturnType<typeof setTimeout> | undefined;
  private tries = 0;
  /** O tamanho escolhido e o código para cair com um amigo. Ranqueada não aceita código: seria fácil combinar o resultado. */
  private mode: NetMode = 'relampago';
  private code = '';
  private hunts = 0;
  /** O grupo de amigos, quando há um: os nomes e como quem manda chama todos. */
  squad: () => { names: string[]; play(mode: NetMode): void } | null = () => null;
  /** Entrou com o grupo: a região é a de quem chamou. */
  private met: RegionId | null = null;
  /** Versão de teste sem servidor: mostra a tela inteira e diz que ele ainda não foi ligado. */
  private readonly preview = !NET_URL && !!import.meta.env.VITE_CONTA_PREVIA;

  constructor(
    private readonly save: SaveData,
    private readonly keep: () => void,
  ) {}

  /** Descobre por onde dá para jogar aqui. */
  async look(): Promise<void> {
    if (!NET_URL) this.room = await hall();
  }
  /** Sem servidor nem mesa de teste, o botão nem aparece. */
  get on(): boolean {
    return !!NET_URL || this.room !== null || this.preview;
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  /** `now`: já entra na fila, para quem acabou uma partida e quer outra. */
  open(now = false): void {
    this.note = null;
    if (this.save.nick < 0) {
      this.save.nick = Math.floor(Math.random() * NICKS.length);
      this.keep();
    }
    this.root.classList.add('on');
    if (now) this.search();
    else this.pick();
  }
  /** O grupo começou: vai direto para a mesa combinada. */
  join(mode: NetMode, region: RegionId, code: string): void {
    if (this.link) this.back();
    if (this.save.nick < 0) this.save.nick = Math.floor(Math.random() * NICKS.length);
    this.mode = mode;
    this.met = region;
    this.code = code;
    this.tries = this.hunts = 0;
    this.root.classList.add('on');
    this.search();
  }
  /** O código do grupo serve para uma mesa só. */
  private part(): void {
    if (!this.met) return;
    this.met = null;
    this.code = '';
    if (!NET_MODES.some((m) => m === this.mode)) this.mode = 'relampago';
  }
  close(): void {
    clearTimeout(this.clock);
    this.part();
    this.link = null;
    this.reel.stop();
    this.root.classList.remove('on');
    this.root.replaceChildren();
  }
  back(): void {
    if (!this.link) return this.close();
    this.link.close();
    this.link = null;
    clearTimeout(this.clock);
    this.pick();
  }
  failed(): void {
    clearTimeout(this.clock);
    this.link?.close();
    this.link = null;
    this.note = 'netFail';
    this.root.classList.add('on');
    this.pick();
  }

  /** Cada um joga com quem está na mesma região. Só escolhe quem tem aparelho que não diz o fuso. */
  private readonly home = homeRegion();

  /** A região da pessoa. Sem fuso: o que ela escolheu; sem escolha, a resposta mais rápida; sem medida ainda, a primeira. */
  get region(): RegionId {
    if (this.met) return this.met;
    if (this.home) return this.home;
    if (this.save.region) return this.save.region;
    const timed = REGIONS.filter((r) => typeof this.speed.get(r) === 'number').sort((a, b) => this.speed.get(a)! - this.speed.get(b)!);
    return timed[0] ?? REGIONS[0];
  }

  private get called(): string {
    return this.save.name || NICKS[this.save.nick];
  }
  /** O nome mudou com esta tela aberta. */
  refresh(): void {
    if (this.isOpen && !this.link) this.pick();
  }

  private get offered(): readonly RegionId[] {
    return this.home ? [this.home] : REGIONS;
  }

  private pick(): void {
    this.reel.stop();
    this.part();
    const squad = this.squad();
    if (squad && this.mode === 'ranqueada') this.mode = 'relampago';
    const best = [...this.speed].filter(([, v]) => v !== null).sort((a, b) => a[1]! - b[1]!)[0]?.[0];
    const rows = this.offered.map((r) => {
      const ms = this.speed.get(r);
      const say = !NET_URL ? '' : ms === undefined ? '…' : ms === null ? t('netOut') : `${ms} ms`;
      const [name, lands] = PLACE[r];
      if (this.home) return `<div class="mine"><span><b>${t(name)}</b><small>${t(lands)}</small></span><em class="${ms ? (ms < 110 ? 'good' : ms < 220 ? 'fair' : 'poor') : ''}">${say}</em></div>`;
      return `<button role="radio" aria-checked="${r === this.region}" data-r="${r}"><span><b>${t(name)}</b><small>${t(lands)}</small></span><em class="${ms ? (ms < 110 ? 'good' : ms < 220 ? 'fair' : 'poor') : ''}">${r === best ? iconSvg('goal') : ''}${say}</em></button>`;
    });
    const kinds = NET_MODES.map((m) => `<button role="radio" aria-checked="${m === this.mode}" data-m="${m}"${squad && m === 'ranqueada' ? ' disabled' : ''}>${iconSvg(KIND[m].icon)}<b>${t(KIND[m].name)}</b><small>${t('minutes', { n: MODES[m].cfg.match.durationSec / 60 })}</small></button>`).join('');
    const { step, next } = leagueAt(this.save.rank.points);
    const more = squad
      ? `<p class="note squad">${t('crewWith', { names: squad.names.join(', ') })}. ${t('crewNoRank')}</p>`
      : this.mode === 'ranqueada'
        ? `<p class="league" style="--c:${step.color}">${iconSvg('crown')}<b>${t(step.id)}</b><span>${t('leaguePoints', { n: this.save.rank.points })}</span><small>${next ? t('leagueNext', { n: next.at - this.save.rank.points, name: t(next.id) }) : ''} ${t('leagueHere')}</small></p>`
        : `<div class="friend"><label><span>${t('friendCode')}</span><input maxlength="${CODE_SIZE}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="····" value="${this.code}"></label><button class="lang make">${t('friendNew')}</button><small>${t('friendInfo')}</small></div>`;
    const note = this.note ? `<p class="note" role="alert">${t(this.note)}</p>` : this.preview ? `<p class="note">${t(this.room ? 'netRoom' : 'netOff')}</p>` : '';
    const card = el(
      'div',
      'card',
      `<h2>${t('netTitle')}</h2>${note}
      <div class="nick"><span>${t('netNick')}</span><b>${this.called}</b><button class="lang other">${t('netNickNew')}</button></div>
      <div class="kinds" role="radiogroup" aria-label="${t('netKind')}">${kinds}</div><p class="hush">${t(KIND[this.mode].info)}</p>${more}
      ${this.home ? `<p class="hush">${t('netHome')}</p>` : ''}<div class="servers"${this.home ? '' : ` role="radiogroup" aria-label="${t('netRegion')}"`}>${rows.join('')}</div>
      <button class="cta go"${this.preview && !this.room ? ' disabled' : ''}>${t('netGo')}</button><p class="hush">${t('netFill')}</p><button class="plain leave">${t('back')}</button>`,
    );
    const top = this.root.querySelector('.card')?.scrollTop ?? 0;
    this.root.replaceChildren(card);
    card.scrollTop = top;
    for (const b of card.querySelectorAll<HTMLButtonElement>('.servers button')) {
      b.onclick = () => {
        this.save.region = b.dataset.r as RegionId;
        this.keep();
        this.pick();
      };
    }
    for (const b of card.querySelectorAll<HTMLButtonElement>('.kinds button')) {
      b.onclick = () => {
        this.mode = b.dataset.m as NetMode;
        this.pick();
      };
    }
    const code = card.querySelector<HTMLInputElement>('.friend input');
    if (code) {
      code.oninput = () => (code.value = this.code = cleanCode(code.value));
      // Quem está escrevendo não pode andar com o herói nem fechar a tela.
      code.onkeydown = (e) => e.stopPropagation();
      card.querySelector<HTMLButtonElement>('.make')!.onclick = () => (code.value = this.code = newCode());
    }
    card.querySelector<HTMLButtonElement>('.other')!.onclick = () => {
      this.onName();
    };
    card.querySelector<HTMLButtonElement>('.go')!.onclick = () => {
      if (squad) return squad.play(this.mode);
      this.tries = this.hunts = 0;
      // Código pela metade não acha ninguém.
      if (this.friend && this.code.length < CODE_SIZE) {
        this.note = 'friendShort';
        return this.pick();
      }
      this.search();
    };
    card.querySelector<HTMLButtonElement>('.leave')!.onclick = () => this.close();
    if (NET_URL) this.measure();
  }
  /** Uma medida por região a cada vez que o jogo abre. */
  private measure(): void {
    for (const r of this.offered) {
      if (this.speed.has(r)) continue;
      this.speed.set(r, undefined as unknown as null);
      void ping(r).then((ms) => {
        this.speed.set(r, ms);
        if (this.isOpen && !this.link) this.pick();
      });
    }
  }

  /** Procurando com o código de um amigo. */
  private get friend(): boolean {
    return this.mode !== 'ranqueada' && this.code !== '';
  }

  private search(): void {
    const who: Seat = { hero: HERO_IDS.find((h) => h === this.save.hero) ?? ('novato' as HeroId), outfit: lookOf(this.save.outfit, this.save.worn), nick: this.save.nick, ...(this.save.name ? { name: this.save.name } : {}) };
    if (!NET_URL && !this.room) return this.pick();
    this.note = null;
    const tag = tagOf(this.mode, this.friend ? this.code : '');
    const wire = NET_URL ? new Socket(this.region, who, tag) : new Nearby(this.room!, this.region, who, tag);
    const link = (this.link = new Link(wire));
    const mine = (fn: () => void) => () => this.link === link && fn();
    this.wait(null);
    const patience = () => {
      clearTimeout(this.clock);
      this.clock = setTimeout(mine(() => this.failed()), GIVE_UP_MS);
    };
    patience();
    link.onSit = (left) => {
      if (this.link !== link) return;
      patience();
      this.wait(Math.ceil(left / 1000));
    };
    link.onLate = mine(() => {
      link.close();
      if (++this.tries > RETRIES) this.failed();
      else this.search();
    });
    link.onLost = mine(() => this.failed());
    link.onGo = (go) => {
      if (this.link !== link) return;
      clearTimeout(this.clock);
      this.link = null;
      this.tries = 0;
      // A mesa fechou sem o amigo: levanta e senta em outra, por um tempo.
      if (this.friend && go.seats.filter(Boolean).length < 2) {
        link.close();
        if (++this.hunts < HUNTS) return this.search();
        this.note = 'friendNone';
        return this.pick();
      }
      this.onReady(go, link, this.mode);
    };
  }
  /** `left`: segundos até a mesa começar, ditos pelo servidor. */
  private wait(left: number | null): void {
    const text = this.met ? t('crewWait') : this.friend ? t('friendWait', { code: this.code }) : left === null ? t('netReach') : left > 0 ? t('netLeft', { n: left }) : t('netSoon');
    const line = this.root.querySelector('.left');
    if (line) {
      line.textContent = text;
      return;
    }
    const card = el('div', 'card wait', `<h2>${t(KIND[this.mode].name)}</h2><span class="radar"><i></i><i></i><i></i></span><p class="where">${t(PLACE[this.region][0])} · <b>${this.called}</b></p><p class="left" role="status">${text}</p><p class="hush">${t(this.friend && !this.met ? 'friendInfo' : 'netFill')}</p><button class="lang stop">${t('netCancel')}</button>`);
    card.querySelector<HTMLButtonElement>('.stop')!.onclick = () => this.back();
    if (this.reel.running) return this.root.replaceChildren(this.reel.canvas, card);
    this.root.replaceChildren(card);
    const first = this.film();
    if (first === null) return;
    this.reel.canvas.className = 'reel';
    this.reel.raise = 0.08;
    this.root.prepend(this.reel.canvas);
    // Uma atrás da outra até a mesa fechar: a partida nunca espera a cena.
    const roll = (n: number) => this.reel.start(n, 0, HERO_IDS.find((h) => h === this.save.hero) ?? 'novato', lookOf(this.save.outfit, this.save.worn), () => roll(n + 1));
    roll(first);
  }
}
