import { getLang, t, type TextId } from '../i18n';
import { iconSvg } from '../render/art/icons';
import { NICKS } from '../config/nicks';
import { cleanName, NAME } from '../config/names';
import type { Account, Result, Trouble } from '../services/account';
import { googleButton, googleWorksHere } from '../services/google';
import { el } from './hud';

type Step = 'door' | 'mail' | 'code' | 'mine' | 'leave' | 'erase';
const TROUBLE: Record<Trouble, TextId> = { net: 'accNet', wait: 'accWait', badMail: 'accBadMail', badCode: 'accBadCode', lateCode: 'accLateCode', busy: 'accBusy', google: 'accNoGoogle' };

/**
 * O nome no jogo e a conta, num cartão só: Google, e-mail ou jogar sem conta. Sem conta é sempre um toque, do mesmo tamanho das
 * outras; o que pede conta é a partida entre pessoas. Sem servidor de contas, o cartão tem só o nome.
 */
export class AccountScreen {
  readonly root = el('div', 'accounts');
  onClose: () => void = () => {};
  private step: Step = 'door';
  private mail = '';
  private busy = false;
  private note: { text: string; bad: boolean } | null = null;
  /** Quando dá para pedir outro código. */
  private againAt = 0;
  private clock: ReturnType<typeof setInterval> | undefined;

  /** Veio do botão online: ao entrar, segue para lá. */
  private people = false;

