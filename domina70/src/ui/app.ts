import { TICK_RATE } from '../config/balance';
import { EASY_MATCHES } from '../config/bots';
import { EMPIRE_LOOKS } from '../config/empires';
import { planMatch, Session, type Plan } from '../game/session';
import { detectLang, getLang, setLang, t } from '../i18n';
import { heroName, petName, speciesName } from '../i18n/names';
import { Wardrobe } from '../game/wardrobe';
import { heroPortrait } from '../render/art/atlas';
import { DemoAds } from './demo-ad';
import { ShopScreen } from './shop';
import { GAME_NAME } from '../config/game';
import { BALANCE } from '../config/balance';
import { iconSvg, SYMBOLS } from '../render/art/icons';
import type { Stage } from '../render/scene';
import type { Metrics } from '../services/metrics';
import type { Storage } from '../services/storage';
import { share } from '../sim/territory';
import type { SimEvent, Tool } from '../sim/types';
import { heroOf } from '../sim/units';
import { nextHint, type Hint } from './guide';
import { el, empireName, empireTag, Hud } from './hud';
import { Controls } from './input';
import { ResultScreen, type Outcome } from './result';

const ME = 0;

/** Junta tudo: vitrine, partida, pausa e resultado. */
export class App {
  private readonly hud = new Hud(EMPIRE_LOOKS);
  private readonly result = new ResultScreen();
  private readonly title = el('div', 'title');
  private readonly pauseBox = el('div', 'pausebox');
  private readonly controls: Controls;
  private readonly save;
  private readonly wardrobe: Wardrobe;
  private readonly shop: ShopScreen;
  private session!: Session;
  private playing = false;
  private moved = false;
  private startX = 0;
  private startY = 0;
  private hintIn = 0;
  private hint: Hint | null = null;
  private endIn = -1;
  private outcome: Outcome | null = null;
  private warned = 0;
  private lastMinute = false;
  private siege = false;
  /** Dicas já vistas na primeira partida: é o tutorial do jogo. */
  private readonly taught = new Set<string>();

