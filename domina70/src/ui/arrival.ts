import './arrival.css';
import type { SoundId } from '../audio/synth';
import { BIOMES, type BiomeId } from '../config/biomes';
import { EMPIRE_LOOKS } from '../config/empires';
import { Arrival, ARRIVAL } from '../game/arrival';
import type { Session } from '../game/session';
import { t } from '../i18n';
import { at, landName } from '../i18n/arrival';
import { speciesName } from '../i18n/names';
import { DRAGON, Props, RIDER, SEAT_DRAGON } from '../render/art/trip';
import { Chart } from '../render/chart';
import { NEUTRAL } from '../sim/types';
import { el, empireTag } from './hud';
import { sharp } from './map';

/** Quanto a descida leva, em segundos, e quanto o dragão demora para sumir depois. */
const DIVE = 0.95;
const LEAVE = 1.3;
/** Batidas de asa guardadas por dragão. */
const FLAPS = 4;
const SIZE = 1.5;

interface Flyer {
  id: number;
  props: Props;
  phase: number;
  /** Quando começou a descer, e de onde. */
  down: number;
  x: number;
  y: number;
  left: boolean;
  touched: boolean;
}

/** O voo de chegada: o mapa inteiro visto de cima, cada um no seu dragão, e a pessoa escolhe onde cair. */
export class ArrivalScreen {
  readonly root = el('div', 'arrival');
  onDone: (homes: readonly number[], biome: BiomeId) => void = () => {};
  private state: Arrival | null = null;
  private session: Session | null = null;
  private readonly spots = new Map<number, HTMLButtonElement>();
  private air: HTMLCanvasElement | null = null;
  private flyers: Flyer[] = [];
  private me = 0;
  private name = '';
  private picked = -1;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private nextAt = 0;
  private doneAt = -1;

  constructor(private readonly play: (id: SoundId, vol?: number) => void) {
    window.addEventListener('keydown', (e) => this.key(e), { capture: true });
  }
  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(s: Session, me: number, name: string): void {
    this.drop();
    const m = s.match;
    const { w, h } = m.map;
    Object.assign(this, { session: s, me, name, picked: -1, clock: 0, nextAt: ARRIVAL.first, doneAt: -1, last: performance.now() });
    this.state = new Arrival(m, me, s.plan.seed);

    // O mapa ainda sem ninguém: nenhuma terra tomada e nenhuma casa.
    const canvas = el('canvas', '');
    new Chart(canvas, { ...m, owner: new Int8Array(m.owner.length).fill(NEUTRAL), sites: [] }, new Uint8Array(m.owner.length), sharp(w), true);
    const sheet = el('div', 'sheet');
    sheet.style.setProperty('--w', String(w));
    sheet.style.setProperty('--h', String(h));
    this.air = el('canvas', 'air');
    sheet.append(canvas);
    [...this.state.homes].sort((a, b) => m.sites[a].y - m.sites[b].y).forEach((id, i) => {
      const site = m.sites[id];
      const b = el('button', 'spot', '<i></i>');
      b.style.left = `${(site.x / w) * 100}%`;
      b.style.top = `${(site.y / h) * 100}%`;
      b.dataset.spot = String(id);
      b.setAttribute('aria-label', at('spot', { n: i + 1, what: landName(this.biome(id)) }));
      // Tocar de novo no mesmo lugar já confirma.
      b.onclick = () => (this.picked === id ? this.land() : this.look(id));
      this.spots.set(id, b);
      sheet.append(b);
    });
    sheet.append(this.air);
    const top = el('header', '', `<h2>${at('title')}</h2><button class="skip">${at('skip')}</button><span class="time"><i style="animation-duration:${ARRIVAL.sec}s"></i></span>`);
    top.querySelector('button')!.onclick = () => this.skip();
    const frame = el('div', 'map-frame');
    frame.append(sheet);
    this.root.replaceChildren(top, frame, el('aside', ''));
    this.root.classList.add('on');
    this.flyers = m.empires.map((e) => ({ id: e.id, props: new Props(1, EMPIRE_LOOKS[e.id], e.hero, e.outfit), phase: ((e.id - me) / m.empires.length) * Math.PI * 2, down: -1, x: 0, y: 0, left: false, touched: false }));
    this.card();
    this.play('swing', 0.6);
    this.frame = requestAnimationFrame(this.step);
  }
  private biome(spot: number): BiomeId {
    const { map, sites } = this.session!.match;
    return BIOMES[map.biome[sites[spot].cy * map.w + sites[spot].cx]];
  }
  /** Os dois bichos fortes mais perto dali: é o que muda o começo da partida. */
  private beasts(spot: number): string {
    const { map, sites, units } = this.session!.match;
    const { x, y } = sites[spot];
    const far = (map.w * 0.2) ** 2;
    const near = units
      .filter((u) => u.kind === 'beast' && u.species && (u.x - x) ** 2 + (u.y - y) ** 2 < far)
      .sort((a, b) => Number(b.giant) - Number(a.giant) || (a.x - x) ** 2 + (a.y - y) ** 2 - (b.x - x) ** 2 - (b.y - y) ** 2)
      .map((u) => speciesName(u.species!, u.giant));
    return [...new Set(near)].slice(0, 2).join(', ');
  }

