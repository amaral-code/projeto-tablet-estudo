import { NAME } from '../config/names';
import { t, type TextId } from '../i18n';
import type { Mate, Refusal } from '../net/crew';
import type { Lobby } from '../net/lobby';
import { Gallery, portraitTag } from '../render/art/atlas';
import { HERO_IDS } from '../config/heroes';
import { el } from './hud';
import './friends.css';

export const REFUSAL: Record<Refusal | 'net', TextId> = {
  taken: 'nickTaken', bad: 'crewNoone', once: 'nickOnce', noone: 'crewNoone', self: 'crewSelf', full: 'crewFull', version: 'crewVersion', busy: 'crewBusy', lead: 'crewLead', net: 'crewOff',
};
const heroAt = (id: string) => HERO_IDS.find((h) => h === id) ?? 'novato';
/** O apelido vem de outra pessoa. O filtro só deixa passar letra e número, e aqui ele ainda entra como texto. */
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Pedir amizade pelo apelido, responder pedido e chamar para o grupo. */
export class FriendsScreen {
  readonly root = el('div', 'friends');
  onClose: () => void = () => {};
  /** Sem o saguão ligado ainda dá para jogar junto pelo código. */
  onCode: () => void = () => {};
  onErased: () => void = () => {};
  private readonly gallery = new Gallery();
  private note: { text: string; bad: boolean } | null = null;
  private typed = '';
  /** Amigo com as opções de tirar e bloquear abertas. */
  private more = 0;
  private wiping = false;

