import { aloft, breathOf, lungs } from '../sim/fly';
import { fallenOf } from '../sim/ghost';
import { allied, mateOf, teamCells, teamShare } from '../sim/team';
import { EMPIRE_LOOKS, type EmpireLook } from '../config/empires';
import { t } from '../i18n';
import { powerOf, type PowerId } from '../config/powers';
import { BOSS_IDS, type BossId } from '../config/species';
import { Gain } from './gain';
import { Herald } from './herald';
import { Loss } from './loss';
import { Rise } from './rise';
import { iconSvg, symbolSvg } from '../render/art/icons';
import { bossIcon } from '../render/art/itemIcons';
import { bossUnit } from '../sim/boss';
import { glow } from '../sim/items';
import { Miniature } from '../render/miniature';
import { soldierCap } from '../sim/pads';
import { share } from '../sim/territory';
import { secondsLeft } from '../sim/match';
import { TICK_RATE, TOOLS } from '../config/balance';
import { RELICS, type ComboId, type RelicId } from '../config/relics';
import { comboName, comboText, disasterName, placeText, powerName, rareName, relicName, speciesName } from '../i18n/names';
import type { DisasterId } from '../config/disasters';
import type { Match, Tool } from '../sim/types';
import { cooldownOf } from '../sim/mods';
import { heroOf } from '../sim/units';
import type { Hint } from './guide';
import { Pins, type ToScreen } from './pins';

type ResId = 'wood' | 'stone' | 'food' | 'coin' | 'soldier' | 'wolf';
const TOOL_TEXT = { axe: 'toolAxe', sword: 'toolSword', bow: 'toolBow' } as const;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

/** Apelido do império numa plaquinha com a cor e o símbolo dele. */
export function empireTag(id: number, name: string): string {
  const l = EMPIRE_LOOKS[id];
  return `<b class="tag" style="--c:${l.color};--d:${l.dark}">${symbolSvg(l.symbol)}${name}</b>`;
}

type ToastKind = 'good' | 'bad' | 'info';
/** Aviso ruim passa na frente de ganho, e ganho na frente de notícia. */
const RANK: Record<ToastKind, number> = { info: 0, good: 1, bad: 2 };
/** Todo aviso fica pelo menos isto na tela, e espera no máximo isto na fila, em segundos. */
const TOAST_MIN = 1.3;
const TOAST_WAIT = 4;
/** Quanto a frase da dica fica para quem já jogou algumas partidas, e quanto dura a frase da meta. */
const HINT_SEC = 5;
const GOAL_SEC = 15;
/** Abaixo desta parte da vida, o poder de cura pronto chama atenção. */
const HURT = 0.35;