  private look(spot: number): void {
    if (!this.state?.free(spot)) return;
    this.picked = spot;
    this.card();
  }
  private card(): void {
    const aside = this.root.querySelector('aside')!;
    for (const [id, b] of this.spots) b.classList.toggle('on', id === this.picked);
    const mine = this.state!.landed[this.me];
    if (mine) aside.innerHTML = `<p><b>${at('yours')}</b></p>`;
    else if (this.picked < 0) aside.innerHTML = `<p><b>${at('tap')}</b></p>`;
    else {
      const what = this.beasts(this.picked);
      aside.innerHTML = `<p><b>${landName(this.biome(this.picked))}</b>${what ? at('near', { what }) : at('calm')}</p><button class="cta">${at('here')}</button>`;
      aside.querySelector('button')!.onclick = () => this.land();
    }
  }
  private land(): void {
    if (!this.state?.choose(this.picked)) return;
    this.dive(this.me);
    this.nextAt = Math.min(this.nextAt, this.clock + ARRIVAL.hurry);
    this.root.classList.add('chosen');
    this.card();
    this.play('dash');
  }
  private dive(id: number): void {
    this.flyers[id].down = this.clock;
    // O lugar deixa de ser botão assim que alguém mergulha para lá.
    for (const [spot, b] of this.spots) b.disabled = !this.state!.free(spot);
    if (this.picked >= 0 && !this.state!.landed[this.me] && !this.state!.free(this.picked)) {
      this.picked = -1;
      this.card();
    }
  }
  private touch(f: Flyer): void {
    f.touched = true;
    const b = this.spots.get(this.state!.homes[f.id])!;
    const mine = f.id === this.me;
    b.classList.remove('on');
    b.classList.add('taken');
    if (mine) b.classList.add('me');
    b.insertAdjacentHTML('beforeend', empireTag(f.id, mine ? this.name || t('you') : this.session!.names[f.id]));
    b.setAttribute('aria-label', `${b.getAttribute('aria-label')} (${at('taken')})`);
    this.play(mine ? 'claim' : 'step0', mine ? 1 : 0.5);
  }

  private readonly step = (now: number): void => {
    this.frame = requestAnimationFrame(this.step);
    // Aparelho engasgado não perde prazo: quadro longo conta pouco.
    this.clock += Math.max(0, Math.min(0.1, (now - this.last) / 1000));
    this.last = now;
    const state = this.state!;
    if (this.clock >= ARRIVAL.sec && !state.landed[this.me]) {
      this.picked = state.homes[this.me];
      this.land();
    }
    if (this.clock >= this.nextAt) {
      const id = state.next();
      if (id >= 0) this.dive(id);
      this.nextAt = this.clock + (state.landed[this.me] ? ARRIVAL.hurry : ARRIVAL.each);
    }
    for (const f of this.flyers) if (!f.touched && f.down >= 0 && this.clock >= f.down + DIVE) this.touch(f);
    this.draw();
    if (state.done && this.doneAt < 0 && this.flyers.every((f) => f.touched)) this.doneAt = this.clock + 0.9;
    if (this.doneAt >= 0 && this.clock >= this.doneAt) this.finish();
  };

