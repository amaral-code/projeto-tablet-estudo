import { enterRanked, settleRanked } from '../game/league';
import type { NetMode } from '../net/tag';
import { allied, mateOf, teamCells, teamsAlive, teamShare } from '../sim/team';
import { TICK_RATE } from '../config/balance';
import type { Difficulty } from '../config/bots';
import type { DisasterId } from '../config/disasters';
import { EMPIRE_LOOKS, PHASE1 } from '../config/empires';
import { planMatch, Session, type Plan } from '../game/session';
import { OnlineSession } from '../game/online';
import type { Go, Link } from '../net/link';
import { keepAwake } from '../services/awake';
import { pack, peek, salvage, unpack } from '../game/snapshot';
import { buzz, Sound } from '../audio/sound';
import { SHOP } from '../config/shop';
import { detectLang, getLang, langName, LANGS, setLang, t, type Lang } from '../i18n';
import { disasterName, heroName, itemName, levelName, petName, powerName, powerText, rareName, rareText, relicName, relicText, speciesName, weaponName } from '../i18n/names';
import { FEAT_WINS, HERO_IDS, HEROES, type Feat, type HeroId } from '../config/heroes';
import { victoryScene } from '../render/art/victory';
import { Gallery, portraitTag } from '../render/art/atlas';
import { powerOf } from '../config/powers';
import { timeLeft } from '../sim/disasters';
import { freeSpin, slices, type Need } from '../sim/wheel';
import { levelOf, settleLevel } from '../game/level';
import { howFell } from '../game/fall';
import { nextPrize } from '../game/goals';
import { chestsOf, openChest, settlePass, whenOf } from '../game/pass';
import { missionRows, settleMissions } from '../game/missions';
import { Wardrobe } from '../game/wardrobe';
import type { RegionId } from '../config/net';
import { Lobby } from '../net/lobby';
import { CREW } from '../net/crew';
import { FriendsScreen, REFUSAL } from './friends';
import { Vista } from '../render/art/vista';
import { DemoAds } from './demo-ad';
import { ShopScreen, type Tab } from './shop';
import { brandHtml } from '../render/art/brand';
import { STORE } from '../config/store';
import { FIRST, MODES, NEWS, type ModeId } from '../config/modes';
import { AUDIO } from '../config/audio';
import { FEEL } from '../config/feel';
import { DRAWING } from '../config/quality';
import { MeetScreen } from './meet';
import { TripScreen } from './trip';
import { Talk } from './talk';
import { missionList } from './missions';
import { collectionChip, nearCard } from './goals';
import './title.css';
import { DAY, dayMap } from '../config/day';
import { stick, stickerOf } from '../game/album';
import { dayOf, settleDay } from '../game/day';
import { pageName, palName, stickerName, twistName, twistText } from '../i18n/special';
import { PAGES } from '../config/album';
import { aloft } from '../sim/fly';
import { CALL, fallenOf } from '../sim/ghost';
import { ArrivalScreen } from './arrival';
import { landingScene } from '../render/art/landing';
import { ChestShow } from './chest';
import { chestRow, passCard, questsLeft, starsWon, type PassTab } from './pass';
import { pt } from '../i18n/pass';
import { albumCard, albumCount, dayWaits, specialCard } from './special';
import { BALANCE } from '../config/balance';
import { iconSvg, type IconId } from '../render/art/icons';
import type { Engine } from '../render/engine';
import { firstGuess } from '../render/pace';
import type { Stage } from '../render/scene';
import { NoAds, type RewardedAds } from '../services/ads';
import type { Metrics } from '../services/metrics';
import type { Account } from '../services/account';
import { progressOf } from '../services/progress';
import type { Storage } from '../services/storage';
import { AccountScreen } from './account';
import { autoTool } from '../sim/arsenal';
import { mountNear } from '../sim/move';
import { canArm, weaponAt } from '../sim/orbs';
import { worksNear, type WorkKind } from '../sim/works';
import { wear } from '../sim/wear';
import { NEUTRAL, type Match, type SimEvent, type Tool, type Unit } from '../sim/types';
import { heroOf } from '../sim/units';
import { asleep } from '../sim/bed';
import type { TextId } from '../i18n';
import { nextHint, steady, type Hint } from './guide';
import { el, empireTag, Hud } from './hud';
import { Controls } from './input';
import { OnlineScreen } from './online';
import { ResultScreen, type Outcome } from './result';
import { RelicScreen } from './relics';
import { BagScreen } from './bag';
import type { Loading } from './loading';
import { MapScreen } from './map';
import { steps } from './pins';
import { privacyCard } from './privacy';
import { DESK, settingsList } from './settings';
import { WeaponScreen } from './weapon';
import { WheelScreen } from './wheel';

/** Lugar da pessoa. Contra o computador é sempre o 0; entre pessoas é o que a mesa sorteou, e vale até voltar ao início. */
let ME = 0;
/** De quanto em quanto tempo a partida é guardada, em segundos. */
const KEEP_EVERY = 15;
/** Passos entre uma escolha e outra da ferramenta automática. */
const PICK_EVERY = 4;
/** Quadros seguidos com erro até a partida ser dada por perdida. */
const BAD_FRAMES = 5;
const STORM_TEXT: Record<DisasterId, TextId> = { tsunami: 'stormTsunami', meteoros: 'stormMeteoros', tornado: 'stormTornado', nevasca: 'stormNevasca', manada: 'stormManada' };
const SIDES: readonly TextId[] = ['sideTop', 'sideBottom', 'sideLeft', 'sideRight'];
const LESSON_SEC = 20;
/** Quanto dura cada número da contagem ao voltar da pausa. */
const COUNT_MS = 600;
const LESSONS: readonly TextId[] = ['hintDash', 'hintRide', 'hintPower', 'hintOrb', 'hintWeapon', 'hintBed', 'hintDoor', 'hintHouse', 'hintChoose'];
/** Partidas em que o rastro no chão mostra o caminho até o próximo passo. */
const TRAIL_MATCHES = 3;
/** Quanto tempo parado no ponto abre a carta da arma, em segundos, e quanto precisa se afastar para ela voltar a abrir. */
const ARM_STILL = 0.5;
const ARM_AWAY = 2.6;
/** A que distância o mercador parado vira aviso, em células. */
const MERCHANT_NEAR = 16;
const WORK_TEXT: Record<WorkKind, TextId> = { road: 'workRoad', bridge: 'workBridge', ram: 'workRam', feast: 'workFeast', evolve: 'workEvolve', elite: 'workElite' };
/** Vibração de cada momento, em milissegundos. */
const BUZZ = { hurt: 18, built: 25, lost: [40, 50, 40], down: [90, 60, 90], power: 30, win: [60, 50, 60, 50, 160], lose: 220, dash: 12, strike: 9, crack: 24, fell: [70, 40, 30] };

/** Junta tudo: vitrine, partida, pausa e resultado. */
export class App {
  private readonly hud = new Hud(EMPIRE_LOOKS);
  private readonly result = new ResultScreen();
  private readonly title = el('div', 'title');
  /** O que está escrito na tela de início; o cenário pintado fica atrás e não é refeito a cada troca. */
  private readonly face = el('div', 'face');
  private readonly vista = new Vista();
  private readonly lobby: Lobby;
  private readonly friends: FriendsScreen;
  /** Retratos da banca da loja na tela de início. */
  private readonly gallery = new Gallery();
  private readonly tripBox = new TripScreen((id, o) => this.sound.play(id, o));
  /** Quem pediu menos movimento no aparelho não vê a cena. A porta de teste também a desliga. */
  trips = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Qual cena vem agora: cada partida mostra a seguinte. */
  private tripAt = 0;
  private readonly meet = new MeetScreen();
  /** Balões dos rivais, e a última mudança do nível automático, dita uma vez. */
  private readonly talk = new Talk();
  private shift: 'up' | 'down' | null = null;
  private readonly pauseBox = el('div', 'pausebox');
  private readonly count = el('div', 'count');
  private counting = 0;
  private readonly relics = new RelicScreen();
  private readonly bigMap = new MapScreen();
  private readonly bag = new BagScreen();
  private readonly armory: WeaponScreen;
  private readonly wheel: WheelScreen;
  /** Por que a roda abriu. */
  private need: Need = 'house';
  /** Cartas ganhas ao derrubar uma casa: abrem depois da queda, para ela ser vista. */
  private offerIn = 0;
  /** Há quanto tempo está parado no ponto da arma, e o ponto onde já disse "agora não". */
  private armIn = 0;
  private armNo: { x: number; y: number } | null = null;
  /** Viu o anúncio e a arma ainda não chegou à mão: pega no próximo ponto, sem outro anúncio. */
  private armOwed = false;
  private readonly controls: Controls;
  /** O tubarão acabou de comer o herói: o aviso da queda conta isso. */
  private eaten = false;
  private readonly save;
  private readonly wardrobe: Wardrobe;
  private readonly shop: ShopScreen;
  private session!: Session;
  private playing = false;
  private moved = false;
  private startX = 0;
  private startY = 0;
  private hintIn = 0;
  /** Segundos desde que a pessoa saiu da região do desastre. */
  private safeSec = 0;
  /** A dica que quer entrar: só entra se aparecer duas vezes seguidas. */
  private coming: string | null = null;
  private hint: Hint | null = null;
  /** Tela de carregar na frente: outro toque em jogar não monta outra partida. */
  private waiting = false;
  private endIn = -1;
  private outcome: Outcome | null = null;
  private warned = 0;
  private lastMinute = false;
  private siege = false;
  private keepIn = KEEP_EVERY;
  private pickAt = 0;
  private tellAt = 0;
  /** Segundos que a dica de botão já ficou na tela. */
  /** Quanto tempo cada dica já ficou na tela nesta partida: quem não quis segui-la não fica preso nela. */
  private readonly lesson = new Map<TextId, number>();
  /** Partida guardada, já aberta e conferida. */
  private saved: Session | null = null;
  readonly sound = new Sound();
  private readonly accounts: AccountScreen;
  private readonly net: OnlineScreen;
  private readonly chests: ChestShow;
  private readonly arrival = new ArrivalScreen((id, vol) => this.sound.play(id, { key: true, vol }));
  private readonly stage: Stage;
  /** Conta as trocas de cena: o fundo que ainda se montava quando a pessoa tocou em jogar é jogado fora. */
  private scenes = 0;
  /** Partida já montada e entregue ao desenho, à espera do botão de jogar. */
  private next: Session | null = null;
  private leftGold = 0;
  private shown = false;
  /** Escolha de relíquia sem pausa, em segundos. 0 para a partida: é assim contra bots. */
  choiceSec = 0;
  /** Ouro pago por uma partida guardada que esta versão não abre. */
  private oldGold: number | null = null;
  private notice: 'savedOld' | 'oops' | 'noRoom' | 'saveCopy' | 'saveLost' = 'savedOld';
  /** Partida que não coube no aparelho: continua esperando aqui enquanto o jogo estiver aberto. */
  private held: Session | null = null;
  /** Dicas já vistas na primeira partida: é o tutorial do jogo. */
  private readonly taught = new Set<string>();