  constructor(
    root: HTMLElement,
    private readonly stage: Stage,
    private readonly storage: Storage,
    private readonly metrics: Metrics,
  ) {
    this.save = storage.load();
    setLang(this.save.lang ?? detectLang());
    this.wardrobe = new Wardrobe(this.save);
    this.shop = new ShopScreen(this.wardrobe, new DemoAds(root), metrics);
    this.shop.onChange = () => storage.save(this.save);
    this.shop.onClose = () => this.showTitle();
    stage.shakeOn = this.save.shake;
    this.controls = new Controls(root, () => stage.heroOnScreen());
    root.append(this.hud.root, this.title, this.pauseBox, this.result.root, this.shop.root);
    this.hud.pauseButton.onclick = () => this.pause();
    // Com um dedo no direcional, o navegador não gera clique para o segundo: a pausa escuta o toque.
    this.hud.pauseButton.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.pause();
    });
    this.hud.onTool = (tool) => this.pickTool(tool);
    this.controls.onTool = (tool) => this.pickTool(tool);
    this.hud.onPower = this.controls.onPower = () => {
      if (this.controls.enabled) this.controls.command.power = true;
    };
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' && e.code !== 'KeyP') return;
      if (this.pauseBox.classList.contains('on')) this.resume();
      else this.pause();
    });
    this.result.onAgain = () => (this.outcome?.cause === 'throne' ? this.rematch() : this.start());
    this.result.onShop = () => {
      this.result.hide();
      this.shop.open();
    };
    for (const box of [this.hud.pauseButton, this.title, this.pauseBox, this.result.root, this.shop.root]) {
      // Toque em botão não vira joystick.
      box.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    stage.onEvents = (ev) => this.listen(ev);
    stage.onFrame = (dt) => this.frame(dt);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing && this.endIn < 0) this.pause();
    });
    this.showTitle();
  }

  get state(): 'title' | 'playing' | 'result' {
    return this.playing ? 'playing' : this.result.root.classList.contains('on') ? 'result' : 'title';
  }
  get current(): Session {
    return this.session;
  }
  get currentHint(): Hint | null {
    return this.hint;
  }

  // ------------------------------------------------------------ telas

  /** A vitrine é o jogo de verdade: seis bots jogando ao fundo. */
  private showTitle(): void {
    this.playing = false;
    this.controls.enabled = false;
    this.hud.root.classList.remove('on');
    this.pauseBox.classList.remove('on');
    this.stage.guide = null;
    this.stage.running = true;
    this.session = new Session(planMatch(seedNow(), 'normal', null));
    // Começa com os impérios já de pé, para a primeira imagem ser o mapa tomado de cor.
    this.session.advance(0, () => {});
    for (let i = 0; i < 70 * TICK_RATE; i += 7) this.session.advance(7 / TICK_RATE, () => {});
    this.stage.open(this.session, -1);
    const me = this.wardrobe.loadout;
    const logo = `<h1 class="logo"><span>${GAME_NAME.word}</span><strong>${GAME_NAME.number}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SYMBOLS.estrela}"/></svg></strong></h1>`;
    this.title.innerHTML = `${logo}<div class="bottom"><p>${t('goalLine', { goal: BALANCE.match.winShare * 100, min: BALANCE.match.durationSec / 60 })}</p><button class="cta play">${t('play')}</button><button class="open-shop">${heroPortrait(EMPIRE_LOOKS[ME], me.hero, me.outfit)}<span><b>${heroName(me.hero)}</b>${t('shopOpen')}</span><em>${iconSvg('coin')}${this.wardrobe.gold}</em></button><button class="lang" aria-label="${t('langSwitch')}">${getLang() === 'pt' ? 'English' : 'Português'}</button></div>`;
    if (this.metrics.available && this.metrics.allowed === null) this.title.querySelector('.bottom')!.before(this.ask());
    this.title.classList.add('on');
    (this.title.querySelector('.play') as HTMLButtonElement).onclick = () => this.start();
    (this.title.querySelector('.open-shop') as HTMLButtonElement).onclick = () => {
      this.title.classList.remove('on');
      this.shop.open();
    };
    (this.title.querySelector('.lang') as HTMLButtonElement).onclick = () => {
      setLang(getLang() === 'pt' ? 'en' : 'pt');
      this.save.lang = getLang();
      this.storage.save(this.save);
      this.showTitle();
    };
  }

  /** Pergunta antes de contar. Não tampa o botão de jogar, e "Não" tem o mesmo tamanho de "Pode". */
  private ask(): HTMLElement {
    const box = el('section', 'ask', `<b>${t('askTitle')}</b><p>${t('askText')}</p><details><summary>${t('askMore')}</summary><p>${t('askList')}</p></details><div><button class="no">${t('askNo')}</button><button class="yes">${t('askYes')}</button></div>`);
    for (const b of box.querySelectorAll('button')) {
      b.onclick = () => {
        this.metrics.allow(b.className === 'yes');
        box.remove();
      };
    }
    return box;
  }

  /** Mesmo mapa e mesmos rivais, com outra sorte. */
  private rematch(): void {
    const { plan } = this.session;
    this.start(undefined, { ...plan, seed: seedNow(), me: this.wardrobe.loadout });
  }

  start(seed = seedNow(), plan?: Plan): void {
    this.title.classList.remove('on');
    this.result.hide();
    this.pauseBox.classList.remove('on');
    this.session = new Session(plan ?? planMatch(seed, this.save.matches < EASY_MATCHES ? 'facil' : 'normal', this.wardrobe.loadout));
    this.stage.running = true;
    this.stage.open(this.session, ME);
    const h = heroOf(this.session.match, ME);
    this.startX = h.x;
    this.startY = h.y;
    this.moved = false;
    this.hint = null;
    this.hintIn = 0;
    this.endIn = -1;
    this.outcome = null;
    this.warned = 0;
    this.lastMinute = false;
    this.siege = false;
    this.hud.open(this.session.match);
    this.pickTool('axe');
    this.controls.command.power = false;
    this.hud.root.classList.add('on');
    this.controls.enabled = true;
    this.playing = true;
    this.metrics.send('match_start', { nth: this.save.matches + 1, level: this.save.matches < EASY_MATCHES ? 'facil' : 'normal', hero: this.wardrobe.loadout.hero });
  }

  private pickTool(tool: Tool): void {
    this.controls.command.tool = tool;
    this.hud.setTool(tool);
    this.hud.want(null);
  }

  private resume(): void {
    if (!this.playing) return;
    this.pauseBox.classList.remove('on');
    this.stage.running = true;
    this.controls.enabled = true;
  }

  private pause(): void {
    // Partida decidida: a tela final já está a caminho.
    if (!this.playing || this.endIn >= 0 || this.pauseBox.classList.contains('on')) return;
    this.stage.running = false;
    this.controls.enabled = false;
    this.controls.release();
    const shake = () => `${t('effects')}: ${this.save.shake ? t('on') : t('off')}`;
    const count = () => `${t('count')}: ${this.metrics.allowed ? t('on') : t('off')}`;
    this.pauseBox.innerHTML = `<div class="card"><h2>${t('paused')}</h2><button class="cta resume">${t('resume')}</button><button class="plain shake">${shake()}</button>${this.metrics.available ? `<button class="plain count">${count()}</button>` : ''}<button class="plain quit">${t('quit')}</button></div>`;
    this.pauseBox.classList.add('on');
    (this.pauseBox.querySelector('.resume') as HTMLButtonElement).onclick = () => this.resume();
    const b = this.pauseBox.querySelector('.shake') as HTMLButtonElement;
    b.onclick = () => {
      this.save.shake = !this.save.shake;
      this.stage.shakeOn = this.save.shake;
      this.storage.save(this.save);
      b.textContent = shake();
    };
    const c = this.pauseBox.querySelector<HTMLButtonElement>('.count');
    if (c) {
      c.onclick = () => {
        this.metrics.allow(!this.metrics.allowed);
        c.textContent = count();
      };
    }
    (this.pauseBox.querySelector('.quit') as HTMLButtonElement).onclick = () => {
      this.report(false, 'left');
      this.showTitle();
    };
  }

  // ------------------------------------------------------------ durante a partida

  private frame(dt: number): void {
    if (!this.playing) return;
    const m = this.session.match;
    this.session.input = this.controls.read();
    this.hud.update(m, ME, dt);

    if (this.endIn >= 0) {
      this.endIn -= dt;
      if (this.endIn < 0) this.finish();
      return;
    }
    if (!this.moved) {
      const h = heroOf(m, ME);
      this.moved = (h.x - this.startX) * (h.x - this.startX) + (h.y - this.startY) * (h.y - this.startY) > 1.2;
    }
    this.hintIn -= dt;
    if (this.hintIn <= 0) {
      this.hintIn = 0.3;
      this.hint = nextHint(m, ME, this.moved, this.controls.mode === 'touch');
      this.hud.setHint(this.hint);
      this.hud.want(this.hint?.tool ?? null);
      if (this.hint && this.save.matches === 0 && !this.taught.has(this.hint.text)) {
        this.taught.add(this.hint.text);
        this.metrics.send('tutorial_step', { step: this.hint.text });
      }
    }
    this.stage.guide = this.hint?.at ?? null;

    if (!this.lastMinute && m.tick > (m.cfg.match.durationSec - 60) * TICK_RATE) {
      this.lastMinute = true;
      this.hud.toast(t('lastMinute'), 'info');
    }
    if (!this.siege && m.tick > m.cfg.match.siegeFromSec * TICK_RATE) {
      this.siege = true;
      this.hud.toast(t('siege'), 'info');
    }
    if (m.tick % 30 === 0) {
      const lead = m.empires.reduce((a, b) => (b.cells > a.cells ? b : a));
      const pct = Math.floor(share(m, lead.id) * 100);
      if (lead.id !== ME && pct >= 50 && pct >= this.warned + 5) {
        this.warned = pct;
        this.hud.toast(t('leaderWarning', { name: empireTag(lead.id, lead.bot), pct }), 'bad');
      }
    }
  }

  private listen(events: readonly SimEvent[]): void {
    if (!this.playing || this.endIn >= 0) return;
    const m = this.session.match;
    for (const e of events) {
      switch (e.type) {
        case 'hunt':
          if (e.empire === ME) this.chose(e.unit, 'hunt');
          if (e.empire === ME) this.hud.toast(t('hunted', { food: e.food, coin: e.coin }), 'good');
          break;
        case 'tame':
          {
            const u = m.byId.get(e.unit);
            if (!u) break;
            const species = speciesName(u.species, u.giant);
            if (e.empire === ME) this.chose(e.unit, 'tame');
            if (e.empire === ME) this.hud.toast(t('tamed', { name: `<b>${petName(e.unit)}</b>`, species }), 'good');
            else if (u.giant) this.hud.toast(t('bigTaken', { name: empireTag(e.empire, true), species }), 'info', 'gigante', 8);
          }
          break;
        case 'power': {
          const h = heroOf(m, ME);
          if (e.empire !== ME && e.hero === 'maga' && h.alive && h.frozenUntil > m.tick) this.hud.toast(t('frozen'), 'bad', 'gelo', 3);
          break;
        }
        case 'down':
          if (e.empire === ME && e.kind === 'hero') this.hud.toast(t('heroDown', { sec: m.cfg.hero.respawnSec }), 'bad');
          break;
        case 'hitSite': {
          const s = m.sites[e.site];
          if (s.owner !== ME) break;
          if (s.throne) this.hud.toast(t('throneAttacked'), 'bad', 'trono', 6);
          else this.hud.toast(t('postAttacked'), 'bad', 'posto', 12);
          break;
        }
        case 'towerDown':
          if (e.empire === ME) this.hud.toast(t('towerLost'), 'bad', 'perdeu', 3);
          break;
        case 'postDown':
          if (e.empire === ME) this.hud.toast(t('postLost'), 'bad', 'perdeu', 3);
          else if (e.by === ME) this.hud.toast(t('postTaken', { sec: m.cfg.post.spoilSec }), 'good', 'posto-livre', 4);
          break;
        case 'wallDown':
          if (e.empire === ME) this.hud.toast(t('wallBroken'), 'bad', 'muro', 8);
          break;
        case 'wall':
          if (e.empire === ME) this.hud.toast(t(e.level === 1 ? 'wallUp' : 'wallBetter'), 'good');
          break;
        case 'house':
          if (e.empire === ME) this.hud.toast(t('houseUp', { level: e.level }), 'good');
          break;
        case 'wrongTool':
          if (e.empire !== ME) break;
          this.hud.toast(t(e.kind === 'wood' ? 'needAxeWood' : 'needAxeStone'), 'bad', 'machado', 4);
          this.hud.want('axe');
          break;
        case 'eliminated':
          if (e.empire === ME) this.close({ won: false, cause: 'throne', by: e.by });
          else if (e.by === ME) this.hud.toast(t('youTookThrone', { name: empireTag(e.empire, true) }), 'good');
          else this.hud.toast(t('empireFell', { name: empireTag(e.empire, true) }), 'info');
          break;
        case 'end':
          if (this.endIn < 0) this.close({ won: e.winner === ME, cause: e.cause, by: e.winner });
          break;
        default:
          break;
      }
    }
  }

  private chose(unit: number, choice: 'hunt' | 'tame'): void {
    const u = this.session.match.byId.get(unit);
    if (u) this.metrics.send('animal_choice', { species: u.species, giant: u.giant, choice });
  }

  private report(won: boolean, cause: string): void {
    const m = this.session.match;
    const e = m.empires[ME];
    this.metrics.send('match_end', {
      nth: this.save.matches + 1,
      sec: Math.round(m.tick / TICK_RATE),
      won,
      cause,
      pct: Math.floor(e.bestShare * 100),
      hero: this.wardrobe.loadout.hero,
      house: e.house,
      posts: e.stats.postsBuilt,
      hunted: e.stats.hunted,
      tamed: e.stats.tamed,
      left: cause === 'left',
    });
  }

  /** Deixa a última cena respirar antes da tela final. */
  private close(out: Outcome): void {
    this.outcome = out;
    this.endIn = 1.6;
    this.controls.enabled = false;
    this.controls.release();
    this.hud.setHint(null);
    this.stage.guide = null;
  }

  private finish(): void {
    const m = this.session.match;
    this.playing = false;
    this.stage.running = false;
    this.hud.root.classList.remove('on');
    this.report(this.outcome!.won, this.outcome!.cause);
    const best = m.empires[ME].bestShare;
    const record = best > this.save.best;
    this.save.matches++;
    if (this.outcome!.won) this.save.wins++;
    this.save.best = Math.max(this.save.best, best);
    const gold = this.wardrobe.reward(m, ME, this.outcome!.won);
    this.storage.save(this.save);
    this.result.show(m, this.session.history, ME, this.outcome!, record, gold);
  }
}

export { empireName };

function seedNow(): number {
  return (Date.now() ^ (Math.random() * 0x7fffffff)) | 0;
}