/** Placar da partida: porcentagem grande, corrida até a meta, recursos, tempo, minimapa, dica e avisos. */
export class Hud {
  readonly root = el('div', 'hud');
  /** Apelido de cada império nesta partida. */
  names: readonly string[] = [];
  private aim = -1;
  readonly pauseButton = el('button', 'pause', '<i></i><i></i>');
  private readonly race = el('div', 'race');
  private readonly bars: HTMLElement[] = [];
  private readonly pct = el('div', 'pct', '<strong>0</strong><span>%</span>');
  private readonly goal = el('div', 'goal-text');
  private readonly clock = el('div', 'clock');
  private readonly res: Record<ResId, HTMLElement>;
  private readonly arsenal = el('div', 'arsenal');
  private readonly tools = new Map<Tool, HTMLButtonElement>();
  onTool: (tool: Tool) => void = () => {};
  /** Botão do poder do herói, com a recarga em volta. */
  private readonly power = el('button', 'tool power', '<span></span><b></b><small>E</small>');
  onPower: () => void = () => {};
  /** Os outros poderes já achados. O dedo encosta e o poder vai para o botão grande. */
  private readonly spare = el('div', 'spare');
  onSpare: (index: number) => void = () => {};
  /** O mapa pequeno é um botão: abre o grande. */
  readonly mapButton = el('button', 'to-map');
  /** Desastre da vez, em cima do mapinha: quanto falta para chegar. */
  private readonly alert = el('span', 'storm-tag');
  /** Roda da sorte à espera. */
  readonly wheelButton = el('button', 'to-wheel', iconSvg('wheel'));
  /** Mochila: só aparece com alguma coisa dentro. */
  /** Só nas duplas: chama o parceiro para perto. */
  readonly callButton = el('button', 'to-call', iconSvg('call'));
  readonly bagButton = el('button', 'to-bag', `${iconSvg('bag')}<b></b>`);
  /** Placas que apontam para o desastre, o chefe e o item forte. */
  private readonly pins = new Pins();
  /** Chefe secreto: nome, vida e quanto falta. */
  private readonly boss = el('div', 'boss-bar', `${iconSvg('boss')}<span></span><i><u></u></i>`);
  /** Itens fortes ligados agora, com os segundos que restam. */
  private readonly buffs = el('div', 'buffs');
  /** Arrancada. Parado ao lado de um animal grande, vira sela. */
  private readonly dash = el('button', 'tool dash', `<span></span><small>${t('keySpace')}</small>`);
  onDash: () => void = () => {};
  private readonly picks = el('div', 'picks');
  private readonly hint = el('div', 'hint');
  private readonly toasts = el('div', 'toasts');
  /** Relíquias da partida, na ordem em que chegaram. */
  private readonly relics = el('div', 'my-relics');
  private readonly banner = el('div', 'combo-banner');
  /** Desastre ou chefe a caminho: grande no meio e depois pequeno embaixo do placar. */
  private readonly herald = new Herald();
  private readonly rise = new Rise();
  /** "-3" no contador: quem da tropa caiu agora há pouco. */
  readonly loss = new Loss();
  /** Herói caído: quanto falta para voltar, até o último segundo. */
  private readonly fallen = el('div', 'fallen', `<span></span><b></b>`);
  /** Terra nova: a festa em cima do posto e a porcentagem que voa até o placar. */
  readonly gain = new Gain();
  /** Nível da tropa de elite, numa estrela em cima do contador de soldados. */
  private readonly elite = el('em', '');
  private readonly map = el('canvas', 'minimap');
  private mini: Miniature | null = null;
  private calm = false;
  private hintKey = '';
  private last: Record<string, string> = {};
  private slow = 0;
  private readonly middle = el('div', 'middle');
  /** Chefe, itens ligados e dica: em pé ficam embaixo dos recursos; deitado, embaixo da porcentagem. */
  private readonly below = el('div', 'below');
  /** Até onde o placar do meio desce agora: as placas ficam abaixo disto. */
  private low = 150;
  /** Tamanho da tela guardado: perguntar ao navegador a cada quadro obriga a refazer a página. */
  private wide = innerWidth;
  private high = innerHeight;
  private toastKeys = new Map<string, number>();
  /** Um aviso por vez: o da tela, e os que esperam a vez. */
  /** O aviso da vez e os que esperam, em segundos de partida andando: com cartas ou mapa abertos o relógio deles para. */
  private now: { box: HTMLElement; rank: number; age: number; life: number } | null = null;
  private queue: { html: string; kind: ToastKind; sec: number; rank: number; left: number }[] = [];
  /** Quem já conhece o jogo lê a frase da dica uma vez; depois fica só o desenho com a conta. */
  private brief = false;
  private hintTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(looks: readonly EmpireLook[]) {
    const box = (id: ResId) => el('div', `res ${id}`, `${iconSvg(id)}<b>0</b>`);
    this.res = { wood: box('wood'), stone: box('stone'), food: box('food'), coin: box('coin'), soldier: box('soldier'), wolf: box('wolf') };
    this.res.soldier.append(this.loss.root);
    this.res.soldier.append(this.elite);
    const left = el('div', 'left');
    left.append(this.res.wood, this.res.stone, this.res.food, this.res.coin, this.res.soldier, this.res.wolf, this.relics);
    const right = el('div', 'right');
    this.mapButton.append(this.map, el('i', '', iconSvg('map')), this.alert);
    // Relógio e pausa são uma peça só: menos coisa no canto, e o alvo do dedo fica maior.
    this.pauseButton.append(this.clock);
    right.append(this.pauseButton, this.mapButton);
    const { middle } = this;
    middle.append(this.pct, this.goal, this.rise.root);
    this.rise.onStep = (name) => this.toast(t('riseUp', { name: `<b>${name}</b>` }), 'good', 'degrau', 0, 3);
    this.below.append(this.boss, this.buffs, this.herald.root, this.hint);
    const row = el('div', 'row');
    row.append(left, middle, this.below, right);
    for (const l of looks) {
      const b = el('i', 'lane', symbolSvg(l.symbol));
      b.style.setProperty('--c', l.color);
      b.style.setProperty('--d', l.dark);
      this.bars.push(b);
      this.race.append(b);
    }
    this.race.append(el('u', 'finish', iconSvg('crown')));
    right.append(this.bagButton, this.wheelButton, this.callButton);
    this.wheelButton.hidden = this.bagButton.hidden = this.callButton.hidden = true;
    this.power.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onPower();
    });
    this.spare.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      e.stopPropagation();
      this.onSpare(Number(b.dataset.i));
    });
    this.dash.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onDash();
    });
    TOOLS.forEach((id, i) => {
      const b = el('button', 'tool', `${iconSvg(id)}<small>${'ZXC'[i]}</small>`);
      // No toque, a troca vale na hora em que o dedo encosta: funciona com o outro dedo no direcional.
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.onTool(id);
      });
      b.onclick = () => this.onTool(id);
      this.tools.set(id, b);
      this.picks.append(b);
    });
    this.arsenal.append(this.picks, this.spare, this.power, this.dash);
    // Acabou o anúncio grande: a dica, que saiu da frente dele, volta.
    // O navegador avisa quando o placar ou a coluna de baixo mudam de tamanho: aí medir sai de graça.
    const measure = new ResizeObserver(() => (this.low = Math.max(this.middle.getBoundingClientRect().bottom, this.below.getBoundingClientRect().bottom)));
    measure.observe(this.middle);
    measure.observe(this.below);
    window.addEventListener('resize', () => {
      this.wide = innerWidth;
      this.high = innerHeight;
    });
    this.banner.addEventListener('animationend', () => this.banner.classList.remove('on'));
    // Leitor de tela: a dica e os avisos são lidos quando mudam, sem cortar o que já está sendo dito.
    for (const e of [this.hint, this.toasts]) e.setAttribute('aria-live', 'polite');
    this.root.append(this.pins.root, this.race, row, this.banner, this.fallen, this.toasts, this.arsenal, this.gain.root);
  }

  /**
   * `calm`: primeira partida da pessoa. Cada número só aparece quando passa a existir.
   * `learn`: primeiras partidas, em que a frase da dica e o desenho do mapa ficam o tempo todo.
   */
  open(m: Match, calm = false, learn = true): void {
    this.calm = calm;
    this.brief = !learn;
    this.root.classList.toggle('learn', learn);
    this.clearToasts();
    for (const b of Object.values(this.res)) b.hidden = calm;
    this.res.wood.hidden = false;
    this.mini = new Miniature(this.map, m.map, 3, EMPIRE_LOOKS);
    this.race.style.setProperty('--goal', `${m.cfg.match.winShare * 100}%`);
    // Na partida rápida há menos impérios do que faixas.
    this.bars.forEach((b, i) => (b.hidden = i >= m.empires.length));
    this.fallen.className = 'fallen';
    this.fallen.firstElementChild!.textContent = t('backIn');
    this.pauseButton.setAttribute('aria-label', t('pause'));
    for (const [id, b] of this.tools) b.setAttribute('aria-label', t(TOOL_TEXT[id]));
    this.mapButton.setAttribute('aria-label', t('openMap'));
    this.wheelButton.setAttribute('aria-label', t('wheelOpen'));
    this.bagButton.setAttribute('aria-label', t('bag'));
    this.callButton.setAttribute('aria-label', t('callMate'));
    this.callButton.title = t('callMate');
    this.pins.clear();
    this.alert.className = 'storm-tag';
    this.toastKeys.clear();
    this.hint.className = 'hint';
    this.hintKey = '';
    this.banner.className = 'combo-banner';
    this.herald.hide();
    this.loss.clear();
    this.relics.replaceChildren();
    this.last = {};
    this.rise.clear();
    this.slow = 0;
    this.gain.clear();
    this.setDash('dash');
    this.point(null);
    this.update(m, 0, 1);
  }

  /** Números mudam só quando o valor muda. Minimapa e corrida, quatro vezes por segundo. */
  update(m: Match, me: number, dt: number): void {
    const e = m.empires[me];
    this.text('wood', this.res.wood, String(e.wood));
    this.text('stone', this.res.stone, String(e.stone));
    this.text('food', this.res.food, String(e.food));
    this.text('coin', this.res.coin, String(e.coin));
    this.text('soldier', this.res.soldier, `${e.soldiers}/${soldierCap(m, me)}`);
    this.loss.update(dt);
    this.text('wolf', this.res.wolf, String(e.pets));
    this.res.wolf.hidden = e.pets === 0;
    if (this.calm) {
      if (e.stone > 0) this.res.stone.hidden = false;
      if (e.food > 0) this.res.food.hidden = false;
      if (e.coin > 0) this.res.coin.hidden = false;
      if (e.posts > 1 || e.soldiers > 0) this.res.soldier.hidden = false;
    }
    const pct = String(Math.floor(teamShare(m, me) * 100));
    // Com o ganho ainda no ar, o placar espera ele chegar.
    if (!this.gain.flying && this.last.pct !== pct) {
      const up = Number(pct) > Number(this.last.pct ?? 0);
      this.last.pct = pct;
      this.pct.firstElementChild!.textContent = pct;
      if (up) bump(this.pct);
    }
    if (!this.gain.flying) this.rise.update(teamShare(m, me), e.bestShare, m.cfg.match.winShare);
    const s = Math.ceil(secondsLeft(m));
    const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.last.clock !== clock) {
      this.last.clock = clock;
      this.clock.textContent = clock;
      this.clock.classList.toggle('late', s <= 60);
    }

    // A meta no começo, quando todos estão iguais. Depois o lugar na disputa: ele muda muito mais que a porcentagem, e é o que
    // conta se a pessoa está subindo. A meta continua na coroa da barra.
    const land = teamCells(m, me);
    // Uma dupla conta uma vez só: o primeiro dela responde pelos dois.
    const over = m.empires.filter((o) => o.alive && !allied(m, o.id, me) && teamCells(m, o.id) > land && !m.empires.some((k) => k.id < o.id && k.alive && k.team === o.team));
    const place = over.length + 1;
    // Quem está logo à frente é a meta curta: os 80% ficam longe por muito tempo.
    let next = -1;
    for (const o of over) if (next < 0 || teamCells(m, o.id) < teamCells(m, next)) next = o.id;
    const early = m.tick < GOAL_SEC * TICK_RATE;
    const ahead = next < 0 ? 0 : Math.floor(teamShare(m, next) * 100);
    const aim = early ? -2 : place * 10000 + (next + 1) * 1000 + ahead;
    if (this.aim !== aim) {
      this.aim = aim;
      const rank = placeText(place);
      this.goal.textContent = early ? t('ofGoal', { goal: Math.round(m.cfg.match.winShare * 100) }) : next < 0 ? rank : t('passNext', { place: rank.split(' ')[0], name: this.names[next] ?? '', pct: ahead });
    }
    const kit = `${e.power}:${e.powers.join()}`;
    if (this.last.kit !== kit) {
      this.last.kit = kit;
      this.showPowers(e.power, e.powers);
    }
    const wait = Math.max(0, e.powerAt - m.tick) / TICK_RATE;
    const rest = wait > 0 ? String(Math.ceil(wait)) : '';
    if (this.last.power !== rest) {
      this.last.power = rest;
      this.power.querySelector('b')!.textContent = rest;
      this.power.classList.toggle('ready', !rest);
      this.spare.classList.toggle('ready', !rest);
    }
    this.turn('powerWait', this.power, wait / cooldownOf(m, e));

    const h0 = heroOf(m, me);
    const back = e.alive && !h0.alive && h0.reviveAt > 0 ? String(Math.max(1, Math.ceil((h0.reviveAt - m.tick) / TICK_RATE))) : '';
    // Fantasma: a pessoa passeia pelo mapa, então o recado fica embaixo e diz como voltar.
    const f = fallenOf(m, me);
    const lost = !h0.alive && f !== undefined && f.lost;
    const say = lost ? t(m.tick < f.at ? 'ghostWait' : 'ghostLost') : f ? t('ghostGo') : t('backIn');
    if (this.last.back !== back + say) {
      this.last.back = back + say;
      this.fallen.classList.toggle('on', back !== '' || lost);
      this.fallen.classList.toggle('ghost', f !== undefined);
      this.fallen.querySelector('span')!.textContent = say;
      this.fallen.querySelector('b')!.textContent = back;
    }
    const mate = mateOf(m, me);
    const alone = mate < 0 || !m.empires[mate].alive;
    if (this.callButton.hidden !== alone) this.callButton.hidden = alone;
    if (!alone) this.callButton.classList.toggle('off', m.tick < e.callUntil);
    // Vida baixa com a cura pronta: o botão chama, brilhando devagar.
    const low = h0.alive && h0.hp < h0.maxHp * HURT;
    this.power.classList.toggle('urge', low && !rest && powerOf(e.power).kind === 'heal');
    this.spare.classList.toggle('urge', low && !rest && powerOf(e.power).kind !== 'heal');
    // No ar, o anel do botão é o fôlego do dragão que já foi embora.
    const steed = aloft(h0) ? m.byId.get(h0.mount) : undefined;
    const cool = Math.max(0, h0.dashAt - m.tick) / TICK_RATE;
    this.turn('dashWait', this.dash, steed ? 1 - breathOf(m, steed) / lungs(m, steed) : cool / m.cfg.move.dash.coolSec);
    this.dash.classList.toggle('ready', steed !== undefined || (cool === 0 && !h0.raft));
    this.res.soldier.classList.toggle('fed', m.tick < e.feastUntil);
    if (this.last.elite !== String(e.elite)) {
      this.last.elite = String(e.elite);
      this.res.soldier.classList.toggle('trained', e.elite > 0);
      this.elite.innerHTML = e.elite > 0 ? `${iconSvg('star')}<i>${e.elite}</i>` : '';
    }
    this.showRelics(m, e.relics, e.charge.chanceAt);
    if (this.wheelButton.hidden === e.spin.open) this.wheelButton.hidden = !e.spin.open;
    const d = m.disaster;
    const storm = d ? `${d.kind}:${Math.max(0, Math.ceil((d.from - m.tick) / TICK_RATE))}` : '';
    if (this.last.storm !== storm) {
      this.last.storm = storm;
      this.alert.classList.toggle('on', d !== null);
      if (d) {
        const wait = storm.split(':')[1];
        this.alert.innerHTML = `${iconSvg(`d-${d.kind}`)}${wait === '0' ? '' : `<b>${wait}</b>`}`;
      }
    }

    this.showBoss(m);
    const on = glow(m, e);
    const lit = on.map((g) => `${g.item}:${Math.ceil(g.sec)}`).join();
    if (this.last.lit !== lit) {
      this.last.lit = lit;
      this.buffs.innerHTML = on.map((g) => `<span title="${rareName(g.item)}">${iconSvg(`r-${g.item}`)}${Math.ceil(g.sec)}</span>`).join('');
    }

    this.slow -= dt;
    if (this.slow > 0) return;
    this.slow = 0.25;
    // A faixa da pessoa começa à esquerda, os outros vêm do maior para o menor.
    const order = m.empires.filter((o) => o.id !== me).sort((a, b) => Number(b.team === e.team) - Number(a.team === e.team) || b.cells - a.cells);
    this.bars[me].style.order = '0';
    order.forEach((o, i) => (this.bars[o.id].style.order = String(i + 1)));
    for (const o of m.empires) {
      const part = share(m, o.id) * 100;
      this.bars[o.id].style.width = `${part}%`;
      this.bars[o.id].classList.toggle('thin', part < 6);
    }
    this.mini!.paint(m.owner);
    if (m.disaster) this.mini!.storm(m, 24);
    // Onde ficam as casas dos outros: é lá que se ganha terra.
    for (const o of m.empires) {
      const s = m.sites[o.throneSite];
      if (o.alive) this.mini!.mark(o.id, s.x, s.y, allied(m, o.id, me) ? 9 : 7.5);
    }
    for (const o of m.orbs) if (o.kind === 'power') this.mini!.gem(o.x, o.y, '#8A5CF0');
    const beast = m.boss && (bossUnit(m) ?? (m.boss.unit < 0 ? m.boss : null));
    if (beast) this.mini!.icon(bossIcon(m.boss!.kind), beast.x, beast.y, 13);
    if (m.hoard) this.mini!.icon('hoard', m.hoard.x, m.hoard.y, 11);
    if (m.ship) this.mini!.icon('ship', m.ship.x, m.ship.y, 12);
    if (m.tatu) this.mini!.icon('tatu', m.tatu.x, m.tatu.y, 9);
    if (m.portals) for (const p of m.portals.ends) this.mini!.icon('portal', p.x, p.y, 9);
    for (const k of m.fallen) if (allied(m, k.empire, me) && m.tick >= k.at) this.mini!.icon('flame', k.x, k.y, 13);
    if (mate >= 0) {
      const p = heroOf(m, mate);
      if (p.alive) this.mini!.gem(p.x, p.y, EMPIRE_LOOKS[mate].light);
    }
    if (m.merchant) this.mini!.icon('merchant', m.merchant.x, m.merchant.y, 8);
    for (const o of m.orbs) {
      if (o.kind === 'weapon') this.mini!.icon('weapon', o.x, o.y, 10);
      else if (o.kind === 'gift') this.mini!.gem(o.x, o.y, '#FFC21A');
      else if (o.kind === 'rare') this.mini!.icon(`r-${o.item!}`, o.x, o.y, 9);
    }
    const h = heroOf(m, me);
    if (h.alive || f) this.mini!.dot(h.x, h.y);
  }

  /** Quantas coisas há na mochila. Vazia, o botão some. */
  setBag(n: number, storms: number): void {
    const key = `${n}:${storms}`;
    if (this.last.bag === key) return;
    this.last.bag = key;
    this.bagButton.hidden = n + storms === 0;
    this.bagButton.classList.toggle('storm', storms > 0);
    this.bagButton.querySelector('b')!.textContent = String(n + storms);
  }
  /** As placas andam a cada quadro, junto da câmera. */
  track(m: Match, me: number, to: ToScreen, dt: number): void {
    this.gain.update(dt, to, this.pct, this.hint);
    this.pins.update(m, heroOf(m, me), to, this.wide, this.high, this.low);
  }

  private showBoss(m: Match): void {
    const b = m.boss;
    const u = bossUnit(m);
    const show = b !== null && (b.unit < 0 || u !== null);
    if (this.last.bossOn !== String(show)) {
      this.last.bossOn = String(show);
      this.boss.classList.toggle('on', show);
    }
    if (!b || !show) return;
    const weak = u?.mood === 'weak';
    const wait = b.unit < 0 ? Math.max(0, Math.ceil((b.from - m.tick) / TICK_RATE)) : 0;
    const many = m.cfg.boss.paradeSec > 0 ? `${t('bossNth', { n: Math.min(BOSS_IDS.length, m.bossNth + (b.unit < 0 ? 1 : 0)), all: BOSS_IDS.length })} · ` : '';
    const say = `${many}${speciesName(b.kind, true)}${b.unit < 0 ? ` ${t('bossSoon')} ${wait} s` : weak ? ` ${t('bossDown')}` : ''}`;
    if (this.last.bossKind !== b.kind) {
      this.last.bossKind = b.kind;
      this.boss.firstElementChild!.outerHTML = iconSvg(bossIcon(b.kind));
    }
    if (this.last.bossSay !== say) {
      this.last.bossSay = say;
      this.boss.querySelector('span')!.textContent = say;
      this.boss.classList.toggle('weak', weak);
    }
    const life = `${Math.round(u ? (u.hp / u.maxHp) * 100 : 100)}%`;
    if (this.last.bossLife !== life) {
      this.last.bossLife = life;
      this.boss.querySelector('u')!.style.width = life;
    }
  }

  /** O poder da vez no botão grande e os outros em volta, na ordem em que foram achados. */
  private showPowers(now: PowerId, all: readonly PowerId[]): void {
    this.power.firstElementChild!.innerHTML = iconSvg(`p-${powerOf(now).icon}`);
    this.power.setAttribute('aria-label', t('usePower', { power: powerName(now) }));
    // A tecla é da ordem em que o poder chegou: trocar o do botão grande não troca as teclas.
    this.power.querySelector('small')!.textContent = String(all.indexOf(now) + 1);
    // No celular aparece só o próximo da roda de poderes: tocar troca, e tocar de novo passa para o seguinte.
    const next = (all.indexOf(now) + 1) % Math.max(1, all.length);
    this.spare.replaceChildren(
      ...all.flatMap((id, i) => {
        if (id === now) return [];
        const b = el('button', i === next ? 'tool next' : 'tool', `${iconSvg(`p-${powerOf(id).icon}`)}<small>${i + 1}</small>`);
        b.dataset.i = String(i);
        b.setAttribute('aria-label', t('usePower', { power: powerName(id) }));
        b.classList.toggle('heals', powerOf(id).kind === 'heal');
        return [b];
      }),
    );
  }

  /** Ícones pequenos; a segunda chance escurece enquanto não volta. */
  private showRelics(m: Match, list: readonly RelicId[], chanceAt: number): void {
    while (this.relics.children.length < list.length) {
      const id = list[this.relics.children.length];
      const b = el('span', id, iconSvg(`r-${id}`));
      b.title = relicName(id);
      this.relics.append(b);
    }
    const at = list.indexOf('chance');
    if (at < 0) return;
    const wait = Math.max(0, chanceAt - m.tick) / TICK_RATE;
    (this.relics.children[at] as HTMLElement).style.setProperty('--wait', `${(wait / RELICS.chance.everySec) * 360}deg`);
  }

  /** Duas relíquias que se completam: nome grande e o que mudou, por alguns segundos. */
  combo(id: ComboId): void {
    this.banner.innerHTML = `${iconSvg(`c-${id}`, 6)}<b>${comboName(id)}!</b><span>${comboText(id)}</span>`;
    replay(this.banner, 'on');
  }
  /** Um desastre a caminho: nome grande, o que vem e para onde ir. Fica na tela por alguns segundos, sem parar a partida. */
  storm(id: DisasterId, text: string): void {
    this.herald.show(`storm ${id}`, iconSvg(`d-${id}`, 6), `${disasterName(id)}!`, text);
  }
  /** Chefe secreto a caminho. */
  alarm(kind: BossId, big: string, small: string): void {
    this.herald.show('storm boss', iconSvg(bossIcon(kind), 6), big, small);
  }

  /** Mostra os três botões de ferramenta só no modo manual. */
  setManual(on: boolean): void {
    this.picks.hidden = !on;
    this.root.classList.toggle('manual', on);
  }
  setDash(kind: 'dash' | 'ride' | 'dismount' | 'land'): void {
    if (this.last.dash === kind) return;
    this.last.dash = kind;
    this.dash.firstElementChild!.innerHTML = iconSvg(kind === 'dash' || kind === 'land' ? kind : 'saddle');
    this.dash.setAttribute('aria-label', t(kind));
    this.dash.classList.toggle('ride', kind !== 'dash');
    this.dash.classList.toggle('air', kind === 'land');
  }
  /** Chama atenção para o botão que a dica está ensinando. */
  point(id: 'dash' | 'power' | null): void {
    this.dash.classList.toggle('want', id === 'dash');
    this.power.classList.toggle('want', id === 'power');
  }

  setTool(tool: Tool): void {
    for (const [id, b] of this.tools) {
      b.classList.toggle('on', id === tool);
      b.setAttribute('aria-pressed', String(id === tool));
      if (id === tool) b.classList.remove('want');
    }
  }
  /** Chama atenção para a ferramenta que falta na mão. */
  want(tool: Tool | null): void {
    for (const [id, b] of this.tools) b.classList.toggle('want', id === tool && !b.classList.contains('on'));
  }

  setHint(h: Hint | null): void {
    // A mesma frase pode vir com e sem preço (posto de graça da roda): a caixa do número entra na conta.
    const key = h ? h.text + (h.values?.power ?? '') + (h.need ? '/' : h.count === undefined ? '' : '#') : '';
    if (key !== this.hintKey) {
      this.hintKey = key;
      if (h) {
        this.hint.innerHTML = `${iconSvg(h.icon)}<span>${t(h.text, h.values)}</span>${h.need || h.count !== undefined ? '<b></b>' : ''}`;
        this.hint.classList.add('on');
        this.hint.classList.toggle('danger', h.danger === true);
        replay(this.hint, 'pop');
        this.hint.classList.remove('short');
        clearTimeout(this.hintTimer);
        // Perigo e escolha com hora marcada ficam inteiros.
        if (this.brief && !h.danger && h.text !== 'hintChoose') this.hintTimer = setTimeout(() => this.hint.classList.add('short'), HINT_SEC * 1000);
      } else this.hint.classList.remove('on');
      this.last.hint = '';
    }
    if (h?.need) this.text('hint', this.hint, `${h.have}/${h.need}`);
    else if (h?.count !== undefined) this.text('hint', this.hint, `${h.count}s`);
  }

  /** Aviso curto. A mesma chave não repete antes de alguns segundos. */
  toast(html: string, kind: ToastKind, key = html, quietSec = 0, sec = 2.6): void {
    const now = performance.now();
    if ((this.toastKeys.get(key) ?? 0) > now) return;
    this.toastKeys.set(key, now + quietSec * 1000);
    const rank = RANK[kind];
    const on = this.now;
    // O mais importante passa na frente; o resto espera a vez, e quem esperou demais já não é novidade.
    if (on && (rank < on.rank || on.age < TOAST_MIN)) {
      // Notícia grave não espera a frase de antes acabar: só o tempo mínimo dela.
      if (rank > on.rank) on.life = Math.min(on.life, TOAST_MIN);
      this.queue = [...this.queue, { html, kind, sec, rank, left: TOAST_WAIT }].sort((a, b) => b.rank - a.rank).slice(0, 2);
      return;
    }
    this.say(html, kind, sec, rank);
  }
  private say(html: string, kind: ToastKind, sec: number, rank: number): void {
    const box = el('div', `toast ${kind}`, html);
    // Frase comprida fica mais tempo: umas 14 letras por segundo, que é leitura de criança.
    sec = Math.max(sec, 1.5 + box.textContent!.length / 14);
    box.style.animationDuration = `${sec}s`;
    this.toasts.replaceChildren(box);
    this.now = { box, rank, age: 0, life: sec };
  }
  /** Passa o tempo dos avisos. Parada a partida, eles esperam quem está lendo outra coisa. */
  flow(running: boolean, dt: number): void {
    this.root.classList.toggle('still', !running);
    if (!running) return;
    for (const q of this.queue) q.left -= dt;
    if (this.now && (this.now.age += dt) >= this.now.life) this.follow();
  }
  /** Acabou o aviso da vez: entra o próximo da fila que ainda for notícia. */
  private follow(): void {
    this.now = null;
    this.toasts.replaceChildren();
    this.queue = this.queue.filter((q) => q.left > 0);
    const q = this.queue.shift();
    if (q) this.say(q.html, q.kind, q.sec, q.rank);
  }
  private clearToasts(): void {
    this.now = null;
    this.queue = [];
    this.toasts.replaceChildren();
  }

  /** Relógio de sombra do botão, de 4 em 4 graus: mais fino que isso ninguém vê, e cada passo repinta o botão. */
  private turn(key: string, button: HTMLElement, part: number): void {
    const deg = String(Math.ceil(Math.min(1, part) * 90) * 4);
    if (this.last[key] === deg) return;
    this.last[key] = deg;
    button.style.setProperty('--wait', `${deg}deg`);
  }

  private text(key: string, box: HTMLElement, value: string): void {
    if (this.last[key] === value) return;
    const up = parseInt(value, 10) > parseInt(this.last[key] ?? '0', 10);
    this.last[key] = value;
    box.querySelector('b')!.textContent = value;
    if (up) bump(box.firstElementChild!);
  }
}

/** Pulinho de um número que subiu. Não recomeça no meio, e não obriga o navegador a refazer a página na hora. */
const bumped = new WeakMap<Element, number>();
function bump(e: Element): void {
  const now = performance.now();
  if (now - (bumped.get(e) ?? -999) < 260) return;
  bumped.set(e, now);
  e.animate([{ transform: 'none' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'none' }], 260);
}

function replay(e: HTMLElement, cls: string): void {
  e.classList.remove(cls);
  void e.offsetWidth;
  e.classList.add(cls);
}