  constructor(
    root: HTMLElement,
    private readonly engine: Engine,
    private readonly storage: Storage,
    private readonly metrics: Metrics,
    private readonly account: Account,
    private readonly loading: Loading,
  ) {
    const stage = (this.stage = engine.stage);
    engine.cap = () => this.fps;
    engine.idle = () => this.sound.frame(null, ME);
    // Um quadro ruim passa sem ninguém ver. Vários seguidos são uma partida quebrada: melhor encerrar do que congelar.
    engine.broke = (row) => {
      if (row % BAD_FRAMES !== 0 || !this.shown) return;
      this.rescue(this.playing ? this.session : null);
    };
    // O computador tirou a placa de vídeo do jogo: sem isto a partida seguia andando numa tela branca.
    engine.lost = () => {
      this.keep();
      if (this.online) this.online.link.away(true);
      else if (this.playing && this.stage.running) this.halt();
      loading.show();
      loading.say(t('imageBack'));
    };
    engine.back = () => {
      loading.hide();
      this.online?.link.away(false);
    };
    engine.gone = () => loading.gone(!this.online && (this.saved || (this.playing && !this.held)) ? t('imageSafe') : '');
    this.save = storage.load();
    setLang(this.save.lang ?? detectLang());
    this.wardrobe = new Wardrobe(this.save, () => account.owner);
    const ads = STORE ? new NoAds() : new DemoAds(root);
    this.shop = new ShopScreen(this.wardrobe, ads, metrics);
    this.armory = new WeaponScreen(ads);
    this.armory.onDone = (got) => this.armed(got, ads);
    this.wheel = new WheelScreen(ads);
    this.wheel.onTurn = (ad) => {
      this.metrics.send('wheel_offer', { why: this.need, free: !ad, got: true });
      if (ad) this.metrics.send('ad_complete', { demo: ads.demo, reward: 'wheel' });
      // Um passo da partida basta para a regra sortear o prêmio.
      this.controls.command.spin = true;
      this.stage.running = true;
    };
    this.wheel.onTick = () => this.sound.play('tick');
    this.wheel.onPrize = () => {
      this.sound.play('prize', { key: true });
      buzz(this.save.vibrate, BUZZ.win);
    };
    this.wheel.onClose = (won) => {
      const e = this.session.match.empires[ME];
      if (!won) this.metrics.send('wheel_offer', { why: this.need, free: ads.none || freeSpin(this.session.match, e), got: false });
      this.resume();
    };
    this.bigMap.onClose = () => this.resume();
    this.bigMap.onStorm = (call) => (this.controls.command.storm = call);
    this.bag.onClose = () => this.resume();
    this.bag.onUse = (item) => {
      this.controls.command.item = item;
      this.resume();
    };
    this.bag.onAim = () => this.bigMap.open(this.session, ME, this.names, true);
    this.shop.onChange = () => {
      this.sound.bought(this.save);
      storage.save(this.save);
    };
    const lost = storage.lost?.();
    if (lost) {
      this.notice = lost === 'copia' ? 'saveCopy' : 'saveLost';
      this.oldGold = 0;
    }
    // Outra aba comprou ou ganhou alguma coisa: esta passa a saber, em vez de gravar o passado por cima.
    storage.watch?.((data) => {
      Object.assign(this.save, data);
      this.rewrite();
    });
    stage.shakeOn = this.save.shake;
    this.sound.music = this.save.music;
    this.sound.sound = this.save.sound;
    this.controls = new Controls(root, () => stage.heroOnScreen());
    this.accounts = new AccountScreen(account, {
      get: () => this.save.name,
      fixed: () => this.save.renamed && !this.clash,
      clash: () => this.clash,
      set: (name) => this.setNick(name),
    });
    this.accounts.onClose = () => {
      this.rewrite();
      this.net.refresh();
      if (this.accounts.wantsPeople) this.net.open();
    };
    this.chests = new ChestShow({
      w: this.wardrobe,
      next: () => {
        const chest = openChest(this.save, seedNow());
        storage.save(this.save);
        return chest;
      },
      left: () => chestsOf(this.save),
      play: (id, pitch = 1) => this.sound.play(id, { key: true, pitch }),
      change: () => storage.save(this.save),
    });
    root.append(this.chests.root);
    this.net = new OnlineScreen(this.save, () => storage.save(this.save));
    this.net.film = () => (this.trips && this.save.trip ? this.nextTrip() : null);
    this.net.sound = (id, o) => this.sound.play(id, o);
    this.net.onName = () => this.accounts.open();
    this.net.squad = () => (this.lobby.party.length ? { names: this.lobby.party.map((m) => m.nick), play: (mode) => this.lead(mode) } : null);
    this.lobby = new Lobby(() => ({ hero: this.save.hero, outfit: this.save.outfit, look: this.wardrobe.look(this.save.outfit) }));
    this.friends = new FriendsScreen(this.lobby);
    this.friends.onClose = () => this.rewrite();
    this.friends.onCode = () => this.net.open();
    this.friends.onErased = () => {
      this.save.name = '';
      this.save.renamed = false;
      storage.save(this.save);
      this.lobby.retry();
      this.accounts.open();
    };
    this.lobby.onChange = () => this.crewChanged();
    this.lobby.onAsked = (nick) => this.friends.asked(nick);
    this.lobby.onNo = (why) => {
      const text = why === 'lead' ? t('crewLead', { nick: this.lobby.party[0]?.nick ?? '' }) : t(REFUSAL[why]);
      if (this.friends.isOpen) this.friends.say(text);
      else this.word(text);
    };
    this.lobby.onGo = (mode, region, code) => this.gather(mode, region, code);
    this.net.onReady = (go, link, mode) => this.behind(() => this.sit(go, link, mode));
    void this.net.look().then(() => this.rewrite());
    account.progress = {
      get: () => progressOf(this.save),
      set: (p) => {
        Object.assign(this.save, p);
        this.wardrobe.mend();
        storage.save(this.save);
        this.rewrite();
      },
    };
    account.onChange = () => {
      this.wardrobe.mend();
      this.accounts.refresh();
      if (!this.playing) this.rewrite();
    };
    this.title.append(this.vista.root, this.face);
    this.vista.onRest = (on) => this.sound.doze(on);
    this.hud.root.prepend(this.talk.root);
    root.append(this.hud.root, this.title, this.relics.root, this.armory.root, this.wheel.root, this.bigMap.root, this.bag.root, this.meet.root, this.arrival.root, this.tripBox.root, this.count, this.pauseBox, this.result.root, this.shop.root, this.net.root, this.friends.root, this.accounts.root);
    this.count.onpointerdown = () => this.resume();
    this.hud.pauseButton.onclick = () => this.pause();
    this.hud.mapButton.onclick = this.controls.onMap = () => this.openMap();
    this.hud.mapButton.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.openMap();
    });
    this.hud.wheelButton.onclick = () => this.openWheel();
    this.hud.wheelButton.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.openWheel();
    });
    this.hud.bagButton.onclick = this.controls.onBag = () => this.openBag();
    this.hud.bagButton.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.openBag();
    });
    // Com um dedo no direcional, o navegador não gera clique para o segundo: a pausa escuta o toque.
    this.hud.pauseButton.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.pause();
    });
    this.hud.onTool = (tool) => this.pickTool(tool);
    this.controls.onTool = (tool) => this.pickTool(tool);
    this.hud.onPower = this.controls.onPower = () => {
      if (!this.controls.enabled) return;
      this.controls.command.power = true;
    };
    this.hud.onSpare = (i) => this.usePower(i);
    this.controls.onSlot = (i) => i < this.session.match.empires[ME].powers.length && this.usePower(i);
    this.controls.onNext = () => {
      const e = this.session.match.empires[ME];
      this.controls.command.use = (e.powers.indexOf(e.power) + 1) % e.powers.length;
    };
    this.hud.onDash = this.controls.onDash = () => {
      if (this.controls.enabled) this.controls.command.dash = true;
    };
    const call = () => {
      if (!this.controls.enabled || mateOf(this.session.match, ME) < 0) return;
      this.controls.command.use = CALL;
    };
    this.hud.callButton.onclick = this.controls.onCall = call;
    this.hud.callButton.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') call();
    });
    this.relics.onPick = (card, ms) => this.choose(card, ms);
    this.relics.onSwap = () => {
      // Um passo da partida basta para as cartas novas chegarem.
      this.controls.command.swap = true;
      this.stage.running = true;
    };
    // O navegador só libera o som depois de um toque ou de uma tecla.
    const wake = () => this.sound.unlock(this.save);
    for (const ev of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, wake, { capture: true });
    root.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest('button');
      if (button) this.sound.press(button);
    });
    this.useSettings();
    window.addEventListener('keydown', (e) => {
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) this.back();
    });
    // Botão voltar do Android. Quem chama só minimiza o aplicativo quando não havia nada para fechar.
    window.addEventListener('voltar', (e) => {
      if (this.back()) e.preventDefault();
    });
    this.result.onAgain = () => (this.session instanceof OnlineSession ? this.another() : this.outcome?.cause === 'throne' && !this.outcome.won ? this.rematch() : this.replay());
    this.result.onFresh = () => (this.session instanceof OnlineSession ? this.another() : this.replay());
    this.meet.onDone = () => {
      if (this.lands) {
        this.lands = false;
        return this.arrive();
      }
      this.resume();
      this.thank();
    };
    const toShop = (hero?: HeroId, outfit?: number) => {
      this.result.hide();
      this.shop.onClose = () => this.showTitle();
      this.shop.open('heroes', hero, outfit);
    };
    this.result.onShop = () => toShop();
    this.result.onPrize = toShop;
    this.result.onShared = (way) => this.metrics.send('result_share', { way, won: this.outcome!.won });
    for (const box of [this.hud.pauseButton, this.hud.mapButton, this.hud.wheelButton, this.hud.bagButton, this.title, this.relics.root, this.armory.root, this.wheel.root, this.bigMap.root, this.arrival.root, this.chests.root, this.bag.root, this.pauseBox, this.result.root, this.shop.root, this.accounts.root, this.net.root, this.friends.root]) {
      // Toque em botão não vira joystick.
      box.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    stage.onEvents = (ev) => this.listen(ev);
    stage.onFrame = (dt) => this.frame(dt);
    document.addEventListener('visibilitychange', () => {
      this.sound.sleep(document.hidden);
      if (this.online) {
        // Tela escondida não joga: o computador segura o lugar e a pessoa alcança a partida quando volta.
        this.controls.release();
        this.online.link.away(document.hidden);
      }
      if (!document.hidden) return;
      if (this.playing && this.endIn < 0 && !this.online) this.pause();
      this.keep();
    });
    // Fechar de vez no iPhone às vezes só avisa por aqui.
    window.addEventListener('pagehide', () => this.keep());
    this.showTitle();
    // O cenário pintado aparece na mesma leva: só então a tela de carregar sai.
    requestAnimationFrame(() => requestAnimationFrame(() => loading.hide()));
    account.start();
    this.lobby.start();
    if (account.mode !== 'off' && !account.asked) this.accounts.open();
  }

  /** Quem ainda não tem nome escolhe um ao entrar. */
  greet(): void {
    if (!this.save.name && !this.accounts.isOpen) this.accounts.open();
  }
  /** Partida entre pessoas pede conta, quando o servidor de contas existe. Depois de entrar, segue para lá sozinho. */
  private meetPeople(now = false): void {
    if (this.account.mode === 'on' && !this.account.inside) this.accounts.open(true);
    else this.net.open(now);
  }

  get state(): 'title' | 'playing' | 'result' {
    return this.playing ? 'playing' : this.result.root.classList.contains('on') ? 'result' : 'title';
  }
  /** A partida entre pessoas que está sendo jogada agora. Ela não para, não é guardada e não mexe na que está guardada. */
  private get online(): OnlineSession | null {
    return this.playing && this.session instanceof OnlineSession ? this.session : null;
  }
  get current(): Session {
    return this.session;
  }
  get currentHint(): Hint | null {
    return this.hint;
  }

  /** Fecha o que estiver aberto por cima, ou pausa. Diz se havia o que fazer. */
  private back(): boolean {
    if (this.arrival.isOpen) this.arrival.skip();
    else if (this.tripBox.isOpen) this.tripBox.end();
    else if (this.chests.isOpen) this.chests.back();
    else if (this.accounts.isOpen) this.accounts.back();
    else if (this.friends.isOpen) this.friends.close();
    else if (this.net.isOpen) this.net.back();
    else if (this.shop.isOpen) this.shop.back();
    else if (this.armory.isOpen) this.armory.back();
    else if (this.wheel.isOpen) this.wheel.back();
    else if (this.bigMap.isOpen) this.bigMap.close();
    else if (this.bag.isOpen) this.bag.close();
    else if (this.pauseBox.classList.contains('on')) {
      if (this.online) this.resume();
      else if (this.playing) this.countIn();
      else this.pauseBox.classList.remove('on');
    } else if (this.playing) this.pause();
    else if (this.result.root.classList.contains('on')) {
      this.result.hide();
      this.showTitle();
    } else return false;
    return true;
  }

  /** Aplica as opções guardadas. */
  private useSettings(): void {
    this.stage.shakeOn = this.save.shake;
    this.stage.joltOn = this.save.jolt;
    this.engine.setQuality(this.save.quality);
    this.sound.music = this.save.music;
    this.sound.sound = this.save.sound;
    const nav = navigator as Navigator & { deviceMemory?: number };
    this.sound.lite = (this.save.quality === 'auto' ? firstGuess(nav.deviceMemory, nav.hardwareConcurrency) : this.save.quality) === 'low';
    this.sound.apply();
    this.controls.manual = !this.save.auto;
    this.controls.steer = DESK ? this.save.steer : null;
    this.hud.setManual(!this.save.auto);
  }
  private settings(): HTMLElement {
    const count = this.metrics.available ? { get: () => this.metrics.allowed === true, set: (on: boolean) => this.metrics.allow(on) } : null;
    return settingsList(
      this.save,
      (id) => {
        this.useSettings();
        this.storage.save(this.save);
        if (id === 'vibrate') buzz(this.save.vibrate, BUZZ.built);
        // A partida montada atrás do menu é de outro nível: refaz, e a linha dos rivais também.
        if (id === 'rivals') this.rewrite();
      },
      count,
    );
  }

  /** Guarda a partida no aparelho. Depois do fim não há o que guardar. */
  private keep(): void {
    // Fechou o jogo no segundo em que a partida acabou: o ouro entra antes de sair.
    if (this.playing && this.endIn >= 0 && document.hidden) this.finish();
    if (!this.playing || this.online || this.endIn >= 0 || this.session.match.over) return;
    this.keepIn = KEEP_EVERY;
    this.held = this.storage.saveMatch(pack(this.session)) ? null : this.session;
  }
  /** Partida que não abre ou que quebra andando não prende ninguém: paga o que ela valia, esquece e volta ao início. */
  private rescue(s: Session | null): void {
    if (s instanceof OnlineSession) {
      this.notice = 'oops';
      this.leaveTable();
      return;
    }
    let text = this.storage.loadMatch();
    try {
      if (s) text = pack(s);
    } catch {
      // Nem guardar ela consegue: vale o último salvamento.
    }
    const old = text ? salvage(text, ME) : null;
    this.storage.saveMatch(null);
    this.held = null;
    this.notice = 'oops';
    this.oldGold = old ? this.wardrobe.refund(old) : 0;
    this.storage.save(this.save);
    this.result.hide();
    this.showTitle();
  }
  private recall(): Session | null {
    const h = this.held;
    if (h) return h.match.over || !h.match.empires[ME].alive ? null : h;
    const text = this.storage.loadMatch();
    if (!text) return null;
    const s = unpack(text);
    if (!s) {
      // Versão nova do jogo com partida antiga: avisa e paga o que ela valia, em vez de sumir com ela.
      const old = salvage(text, ME);
      this.notice = 'savedOld';
      this.oldGold = old ? this.wardrobe.refund(old) : 0;
      this.storage.save(this.save);
    }
    if (!s || s.match.over || !s.match.empires[ME].alive) {
      this.storage.saveMatch(null);
      return null;
    }
    return s;
  }

  // ------------------------------------------------------------ telas

  /** Um cenário pintado, parado e leve. A partida que vem é montada atrás dele, sem ser desenhada. */
  private showTitle(): void {
    this.playing = false;
    this.lobby.busy(false);
    ME = 0;
    this.sound.home();
    keepAwake(false);
    this.controls.enabled = false;
    this.hud.root.classList.remove('on');
    this.pauseBox.classList.remove('on');
    this.relics.close();
    this.armory.drop();
    this.wheel.drop();
    this.bigMap.drop();
    this.bag.drop();
    this.stage.guide = null;
    this.stage.running = false;
    this.reveal(false);
    this.meet.drop();
    this.arrival.drop();
    this.tripBox.drop();
    this.next = null;
    this.saved = this.recall();
    this.writeTitle();
  }

  /** Mostra ou esconde o mapa por trás das telas. Escondido, ele nem é desenhado. */
  private reveal(on: boolean): void {
    this.shown = on;
    this.livelyAt = performance.now();
    document.body.classList.toggle('ready', on);
  }
  private livelyAt = 0;
  /** Quadros por segundo que a tela de agora pede. */
  private get fps(): number {
    if (!this.shown || this.shop.isOpen) return 0;
    const now = performance.now();
    if (this.playing && this.stage.running) {
      this.livelyAt = now;
      return 60;
    }
    return now - this.livelyAt < DRAWING.restAfterMs ? DRAWING.menuFps : DRAWING.restFps;
  }

  /** A partida que o botão de jogar abre: a guardada ou uma nova com o herói escolhido. */
  private async prepare(turn: number): Promise<void> {
    const breath = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
    // Primeiro o menu inteiro na tela e respondendo; depois o mapa e, noutra fatia, o desenho dele.
    for (let i = 0; i < 3; i++) await breath();
    if (turn !== this.scenes) return;
    const s = this.saved ?? new Session(this.planFor());
    await breath();
    if (turn !== this.scenes) return;
    try {
      this.stage.open(s, ME);
    } catch (e) {
      // Partida guardada estragada: sem isto o botão de continuar nunca abriria nada.
      if (s === this.saved) this.rescue(null);
      throw e;
    }
    this.session = this.next = s;
  }
  /** O que foi preparado ainda serve? Trocar de herói ou de roupa na loja muda a partida. */
  private get fits(): boolean {
    if (!this.next || this.next === this.saved) return this.next !== null;
    const { me, difficulty, nth } = this.next.plan;
    const mine = this.wardrobe.loadout;
    return difficulty === this.level && nth === this.save.matches && me!.hero === mine.hero && me!.outfit === mine.outfit && me!.look === mine.look && me!.fast === mine.fast && me!.storms === mine.storms;
  }
  /** Sem semente pedida, a primeira partida da vida cai no começo escolhido a dedo, e as outras são sorteadas. */
  private planFor(seed?: number, mode: ModeId = 'normal'): Plan {
    const first = seed === undefined && this.save.matches === 0 ? FIRST[mode] : null;
    const plan = { ...planMatch(first?.seed ?? seed ?? seedNow(), this.level, this.wardrobe.loadout, first?.map, mode), nth: this.save.matches };
    return this.choiceSec ? { ...plan, choiceSec: this.choiceSec } : plan;
  }

  /** O progresso ou a conta mudou: refaz o menu, se é ele que está à vista. */
  private rewrite(): void {
    if (this.title.classList.contains('on')) this.writeTitle();
  }
  /** Só o que está escrito por cima. Trocar de idioma ou fechar a loja não refaz o mapa do fundo. */
  private writeTitle(): void {
    const me = this.wardrobe.loadout;
    const back = this.saved ? peek(this.saved.match, ME) : null;
    const { party, hall } = this.lobby;
    // Quem volta já sabe a meta do mapa: no lugar dela vai o que está mais perto de ganhar, se houver.
    const line = nearCard(this.save, this.wardrobe) || `<span class="goal">${iconSvg('house')}${t('goalLine', { goal: BALANCE.match.winShare * 100 })}</span>`;
    const mode = (css: string, icon: IconId, name: string, info: string, say = '') => `<button class="cta mode ${css}"${say ? ` aria-label="${say}"` : ''}><i class="medal">${iconSvg(icon)}</i><span><b>${name}</b><small>${info}</small></span></button>`;
    const time = (id: ModeId) => t('minutes', { n: MODES[id].cfg.match.durationSec / 60 });
    const people = this.net.on ? mode('net', 'globe', t('online'), t('onlineInfo'), t('onlineSay')) : '';
    // Do lado direito, pequenos: com quem e por quanto tempo jogar. O destaque é da primeira partida (que ensina) e, depois dela, do online.
    // Cada uma tem cor e figura próprias, para se achar sem ler.
    const fresh = !this.save.matches && !back;
    const side = `<div class="modes${fresh ? ' first' : ''}"><p class="lead" aria-hidden="true">${iconSvg('go')}${t('play')}</p>${people}${mode(back ? 'fresh' : 'play', 'crown', time('normal'), t(fresh ? 'startHere' : 'sizeBig'), t(back ? 'newMatch' : 'play'))}${mode('quick', 'clock', time('rapida'), t('sizeMid'), t('quickSay'))}${mode('flash', 'bolt', time('relampago'), t('sizeSmall'), t('flashSay'))}${mode('duos', 'duo', t('duos'), time('duplas'), t('duosSay'))}${mode('extra', 'moon', t('special'), t('specialInfo')).replace('</button>', `${this.save.matches && dayWaits(this.save) ? '<i class="dot"></i>' : ''}</button>`)}</div>`;
    const goOn = back ? mode('play go-on', 'house', t('goOn'), t('goOnInfo', { time: clock(back.sec), pct: back.pct })) : '';
    // Quem é a pessoa, em cima: o retrato, o nome e se já tem conta. Tocar mostra o nick ou entra na conta.
    const state = this.wardrobe.free ? t('ownerTag') : this.account.mode === 'off' ? t('nameTitle') : t(this.account.inside ? 'accOk' : 'accOpen');
    const nick = this.save.name || t('you');
    const who = `<button class="whoami${this.account.inside ? ' in' : ''}${this.save.name.length > 8 ? ' long' : ''}">${portraitTag(me.hero, me.look!)}<span><b>${nick}</b><small>${state}</small></span></button>`;
    const notice = this.oldGold === null ? '' : `<p class="notice" role="status">${t(this.notice)}${this.oldGold > 0 ? ` ${t('savedOldGold', { gold: this.oldGold })}` : ''}</p>`;
    const said = this.said ? `<p class="notice" role="status">${this.said}</p>` : '';
    const call = hall?.calls[0];
    const calling = call ? `<div class="calling" role="alert"><p>${t('crewInvite', { nick: call.nick })}</p><button class="lang join">${t('crewJoin')}</button><button class="lang skip">${t('crewNotNow')}</button></div>` : '';
    // A fila da cena: a pessoa, o grupo e um lugar vazio com o "+", até quatro.
    const mates = party.filter((m) => m.id !== hall?.me.id);
    const boss = party[0]?.id;
    const seat = (name: string, id: number | undefined, css = '') => `<button class="seat ${css}">${id !== undefined && id === boss ? iconSvg('crown') : ''}<b>${name}</b></button>`;
    const waiting = hall?.asks.length ?? 0;
    const crew = `<div class="crew">${seat(nick, hall?.me.id, 'me')}${mates.map((m) => seat(m.nick, m.id, `on${m.on}`)).join('')}${mates.length < CREW.size - 1 ? `<button class="seat plus" aria-label="${t('friends')}"><i></i><b>${t('crewPlus')}</b>${waiting ? `<em>${waiting}</em>` : ''}</button>` : ''}</div>`;
    const foe = party.length ? t('crewWith', { names: party.map((m) => m.nick).join(', ') }) : t('rivals', { n: PHASE1.empires - 1 });
    this.face.innerHTML = `<nav>${who}${this.dock()}<span><button class="purse" aria-label="${t('shopOpen')}">${iconSvg('coin')}<b>${this.wardrobe.purse}</b></button><button class="round flip" aria-label="${t('langSwitch')}">${getLang().toUpperCase()}</button><button class="round options" aria-label="${t('options')}">${iconSvg('gear')}</button></span></nav>${brandHtml()}${side}${crew}<div class="bottom">${calling}${said || notice}${goOn}<p class="aim">${line}<small>${foe}</small>${party.length ? '' : `<small class="level">${t('levelLine', { level: levelName(back ? this.saved!.plan.difficulty : this.level).toLowerCase() })}</small>`}</p></div>`;
    this.gallery.hang(this.face);
    if (this.metrics.available && this.metrics.allowed === null) this.title.querySelector('.bottom')!.prepend(this.ask());
    this.title.classList.add('on');
    this.vista.show([{ hero: me.hero, outfit: me.look! }, ...mates.map((m) => ({ hero: HERO_IDS.find((h) => h === m.hero) ?? 'novato', outfit: m.outfit, away: m.on === 0 }))], this.face);
    const shop = (tab: Tab) => () => {
      this.title.classList.remove('on');
      this.shop.onClose = () => this.writeTitle();
      this.shop.open(tab);
    };
    this.lobby.dress();
    if (!this.fits) void this.prepare(++this.scenes);
    const on = (q: string, run: () => void) => {
      const b = this.title.querySelector<HTMLButtonElement>(q);
      if (b) b.onclick = run;
    };
    // Em grupo, qualquer tamanho é jogado junto, entre pessoas; sozinho, é contra o computador.
    const size = (id: ModeId) => () => this.askSteer(() => (party.length ? this.lead(id) : this.launch(id)));
    on('.play', back ? () => this.askSteer(() => this.goOn(this.saved!)) : size('normal'));
    on('.fresh', size('normal'));
    on('.quick', size('rapida'));
    on('.flash', size('relampago'));
    on('.duos', size('duplas'));
    on('.extra', () => this.showSpecial());
    on('.to-album', () => this.showAlbum());
    on('.net', () => this.askSteer(() => (party.length && !this.lobby.leads ? this.lead('relampago') : this.meetPeople())));
    on('.seat.me', () => this.accounts.open());
    for (const b of this.title.querySelectorAll<HTMLButtonElement>('.seat:not(.me)')) b.onclick = () => this.friends.open();
    on('.join', () => this.lobby.say({ k: 'join', id: call!.id }));
    on('.skip', () => this.lobby.say({ k: 'skip', id: call!.id }));
    (this.title.querySelector('.options') as HTMLButtonElement).onclick = () => this.showOptions();
    on('.to-pass', () => this.showPass());
    this.title.querySelector<HTMLButtonElement>('.whoami')!.onclick = () => this.accounts.open();
    for (const b of this.title.querySelectorAll<HTMLButtonElement>('.dock [data-tab]')) {
      b.onclick = shop(b.dataset.tab as Tab);
    }
    on('.purse', shop('offers'));
    on('[data-near=heroes]', shop('heroes'));
    on('[data-near=missions]', () => this.showPass('quests'));
    (this.title.querySelector('.flip') as HTMLButtonElement).onclick = () => this.showLangs();
  }

  // ------------------------------------------------------------ nick, amigos e grupo

  /** Aviso curto na tela de início. */
  private said = '';
  private saidOut: ReturnType<typeof setTimeout> | undefined;
  private word(text: string): void {
    clearTimeout(this.saidOut);
    this.said = text;
    this.rewrite();
    this.saidOut = setTimeout(() => {
      this.said = '';
      this.rewrite();
    }, 6000);
  }
  /** O nick guardado aqui já é de outra pessoa no servidor: esta escolhe outro, sem gastar a troca. */
  private clash = false;
  private async setNick(name: string): Promise<TextId | null> {
    const { save } = this;
    const no = this.lobby.state === 'out' ? null : await this.lobby.claim(name);
    // Sem resposta, vale no aparelho; quando o servidor voltar, ele confere.
    if (no && no !== 'net') return no === 'bad' ? 'nickTaken' : REFUSAL[no];
    if (this.lobby.state === 'out' || no) {
      if (save.name && save.name !== name && !this.clash) save.renamed = true;
      save.name = name;
    }
    this.clash = false;
    this.storage.save(save);
    this.rewrite();
    return null;
  }
  private crewChanged(): void {
    const { save, lobby } = this;
    const me = lobby.hall?.me;
    if (lobby.state === 'new' && save.name && !this.clash) void this.register(save.name);
    else if (me && me.nick !== save.name && save.name && !me.changed && save.renamed && !this.synced) void this.register(save.name);
    else if (me && (me.nick !== save.name || me.changed !== save.renamed)) {
      save.name = me.nick;
      save.renamed = me.changed;
      this.storage.save(save);
    }
    if (me) this.synced = true;
    this.friends.refresh();
    this.rewrite();
  }
  /** Já conferiu o nick deste aparelho com o do servidor desde que abriu. */
  private synced = false;
  private async register(name: string): Promise<void> {
    const no = await this.lobby.claim(name);
    if (no === null || no === 'net') return;
    // Com nick no servidor, a troca feita sem internet não valeu: volta o de antes.
    if (this.lobby.hall) return this.crewChanged();
    this.clash = true;
    if (!this.playing && !this.accounts.isOpen) this.accounts.open(false, 'nickTaken');
  }
  /** Quem manda no grupo escolheu a partida. Só vai com todos na tela de início. */
  private lead(mode: ModeId): void {
    const { lobby } = this;
    if (!lobby.leads) return this.word(t('crewLead', { nick: lobby.party[0].nick }));
    if (lobby.party.some((m) => m.on !== 1)) return this.word(t('crewBusy'));
    lobby.say({ k: 'play', mode, region: this.net.region });
  }
  /** O grupo foi chamado: fecha o que estiver aberto e senta na mesa combinada. */
  private gather(mode: ModeId, region: RegionId, code: string): void {
    if (this.playing) return;
    if (this.shop.isOpen) this.shop.close();
    if (this.friends.isOpen) this.friends.close();
    if (this.accounts.isOpen) this.accounts.close();
    this.pauseBox.classList.remove('on');
    this.net.join(mode, region, code);
  }

  /** O resto do jogo, uma porta para cada coisa. A bolinha diz que o ouro já dá para levar alguém novo. */
  private dock(): string {
    const w = this.wardrobe;
    const next = w.nextHero;
    const can = next !== null && next !== undefined && HEROES[next].price <= w.gold;
    const door = (css: string, tab: Tab | '', icon: IconId, name: string, more = '') => `<button class="${css}"${tab ? ` data-tab="${tab}"` : ''}>${iconSvg(icon)}<b>${name}</b>${more}</button>`;
    return `<nav class="dock" aria-label="${t('shop')}">${door('open-shop', 'offers', 'stall', t('shopOpen'))}${door('to-heroes', 'heroes', 'crown', t('heroesShort'), `${w.played ? collectionChip(w) : ''}${can ? '<i class="dot"></i>' : ''}`)}${door('to-items', 'items', 'bag', t('tabItems'))}${door('to-pass', '', 'pass', pt('short'), w.played ? `<small class="stuck">${Math.floor(this.save.pass.stars % 100)}%</small>${chestsOf(this.save) || questsLeft(this.save) ? '<i class="dot"></i>' : ''}` : '')}${door('to-album', '', 'album', t('album'), w.played ? `<small class="stuck">${albumCount(this.save)}</small>` : '')}</nav>`;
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
    this.start(undefined, { ...plan, seed: seedNow(), me: this.wardrobe.loadout, nth: this.save.matches, difficulty: this.level, castLevel: plan.castLevel ?? plan.difficulty });
    // A revanche não passa pela apresentação: a mudança de nível é dita aqui.
    if (this.shift) this.hud.toast(t(this.shift === 'up' ? 'levelUp' : 'levelDown', { level: levelName(this.level).toLowerCase() }), 'info', 'nivel', 0, 5);
    this.shift = null;
  }

  /** O botão de jogar: apresenta os rivais com a partida parada, e o primeiro toque começa. */
  private launch(mode: ModeId = 'normal', sure = false): void {
    if (this.saved && !sure) return this.askOver(this.saved, () => this.launch(mode, true));
    // A preparada é sempre a normal. A rápida monta o mapa dela na hora, com a tela de carregar na frente.
    if (mode !== 'normal') this.behind(() => this.start(undefined, this.planFor(undefined, mode), true));
    else if (this.next && this.fits) this.start(undefined, undefined, true);
    else this.behind(() => this.start(undefined, undefined, true));
  }
  /** Mais uma do mesmo tipo. */
  private replay(): void {
    if (this.session.plan.day === undefined) this.launch(this.session.plan.mode);
    else this.launchDay();
  }
  /** O mapa de hoje: o mesmo para todo mundo, quantas vezes a pessoa quiser. */
  private launchDay(sure = false): void {
    if (this.saved && !sure) return this.askOver(this.saved, () => this.launchDay(true));
    const { day, seed, map, twist } = dayMap(dayOf(new Date()));
    this.behind(() => this.start(undefined, { ...planMatch(seed, this.level, this.wardrobe.loadout, map, DAY.mode), castLevel: 'normal', nth: Math.max(NEWS.ship, this.save.matches), day, twist }, true));
  }
  /** Há uma partida esperando: um toque sem querer não pode acabar com ela. */
  private askOver(old: Session, go: () => void): void {
    const m = old.match;
    const card = el(
      'div',
      'card leave',
      `<h2>${t('overTitle')}</h2><button class="cta stay">${t('overGo')}</button>
      <section><p>${t('overInfo', { time: clock(Math.floor(m.tick / TICK_RATE)), pct: Math.floor(teamShare(m, ME) * 100) })}</p></section>
      <section><button class="lang give-up">${t('overNew')}</button><p>${t('overNewInfo', { gold: this.wardrobe.leaving(m, ME) })}</p></section>
      <button class="lang back">${t('back')}</button>`,
    );
    const shut = () => this.pauseBox.classList.remove('on');
    (card.querySelector('.stay') as HTMLButtonElement).onclick = () => {
      shut();
      this.goOn(old);
    };
    (card.querySelector('.give-up') as HTMLButtonElement).onclick = () => {
      shut();
      go();
    };
    (card.querySelector('.back') as HTMLButtonElement).onclick = shut;
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }
  /** Faz um trabalho pesado com a tela de carregar na frente. */
  private behind(work: () => void): void {
    if (this.waiting) return;
    this.waiting = true;
    this.loading.show();
    // Dois quadros: o primeiro pinta a tela de carregar, o segundo garante que ela apareceu.
    requestAnimationFrame(() =>
      setTimeout(() => {
        this.waiting = false;
        try {
          work();
        } finally {
          this.loading.hide();
        }
      }, 30),
    );
  }

  start(seed?: number, plan?: Plan, meet = false): void {
    ME = 0;
    // Começar outra encerra a que estava guardada, com o ouro do que já foi jogado.
    const old = this.saved ?? this.recall();
    // O menu já tinha preparado a guardada para continuar: ela não pode voltar como se fosse a nova.
    if (this.next === old) this.next = null;
    let gold = old ? this.wardrobe.leave(old.match, ME) : 0;
    this.storage.saveMatch(null);
    this.held = null;
    if (old) {
      this.report(false, 'left', old);
      // As missões contam o que foi feito nela, como em quem desiste pela pausa.
      for (const r of settleMissions(this.save, old.match, ME, { finished: false, won: false })) if (r.done) gold += r.gold;
      settlePass(this.save, old.match, ME, { finished: false, won: false }, whenOf(new Date()));
      this.storage.save(this.save);
    }
    this.saved = null;
    const session = !plan && seed === undefined && this.next && this.fits ? this.next : new Session(plan ?? this.planFor(seed));
    this.leftGold = gold;
    this.enter(session, false);
    if (meet) {
      this.freeze();
      const { shift } = this;
      this.shift = null;
      const present = () => {
        this.reveal(true);
        this.meet.open(session, ME, session.plan.twist ? `<b class="twist">${twistName(session.plan.twist)}</b> ${twistText(session.plan.twist)}` : session.plan.mode === 'noite' ? t('nightStart') : newsText(session.plan.nth ?? -1), shift, this.save.name);
      };
      this.lands = this.canLand(session.plan);
      if (this.trips && this.save.trip && !this.lands) {
        // Com a cena na frente o mapa nem é desenhado: o aparelho fica só com ela.
        this.reveal(false);
        const { hero, outfit } = session.match.empires[ME];
        this.tripBox.open(this.nextTrip(), ME, hero, outfit, present);
      } else present();
    } else this.thank();
    this.metrics.send('match_start', { nth: this.save.matches + 1, mode: session.plan.mode ?? 'normal', level: session.plan.difficulty, hero: this.wardrobe.loadout.hero });
  }
  /**
   * Depois da apresentação vem o voo de dragão, para escolher onde cair. Na primeira partida da vida, na de dois minutos, no Mapa do
   * Dia (igual para todos) e na revanche (mesmo lugar) a pessoa entra direto.
   */
  private lands = false;
  private canLand(p: Plan): boolean {
    return this.trips && this.save.trip && p.nth !== 0 && p.mode !== 'relampago' && p.day === undefined && !p.homes && p.me !== null;
  }
  private arrive(): void {
    const { session } = this;
    this.reveal(false);
    this.arrival.onDone = (homes, biome) => {
      // Nada andou ainda: a partida nasce de novo, igual, só que com cada um onde pousou.
      const s = new Session({ ...session.plan, homes });
      this.enter(s, false);
      this.freeze();
      this.reveal(false);
      const { hero, outfit } = s.match.empires[ME];
      this.tripBox.open(landingScene(biome), ME, hero, outfit, () => {
        this.reveal(true);
        this.resume();
        this.thank();
      });
    };
    this.arrival.open(session, ME, this.save.name);
  }
  /** As cenas se revezam; a contagem de partidas continua a fila de onde ela parou na última vez. */
  private nextTrip(): number {
    return this.save.matches + this.tripAt++;
  }
  /** O ouro da partida que ficou para trás, dito quando a nova começa a andar. */
  private thank(): void {
    const mate = mateOf(this.session.match, ME);
    if (mate >= 0) this.hud.toast(t('mateIs', { name: this.tag(mate) }), 'good', 'dupla', 0, 5);
    if (this.leftGold > 0) this.hud.toast(t('leftGold', { gold: this.leftGold }), 'good');
    this.leftGold = 0;
  }
  private get level(): Difficulty {
    return levelOf(this.save);
  }

  /** Volta à partida guardada, no passo em que parou. */
  private goOn(s: Session): void {
    if (s === this.next) this.enter(s, true);
    else this.behind(() => this.enter(s, true));
  }

  private enter(session: Session, going: boolean): void {
    this.lobby.busy(true);
    ME = session instanceof OnlineSession ? session.seat : 0;
    this.saved = null;
    this.oldGold = null;
    this.relics.close();
    this.title.classList.remove('on');
    this.result.hide();
    this.pauseBox.classList.remove('on');
    this.meet.drop();
    this.arrival.drop();
    this.tripBox.drop();
    this.vista.hide();
    this.gallery.clear();
    this.scenes++;
    this.session = session;
    this.hud.names = this.names;
    this.stage.running = true;
    if (session !== this.next) this.stage.open(session, ME);
    this.stage.pal = this.save.pal;
    this.next = null;
    this.reveal(true);
    const m = session.match;
    const h = heroOf(m, ME);
    this.startX = h.x;
    this.startY = h.y;
    this.moved = going;
    this.hint = null;
    this.hintIn = 0;
    this.endIn = -1;
    this.outcome = null;
    this.warned = 0;
    this.lesson.clear();
    this.lastMinute = going && m.tick > (m.cfg.match.durationSec - 60) * TICK_RATE;
    this.siege = going && m.tick > m.cfg.match.siegeFromSec * TICK_RATE;
    this.keepIn = KEEP_EVERY;
    this.pickAt = 0;
    this.tellAt = 0;
    this.sound.reset(session.plan.seed);
    this.talk.clear();
    this.hud.open(m, session.plan.nth === 0, (session.plan.nth ?? Infinity) < TRAIL_MATCHES);
    this.pickTool('axe');
    this.controls.command.power = false;
    this.controls.command.dash = false;
    this.controls.command.pick = undefined;
    this.controls.command.swap = false;
    this.controls.command.use = undefined;
    this.controls.command.arm = false;
    this.controls.command.spin = false;
    this.controls.command.item = undefined;
    this.controls.command.storm = undefined;
    this.offerIn = 0;
    this.armory.drop();
    this.wheel.drop();
    this.bigMap.drop();
    this.bag.drop();
    this.armIn = 0;
    this.armNo = null;
    this.armOwed = false;
    this.hud.root.classList.toggle('finale', m.wave !== null);
    this.hud.root.classList.add('on');
    this.controls.enabled = true;
    this.playing = true;
    if (m.empires[ME].offer) this.offer();
  }

  // ------------------------------------------------------------ partida entre pessoas

  /** A mesa fechou: monta a partida e apresenta quem está nela enquanto o servidor conta para começar. */
  private sit(go: Go, link: Link, mode: NetMode): void {
    if (link.lost) return this.net.failed();
    // Servidor de antes das peças devolve só a roupa: a própria pessoa se vê vestida do mesmo jeito.
    const mine = go.seats[go.you];
    if (mine) mine.outfit = this.wardrobe.look(mine.outfit % 8);
    const s = new OnlineSession(go, link, mode);
    if (mode === 'ranqueada') {
      enterRanked(this.save.rank);
      this.storage.save(this.save);
    }
    this.net.close();
    link.onLost = () => {
      if (this.online?.link !== link) return;
      this.online.alone = true;
      this.hud.toast(t('netLost'), 'bad', 'rede', 0, 6);
    };
    // A conta deste aparelho não bateu com a dos outros: refaz a partida inteira pela lista e segue.
    link.onRedo = () =>
      this.behind(() => {
        if (this.online?.link !== link) return;
        this.session = this.online.redo();
        this.stage.open(this.session, ME);
      });
    this.enter(s, false);
    this.freeze();
    this.meet.open(s, ME, '', null, s.names[ME]);
    this.metrics.send('match_start', { nth: this.save.matches + 1, mode: 'online', level: 'dificil', hero: this.wardrobe.loadout.hero });
  }
  /** Sai da mesa no meio: leva o ouro do que jogou, e o computador fica no lugar. */
  private leaveTable(): void {
    const s = this.session as OnlineSession;
    const m = s.match;
    this.report(false, 'left');
    this.wardrobe.leave(m, ME);
    settleMissions(this.save, m, ME, { finished: false, won: false });
    settlePass(this.save, m, ME, { finished: false, won: false }, whenOf(new Date()));
    s.link.close();
    // O desconto da ranqueada já foi feito na entrada: quem sai fica com ele. Sem ligação não houve disputa.
    if (s.alone) settleRanked(this.save.rank, null, 0);
    this.save.rank.owed = 0;
    this.storage.save(this.save);
    this.result.hide();
    this.showTitle();
  }
  private another(): void {
    this.result.hide();
    this.showTitle();
    // Em grupo, quem manda chama todos de novo; os outros esperam na tela de início, juntos.
    const { mode } = this.session as OnlineSession;
    if (this.lobby.party.length) return this.lobby.leads ? this.lead(mode) : undefined;
    this.meetPeople(true);
  }
  /** O menu durante a partida entre pessoas: ela continua andando por trás. */
  private showTableMenu(): void {
    const gold = this.wardrobe.leaving(this.session.match, ME);
    const card = el('div', 'card leave', `<h2>${t('netMenu')}</h2><p class="hush">${t('netMenuInfo')}</p><button class="cta stay">${t('leaveStay')}</button><section><button class="lang give-up">${t('netLeave')}</button><p>${t('netLeaveInfo', { gold })}</p></section>`);
    const options = this.settings();
    options.querySelector('.rivals-level')?.remove();
    card.append(options);
    card.querySelector<HTMLButtonElement>('.stay')!.onclick = () => this.resume();
    card.querySelector<HTMLButtonElement>('.give-up')!.onclick = () => this.leaveTable();
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }

  private pickTool(tool: Tool): void {
    this.controls.command.tool = tool;
    this.hud.setTool(tool);
    this.hud.want(null);
  }

  // ------------------------------------------------------------ relíquias

  /** Três cartas na mesa. Contra bots a partida espera; no modo sem pausa ela segue e o tempo corre. */
  /** Apelido de cada rival; a pessoa é sempre "Você". */
  private get names(): string[] {
    return this.session.names.map((n, i) => (i === ME ? t('you') : n));
  }
  private tag(id: number): string {
    return empireTag(id, this.names[id]);
  }

  private offer(): void {
    const m = this.session.match;
    const e = m.empires[ME];
    if (!e.offer) return;
    const hurry = e.offer.until > 0;
    if (!hurry) {
      this.stage.running = false;
      this.controls.enabled = false;
      this.controls.release();
      this.session.stop();
      // Quem para para ler pode sair dali mesmo: as cartas têm de estar guardadas.
      this.keep();
    }
    this.relics.open(e, hurry);
    const [first, second, third] = e.offer.cards;
    this.metrics.send('relic_offer', { first, second, third, n: e.relics.length });
  }
  private choose(card: number, ms: number): void {
    const e = this.session.match.empires[ME];
    const relic = e.offer?.cards[card];
    if (!relic) return;
    this.controls.command.pick = card;
    this.metrics.send('relic_pick', { relic, n: e.relics.length + 1, swapped: e.swapped, ms: Math.min(ms, 600000) });
    this.stage.running = true;
    this.controls.enabled = true;
  }
  /** Com cartas, arma ou mapa na tela e a partida parada, não há o que pausar. */
  private get choosing(): boolean {
    if (this.armory.isOpen || this.wheel.isOpen || this.bigMap.isOpen || this.bag.isOpen) return true;
    return this.relics.isOpen && !this.session.match.empires[ME].offer?.until;
  }

  /** Um dos poderes pequenos: sai na hora se estiver pronto; recarregando, vai para o botão grande. */
  private usePower(i: number): void {
    if (!this.controls.enabled) return;
    const m = this.session.match;
    this.controls.command.use = i;
    if (m.tick >= m.empires[ME].powerAt) this.controls.command.power = true;
  }

  // ------------------------------------------------------------ arma do herói e mapa inteiro

  /** Congela a partida no passo em que está. */
  private freeze(): void {
    this.stage.running = this.online !== null;
    this.controls.enabled = false;
    this.controls.release();
    this.session.stop();
    this.keep();
  }

  /** Parou no ponto da arma: a partida para e a carta abre. Disse não: só volta a abrir quem sair e voltar. */
  private visitArmory(m: Match, hero: Unit, still: boolean, dt: number): void {
    // A tela continua sendo desenhada com a partida parada: sem isto a carta reabria sozinha.
    if (!this.stage.running) return;
    if (this.armNo && (hero.x - this.armNo.x) ** 2 + (hero.y - this.armNo.y) ** 2 > ARM_AWAY * ARM_AWAY) this.armNo = null;
    const e = m.empires[ME];
    if (!still || this.armNo || !hero.alive || hero.raft || this.relics.isOpen || !canArm(m, e) || !weaponAt(m, hero.x, hero.y)) {
      this.armIn = 0;
      return;
    }
    this.armIn += dt;
    if (this.armIn < ARM_STILL) return;
    this.armIn = 0;
    if (this.armOwed) {
      this.controls.command.arm = true;
      return;
    }
    this.freeze();
    this.armory.open(e.hero);
    this.teach('hintWeapon');
  }
  private armed(got: boolean, ads: RewardedAds): void {
    const m = this.session.match;
    const { hero } = m.empires[ME];
    this.metrics.send('weapon_offer', { hero, got });
    if (got) {
      if (!ads.none) this.metrics.send('ad_complete', { demo: ads.demo, reward: 'weapon' });
      this.armOwed = true;
      this.controls.command.arm = true;
    } else {
      const { x, y } = heroOf(m, ME);
      this.armNo = { x, y };
      this.hud.toast(t('weaponLater'), 'info');
    }
    this.resume();
  }

  /** Roda da sorte. O botão fica no canto sem prazo nenhum. */
  private openWheel(): void {
    if (!this.playing || this.endIn >= 0 || this.choosing || this.session.match.wave || this.pauseBox.classList.contains('on')) return;
    const m = this.session.match;
    const e = m.empires[ME];
    if (!e.spin.open) return;
    if (!heroOf(m, ME).alive) this.need = 'fallen';
    this.freeze();
    this.wheel.open({ why: this.need, slices: slices(m), free: freeSpin(m, e), left: m.cfg.wheel.perMatch - e.spin.used, cfg: m.cfg.wheel });
  }

  private openMap(): void {
    if (!this.playing || this.endIn >= 0 || this.choosing || this.session.match.wave || this.pauseBox.classList.contains('on')) return;
    this.freeze();
    this.bigMap.open(this.session, ME, this.names);
  }

  /** Mochila: consumíveis e o desastre guardado, com a partida parada. */
  private openBag(): void {
    if (!this.playing || this.endIn >= 0 || this.choosing || this.session.match.wave || this.pauseBox.classList.contains('on')) return;
    if (this.hud.bagButton.hidden) return;
    this.freeze();
    this.bag.open(this.session.match, ME, (item) => this.wardrobe.count(item));
  }

  /** Para que lado e a quantos passos fica um lugar do mapa, em palavras. */
  private whereIs(x: number, y: number): string {
    const h = heroOf(this.session.match, ME);
    const dx = x - h.x;
    const dy = y - h.y;
    const side: TextId = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'toLeft' : 'toRight') : dy < 0 ? 'toTop' : 'toBottom';
    const n = Math.max(1, steps(x, y, h));
    return n === 1 ? t('placeOne', { side: t(side) }) : t('placeOf', { side: t(side), n });
  }
  /** Façanha cumprida: o personagem secreto entra no inventário na hora. */
  private unlock(kind: Feat): HeroId[] {
    const won = this.wardrobe.feat(kind);
    if (won.length === 0) return won;
    this.storage.save(this.save);
    this.sound.play('reveal', { key: true, k: 4, delay: this.sound.rest });
    return won;
  }

  /** Marca uma dica como vista, para não voltar em partida nenhuma. */
  private teach(id: TextId): void {
    this.teachAny(id);
  }
  private teachAny(id: string): void {
    if (this.save.seen.includes(id)) return;
    this.save.seen.push(id);
    this.storage.save(this.save);
  }

  /** Da pausa para o jogo: 3, 2, 1, com o mapa à vista. Quem tem pressa toca na tela e começa na hora. */
  private countIn(): void {
    if (!this.playing) return;
    this.pauseBox.classList.remove('on');
    this.count.classList.add('on');
    const tick = (n: number) => {
      if (n === 0) return this.resume();
      this.count.innerHTML = `<b>${n}</b>`;
      this.sound.play('tap', { key: true });
      this.counting = window.setTimeout(() => tick(n - 1), COUNT_MS);
    };
    clearTimeout(this.counting);
    tick(3);
  }
  private stopCount(): void {
    clearTimeout(this.counting);
    this.count.classList.remove('on');
  }

  private resume(): void {
    this.stopCount();
    if (!this.playing) return;
    // Saiu do jogo com um anúncio ou painel aberto: a partida espera na pausa, e não andando sozinha.
    if (document.hidden && !this.online) return this.halt();
    this.pauseBox.classList.remove('on');
    this.stage.running = true;
    this.controls.enabled = true;
    // Cartas que chegaram com outra tela aberta: aparecem agora, em vez de se perderem.
    if (this.session.match.empires[ME].offer && !this.relics.isOpen) this.offer();
  }

  private pause(): void {
    // Partida decidida: a tela final já está a caminho.
    if (!this.playing || this.tripBox.isOpen || this.arrival.isOpen || this.endIn >= 0 || this.choosing || this.session.match.wave || this.pauseBox.classList.contains('on')) return;
    this.halt();
  }
  private halt(): void {
    this.stopCount();
    this.meet.drop();
    this.arrival.drop();
    this.tripBox.drop();
    if (this.online) {
      this.freeze();
      return this.showTableMenu();
    }
    this.stage.running = false;
    this.controls.enabled = false;
    this.controls.release();
    this.showPause();
  }

  /** Só no computador e só uma vez: teclado ou mouse. Os dois juntos faziam o herói correr atrás do ponteiro sem querer. */
  private askSteer(then: () => void): void {
    if (!DESK || this.save.steer) return then();
    const card = el('div', 'card steer', `<h2>${t('steerAsk')}</h2><div class="steer-pair"><button class="keys"><span class="caps"><i>W</i><i>A</i><i>S</i><i>D</i></span>${t('steerKeys')}<small>${t('steerKeysInfo')}</small></button><button class="mouse"><span class="mice"></span>${t('steerMouse')}<small>${t('steerMouseInfo')}</small></button></div><p class="hush">${t('steerNote')}</p>`);
    for (const id of ['keys', 'mouse'] as const) {
      card.querySelector<HTMLButtonElement>(`.${id}`)!.onclick = () => {
        this.save.steer = id;
        this.storage.save(this.save);
        this.useSettings();
        this.pauseBox.classList.remove('on');
        then();
      };
    }
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }

  private showPause(): void {
    // Continuar e sair primeiro: em celular pequeno ou deitado, sair ficava embaixo de todas as opções.
    const card = el('div', 'card', `<h2>${t('paused')}</h2><p class="hush so-far">${this.soFar()}</p><div class="arm-pair"><button class="cta resume">${t('resume')}</button><button class="lang quit" aria-label="${t('quit')}">${t('quitShort')}</button></div>`);
    const quit = card.querySelector<HTMLButtonElement>('.quit')!;
    const mine = this.session.match.empires[ME].relics;
    const { powers } = this.session.match.empires[ME];
    const note = (icon: string, name: string, text: string) => `<li>${icon}<span><b>${name}</b> ${text}</span></li>`;
    card.append(this.settings(), el('ul', 'relic-notes', powers.map((p) => note(iconSvg(`p-${powerOf(p).icon}`), powerName(p), powerText(p))).join('') + mine.map((r) => note(iconSvg(`r-${r}`), relicName(r), relicText(r))).join('')));
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
    (card.querySelector('.resume') as HTMLButtonElement).onclick = () => this.countIn();
    quit.onclick = () => this.askLeave();
  }

  /** Onde a partida parou: lugar, parte do mapa e tempo que falta. */
  private soFar(): string {
    const m = this.session.match;
    const me = m.empires[ME];
    const place = 1 + m.empires.filter((e) => e.alive && e.cells > me.cells).length;
    const left = Math.max(0, Math.ceil(m.cfg.match.durationSec - m.tick / TICK_RATE));
    return t('soFar', { place, pct: Math.floor(teamShare(m, ME) * 100), left: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` });
  }

  private showLangs(): void {
    const card = el('div', 'card langs', `<h2>${t('langSwitch')}</h2>${LANGS.map((l) => `<button class="lang" lang="${l}" aria-pressed="${l === getLang()}">${langName(l)}</button>`).join('')}`);
    for (const b of card.querySelectorAll('button')) {
      b.onclick = () => {
        setLang(b.lang as Lang);
        this.save.lang = getLang();
        this.storage.save(this.save);
        this.pauseBox.classList.remove('on');
        this.writeTitle();
      };
    }
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }

  /** As mesmas opções da pausa, na tela inicial. */
  private showOptions(): void {
    const card = el('div', 'card', `<h2>${t('options')}</h2>`);
    const ok = el('button', 'cta', t('done'));
    ok.onclick = () => this.pauseBox.classList.remove('on');
    card.append(this.settings(), ok);
    if (STORE) {
      const read = el('button', 'plain to-privacy', t('privacy'));
      read.onclick = () => this.pauseBox.replaceChildren(privacyCard(() => this.showOptions()));
      card.append(read);
    }
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }

  /** Noite dos Chefes e Mapa do Dia. As duas são contra o computador: em grupo a escolha continua nas outras fichas. */
  private showSpecial(): void {
    const shut = () => this.pauseBox.classList.remove('on');
    const card = specialCard(this.save, (what) => {
      shut();
      this.askSteer(() => (what === 'noite' ? this.launch('noite') : this.launchDay()));
    }, shut);
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }
  private showAlbum(): void {
    const card = albumCard(this.save, () => this.storage.save(this.save), () => {
      this.pauseBox.classList.remove('on');
      this.book.clear();
    });
    card.addEventListener('paint', () => this.book.hang(card));
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
    this.book.hang(card);
  }
  private readonly book = new Gallery();
  /** O Passe de Estilo, com as missões do dia, da semana, do mês e as sem prazo. */
  private showPass(tab: PassTab = 'gifts'): void {
    const card = passCard(this.save, this.wardrobe, tab, () => this.storage.save(this.save), () => {
      this.pauseBox.classList.remove('on');
      this.book.clear();
      this.writeTitle();
    }, () => this.unbox(() => this.showPass()));
    card.addEventListener('paint', () => this.book.hang(card));
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
    this.book.hang(card);
  }
  /** Abre os baús que esperam, um por vez. O prêmio é guardado antes da animação. */
  private unbox(after: () => void): void {
    this.chests.onClose = after;
    this.chests.open();
  }
  private showMissions(rows = missionRows(this.save)): void {
    const card = el('div', 'card', `<h2>${t('missions')}</h2><p class="hush">${t('missionsInfo')}</p>`);
    const ok = el('button', 'cta', t('done'));
    ok.onclick = () => this.pauseBox.classList.remove('on');
    card.append(missionList(rows), ok);
    this.pauseBox.replaceChildren(card);
    this.pauseBox.classList.add('on');
  }

  /** Antes de sair: o que fica guardado e, se desistir, o que se perde e o que se leva. */
  private askLeave(): void {
    const m = this.session.match;
    const pct = Math.floor(teamShare(m, ME) * 100);
    const gold = this.wardrobe.leaving(m, ME);
    const card = el(
      'div',
      'card leave',
      `<h2>${t('leaveTitle')}</h2><button class="cta stay">${t('leaveStay')}</button>
      <section><button class="lang keep">${t('leaveKeep')}</button><p>${t('leaveKeepInfo')}</p></section>
      <section><button class="lang give-up">${t('leaveQuit')}</button><p>${t('leaveQuitInfo', { pct, win: SHOP.goldWin, gold })}</p></section>`,
    );
    this.pauseBox.replaceChildren(card);
    (card.querySelector('.stay') as HTMLButtonElement).onclick = () => this.countIn();
    (card.querySelector('.keep') as HTMLButtonElement).onclick = () => {
      this.keep();
      if (this.held) {
        this.notice = 'noRoom';
        this.oldGold = 0;
      }
      this.showTitle();
    };
    (card.querySelector('.give-up') as HTMLButtonElement).onclick = () => {
      this.report(false, 'left');
      this.wardrobe.leave(m, ME);
      const missions = settleMissions(this.save, m, ME, { finished: false, won: false });
      settlePass(this.save, m, ME, { finished: false, won: false }, whenOf(new Date()));
      this.storage.saveMatch(null);
      this.storage.save(this.save);
      this.showTitle();
      // Sair no meio também pode fechar missão: a pessoa vê o que ganhou.
      if (missions.some((r) => r.done)) this.showMissions(missions.filter((r) => r.done));
    };
  }

  // ------------------------------------------------------------ durante a partida

  private frame(dt: number): void {
    const m = this.session.match;
    const going = this.playing && this.stage.running;
    this.sound.frame(going ? m : null, ME);
    keepAwake(going);
    if (!this.playing) return;
    this.session.input = this.controls.read();
    this.hud.update(m, ME, dt);
    this.hud.flow(this.stage.running, dt);
    this.hud.track(m, ME, (x, y) => this.stage.toScreen(x, y), this.stage.running ? dt : 0);
    if (!this.online) this.talk.update(this.session, ME, (x, y) => this.stage.toScreen(x, y), this.stage.running ? dt : 0);
    this.hud.setBag(this.online ? 0 : this.wardrobe.bag, m.empires[ME].storms);
    if (this.relics.isOpen) {
      const o = m.empires[ME].offer;
      if (!o) this.relics.close();
      else if (o.until > 0) this.relics.setTime((o.until - m.tick) / (o.until - o.at));
    }

    if (m.wave) {
      this.stage.guide = null;
      this.hud.setHint(null);
      if (this.endIn < 0) return;
    }
    if (this.endIn >= 0) {
      this.endIn -= dt;
      if (this.endIn < 0) this.finish();
      return;
    }
    if (!this.moved) {
      const h = heroOf(m, ME);
      this.moved = (h.x - this.startX) * (h.x - this.startX) + (h.y - this.startY) * (h.y - this.startY) > 1.2;
    }
    this.keepIn -= dt;
    // Só com o jogo andando: parado não há nada novo para guardar.
    if (this.keepIn <= 0 && this.stage.running) this.keep();
    const hero = heroOf(m, ME);
    if (this.save.auto && m.tick >= this.pickAt) {
      this.pickAt = m.tick + PICK_EVERY;
      this.controls.command.tool = autoTool(m, hero);
    }
    const still = this.controls.command.dx === 0 && this.controls.command.dy === 0;
    this.hud.setDash(aloft(hero) ? 'land' : hero.mount >= 0 && still ? 'dismount' : still && hero.alive && !hero.raft && mountNear(m, hero) ? 'ride' : 'dash');

    this.visitArmory(m, hero, still, dt);
    if (this.offerIn > 0 && this.stage.running) {
      this.offerIn -= dt;
      if (this.offerIn <= 0 && m.empires[ME].offer && !this.relics.isOpen) this.offer();
    }
    this.hintIn -= dt;
    if (this.hintIn <= 0) {
      this.hintIn = 0.3;
      this.explain(m);
      const next = nextHint(m, ME, this.moved, this.controls.mode === 'touch' || (this.controls.steer === 'keys' && 'keys'), !this.save.auto, [...this.save.seen, ...this.save.album], this.hint?.text);
      this.safeSec = next?.danger ? 0 : this.safeSec + 0.3;
      // A troca só vale se durar duas olhadas: sem isto a dica piscava entre dois passos parecidos.
      const same = next?.text === this.hint?.text || next?.text === this.coming || !this.hint || next?.danger;
      this.coming = next?.text ?? null;
      if (same || m.disaster) this.hint = steady(this.hint, next, m.disaster || this.hint?.text === 'hintDefend' ? this.safeSec : Infinity);
      this.learn(m);
      this.hud.point(this.hint?.button ?? null);
      // Caído não há o que fazer, e a conta de volta ocupa o lugar da placa.
      this.hud.setHint(heroOf(this.current!.match, ME).alive ? this.hint : null);
      this.hud.want(this.save.auto ? null : (this.hint?.tool ?? null));
      if (this.hint && this.save.matches === 0 && !this.taught.has(this.hint.text)) {
        this.taught.add(this.hint.text);
        this.metrics.send('tutorial_step', { step: this.hint.text });
      }
    }
    const flee = this.hint?.danger === true;
    this.stage.guide = this.hint?.at ? { ...this.hint.at, flee } : null;
    this.stage.teach = flee || this.save.matches < TRAIL_MATCHES;

    if (!this.lastMinute && m.tick > (m.cfg.match.durationSec - 60) * TICK_RATE) {
      this.lastMinute = true;
      this.hud.toast(t('lastMinute'), 'info');
    }
    if (!this.siege && m.tick > m.cfg.match.siegeFromSec * TICK_RATE) {
      this.siege = true;
      this.hud.toast(t('siege'), 'info');
    }
    if (m.tick % 30 === 0) {
      this.sound.setTense(this.lastMinute || m.empires.some((e) => teamShare(m, e.id) >= m.cfg.match.winShare * 0.75) || teamsAlive(m) <= 2);
      const lead = m.empires.reduce((a, b) => (teamCells(m, b.id) > teamCells(m, a.id) ? b : a));
      const pct = Math.floor(teamShare(m, lead.id) * 100);
      if (!allied(m, lead.id, ME) && pct >= 50 && pct >= this.warned + 5) {
        this.warned = pct;
        this.hud.toast(t('leaderWarning', { name: this.tag(lead.id), pct }), 'bad');
      }
    }
  }

  /** Poder, arrancada e montaria se ensinam uma vez: usou, ou viu a dica por um tempo, ela não volta em partida nenhuma. */
  private learn(m: Match): void {
    const s = m.empires[ME].stats;
    const text = this.hint?.text;
    if (text && LESSONS.includes(text)) this.lesson.set(text, (this.lesson.get(text) ?? 0) + 0.3);
    const used: [TextId, number][] = [['hintDash', s.dashes], ['hintRide', s.rides], ['hintPower', s.powers], ['hintOrb', m.empires[ME].powers.length - 1], ['hintBed', asleep(m, heroOf(m, ME)) ? 1 : 0], ['hintChoose', s.tamed + s.hunted - 2]];
    const done = used.find(([id, times]) => times > 0 && !this.save.seen.includes(id))?.[0] ?? (text && (this.lesson.get(text) ?? 0) > LESSON_SEC ? text : null);
    if (!done || this.save.seen.includes(done)) return;
    this.save.seen.push(done);
    this.storage.save(this.save);
  }

  /** Conta uma vez na vida para que serve cada obra, quando a pessoa chega perto do terreno dela. */
  private explain(m: Match): void {
    const h = heroOf(m, ME);
    // Uma explicação por vez, e só depois do primeiro posto.
    if (!h.alive || m.tick < this.tellAt || m.empires[ME].stats.postsBuilt === 0) return;
    for (const w of worksNear(m, ME, h.x, h.y, 3)) {
      if (this.save.seen.includes(w.kind)) continue;
      this.save.seen.push(w.kind);
      this.tellAt = m.tick + 20 * TICK_RATE;
      this.storage.save(this.save);
      this.hud.toast(t(WORK_TEXT[w.kind]), 'info', w.kind, 0, 6);
      return;
    }
  }

  private listen(events: readonly SimEvent[]): void {
    if (!this.playing) return;
    if (this.online?.rushing) events = events.filter((e) => e.type === 'eliminated' || e.type === 'end' || e.type === 'wave');
    const m = this.session.match;
    const spun = this.wheel.isOpen ? events.find((e) => e.type === 'spin' && e.empire === ME) : undefined;
    if (spun?.type === 'spin') {
      // O prêmio já está guardado; a surpresa fica com a roda, então nada mais soa nem aparece agora.
      this.freeze();
      this.metrics.send('wheel_prize', { prize: spun.prize });
      this.wheel.land(spun.prize);
      // O fim da partida no mesmo passo não pode se perder: sem ele a tela final nunca viria.
      events = events.filter((e) => e.type === 'eliminated' || e.type === 'end' || e.type === 'wave' || e.type === 'bossOver' || e.type === 'item');
    }
    this.sound.hear(events, m, ME);
    if (!this.online) this.talk.hear(events, this.session, ME);
    if (this.endIn >= 0) return;
    const shiver = (p: number | number[]) => buzz(this.save.vibrate, p);
    for (const e of events) {
      this.collect(m, e);
      switch (e.type) {
        case 'offer':
          // Com hora marcada para escolher, não dá para esperar.
          if (e.empire === ME && (this.offerIn <= 0 || m.empires[ME].offer?.until)) this.offer();
          break;
        case 'relic':
          if (e.empire !== ME || !e.combo) break;
          this.hud.combo(e.combo);
          this.metrics.send('combo_on', { combo: e.combo });
          break;
        case 'chance':
          if (e.empire !== ME) break;
          shiver(BUZZ.down);
          this.hud.toast(t('chanceUsed'), 'good');
          break;
        case 'merchant': {
          const h = heroOf(m, ME);
          const near = (e.x - h.x) * (e.x - h.x) + (e.y - h.y) * (e.y - h.y) < MERCHANT_NEAR * MERCHANT_NEAR;
          if (!e.open || !near || m.empires[ME].stats.postsBuilt === 0) break;
          if (this.save.seen.includes('merchant')) this.hud.toast(t('merchantNear'), 'info', 'mercador', 60, 3.4);
          else {
            this.save.seen.push('merchant');
            this.storage.save(this.save);
            this.hud.toast(t('merchantFirst'), 'info', 'mercador', 60, 6);
          }
          break;
        }
        case 'trade':
          if (e.empire === ME) shiver(BUZZ.built);
          if (e.empire === ME && e.ware === 'heal') this.hud.toast(t('tradeHeal'), 'good');
          break;
        case 'warn': {
          const d = m.disaster;
          const h = heroOf(m, ME);
          if (!d) break;
          const inIt = timeLeft(m, h.x, h.y) !== Infinity;
          shiver(inIt ? BUZZ.down : BUZZ.built);
          this.hud.storm(d.kind, inIt ? t(STORM_TEXT[d.kind], { side: t(SIDES[d.side]) }) : t('stormFar', { place: this.whereIs(d.x, d.y) }));
          if (e.by === ME) this.hud.toast(t('stormMine'), 'good');
          else if (e.by >= 0) this.hud.toast(t('stormBy', { name: this.tag(e.by), storm: disasterName(d.kind) }), 'info', 'chamou', 0, 4);
          break;
        }
        case 'calm':
          this.hud.toast(t('stormOver', { sec: m.cfg.disasters.richSec }), 'info', 'passou', 0, 4);
          break;
        case 'swept':
          if (e.empire !== ME) break;
          shiver(BUZZ.lost);
          this.hud.toast(t(e.disaster ? 'stormTook' : 'bossTook'), 'bad', 'perdeu', 3, 3.4);
          break;
        case 'bossWarn':
          shiver(BUZZ.down);
          this.hud.alarm(e.boss, t('bossWakes'), `${speciesName(e.boss, true)}: ${this.whereIs(e.x, e.y)}. ${t('bossRules')}`);
          break;
        case 'bossFury':
          shiver(BUZZ.built);
          this.hud.toast(t('bossFury', { boss: speciesName(e.boss, true) }), 'bad', 'chefe', 0, 3.4);
          break;
        case 'bossWeak':
          shiver(BUZZ.built);
          this.hud.toast(t('bossWeak', { boss: speciesName(e.boss, true) }), 'good', 'chefe', 0, 5);
          break;
        case 'bossShare':
          if (e.empire === ME) this.hud.toast(t('bossShare', { coin: e.coin }), 'good', 'parte', 0, 4);
          break;
        case 'bossOver': {
          const boss = speciesName(e.boss, true);
          if (e.how === 'gone') this.hud.toast(t('bossGone', { boss }), 'info', 'chefe', 0, 4);
          else if (e.empire === ME) {
            shiver(BUZZ.win);
            this.hud.toast(e.how === 'tame' ? t('bossTame', { boss }) : t('bossHunt'), 'good', 'chefe', 0, 5);
            for (const id of this.unlock('chefe')) this.hud.toast(t('unlocked', { name: heroName(id) }), 'good', `secreto-${id}`, 0, 7);
          } else this.hud.toast(t(e.how === 'tame' ? 'bossTaken' : 'bossSlain', { name: this.tag(e.empire), boss }), 'info', 'chefe', 0, 4);
          break;
        }
        case 'item':
          if (e.empire !== ME) break;
          // Só agora sai do inventário: a regra confirmou o uso. E a partida é guardada junto, para os dois baterem.
          this.wardrobe.spend(e.item);
          this.storage.save(this.save);
          this.keep();
          shiver(BUZZ.built);
          this.hud.toast(t('itemUsed', { name: itemName(e.item) }), 'good');
          break;
        case 'fly':
          if (e.empire === ME && e.on && !this.save.album.includes('voo')) this.hud.toast(t('flyOn'), 'good', 'voo', 0, 6);
          break;
        case 'rise': {
          const name = this.tag(e.empire);
          if (e.empire === ME) {
            shiver(BUZZ.built);
            this.hud.toast(e.how === 'mate' ? t('riseMate', { name: this.tag(e.by) }) : t(e.how === 'house' ? 'riseHouse' : 'riseFlame'), 'good', 'caiu', 0, 4);
          } else if (allied(m, e.empire, ME)) this.hud.toast(e.how === 'house' ? t('riseHouseMate', { name }) : e.how === 'mate' ? t('riseLift', { name }) : t('mateUp', { name }), 'good', 'dupla', 0, 4);
          break;
        }
        case 'call':
          if (e.empire === ME) this.hud.toast(t('called', { name: this.tag(mateOf(m, ME)) }), 'info', 'chamou-dupla', 0, 2);
          else if (allied(m, e.empire, ME)) {
            shiver(BUZZ.built);
            this.hud.toast(t('mateCalls', { name: this.tag(e.empire) }), 'good', 'chamou-dupla', 0, 3.4);
          }
          break;
        case 'ship':
          this.hud.toast(t('shipNew', { place: this.whereIs(e.x, e.y) }), 'good', 'navio', 0, 5.5);
          break;
        case 'shipTaken':
          if (e.empire === ME) {
            shiver(BUZZ.win);
            this.hud.toast(t('shipMine', { coin: e.coin, sec: m.cfg.ship.ownSec }), 'good', 'navio', 0, 5.5);
          } else this.hud.toast(t('shipBy', { name: this.tag(e.empire) }), allied(m, e.empire, ME) ? 'good' : 'info', 'navio', 0, 3.4);
          break;
        case 'shipGone':
          this.hud.toast(t('shipGone'), 'info', 'navio', 0, 3);
          break;
        case 'portals':
          if (e.open && !this.save.album.includes('portal')) this.hud.toast(t('portalsNew'), 'info', 'portal', 30, 5);
          break;
        case 'gate':
          if (e.empire === ME) shiver(BUZZ.built);
          break;
        case 'tatu':
          this.hud.toast(t('tatuNew', { place: this.whereIs(e.x, e.y) }), 'good', 'tatu', 20, 5);
          break;
        case 'tatuGone':
          if (e.empire === ME) {
            shiver(BUZZ.win);
            this.hud.toast(t('tatuMine', { coin: e.coin }), 'good', 'tatu', 0, 4);
          } else if (e.empire !== NEUTRAL && steps(e.x, e.y, heroOf(m, ME)) < MERCHANT_NEAR) this.hud.toast(t('tatuBy', { name: this.tag(e.empire) }), 'info', 'tatu', 0, 3);
          break;
        case 'hoard':
          this.hud.toast(t('hoardNew', { place: this.whereIs(e.x, e.y) }), 'good', 'tesouro', 0, 5);
          break;
        case 'hoardFree':
          if (heroOf(m, ME).alive && steps(e.x, e.y, heroOf(m, ME)) < MERCHANT_NEAR) this.hud.toast(t('hoardFree'), 'good', 'tesouro', 0, 4);
          break;
        case 'hoardOpen':
          if (e.empire === ME) {
            shiver(BUZZ.win);
            this.hud.toast(t('hoardMine', { coin: e.coin, goods: e.goods }), 'good', 'tesouro', 0, 5);
          } else this.hud.toast(t('hoardBy', { name: this.tag(e.empire) }), 'info', 'tesouro', 0, 3.4);
          break;
        case 'hoardGone':
          this.hud.toast(t('hoardGone'), 'info', 'tesouro', 0, 3);
          break;
        case 'rare':
          if (e.empire === ME) {
            shiver(BUZZ.win);
            this.hud.toast(t('rareGot', { name: rareName(e.item), text: rareText(e.item) }), 'good', 'forte', 0, 4.5);
          } else if (heroOf(m, ME).alive && steps(e.x, e.y, heroOf(m, ME)) < MERCHANT_NEAR) this.hud.toast(t('rareBy', { name: this.tag(e.empire), item: rareName(e.item) }), 'info', 'forte-rival', 8);
          break;
        case 'flew':
          if (e.empire === ME) this.hud.toast(t('stormFlew'), 'info', 'voou', 4, 3.4);
          break;
        case 'gift':
          if (e.empire !== ME) break;
          shiver(BUZZ.built);
          if (!this.save.seen.includes('gift')) {
            this.teachAny('gift');
            this.hud.toast(t('giftFirst'), 'good', 'presente', 0, 4);
          }
          break;
        case 'spinOpen':
          if (e.empire !== ME) break;
          this.need = e.why;
          // Só acende o botão: anúncio nunca aparece sozinho, e quem cai passeia de fantasma, sem nada tampando o mapa.
          this.hud.toast(t('wheelReady'), 'good', 'roda', 20);
          break;
        case 'wave':
          // Daqui para a frente é só ver o mapa mudar de cor.
          this.relics.close();
          this.controls.enabled = false;
          this.controls.release();
          this.hud.setHint(null);
          this.hud.root.classList.add('finale');
          break;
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
            else if (u.giant) this.hud.toast(t('bigTaken', { name: this.tag(e.empire), species }), 'info', 'gigante', 8);
          }
          break;
        case 'power': {
          const h = heroOf(m, ME);
          if (e.empire === ME) shiver(BUZZ.power);
          if (e.empire !== ME && powerOf(e.power).durationSec > 0 && h.alive && h.frozenUntil > m.tick) this.hud.toast(t('frozen'), 'bad', 'gelo', 3);
          break;
        }
        case 'orb':
          if (e.empire !== ME) break;
          shiver(BUZZ.built);
          if (!e.power) this.hud.toast(t('allPowers'), 'good');
          else {
            this.hud.toast(t('newPower', { power: powerName(e.power), text: powerText(e.power) }), 'good', 'poder', 0, 4.2);
            this.metrics.send('power_found', { power: e.power, n: m.empires[ME].powers.length });
          }
          break;
        case 'armed':
          if (e.empire !== ME) break;
          this.armOwed = false;
          shiver(BUZZ.win);
          this.hud.toast(t('weaponGot', { name: weaponName(m.empires[ME].hero) }), 'good', 'arma', 0, 4);
          break;
        case 'noTarget':
          if (e.empire === ME) this.hud.toast(t('noTarget'), 'info', 'alvo', 2);
          break;
        case 'hit':
          if (e.unit === m.empires[ME].heroId) shiver(BUZZ.hurt);
          break;
        case 'dash':
          if (e.empire === ME) shiver(BUZZ.dash);
          break;
        case 'claim':
          if (e.empire === ME && !e.wave) this.hud.gain.add(e.cells.length / m.map.conquerable, e.x, e.y);
          break;
        case 'built':
          if (e.empire === ME) shiver(BUZZ.built);
          break;
        case 'mount':
          if (e.empire === ME && e.thrown) this.hud.toast(t('thrown'), 'bad', 'caiu', 4);
          break;
        case 'raft':
          if (e.empire === ME && e.on && !this.save.seen.includes('raft')) {
            this.save.seen.push('raft');
            this.storage.save(this.save);
            this.hud.toast(t('raftOn'), 'info', 'jangada', 0, 5);
          }
          break;
        case 'shark':
          if (e.empire !== ME) break;
          this.eaten = e.stage === 'eat';
          if (e.stage !== 'near') shiver(BUZZ.down);
          else this.hud.toast(t('sharkNear'), 'bad', 'tubarao', 0, 4);
          break;
        case 'nap':
          if (e.empire === ME && e.on && !this.save.seen.includes('nap')) {
            this.save.seen.push('nap');
            this.storage.save(this.save);
            this.hud.toast(t('napOn'), 'good', 'cama', 0, 5);
          }
          break;
        case 'feast':
          if (e.empire === ME) this.hud.toast(t('feastOn', { sec: m.cfg.works.feast.lastSec }), 'good');
          break;
        case 'elite':
          if (e.empire === ME) this.hud.toast(t('eliteOn', { n: e.level }), 'good');
          break;
        case 'evolve':
          if (e.empire === ME) this.hud.toast(t('evolved', { name: `<b>${petName(e.unit)}</b>` }), 'good');
          break;
        case 'down':
          if (e.empire === ME && e.kind === 'soldier') this.hud.loss.add();
          if (e.empire === ME && e.kind === 'hero') shiver(BUZZ.down);
          if (e.empire !== ME && e.kind === 'hero' && allied(m, e.empire, ME) && m.empires[e.empire].alive) this.hud.toast(t('mateDown', { name: this.tag(e.empire) }), 'bad', 'dupla', 6, 4);
          if (e.empire === ME && e.kind === 'hero') {
            // Quem derrubou, e o que fazer da próxima vez quando a pessoa foi sozinha. Quanto falta para voltar é com o relógio do meio.
            const alone = m.empires[ME].soldiers + m.empires[ME].pets < 3;
            const foe = m.byId.get(e.foe);
            const wild = foe?.kind === 'beast' && foe.owner === NEUTRAL ? speciesName(foe.species, foe.giant) : null;
            this.hud.toast(this.eaten ? t('sharkAte') : wild ? t('heroDownWild', { name: wild }) : e.by < 0 || e.by === ME ? t('heroDown') : t(alone ? 'heroDownAlone' : 'heroDownBy', { name: this.tag(e.by) }), 'bad', 'caiu', 0, 4);
            this.eaten = false;
          }
          break;
        case 'hitSite': {
          const s = m.sites[e.site];
          if (e.hero && e.by === ME) shiver(wear(s.hp, s.maxHp) > wear(s.hp + e.damage, s.maxHp) ? BUZZ.crack : BUZZ.strike);
          if (s.owner !== ME) break;
          if (s.throne) this.hud.toast(t('throneAttacked'), 'bad', 'trono', 6);
          else this.hud.toast(t('postAttacked'), 'bad', 'posto', 12);
          break;
        }
        case 'hitWall':
          if (e.hero && e.by === ME) shiver(BUZZ.strike);
          break;
        case 'towerDown':
          if (e.by === ME) shiver(BUZZ.crack);
          if (e.empire === ME) this.hud.toast(t('towerLost'), 'bad', 'perdeu', 3);
          break;
        case 'postDown':
          if (e.empire === ME) shiver(BUZZ.lost);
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
          if (e.empire !== ME || this.save.auto) break;
          this.hud.toast(t(e.kind === 'wood' ? 'needAxeWood' : 'needAxeStone'), 'bad', 'machado', 4);
          this.hud.want('axe');
          break;
        case 'eliminated':
          if (e.by === ME) shiver(BUZZ.fell);
          if (e.by === ME) this.offerIn = FEEL.fall.offerSec;
          if (e.by === ME) this.hud.gain.hold(AUDIO.fallSec);
          // Nas duplas a casa caída ainda pode voltar, uma vez: a partida só acaba quando os dois caem.
          if (e.empire === ME && fallenOf(m, ME)) {
            shiver(BUZZ.lost);
            this.hud.toast(t('ghostWait'), 'bad', 'dupla', 0, 5);
          } else if (allied(m, e.empire, ME) && !fallenOf(m, e.empire) && m.empires.every((o) => !allied(m, o.id, ME) || !o.alive)) this.close({ won: false, cause: 'throne', by: e.by, fall: howFell(m, ME, e.by, events) });
          else if (e.by === ME) this.hud.toast(t('youTookThrone', { name: this.tag(e.empire) }), 'good');
          else if (allied(m, e.empire, ME)) this.hud.toast(t(fallenOf(m, e.empire) ? 'mateLost' : 'mateFell', { name: this.tag(e.empire) }), 'bad', 'dupla', 0, 5);
          else this.hud.toast(t('empireFell', { name: this.tag(e.empire) }), 'info');
          break;
        case 'end':
          if (this.endIn < 0) this.close({ won: allied(m, e.winner, ME), cause: e.cause, by: e.winner });
          break;
        default:
          break;
      }
    }
  }

  /** Figura nova do álbum: guarda na hora, para valer mesmo se a pessoa sair no meio. */
  private collect(m: Match, e: SimEvent): void {
    const id = stickerOf(m, e, ME);
    const got = id && stick(this.save, id);
    if (!id || !got) return;
    this.storage.save(this.save);
    this.stage.pal = this.save.pal;
    if (got.page) {
      this.sound.play('reveal', { key: true, delay: 0.6 });
      this.hud.toast(t('albumPage', { name: pageName(got.page), gold: got.gold, pal: palName(PAGES[got.page].pal) }), 'good', 'album', 0, 6);
    } else this.hud.toast(t('albumNew', { name: stickerName(id) }), 'good', 'album', 0, 3);
  }

  private chose(unit: number, choice: 'hunt' | 'tame'): void {
    const u = this.session.match.byId.get(unit);
    if (u) this.metrics.send('animal_choice', { species: u.species, giant: u.giant, choice });
  }

  private report(won: boolean, cause: string, { match: m, plan } = this.session): void {
    const e = m.empires[ME];
    this.metrics.send('match_end', {
      mode: plan.seats ? 'online' : (plan.mode ?? 'normal'),
      nth: this.save.matches + 1,
      sec: Math.round(m.tick / TICK_RATE),
      won,
      cause,
      pct: Math.floor(e.bestShare * 100),
      hero: e.hero,
      house: e.house,
      posts: e.stats.postsBuilt,
      hunted: e.stats.hunted,
      tamed: e.stats.tamed,
      left: cause === 'left',
    });
    for (const relic of e.relics) this.metrics.send('relic_result', { relic, won, left: cause === 'left' });
  }

  /** Deixa a última cena respirar antes da tela final. */
  private close(out: Outcome): void {
    this.outcome = out;
    this.endIn = 1.6;
    this.relics.close();
    this.armory.drop();
    this.wheel.drop();
    this.bigMap.drop();
    this.bag.drop();
    if (!this.online) this.storage.saveMatch(null);
    this.sound.finish(out.won);
    buzz(this.save.vibrate, out.won ? BUZZ.win : BUZZ.lose);
    this.controls.enabled = false;
    this.controls.release();
    this.hud.setHint(null);
    this.stage.guide = null;
  }

  private finish(): void {
    const m = this.session.match;
    const net = this.online;
    net?.link.close();
    this.playing = false;
    this.stage.running = false;
    this.hud.root.classList.remove('on');
    this.report(this.outcome!.won, this.outcome!.cause);
    const best = m.empires[ME].bestShare;
    const record = best > this.save.best;
    const old = Math.floor(this.save.best * 100);
    this.save.matches++;
    if (this.outcome!.won) this.save.wins++;
    const secret = this.save.wins >= FEAT_WINS ? this.unlock('vitorias') : [];
    this.save.best = Math.max(this.save.best, best);
    const gold = this.wardrobe.reward(m, ME, this.outcome!.won);
    // O nível automático é o dos rivais do computador: partida entre pessoas não mexe nele.
    if (!net) this.shift = settleLevel(this.save, this.outcome!.won) ?? this.shift;
    const missions = settleMissions(this.save, m, ME, { finished: true, won: this.outcome!.won });
    const pass = settlePass(this.save, m, ME, { finished: true, won: this.outcome!.won }, whenOf(new Date()));
    const { day } = this.session.plan;
    const todays = day === undefined ? null : settleDay(this.save, day, Math.floor(best * 100));
    const ranked = net?.mode === 'ranqueada' ? settleRanked(this.save.rank, net.alone ? null : m.empires[ME].place, net.go.seats.filter(Boolean).length) : null;
    this.storage.save(this.save);
    const show = () => {
      this.result.show(m, this.names, this.session.history, ME, this.outcome!, record, gold, secret, missions, net ? '' : newsText(this.save.matches), { old, prize: nextPrize(this.wardrobe), gained: missions.reduce((a, r) => a + (r.done ? r.gold : 0), gold), online: net !== null, stars: starsWon(pass), chest: chestRow(this.save, (after) => this.unbox(after)), ...(todays ? { day: todays } : {}), ...(ranked === null ? {} : { league: { gain: ranked, points: this.save.rank.points } }) });
      if (missions.some((r) => r.done) || pass.done.length || chestsOf(this.save) > 0) this.sound.play('mission', { key: true, delay: this.sound.rest });
    };
    if (this.outcome!.won && this.trips && this.save.trip) this.party(show);
    else show();
  }

  /** Do mapa inteiro de volta ao herói: a taça, e a tropa que estava com ele o jogando para o alto. O que ele ganhou já está guardado. */
  private party(after: () => void): void {
    const { units, empires } = this.session.match;
    const mine = units.filter((u) => u.owner === ME && (u.alive || u.kind === 'beast'));
    const { hero, outfit, elite } = empires[ME];
    const scene = victoryScene({ soldiers: mine.filter((u) => u.kind === 'soldier').length, elite: elite > 0, beasts: mine.filter((u) => u.kind === 'beast') });
    this.reveal(false);
    const show = () => {
      this.reveal(true);
      after();
    };
    this.tripBox.open(scene, ME, hero, outfit, show, t('party'));
  }
}


/** O que entra de novo na partida de número `nth` (0 é a primeira). */
function newsText(nth: number): string {
  return nth === NEWS.merchant ? t('news1') : nth === NEWS.rares ? t('news2') : nth === NEWS.ship ? t('news3') : '';
}
function clock(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function seedNow(): number {
  return (Date.now() ^ (Math.random() * 0x7fffffff)) | 0;
}