  constructor(
    private readonly account: Account,
    private readonly name: { get(): string; /** Já não pode trocar. */ fixed(): boolean; /** O nick atual não vale no servidor: escolher outro não gasta a troca. */ clash(): boolean; /** Nulo: ficou com ele. */ set(name: string): Promise<TextId | null> },
  ) {
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    // O que se digita aqui não anda com o herói nem pausa o jogo.
    this.root.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') e.stopPropagation();
    });
    // O jogo prende o arrasto e o toque longo; no campo de texto eles rolam e colam.
    for (const ev of ['touchmove', 'contextmenu']) this.root.addEventListener(ev, (e) => e.stopPropagation());
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }
  /** `people`: a pessoa quis jogar online e falta a conta. */
  open(people = false, note: TextId | null = null): void {
    this.people = people;
    this.note = null;
    this.busy = false;
    this.go(this.account.inside ? 'mine' : 'door');
    this.root.classList.add('on');
    if (note) this.say(t(note));
  }
  close(): void {
    // Fechou sem escolher: fica o que estava escrito, se servir, ou a sugestão. Se o servidor recusar, ele pergunta de novo.
    if (!this.name.get()) void this.name.set(cleanName(this.typed) ?? this.spare);
    clearInterval(this.clock);
    this.account.answered();
    this.root.classList.remove('on');
    this.root.replaceChildren();
    this.onClose();
  }
  /** A pessoa quis jogar online e agora tem conta? Vale uma vez. */
  get wantsPeople(): boolean {
    const go = this.people && this.account.inside;
    this.people = false;
    return go;
  }
  /** Botão voltar: um passo por vez. */
  back(): void {
    if (this.busy) return;
    if (this.step === 'mail') this.go('door');
    else if (this.step === 'code') this.go('mail');
    else if (this.step === 'leave' || this.step === 'erase') this.go('mine');
    else this.close();
  }
  /** O estado do envio mudou enquanto a tela estava aberta. */
  refresh(): void {
    if (this.isOpen && !this.busy && this.step === 'mine') this.go(this.account.inside ? 'mine' : 'door');
  }

  private go(step: Step): void {
    // O mesmo passo redesenhado não abre de novo: o cartão pularia duas vezes.
    const again = this.isOpen && step === this.step;
    if (step !== this.step) this.note = null;
    this.step = step;
    clearInterval(this.clock);
    const card = el('div', `card account ${step}${again ? ' still' : ''}`);
    if (step === 'mail') this.mailForm(card);
    else if (step === 'code') this.codeForm(card);
    else this[step](card);
    this.root.replaceChildren(card);
    this.wireName(card);
    if (step === 'door') void this.google(card);
    // O nome não chama o teclado sozinho: taparia as entradas.
    card.querySelector<HTMLInputElement>('input:not(.my-name)')?.focus({ preventScroll: true });
  }
  private say(text: string, bad = true): void {
    this.note = { text, bad };
    const p = this.root.querySelector('.say-so');
    if (p) {
      p.textContent = text;
      p.classList.toggle('bad', bad);
    }
  }
  private explain(r: Result): void {
    if (r.ok) return;
    this.say(r.why === 'badCode' && r.left === undefined ? t('accBadCode') : r.why === 'badCode' && r.left === 0 ? t('accLateCode') : t(TROUBLE[r.why], { time: waitText(r.wait ?? 60) }));
  }
  /** Trava os botões enquanto espera resposta: dois toques não viram dois pedidos. */
  private async during<T>(work: () => Promise<T>): Promise<T> {
    this.busy = true;
    this.root.classList.add('busy');
    try {
      return await work();
    } finally {
      this.busy = false;
      this.root.classList.remove('busy');
    }
  }
  private html(head: string, body: string): string {
    return `${head}${body}<p class="say-so ${this.note?.bad ? 'bad' : ''}" role="status">${this.note?.text ?? ''}</p>`;
  }
  private on(card: HTMLElement, sel: string, run: () => void): void {
    const b = card.querySelector<HTMLButtonElement>(sel);
    if (b) b.onclick = () => !this.busy && run();
  }

  // ------------------------------------------------------------ o nome

  /** Sugestão para quem não quer pensar em um. */
  private spare: string = suggest();
  /** Já avisou que a troca é uma só. */
  private warned = '';
  private typed = '';
  private nameField(): string {
    this.typed = this.name.get() || this.spare;
    this.warned = '';
    if (this.name.fixed()) return `<p class="name-row fixed"><span>${t('nameTitle')}</span><b>${this.typed}</b></p><small>${t('nickFixed')}</small>`;
    return `<label class="name-row"><span>${t('nameTitle')}</span><input class="my-name" type="text" name="nome-no-jogo" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" maxlength="${NAME.max}" value="${this.typed}"><button type="button" class="other-name" aria-label="${t('nameOther')}">${iconSvg('swap')}</button></label><small>${t('nickLeft')}</small>`;
  }
  private wireName(card: HTMLElement): void {
    const input = card.querySelector<HTMLInputElement>('.my-name');
    if (!input) return;
    input.onfocus = () => input.select();
    input.oninput = () => {
      this.typed = input.value;
      if (this.note?.bad) this.say('');
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter') input.blur();
    };
    card.querySelector<HTMLButtonElement>('.other-name')!.onclick = (e) => {
      e.preventDefault();
      input.value = this.typed = this.spare = suggest();
      this.say('');
    };
  }
  /** Guarda o que está escrito. Nome que não serve explica e não deixa seguir. */
  private async keepName(): Promise<boolean> {
    const name = cleanName(this.typed);
    if (!name) {
      this.say(t('nameBad', { min: NAME.min, max: NAME.max }));
      return false;
    }
    const old = this.name.get();
    if (name === old && !this.name.clash()) return true;
    if (old && !this.name.clash() && this.warned !== name) {
      this.warned = name;
      this.say(t('nickSure'));
      return false;
    }
    const no = await this.during(() => this.name.set(name));
    if (no) this.say(t(no));
    return no === null;
  }
  /** Guarda o nick e segue. */
  private then(next: () => void): void {
    void this.keepName().then((ok) => ok && next());
  }

  private door(card: HTMLElement): void {
    if (this.account.mode === 'off') {
      card.innerHTML = this.html(`<h2>${t('nameAsk')}</h2>`, `${this.nameField()}<small>${t('nameInfo')}</small><button class="cta done">${t('done')}</button>`);
      this.on(card, '.done', () => this.then(() => this.close()));
      return;
    }
    const preview = this.account.mode === 'preview';
    const off = preview ? ` disabled` : '';
    const tag = preview ? `<em>${t('accSoon')}</em>` : '';
    const google = preview ? `<button class="lang wide by-google"${off}>${t('accGoogle')}${tag}</button>` : this.account.googleId && googleWorksHere() ? '<div class="google-box"></div>' : '';
    card.innerHTML = this.html(
      `<h2>${t(this.account.lapsed ? 'accAgain' : this.people ? 'accPeople' : 'accTitle')}</h2>${this.nameField()}<p class="why">${t(preview ? 'accPreview' : this.account.lapsed ? 'accLapsed' : this.people ? 'accPeopleWhy' : 'accWhy')}</p>`,
      `${google}<button class="lang wide by-mail"${off}>${iconSvg('mail')}${t('accMail')}${tag}</button><i class="or">${t('accOr')}</i><button class="lang wide guest">${t(this.people ? 'accNotNow' : 'accGuest')}</button><small>${t(preview ? 'accGuestSoon' : 'accGuestInfo')}</small>`,
    );
    this.on(card, '.by-mail', () => this.then(() => this.go('mail')));
    this.on(card, '.guest', () => this.then(() => this.close()));
  }
  private async google(card: HTMLElement): Promise<void> {
    const box = card.querySelector<HTMLElement>('.google-box');
    if (!box || !this.account.googleId) return;
    try {
      await googleButton(box, this.account.googleId, getLang(), (credential) => {
        if (this.busy || !this.isOpen) return;
        this.then(() => void this.during(() => this.account.enterGoogle(credential)).then((r) => (r.ok ? this.welcome() : this.explain(r))));
      });
    } catch {
      // Sem internet ou bloqueado: sobra o e-mail e jogar sem conta.
      box.remove();
    }
  }

  private mailForm(card: HTMLElement): void {
    card.innerHTML = this.html(
      `<h2>${t('accMailTitle')}</h2>`,
      `<form novalidate><input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="254" placeholder="${t('accMailHint')}" aria-label="${t('accMailTitle')}"><button class="cta send">${t('accSend')}</button></form><small>${t('accMailInfo')}</small><button class="link go-back">${t('back')}</button>`,
    );
    const input = card.querySelector('input')!;
    input.value = this.mail;
    card.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      if (!this.busy) void this.sendCode(input.value.trim());
    };
    this.on(card, '.go-back', () => this.go('door'));
  }
  private async sendCode(mail: string): Promise<void> {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return this.say(t('accBadMail'));
    const same = mail === this.mail;
    this.mail = mail;
    const r = await this.during(() => this.account.askCode(mail, getLang()));
    if (r.ok) this.againAt = Date.now() + 60_000;
    else if (r.why === 'wait') {
      this.againAt = Date.now() + (r.wait ?? 60) * 1000;
      // O código de há pouco ainda vale: leva a pessoa até o lugar de digitar.
      if (!same || this.step !== 'mail') return this.explain(r);
    } else return this.explain(r);
    this.go('code');
  }

  private codeForm(card: HTMLElement): void {
    card.innerHTML = this.html(
      `<h2>${t('accCodeTitle')}</h2><p class="why">${t('accCodeInfo')} <b></b></p>`,
      `<form novalidate><input class="code" type="text" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="······" aria-label="${t('accCodeTitle')}"><button class="cta send">${t('accConfirm')}</button></form><button class="link resend"></button><button class="link go-back">${t('accOther')}</button>`,
    );
    // O e-mail vem da pessoa: entra como texto, nunca como marcação.
    card.querySelector('.why b')!.textContent = this.mail;
    const input = card.querySelector('input')!;
    const check = () => {
      if (this.busy) return;
      if (!/^\d{6}$/.test(input.value)) return this.say(t('accSix'));
      void this.during(() => this.account.enterCode(this.mail, input.value)).then((r) => {
        if (r.ok) return this.welcome();
        input.value = '';
        input.focus();
        this.explain(r);
      });
    };
    input.oninput = () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 6);
      if (input.value.length === 6) check();
    };
    card.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      check();
    };
    this.on(card, '.go-back', () => this.go('mail'));
    const again = card.querySelector<HTMLButtonElement>('.resend')!;
    this.on(card, '.resend', () => {
      void this.during(() => this.account.askCode(this.mail, getLang())).then((r) => {
        if (r.ok || r.why === 'wait') this.againAt = Date.now() + (r.ok ? 60 : (r.wait ?? 60)) * 1000;
        tick();
        if (r.ok) this.say(t('accSentAgain'), false);
        else this.explain(r);
      });
    });
    const tick = () => {
      const left = Math.ceil((this.againAt - Date.now()) / 1000);
      again.disabled = left > 0;
      again.textContent = left > 0 ? t('accResendIn', { time: waitText(left) }) : t('accResend');
    };
    tick();
    this.clock = setInterval(tick, 1000);
  }
  private welcome(): void {
    this.mail = '';
    // Entrou para jogar online: segue direto para lá.
    if (this.people) return this.close();
    this.go('mine');
    this.say(t('accWelcome'), false);
  }

  private mine(card: HTMLElement): void {
    const who = this.account.who;
    card.innerHTML = this.html(
      `<h2>${t('accMine')}</h2><p class="why">${who?.by === 'google' ? t('accByGoogle') : t('accByMail')} <b></b></p>`,
      `${this.nameField()}<p class="state ${this.account.safe ? 'ok' : ''}">${t(this.account.safe ? 'accSafe' : 'accWaiting')}</p><button class="cta done">${t('done')}</button><div class="pair"><button class="link sign-out">${t('accLeave')}</button><button class="link wipe">${t('accErase')}</button></div>`,
    );
    card.querySelector('.why b')!.textContent = who?.mail ?? '';
    this.on(card, '.done', () => this.then(() => this.close()));
    this.on(card, '.sign-out', () => this.go('leave'));
    this.on(card, '.wipe', () => this.go('erase'));
  }
  private confirm(card: HTMLElement, title: TextId, text: TextId, yes: TextId, run: () => Promise<boolean>, fail: TextId): void {
    card.innerHTML = this.html(`<h2>${t(title)}</h2><p class="why">${t(text)}</p>`, `<button class="cta keep">${t('accKeep')}</button><button class="lang wide sure">${t(yes)}</button>`);
    this.on(card, '.keep', () => this.go('mine'));
    this.on(card, '.sure', () => {
      void this.during(run).then((ok) => (ok ? this.go('door') : this.say(t(fail))));
    });
  }
  private leave(card: HTMLElement): void {
    this.confirm(card, 'accLeaveTitle', 'accLeaveInfo', 'accLeave', () => this.account.leave(), 'accLeaveFail');
  }
  private erase(card: HTMLElement): void {
    this.confirm(card, 'accEraseTitle', 'accEraseInfo', 'accErase', () => this.account.erase(), 'accNet');
  }
}

/** Um apelido da lista com dois números: quase sempre está livre. */
function suggest(): string {
  const nick = NICKS[Math.floor(Math.random() * NICKS.length)].replace(/[^\p{L}]+$/u, '').replace(/\d+$/, '');
  return `${[...nick].slice(0, NAME.max - 2).join('')}${10 + Math.floor(Math.random() * 90)}`;
}

/** 45 vira "45 s"; 3.000 vira "50 min". */
function waitText(sec: number): string {
  return sec < 100 ? `${Math.max(1, Math.ceil(sec))} s` : `${Math.ceil(sec / 60)} min`;
}