  private draw(): void {
    const { air, session } = this;
    if (!air) return;
    const k = Math.min(2, devicePixelRatio || 1);
    const { clientWidth: w, clientHeight: h } = air;
    if (!w) return;
    if (air.width !== Math.round(w * k)) {
      air.width = Math.round(w * k);
      air.height = Math.round(h * k);
      const unit = Math.max(12, Math.min(w, h) * 0.034) * k;
      for (const f of this.flyers) {
        f.props.clear();
        const e = session!.match.empires[f.id];
        f.props = new Props(unit * (f.id === this.me ? 1.35 : 1), EMPIRE_LOOKS[f.id], e.hero, e.outfit);
      }
    }
    const c = air.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, air.width, air.height);
    const { map, sites } = session!.match;
    const order = [...this.flyers].sort((a, b) => a.y - b.y);
    for (const f of order) {
      const since = f.down < 0 ? -1 : this.clock - f.down;
      if (since > DIVE + LEAVE) continue;
      let s = 1;
      let rider = true;
      let [x, y] = [f.x, f.y];
      if (since < 0) {
        // Volta larga por cima do mapa; a curva sai do relógio e nada treme. Entra de fora da tela.
        const a = f.phase + this.clock * 0.42;
        const far = 1 + 0.9 * Math.max(0, 1 - this.clock / 1.4) ** 2;
        x = 0.5 + Math.cos(a) * 0.33 * far;
        y = 0.47 + Math.sin(a) * 0.3 * far;
        f.left = Math.sin(a) > 0;
        f.x = x;
        f.y = y;
      } else {
        const to = sites[this.state!.homes[f.id]];
        const [tx, ty] = [to.x / map.w, to.y / map.h];
        if (since < DIVE) {
          const q = since / DIVE;
          const e = q * q * (3 - 2 * q);
          x += (tx - x) * e;
          y += (ty - y) * e;
          s = 1 - 0.25 * e;
          if (Math.abs(tx - f.x) > 0.02) f.left = tx < f.x;
        } else {
          // Deixou a pessoa lá e vai embora.
          const q = (since - DIVE) / LEAVE;
          x = tx + (f.left ? -1 : 1) * q * q * 0.9;
          y = ty - q * q * 0.7;
          s = 0.75 + q * 0.4;
          rider = false;
        }
      }
      const u = f.props.k;
      const flap = Math.floor(this.clock * 9 + f.id) % FLAPS;
      const wing = DRAGON[flap * 2];
      const [px, py] = [x * air.width, y * air.height];
      c.save();
      c.translate(px, py);
      c.fillStyle = 'rgba(42,22,54,.22)';
      c.beginPath();
      c.ellipse(0, u * 2.2 * s, u * 1.4 * s, u * 0.4 * s, 0, 0, Math.PI * 2);
      c.fill();
      if (f.id === this.me && rider) {
        c.strokeStyle = '#FFC21A';
        c.lineWidth = u * 0.22;
        c.beginPath();
        c.arc(0, -u * 0.7, u * 2.75 * s, 0, Math.PI * 2);
        c.stroke();
      }
      c.scale(f.left ? -s : s, s);
      const bob = Math.sin((flap / FLAPS) * Math.PI * 2) * 0.12;
      const put = (p: (typeof DRAGON)[number], y0: number, z: number) => {
        const [l, top, r, b] = p.box;
        c.drawImage(f.props.make(p), l * u * z, (y0 + top * z) * u, (r - l) * u * z, (b - top) * u * z);
      };
      put(wing, bob, SIZE);
      if (rider) put(RIDER[0], bob - SEAT_DRAGON, 1);
      c.restore();
    }
  }

  private key(e: KeyboardEvent): void {
    // A tecla que fechou a apresentação não escolhe nada aqui.
    if (!this.isOpen || this.clock < 0.3 || e.repeat || e.code === 'Escape' || e.code === 'Tab') return;
    const turn = ['ArrowRight', 'ArrowDown', 'KeyD', 'KeyS'].includes(e.code) ? 1 : ['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW'].includes(e.code) ? -1 : 0;
    const go = e.code === 'Enter' || e.code === 'Space';
    if (!turn && !go) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const free = [...this.spots.keys()].filter((s) => this.state!.free(s));
    if (!free.length) return;
    if (go && this.picked >= 0) return this.land();
    this.look(free[(free.indexOf(this.picked) + (turn || 1) + free.length) % free.length]);
  }
  /** Quem tem pressa cai no lugar do sorteio, ou no que já tinha marcado. */
  skip(): void {
    const { state } = this;
    if (!state) return;
    if (!state.landed[this.me]) state.choose(this.picked >= 0 && state.free(this.picked) ? this.picked : state.homes[this.me]);
    this.finish();
  }
  private finish(): void {
    const homes = [...this.state!.homes];
    const biome = this.biome(homes[this.me]);
    this.drop();
    this.onDone(homes, biome);
  }
  /** Fecha sem avisar ninguém e devolve a memória. */
  drop(): void {
    cancelAnimationFrame(this.frame);
    this.root.classList.remove('on', 'chosen');
    for (const f of this.flyers) f.props.clear();
    for (const c of this.root.querySelectorAll('canvas')) c.width = c.height = 0;
    this.flyers = [];
    this.spots.clear();
    this.root.replaceChildren();
    this.air = null;
    this.state = null;
    this.session = null;
  }
}