  constructor(private readonly lobby: Lobby) {
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') e.stopPropagation();
    });
    for (const ev of ['touchmove', 'contextmenu', 'pointerdown']) this.root.addEventListener(ev, (e) => e.stopPropagation());
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  open(): void {
    this.note = null;
    this.more = 0;
    this.wiping = false;
    this.lobby.retry();
    this.paint();
    this.root.classList.add('on');
  }
  close(): void {
    this.root.classList.remove('on');
    this.root.replaceChildren();
    this.gallery.clear();
    this.onClose();
  }
  refresh(): void {
    if (this.isOpen) this.paint();
  }
  say(text: string, bad = true): void {
    this.note = { text, bad };
    this.refresh();
  }

  private row(m: Mate, act: string): string {
    const open = this.more === m.id;
    const state = m.on === 1 ? 'crewHere' : m.on === 2 ? 'crewPlaying' : 'crewAway';
    return `<li class="on${m.on}"><span class="pic">${portraitTag(heroAt(m.hero), m.outfit)}</span><span class="who"><b>${safe(m.nick)}</b><small>${t(state)}</small></span>${open ? `<span class="acts"><button class="lang" data-do="drop" data-id="${m.id}">${t('crewDrop')}</button><button class="lang" data-do="block" data-id="${m.id}">${t('crewBlock')}</button></span>` : act}<button class="dots" data-more="${m.id}" aria-expanded="${open}" aria-label="${t('crewMore', { nick: safe(m.nick) })}"><i></i></button></li>`;
  }

  private paint(): void {
    const { hall, state } = this.lobby;
    const note = this.note ? `<p class="say-so${this.note.bad ? ' bad' : ''}" role="status">${this.note.text}</p>` : '';
    const card = el('div', 'card');
    if (this.wiping) card.innerHTML = `<h2>${t('crewWipeTitle')}</h2><p class="why">${t('crewWipeInfo')}</p>${note}<button class="cta keep">${t('back')}</button><button class="lang wide sure">${t('crewWipeYes')}</button>`;
    else if (!hall) card.innerHTML = `<h2>${t('friends')}</h2><p class="why">${t(state === 'new' ? 'crewNameFirst' : 'crewOff')}</p>${note}<button class="lang wide code">${t('crewCode')}</button><button class="cta done">${t('done')}</button>`;
    else {
      const party = new Set(hall.party.map((m) => m.id));
      const part = (title: string, rows: string[]) => (rows.length ? `<section><h3>${title}</h3><ul>${rows.join('')}</ul></section>` : '');
      const pair = (id: number, yes: string, no: string, yesText: TextId, noText: TextId) => `<span class="acts"><button class="lang yes" data-do="${yes}" data-id="${id}">${t(yesText)}</button><button class="lang" data-do="${no}" data-id="${id}">${t(noText)}</button></span>`;
      const friends = [...hall.friends].sort((a, b) => Number(b.on > 0) - Number(a.on > 0));
      card.innerHTML = `<h2>${t('friends')}</h2><p class="mine">${t('crewYou')} <b>${safe(hall.me.nick)}</b></p>
        <form novalidate><input type="text" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="send" maxlength="${NAME.max}" placeholder="${t('crewHint')}" aria-label="${t('crewHint')}"><button class="lang add">${t('crewAdd')}</button></form>${note}
        ${part(t('crewCalls'), hall.calls.map((c) => `<li class="ask"><b>${safe(c.nick)}</b>${pair(c.id, 'join', 'skip', 'crewJoin', 'crewNotNow')}</li>`))}
        ${part(t('crewAsks'), hall.asks.map((a) => `<li class="ask"><b>${safe(a.nick)}</b>${pair(a.id, 'yes', 'drop', 'crewYes', 'crewNo')}</li>`))}
        ${part(t('friends'), friends.map((m) => this.row(m, party.has(m.id) ? `<em>${t('crewTogether')}</em>` : m.on ? `<button class="lang yes" data-do="call" data-id="${m.id}">${t('crewCall')}</button>` : '')))}
        ${friends.length ? '' : `<p class="why">${t('crewNone')}</p>`}
        ${part(t('crewSent'), hall.sent.map((a) => `<li class="ask"><b>${safe(a.nick)}</b><button class="lang" data-do="drop" data-id="${a.id}">${t('netCancel')}</button></li>`))}
        ${party.size ? `<button class="lang wide leave-crew">${t('crewLeave')}</button>` : ''}<button class="cta done">${t('done')}</button><button class="link wipe">${t('crewWipe')}</button>`;
    }
    const top = this.root.querySelector('.card')?.scrollTop ?? 0;
    const focus = this.root.querySelector('input') === document.activeElement && document.activeElement !== null;
    if (this.isOpen) card.classList.add('still');
    this.root.replaceChildren(card);
    card.scrollTop = top;
    this.gallery.hang(this.root);
    const on = (q: string, run: () => void) => {
      const b = card.querySelector<HTMLButtonElement>(q);
      if (b) b.onclick = run;
    };
    on('.done', () => this.close());
    on('.code', () => {
      this.close();
      this.onCode();
    });
    on('.leave-crew', () => this.lobby.say({ k: 'leave' }));
    on('.wipe', () => this.wipe(true));
    on('.keep', () => this.wipe(false));
    on('.sure', () => {
      if (!this.lobby.erase()) return this.say(t('crewOff'));
      this.close();
      this.onErased();
    });
    const input = card.querySelector('input');
    if (input) {
      input.value = this.typed;
      input.oninput = () => (this.typed = input.value);
      if (focus) input.focus({ preventScroll: true });
      card.querySelector('form')!.onsubmit = (e) => {
        e.preventDefault();
        const nick = this.typed.trim();
        if (!nick) return input.focus();
        this.lobby.say({ k: 'ask', nick });
      };
    }
    for (const b of card.querySelectorAll<HTMLButtonElement>('[data-more]')) {
      b.onclick = () => {
        const id = Number(b.dataset.more);
        this.more = this.more === id ? 0 : id;
        this.paint();
      };
    }
    for (const b of card.querySelectorAll<HTMLButtonElement>('[data-do]')) {
      b.onclick = () => {
        const k = b.dataset.do as 'yes' | 'drop' | 'block' | 'call' | 'join' | 'skip';
        this.note = k === 'call' ? { text: t('crewCalled'), bad: false } : null;
        this.more = 0;
        this.lobby.say({ k, id: Number(b.dataset.id) });
        if (k === 'join') this.close();
        else this.paint();
      };
    }
  }
  private wipe(on: boolean): void {
    this.wiping = on;
    this.note = null;
    this.paint();
  }
  /** O pedido saiu: limpa o campo. */
  asked(nick: string): void {
    this.typed = '';
    this.say(t('crewAsked', { nick: safe(nick) }), false);
  }
}
