import { allied } from '../sim/team';
import Phaser from 'phaser';
import { ANCIENT, FIELD, LAVA, SNOW } from '../config/biomes';
import type { EmpireLook } from '../config/empires';
import { BALANCE, TICK_RATE } from '../config/balance';
import { powerOf, type PowerId } from '../config/powers';
import { FEEL } from '../config/feel';
import { DRAWING, type Quality } from '../config/quality';
import { FERA_SIZE, GIANT, isBoss, SPECIES, type BossId, type SpeciesId } from '../config/species';
import { ITEMS, RARES } from '../config/items';
import { weaponIdOf } from '../config/weapons';
import type { Session } from '../game/session';
import { backOpen, basePads, inYard, leftOf, payable } from '../sim/base';
import { bossUnit, wormUp } from '../sim/boss';
import { asleep, bedOf } from '../sim/bed';
import { shopPads, type ShopPad } from '../sim/merchant';
import { huntPrize, padBill, padShown, sitePad, soldierCap, tameCost } from '../sim/pads';
import { comboOn, furious, has } from '../sim/relics';
import { RELICS } from '../config/relics';
import { AUDIO } from '../config/audio';
import { SWEEP } from '../config/weapons';
import { STORE } from '../config/store';
import { LAND, MOUNTAIN, NEUTRAL, WATER, type Good, type Match, type ResourceKind, type ResourceNode, type SimEvent, type Site, type Unit } from '../sim/types';
import { heroOf, ownerAt, ticks } from '../sim/units';
import { siteMaterial, wallMaterial, wear, type Material } from '../sim/wear';
import { HEROES } from '../config/heroes';
import { HOME_WORKS, worksNear, type WorkKind } from '../sim/works';
import { ART, Atlas } from './art/atlas';
import { AFLOAT, SWIM } from './art/afloat';
import { BLADES, KNEEL, OAR_SINK, PULL, RISE, ROWS, STRIDE } from './art/people';
import { nickPlate } from './art/pieces';
import type { HoldId } from './art/props';
import { Blows } from './blow';
import { Crowd, type Member } from './crowd';
import { Falls } from './fall';
import { Lead } from './lead';
import { Effects, Label, pageKey, Pool, SCALE } from './fx';
import { canvasTexture, CELL, Ground, patchTexture } from './ground';
import { Scenery, type Prop } from './scenery';
import { colorOf, holdOf, Spells } from './spells';
import { Storm } from './storm';
import { FLY_UP, flying, Wonders } from './wonders';
import type { PalId } from '../config/album';
import { isGhost } from '../sim/ghost';
import { MODES } from '../config/modes';
import { SAFE, Trail } from './trail';
import { Wake } from './wake';
import { ICE, MAGMA, SEA, waterKinds } from '../sim/water';
import { coast } from './coast';

/** Quanto do mapa cabe na tela: células na largura (celular) e na altura (computador). */
const VIEW = { across: 11.5, down: 16, yard: 0.86 };
/** A quantas células do chefe a câmera começa a mostrar os dois. */
const BOSS_VIEW = 9;
/** A folha da porta aberta fica quase de lado; a porta abre quando alguém chega a esta distância. */
const DOOR = { side: 0.2, near: 3.6, perSec: 3.4 };
const TOP = 1e6;
/** Altura do preço por cima da cabeça do herói que está pagando, em células: logo acima da barra de vida. */
const PRICE_UP = 2.7;

/** Cristal (anel e gema) ou ponto de arma (pedra, arma e plaquinha do anúncio, que some na versão da loja). */
interface OrbView {
  base: Phaser.GameObjects.Image;
  item: Phaser.GameObjects.Image;
  sign: Phaser.GameObjects.Image | null;
  seen: number;
}
interface UnitView {
  /** Vazios quando está longe da câmera. */
  body: Phaser.GameObjects.Image | null;
  shadow: Phaser.GameObjects.Image | null;
  frame: string;
  owner: number;
  walk: number;
  /** Ponto do passo das pernas, em volta inteira de 2π. */
  stride: number;
  born: number;
  flash: number;
  calm: number;
  lunge: number;
  lungeX: number;
  hop: number;
  /** Dragão no ar, com quem está em cima: de 0, no chão, a 1. */
  air: number;
  /** Rodando no ar depois do tornado. */
  whirl: number;
  /** Só o chefe: quando deu a última pancada, pelo relógio da tela. */
  slam: number;
  /** Corpo esticado durante a arrancada. */
  rush: number;
  alpha: number;
  seen: number;
  /** Onde está desenhado: a tropa desliza até a posição da regra, sem os trancos de quem se encosta. */
  x: number;
  y: number;
  /** Só o herói: o que leva na mão. A estrela de quem evoluiu usa `tag`. */
  tool: Phaser.GameObjects.Image | null;
  tag: Phaser.GameObjects.Image | null;
  /** Relíquias do rival, em cima do apelido. */
  badges: Phaser.GameObjects.Image[];
  /** Espuma na pá do remo, parte da remada e tempo até o próximo anel na água. */
  foam: Phaser.GameObjects.Image | null;
  stroke: number;
  ring: number;
  /** Cara de dor por cima do rosto, o nome dela e quanto falta. Abaixo de zero ela descansa. */
  wince: Phaser.GameObjects.Image | null;
  ouch: string;
  pain: number;
  /** Golpe que acabou de levar: de 1 a 0, para que lado empurrou e quanto pesa. `lit`: foi a pessoa que bateu. */
  kick: number;
  kickX: number;
  kickY: number;
  heft: number;
  lit: boolean;
  /** Só o herói: a lua que a arma deixa no ar, e se o golpe foi em gente ou no trabalho. */
  arc: Phaser.GameObjects.Image | null;
  /** Gelo, rede ou armadilha em cima de quem está preso. */
  hold: Phaser.GameObjects.Image | null;
  toil: boolean;
  /** Onde ele está sem o passo para o lado que abre o bando. */
  baseX: number;
  baseY: number;
  offX: number;
  offY: number;
  fixed: boolean;
}
interface SiteView {
  building: Phaser.GameObjects.Image | null;
  /** Rachadura por cima da construção machucada. */
  crack: Phaser.GameObjects.Image | null;
  alpha: number;
  frame: string;
  /** Dono, nível e casa num número só: enquanto não muda, o nome da peça é o mesmo. */
  look: number;
  pop: number;
  /** Segundos que a construção nova espera a antiga acabar de cair. */
  late: number;
  shake: number;
}
interface PadView {
  pad: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
  /** O que se paga, ao lado do preço, quando o ícone grande é outra coisa. */
  good: Phaser.GameObjects.Image | null;
  cost: Label;
  seen: number;
  cover: Cover;
}
/** A última vez que alguém da tropa passou por cima de um terreno. */
interface Cover {
  at: number;
}
/** Terreno aberto perto do herói: empurra a tropa e avisa quando ela o tapa. */
type Opening = Member & { cover: Cover };
/** O que um terreno de obra mostra: ícone, preço, quanto já foi pago e se dá para pagar agora. */
interface PadLook {
  x: number;
  y: number;
  icon: string;
  text: string;
  progress: number;
  can: boolean;
  full?: boolean;
  size: number;
  /** O que se paga. Vai ao lado do preço quando a pessoa está em cima do terreno. */
  pay: Good;
  /** O mesmo, sempre à vista: para terrenos em que o ícone grande é outra coisa. */
  good?: Good;
}
interface ChoiceView {
  pads: Phaser.GameObjects.Image[];
  icons: Phaser.GameObjects.Image[];
  labels: Label[];
  covers: Cover[];
}

/** O que a pessoa sente em cada momento forte. A tela de texto e a vibração escutam daqui. */
export type StageEvent = SimEvent;

export class Stage extends Phaser.Scene {
  private atlas!: Atlas;
  private pool!: Pool;
  private fx!: Effects;
  private blows!: Blows;
  /** Menos movimento, pedido no aparelho: nada amassa, recua nem voa. */
  private wonders!: Wonders;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private storm!: Storm;
  private lines!: Phaser.GameObjects.Graphics;
  /** Raios: por cima de todo mundo. */
  private sky!: Phaser.GameObjects.Graphics;
  /** O que passa na frente da tropa: a borda dos terrenos tapados. */
  private front!: Phaser.GameObjects.Graphics;
  /** Apelido de cada império, um desenho por partida. */
  private nicks: Phaser.GameObjects.Image[] = [];
  private bolts: { pts: number[]; age: number; storm: boolean }[] = [];
  private chest: Phaser.GameObjects.Image | null = null;
  private flames: Phaser.GameObjects.Image[] = [];
  /** Tentáculos do Kraken de pé onde ele marcou. `hit`: a hora em que caiu, ou -1. */
  private stakes: { img: Phaser.GameObjects.Image; at: number; big: number }[] = [];
  private arms: { img: Phaser.GameObjects.Image; x: number; y: number; hit: number }[] = [];
  private readonly orbs = new Map<number, OrbView>();
  private seller: { body: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; sign: Phaser.GameObjects.Image; walk: number } | null = null;
  /** De 0 a 1: a câmera sobe para mostrar o mapa inteiro na onda final. */
  private finale = 0;
  private session: Session | null = null;
  private ground: Ground | null = null;
  private groundId = 0;
  private units = new Map<number, UnitView>();
  /** Tudo que fica parado no mapa, em blocos: só o que está perto da câmera tem imagem. */
  private scenery!: Scenery;
  private nodes: Prop[] = [];
  /** Árvores que estão transparentes agora. */
  private faded: Prop[] = [];
  private nodeShake: number[] = [];
  private sites: SiteView[] = [];
  private pads = new Map<string, PadView>();
  private feet: { x: number; y: number } | null = null;
  private padReach = 1;
  private walls = new Map<number, { img: Phaser.GameObjects.Image | null; shake: number; born: number; seen: number; look: number }>();
  private gates: Phaser.GameObjects.Image[] = [];
  /** As duas folhas da porta de cada base, e quanto estão abertas. */
  private doors: { leaves: Phaser.GameObjects.Image[]; open: number }[] = [];
  private roads = new Set<number>();
  /** Casas que estão vindo abaixo. */
  private falls!: Falls;
  private readonly crowd = new Crowd();
  /** O bando que derrubou a casa pula de alegria daqui a `wait` segundos. */
  private cheers: { empire: number; x: number; y: number; wait: number }[] = [];
  private rams = new Map<string, { img: Phaser.GameObjects.Image; push: number; seen: number }>();
  /** Contorno claro do herói da pessoa. */
  private halo: Phaser.GameObjects.Image | null = null;
  private choices = new Map<number, ChoiceView>();
  /** Terrenos abertos perto do herói: a tropa não pode tapar. */
  private readonly spots: Opening[] = [];
  private openings = 0;
  private bars: { back: Phaser.GameObjects.Image; fill: Phaser.GameObjects.Image }[] = [];
  private barCount = 0;
  private markers: Phaser.GameObjects.Image[] = [];
  /** Ondas de poder no chão. */
  private pulses: { x: number; y: number; r: number; age: number; color: number }[] = [];
  private readonly wake = new Wake();
  /** Imagem de cada tubarão que está na tela, e quando ele abre o próximo anel. */
  private readonly sharks: { img: Phaser.GameObjects.Image | null; ring: number }[] = [];
  /** Quem acabou de ser comido não tomba no chão: some na boca. */
  private eaten = -1;
  private readonly lead = new Lead();
  /** A cama de cada império, enquanto a base dele está na tela. */
  private beds: (Phaser.GameObjects.Image | null)[] = [];
  private human = 0;
  private clock = 0;
  private frameNo = 0;
  private camX = 0;
  private camY = 0;
  /** Quanto a câmera está inclinada para o chefe secreto, em células. */
  private leanX = 0;
  private leanY = 0;
  private zoomKick = 0;
  /** Quanto falta do respiro da câmera, e quanto ela ainda fica onde o herói caiu. */
  private breath = 0;
  private linger = 0;
  /** Dano que a pessoa levou e ainda não virou número, e quanto falta para o próximo. */
  private ache = 0;
  private acheWait = 0;
  /** Bando grande afasta a câmera, devagar. */
  private zoomBand = 1;
  /** Dentro da própria base a câmera sobe mais um pouco, para ver a muralha em volta. */
  private zoomYard = 1;
  private shakeLeft = 0;
  private slowLeft = 0;
  private ready!: () => void;

  /** Ligações com o resto do aplicativo. */
  readonly whenReady = new Promise<void>((ok) => (this.ready = ok));
  onEvents: (events: readonly StageEvent[]) => void = () => {};
  onFrame: (dt: number) => void = () => {};
  /** Filhote do álbum que anda junto. Só desenho: as regras não sabem dele. */
  set pal(id: PalId | null) {
    this.wonders.pal = id;
  }
  /** Alvo da seta de ajuda, em células. */
  guide: { x: number; y: number; flee?: boolean } | null = null;
  /** Primeiras partidas: além da seta, um rastro no chão que contorna os obstáculos até ela. */
  teach = false;
  private trail!: Trail;
  private spells!: Spells;
  /** O que segura cada unidade presa, enquanto ela não se solta. */
  private readonly holds = new Map<number, HoldId>();
  /** Poeira, neve e fagulhas. */
  effectsOn = true;
  private shadows: 0 | 1 | 2 = 2;
  private groundDetail: 0 | 1 | 2 = 2;
  /** Tremor da câmera nos golpes fortes. Desligado de fábrica: incomoda quem joga. */
  shakeOn = false;
  /** Balanço curto da construção que apanha. A câmera não se mexe. */
  joltOn = true;
  running = true;
  /** Baixa a nitidez sozinho em aparelho lento. */
  adapt = true;
  /** Só para teste e desenvolvimento: acelera a partida inteira. */
  speed = 1;

  constructor(private readonly looks: readonly EmpireLook[]) {
    super('partida');
  }

  create(): void {
    this.atlas = new Atlas(this.looks, {
      page: (i, canvas) => canvasTexture(this, pageKey(i), canvas),
      frame: (name, f) => this.textures.get(pageKey(f.page)).add(name, 0, f.x, f.y, f.w, f.h),
      drop: (name, f) => this.textures.get(pageKey(f.page)).remove(name),
      shut: (i) => this.textures.remove(pageKey(i)),
      patch: (i, part, x, y) => patchTexture(this, pageKey(i), part, x, y),
    });
    this.pool = new Pool(this, this.atlas);
    this.trail = new Trail(this.pool, this.still);
    this.fx = new Effects(this.pool);
    this.blows = new Blows(this.pool, this.atlas, this.fx, this.still);
    this.falls = new Falls(this.pool, this.atlas, this.fx, this.still);
    this.scenery = new Scenery(this.pool);
    this.lines = this.add.graphics().setDepth(-5);
    this.sky = this.add.graphics().setDepth(TOP + 4);
    this.front = this.add.graphics().setDepth(TOP - 7);
    this.spells = new Spells(this.pool, this.fx, this.lines, this.sky, this.still);
    this.storm = new Storm(this.pool, this.fx, this.lines, this.sky, this.add.graphics().setDepth(TOP - 4), (x, y, pad) => this.onScreen(x, y, pad), this.wake);
    this.wonders = new Wonders(this, this.pool, this.fx, this.lines, this.wake, { onScreen: (x, y, pad) => this.onScreen(x, y, pad), depthAt, view: (id) => this.units.get(id), pulse: (x, y, r, color) => this.pulses.push({ x, y, r, age: 0, color }) });
    this.cameras.main.setBackgroundColor('#1C8AB2');
    this.ready();
  }

  /** Só capricho: nada que avise de perigo muda com a qualidade. */
  setQuality(q: Quality): void {
    this.shadows = q.shadows;
    this.groundDetail = q.ground;
    this.fx.amount = q.bits;
    if (this.ground) this.ground.detail = q.ground;
  }

  /** Troca de partida. `human` é o império da pessoa, ou -1 na vitrine da tela inicial. */
  open(session: Session, human: number): void {
    this.close();
    if (this.atlas.size > PAGES_KEPT) this.pool.renew();
    this.session = session;
    this.human = human;
    const m = session.match;
    this.atlas.dress(m.empires, Math.max(0, human));
    this.ground = new Ground(this, m, this.looks, ++this.groundId);
    this.ground.detail = this.groundDetail;
    this.scenery.open(m.map.w, m.map.h, m.tide);
    this.plantDecor(m);
    this.nicks = session.names.map((name, i) => {
      this.atlas.put(`apelido${i}`, nickPlate(name, this.looks[i], ART));
      return this.pool.take(`apelido${i}`).setScale(SCALE * 1.18).setDepth(TOP - 3).setVisible(false);
    });
    for (const n of m.nodes) {
      this.nodes.push(this.scenery.add(nodeFrame(m, n, n.left > 0), n.x, n.y + 0.25, SCALE, depthAt(n.y + 0.25)));
      this.nodeShake.push(0);
    }
    for (let i = 0; i < m.sites.length; i++) {
      this.sites.push({ building: null, crack: null, alpha: 1, frame: '', look: -1, pop: 9, late: 0, shake: 9 });
    }
    // Partida retomada já vem com estrada e ponte.
    for (let c = 0; c < m.road.length; c++) if (m.road[c]) this.layRoad(c);
    m.bridges.forEach((done, i) => done && this.layBridge(m, i));
    this.zoomBand = 1;
    this.zoomYard = 1;
    this.finale = 0;
    const start = heroOf(m, Math.max(0, human));
    this.leanX = this.leanY = 0;
    this.camX = start.x;
    this.camY = start.y;
  }

  private close(): void {
    this.ground?.destroy();
    this.ground = null;
    for (const n of this.nicks) this.pool.give(n);
    this.nicks = [];
    // As casas da partida que acabou devolvem o lugar delas nas folhas.
    for (let i = 0; i < this.looks.length; i++) for (let level = 2; level <= 5; level++) this.atlas.release(`house${i}-${level}`);
    this.fx.clear();
    this.blows.clear();
    this.falls.clear();
    this.spells.clear();
    this.holds.clear();
    this.breath = 0;
    this.ache = 0;
    this.wake.clear();
    for (const v of this.sharks) {
      if (v.img) this.pool.give(v.img);
      v.img = null;
    }
    this.eaten = -1;
    for (const b of this.beds) if (b) this.pool.give(b);
    this.beds = [];
    this.storm?.clear();
    this.wonders?.clear();
    for (const v of this.units.values()) this.dropUnit(v);
    this.units.clear();
    for (const w of this.walls.values()) if (w.img) this.pool.give(w.img);
    this.walls.clear();
    for (const p of this.pads.values()) this.dropPad(p);
    this.pads.clear();
    for (const g of [...this.gates, ...this.doors.flatMap((d) => d.leaves)]) this.pool.give(g);
    this.doors = [];
    this.gates = [];
    this.scenery.clear();
    this.faded = [];
    for (const img of this.markers) this.pool.give(img);
    this.trail?.clear();
    this.roads.clear();
    for (const r of this.rams.values()) this.pool.give(r.img);
    this.rams.clear();
    for (const v of this.orbs.values()) this.dropOrb(v);
    this.orbs.clear();
    if (this.halo) this.pool.give(this.halo);
    this.halo = null;
    this.nodes = [];
    this.nodeShake = [];
    this.markers = [];
    for (const s of this.sites) for (const img of [s.building, s.crack]) if (img) this.pool.give(img);
    this.cheers = [];
    this.sites = [];
    this.pulses = [];
    this.bolts = [];
    for (const f of this.flames) this.pool.give(f);
    this.flames = [];
    this.arms = [];
    this.stakes = [];
    this.chest = null;
    if (this.seller) for (const img of [this.seller.body, this.seller.shadow, this.seller.sign]) this.pool.give(img);
    this.seller = null;
    for (const id of [...this.choices.keys()]) this.dropChoice(id);
    for (const b of this.bars) {
      b.back.setVisible(false);
      b.fill.setVisible(false);
    }
  }

  private layRoad(cell: number): void {
    if (this.roads.has(cell)) return;
    const { w } = this.session!.match.map;
    const patch = (x: number, y: number, scale: number) => {
      this.scenery.add('roadEdge', x, y, SCALE * scale, -960);
      this.scenery.add('road', x, y, SCALE * scale, -955);
    };
    const x = (cell % w) + 0.5;
    const y = Math.floor(cell / w) + 0.5;
    patch(x, y, 1);
    // Na diagonal os retalhos se separam: um menor no meio fecha o caminho.
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (this.roads.has(cell + dy * w + dx)) patch(x + dx / 2, y + dy / 2, 0.86);
    }
    this.roads.add(cell);
  }

  private layBridge(m: Match, i: number): void {
    const b = m.map.bridges[i];
    const across = Math.abs(b.pads[1].x - b.pads[0].x) > Math.abs(b.pads[1].y - b.pads[0].y);
    for (const c of b.cells) {
      this.scenery.add(across ? 'deck' : 'deckDown', (c % m.map.w) + 0.5, Math.floor(c / m.map.w) + 0.5, SCALE, -940);
    }
  }

  private plantDecor(m: Match): void {
    const { w, h, terrain, biome } = m.map;
    const wet = waterKinds(m.map);
    const { sea, inland } = coast(m.map);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? WATER : terrain[y * w + x]);
    const put = (frame: string, x: number, y: number, scale = 1, depth = depthAt(y)) => {
      this.scenery.add(frame, x, y, SCALE * scale, depth, depth < -800 || frame.startsWith('shore'));
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = (Math.imul(x + 3, 73856093) ^ Math.imul(y + 7, 19349663)) >>> 0;
        const t = terrain[y * w + x];
        const b = biome[y * w + x];
        if (t === MOUNTAIN) {
          put(`mesa${b}-${r % 3}`, x + 0.5 + ((r >>> 4) % 10) / 60 - 0.08, y + 0.72, 0.84 + ((r >>> 8) % 10) / 45);
        } else if (t === LAND && b !== LAVA && inland[y * w + x] <= 1.1 && r % 6 === 0) {
          put(`sand-${(r >>> 5) % 2}`, x + 0.5, y + 0.5, 0.85 + ((r >>> 7) % 5) / 16, -900 + y / 100);
        } else if (t === WATER && wet[y * w + x] === SEA && sea[y * w + x] > 1.3 && sea[y * w + x] < 4 && r % 11 === 0) {
          put(`coral-${(r >>> 5) % 2}`, x + 0.5, y + 0.5, 1 + ((r >>> 7) % 5) / 8, -950);
        } else if (t === LAND && m.siteNear[y * w + x] < 0 && r % 9 === 0) {
          put(`deco${b}-${(r >>> 5) % 2}`, x + 0.5, y + 0.5, 0.9 + ((r >>> 7) % 5) / 14, -900 + y / 100);
        } else if (t === WATER && r % 5 === 0 && (at(x - 1, y) === LAND || at(x + 1, y) === LAND || at(x, y - 1) === LAND)) {
          if (wet[y * w + x] !== MAGMA) put(`shore${wet[y * w + x] === ICE ? SNOW : b === SNOW || b === LAVA ? FIELD : b}`, x + (at(x - 1, y) === LAND ? 0.2 : at(x + 1, y) === LAND ? 0.8 : 0.5), y + (at(x, y - 1) === LAND ? 0.72 : 0.35), 0.9);
        }
      }
    }
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.clock += dt;
    this.frameNo++;
    const s = this.session;
    if (!s || !this.ground) return;
    this.onFrame(dt);
    this.weather(s.match, dt);

    // Domar passa em câmera lenta por um instante.
    this.slowLeft = Math.max(0, this.slowLeft - dt);
    // Entre pessoas o tempo é o mesmo para todos.
    const pace = s.plan.seats ? 1 : (this.slowLeft > 0 ? 0.3 : 1) * this.speed;
    const alpha = this.running ? s.advance(Math.min(deltaMs / 1000, DRAWING.catchUpSec) * pace, (ev) => this.react(ev)) : 1;

    const m = s.match;
    this.lines.clear();
    this.sky.clear();
    this.front.clear();
    this.barCount = 0;
    this.scenery.update(this.cameras.main.worldView, this.finale > 0.45);
    this.drawFires(m);
    this.wake.draw(this.lines, dt);
    if (this.human >= 0) this.lead.update(m, heroOf(m, this.human), s.input, alpha, this.running ? dt * pace : 0, this.running && !s.rushing);
    this.drawUnits(m, alpha, dt);
    this.drawSharks(m, alpha, dt);
    this.drawMerchant(m, alpha, dt);
    this.drawOrbs(m);
    this.drawHoard(m);
    this.wonders.draw(m, alpha, dt, this.clock, this.human);
    this.drawNodes(m, dt);
    this.drawSites(m, dt);
    this.drawBeds(m);
    this.drawWalls(m, dt);
    this.falls.update(dt);
    this.drawCheers(m, dt);
    this.drawRams(m, dt);
    this.drawAims(m, alpha);
    this.spells.update(dt, (id) => this.units.get(id) ?? null);
    this.drawBoss(m, alpha);
    this.drawPads(m);
    this.drawChoices(m);
    this.drawMarkers(m);
    this.trail.update(m, this.teach && this.running && this.human >= 0 ? heroOf(m, this.human) : null, this.guide, this.clock, dt);
    this.storm.draw(m, alpha, dt, this.clock, this.cameras.main.worldView, this.effectsOn);
    this.drawPulses(dt);
    this.drawBolts(dt);
    for (let i = this.barCount; i < this.bars.length; i++) {
      this.bars[i].back.setVisible(false);
      this.bars[i].fill.setVisible(false);
    }
    this.acheOut(m, dt);
    this.blows.update(dt);
    this.fx.update(dt);
    this.moveCamera(m, alpha, dt);
    this.wonders.dusk(m, this.cameras.main.worldView, MODES[s.plan.mode ?? 'normal'].night === true && this.finale < 0.5, this.human, this.clock);
    this.wonders.sweep();
    this.ground.flood = this.finale;
    this.ground.update(dt, alpha);
  }

  /** Neve caindo e fagulhas subindo, só onde a câmera está vendo a região. */
  private weather(m: Match, dt: number): void {
    if (!this.effectsOn || !this.running || this.groundDetail === 0) return;
    const v = this.cameras.main.worldView;
    for (let k = 0; k < 2; k++) {
      if (Math.random() > dt * 26) continue;
      const x = (v.x + Math.random() * v.width) / CELL;
      const y = (v.y + Math.random() * v.height) / CELL;
      if (x < 0 || y < 0 || x >= m.map.w || y >= m.map.h) continue;
      const b = m.map.biome[Math.floor(y) * m.map.w + Math.floor(x)];
      if (b === SNOW) this.fx.burst('flake', x, y, 1, { speed: 0.4, height: 2.6, up: -1.1, life: 2.2, from: 1.2, to: 0.6 });
      else if (b === LAVA) this.fx.burst('ember', x, y, 1, { speed: 0.35, up: 1.1, gravity: -0.2, life: 1.6, from: 0.9, to: 0.1 });
    }
    // O vulcão velho da ilha pré-histórica solta fumaça.
    const old = m.map.isles.find((k) => k.biome === ANCIENT);
    if (old && this.onScreen(old.x, old.y) && Math.random() < dt * 5) this.fx.burst('puff', old.x + (Math.random() - 0.5) * 0.5, old.y - 0.9, 1, { speed: 0.25, height: 0.4, up: 1.1, gravity: -0.3, life: 2.4, from: 0.5, to: 1.5 });
  }

  /** Área marcada de todo poder perigoso: a cor diz de quem é, a forma diz qual é, e o miolo enche até valer. */
  private drawAims(m: Match, alpha: number): void {
    const g = this.lines;
    for (const e of m.empires) {
      const a = e.cast;
      if (!a) continue;
      const k = clamp(1 - (a.at - m.tick - alpha) / ticks(m.cfg.aim.sec), 0, 1);
      const color = e.id === this.human ? colorOf(a.power) : 0xff3b3b;
      const spots = a.marks.length ? a.marks : [{ x: a.x, y: a.y }];
      const by = this.units.get(e.heroId);
      if (by && this.onScreen(a.x, a.y, 6)) this.spells.aim(a.power, k, spots, by);
      for (const p of spots) {
        if (!this.onScreen(p.x, p.y, a.radius)) continue;
        const x = p.x * CELL;
        const y = p.y * CELL;
        const r = a.radius * CELL;
        g.fillStyle(color, 0.2).fillCircle(x, y, r);
        g.fillStyle(color, 0.3).fillCircle(x, y, r * k);
        g.lineStyle(CELL * 0.17, 0x2a1636, 0.85).strokeCircle(x, y, r);
        g.lineStyle(CELL * 0.09, color, 1).strokeCircle(x, y, r);
        const spoke = (i: number, n: number, from: number, to: number) => {
          const t = (i / n) * Math.PI * 2 - Math.PI / 2;
          g.lineBetween(x + Math.cos(t) * r * from, y + Math.sin(t) * r * from, x + Math.cos(t) * r * to, y + Math.sin(t) * r * to);
        };
        g.lineStyle(CELL * 0.1, color, 0.95);
        const what = powerOf(a.power);
        if (a.marks.length) for (let i = 0; i < 4; i++) spoke(i, 4, 0.35, 1.3);
        else if (what.durationSec > 0 && !what.wreck) for (let i = 0; i < 6; i++) spoke(i, 6, 0.1, 0.92);
        else if (what.wreck) {
          g.fillStyle(color, 1);
          for (let i = 0; i < 12; i++) {
            const t = (i / 12) * Math.PI * 2;
            const at = (q: number, d: number): [number, number] => [x + Math.cos(t + q) * d, y + Math.sin(t + q) * d];
            g.fillTriangle(...at(0, r * 0.82), ...at(0.13, r * 0.99), ...at(-0.13, r * 0.99));
          }
        } else for (let i = 0; i < 8; i++) spoke(i, 8, 0.78, 1);
      }
    }
  }

  /** Chefe secreto: a rachadura crescendo antes de ele sair do chão, e onde o pé vai cair. */
  private drawBoss(m: Match, alpha: number): void {
    const b = m.boss;
    this.drawArms(m, alpha);
    this.drawStakes();
    if (!b) return;
    const g = this.lines;
    if (b.unit < 0) {
      if (!this.onScreen(b.x, b.y, 4)) return;
      const k = clamp((m.tick + alpha - b.warnAt) / (b.from - b.warnAt), 0, 1);
      const x = b.x * CELL;
      const y = b.y * CELL;
      if (b.kind === 'kraken') {
        // Redemoinho escuro que abre, com espuma girando para dentro.
        g.fillStyle(0x0b3f66, 0.55).fillEllipse(x, y, CELL * 8 * k, CELL * 4.6 * k);
        g.fillStyle(0x06263f, 0.6).fillEllipse(x, y, CELL * 4.4 * k, CELL * 2.4 * k);
        for (let i = 0; i < 7; i++) {
          const go = (this.clock * 0.3 + i / 7) % 1;
          const r = (4 - go * 3.2) * k * CELL;
          const from = this.clock * 1.6 + i * 0.9 + go * 2;
          g.lineStyle(CELL * 0.13, 0xe9fbff, 0.85 * Math.sin(go * Math.PI)).beginPath();
          for (let q = 0; q <= 7; q++) {
            const t = from + q * 0.17;
            if (q) g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.56);
            else g.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.56);
          }
          g.strokePath();
        }
        if (this.frameNo % 26 === 0) this.wake.add(b.x, b.y, 5.4 * k, 2);
        return;
      }
      g.fillStyle(0x2a1636, 0.35).fillEllipse(x, y, CELL * 5.6 * k, CELL * 3.4 * k);
      for (let i = 0; i < 9; i++) {
        const t = (i / 9) * Math.PI * 2 + 0.3;
        const long = (1.5 + (i % 3) * 0.7) * k;
        const at = (d: number, off: number): [number, number] => [x + Math.cos(t + off) * d * CELL, y + Math.sin(t + off) * d * CELL * 0.62];
        g.lineStyle(CELL * 0.2, 0x2a1636, 0.95).beginPath().moveTo(x, y);
        g.lineTo(...at(long * 0.5, 0.18)).lineTo(...at(long, -0.05)).strokePath();
        g.lineStyle(CELL * 0.08, BOSS_LIGHT[b.kind], 1).beginPath().moveTo(x, y);
        g.lineTo(...at(long * 0.5, 0.18)).lineTo(...at(long * 0.92, -0.05)).strokePath();
      }
      if (this.frameNo % 14 === 0) this.fx.burst('chipStone', b.x + (Math.random() - 0.5) * 2, b.y, 2, { speed: 1.4, up: 2.4, gravity: 8, life: 0.7, from: 1.2, to: 0.4 });
      return;
    }
    const u = bossUnit(m);
    if (b.fury && u && u.mood !== 'weak' && this.onScreen(u.x, u.y, 3)) {
      // Fúria: brasa viva debaixo dele e faíscas subindo. Respira devagar, não pisca.
      const v = this.units.get(b.unit);
      const x = (v?.x ?? u.x) * CELL;
      const y = (v?.y ?? u.y) * CELL;
      const wide = 1 + Math.sin(this.clock * 2.2) * 0.05;
      g.fillStyle(0xff3b1f, 0.2).fillEllipse(x, y, CELL * 6.4 * wide, CELL * 3.4 * wide);
      g.fillStyle(0xff8a2b, 0.28).fillEllipse(x, y, CELL * 4.6 * wide, CELL * 2.4 * wide);
      if (this.frameNo % 7 === 0) this.fx.burst('ember', u.x + (Math.random() - 0.5) * 3.4, u.y - 0.3 - Math.random(), 1, { speed: 0.4, up: 2.2, life: 1, from: 1.5, to: 0.2, level: true });
    }
    if (!b.mark) return;
    const { from } = b.mark;
    b.mark.spots.forEach((p) => {
      const { r } = p;
      const k = clamp((m.tick + alpha - from) / (p.at - from), 0, 1);
      if (!this.onScreen(p.x, p.y, r)) return;
      const x = p.x * CELL;
      const y = p.y * CELL;
      g.fillStyle(0xff3b3b, 0.2).fillCircle(x, y, r * CELL);
      g.fillStyle(0xff3b3b, 0.32).fillCircle(x, y, r * CELL * k);
      g.lineStyle(CELL * 0.17, 0x2a1636, 0.85).strokeCircle(x, y, r * CELL);
      g.lineStyle(CELL * 0.09, 0xff5a4e, 1).strokeCircle(x, y, r * CELL);
    });
  }

  /** Lâminas de pedra, espinhos de gelo e labaredas: brotam onde o especial caiu, ficam um instante e voltam para o chão. */
  private drawStakes(): void {
    for (let i = this.stakes.length - 1; i >= 0; i--) {
      const a = this.stakes[i];
      const k = (this.clock - a.at) / 0.75;
      if (k >= 1) {
        this.pool.give(a.img);
        this.stakes.splice(i, 1);
        continue;
      }
      const up = k < 0.2 ? popScale(k / 0.2) : k > 0.62 ? 1 - (k - 0.62) / 0.38 : 1;
      a.img.setScale(SCALE * a.big * (0.7 + 0.3 * up), SCALE * a.big * Math.max(0.01, up)).setAlpha(k > 0.85 ? (1 - k) / 0.15 : 1);
    }
  }

  /** Os tentáculos sobem com a marca, caem no golpe e somem. */
  private drawArms(m: Match, alpha: number): void {
    const mark = m.boss?.kind === 'kraken' ? m.boss.mark : null;
    if (mark) {
      for (let i = 0; i < mark.spots.length; i++) {
        const p = mark.spots[i];
        // No golpe comum a primeira mancha é do corpo dele.
        if (!mark.special && p.r === m.cfg.boss.stomp.radius) continue;
        const k = clamp((m.tick + alpha - mark.from) / (p.at - mark.from), 0, 1);
        if (!this.onScreen(p.x, p.y, 4)) continue;
        let a = this.arms.find((o) => o.hit < 0 && o.x === p.x && o.y === p.y);
        if (!a) this.arms.push((a = { img: this.pool.take('tentaculo'), x: p.x, y: p.y, hit: -1 }));
        const up = popScale(Math.min(1, k * 1.7));
        // No fim do aviso ele arma o golpe para trás.
        a.img.setPosition(p.x * CELL, (p.y + 0.2) * CELL).setDepth(depthAt(p.y + 0.2)).setAlpha(1).setFlipX(i % 2 === 0).setScale(SCALE * 1.25, SCALE * 1.25 * up).setAngle((i % 2 ? -1 : 1) * 16 * k * k);
      }
    }
    for (let i = this.arms.length - 1; i >= 0; i--) {
      const a = this.arms[i];
      if (a.hit < 0) {
        if (mark && mark.spots.some((p) => p.x === a.x && p.y === a.y)) continue;
        a.hit = this.clock;
      }
      const k = (this.clock - a.hit) / 0.5;
      if (k >= 1) {
        this.pool.give(a.img);
        this.arms.splice(i, 1);
        continue;
      }
      const fall = Math.min(1, k * 4);
      a.img.setAngle((a.img.flipX ? -1 : 1) * 62 * fall).setScale(SCALE * 1.25, SCALE * 1.25 * (1 - Math.max(0, k - 0.5) * 1.7)).setAlpha(k < 0.6 ? 1 : (1 - k) / 0.4);
    }
  }

  private drawRams(m: Match, dt: number): void {
    for (const r of m.rams) {
      const key = `${r.foe}:${r.x}:${r.y}`;
      let v = this.rams.get(key);
      if (!v) {
        v = { img: this.pool.take(r.dy ? 'ramDown' : 'ram'), push: 0, seen: 0 };
        this.rams.set(key, v);
      }
      v.seen = this.frameNo;
      v.push = Math.max(0, v.push - dt * 3);
      const go = Math.sin(v.push * Math.PI) * 0.7;
      v.img
        .setPosition((r.x + r.dx * (0.5 + go)) * CELL, (r.y + r.dy * (0.4 + go)) * CELL)
        .setFlipX(r.dx < 0)
        .setDepth(depthAt(r.y + 0.1));
      const f = this.atlas.need('ram');
      if (!r.dy) v.img.setOrigin(r.dx < 0 ? 1 - f.ox : f.ox, f.oy);
      this.bar(r.x, r.y + 0.75, 1, r.hits / m.cfg.works.ram.hits, 0xffc21a, true);
    }
    for (const [key, v] of this.rams) {
      if (v.seen === this.frameNo) continue;
      this.fx.dust(v.img.x / CELL, v.img.y / CELL - 0.3, true);
      this.pool.give(v.img);
      this.rams.delete(key);
    }
  }

  // ------------------------------------------------------------ relíquias e mercador

  /** Fogo no chão. O de rival tem pontas para fora na borda, além da cor. */
  private drawFires(m: Match): void {
    if (m.fires.length === 0 && this.flames.length === 0) return;
    const list = m.fires.filter((f) => this.onScreen(f.x, f.y, 1));
    while (this.flames.length > list.length) this.pool.give(this.flames.pop()!);
    while (this.flames.length < list.length) this.flames.push(this.pool.take('fire'));
    const g = this.lines;
    const r = RELICS.rastro.radius * CELL;
    list.forEach((f, i) => {
      const left = (f.until - m.tick) / ticks(RELICS.rastro.sec);
      const k = Math.min(1, left * 5) * Math.min(1, (1 - left) * 12 + 0.3);
      const foe = !allied(m, f.empire, this.human);
      const x = f.x * CELL;
      const y = f.y * CELL;
      g.fillStyle(0x2a1636, 0.3 * k).fillCircle(x, y, r);
      g.lineStyle(CELL * 0.06, foe ? 0xff3b3b : 0xffc21a, 0.9 * k).strokeCircle(x, y, r);
      if (foe) {
        g.fillStyle(0xff3b3b, 0.9 * k);
        for (let q = 0; q < 6; q++) {
          const a = (q / 6) * Math.PI * 2;
          const at = (turn: number, d: number): [number, number] => [x + Math.cos(a + turn) * d, y + Math.sin(a + turn) * d];
          g.fillTriangle(...at(0, r * 1.28), ...at(0.17, r), ...at(-0.17, r));
        }
      }
      const sway = Math.sin(this.clock * 5 + f.x * 3 + f.y);
      this.pool.dress(this.flames[i], comboOn(m.empires[f.empire], 'cometa') ? 'fireCool' : 'fire');
      this.flames[i]
        .setPosition(x, (f.y + 0.24) * CELL)
        .setScale(SCALE * 0.92 * k * (1 - sway * 0.04), SCALE * 0.92 * k * (1 + sway * 0.07))
        .setDepth(depthAt(f.y + 0.1));
    });
  }

  /** O raio nasce com o seu desenho e só perde força: nada pisca. */
  private drawBolts(dt: number): void {
    keep(this.bolts, (b) => (b.age += dt) < BOLT_SEC);
    for (const b of this.bolts) {
      const k = 1 - b.age / BOLT_SEC;
      for (const [w, color] of [[0.3, 0x2a1636], [0.18, b.storm ? 0xb78bff : 0xffd84f], [0.07, 0xffffff]] as const) {
        this.sky.lineStyle(CELL * w * (0.45 + 0.55 * k), color, Math.min(1, k * 2.2));
        this.sky.beginPath();
        this.sky.moveTo(b.pts[0], b.pts[1]);
        for (let i = 2; i < b.pts.length; i += 2) this.sky.lineTo(b.pts[i], b.pts[i + 1]);
        this.sky.strokePath();
      }
    }
  }
  private zap(x0: number, y0: number, x1: number, y1: number, storm: boolean): void {
    const pts: number[] = [];
    const n = 5;
    const d = Math.max(0.01, Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const off = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * (0.16 + Math.random() * 0.2);
      pts.push((x0 + ((x1 - x0) * i) / n - ((y1 - y0) / d) * off) * CELL, (y0 - 0.6 + ((y1 - y0) * i) / n + ((x1 - x0) / d) * off) * CELL);
    }
    this.bolts.push({ pts, age: 0, storm });
  }

  /** Cristais e pontos de arma. Só existe desenho para o que está na tela. */
  private drawOrbs(m: Match): void {
    for (const o of m.orbs) {
      if (!this.onScreen(o.x, o.y, 2)) continue;
      const arm = o.kind === 'weapon';
      const box = o.kind === 'gift';
      const rare = o.kind === 'rare';
      let v = this.orbs.get(o.id);
      if (!v) {
        v = { base: this.pool.take(arm ? 'pedestal' : box || rare ? 'shadow' : 'orbRing'), item: this.pool.take(arm ? `arm-${weaponIdOf(m.empires[Math.max(0, this.human)].hero)}` : box ? 'gift' : rare ? `rare-${o.item!}` : 'orb'), sign: arm && !STORE ? this.pool.take('i-ad') : null, seen: 0 };
        this.orbs.set(o.id, v);
      }
      v.seen = this.frameNo;
      const age = (m.tick - o.at) / TICK_RATE;
      const grow = Math.min(1, 0.2 + age * 2.4);
      // Sobe e desce bem devagar, cada um no seu tempo.
      const lift = (1 + Math.sin(this.clock * 1.5 + o.id)) * 0.07;
      const x = o.x * CELL;
      v.base.setVisible(true).setPosition(x, (o.y + (arm ? 0.05 : 0.12)) * CELL).setScale(SCALE * grow * (arm ? 1.1 : box ? 1.5 : rare ? 1.7 : 1 - lift * 0.5)).setDepth(arm ? depthAt(o.y - 0.4) : -4);
      v.item
        .setVisible(true)
        .setPosition(x, (o.y - (arm ? 0.62 : box ? -0.1 : 0.1) - lift) * CELL)
        .setScale(SCALE * grow * (arm ? 1.15 : rare ? 1.3 : 1))
        .setDepth(depthAt(o.y + 0.12));
      v.sign?.setVisible(true).setPosition(x + 0.95 * CELL, (o.y - 0.35) * CELL).setScale(SCALE * 0.62 * grow).setDepth(depthAt(o.y + 0.2));
      if (this.effectsOn && (this.frameNo + o.id * 17) % 70 === 0) this.fx.burst('spark', o.x + (Math.random() - 0.5) * 0.8, o.y - 0.9, 1, { speed: 0.3, up: 0.7, life: 0.9, from: 0.7, to: 0.1 });
    }
    for (const [id, v] of this.orbs) {
      if (v.seen === this.frameNo) continue;
      this.dropOrb(v);
      this.orbs.delete(id);
    }
  }
  /** Tesouro guardado: baú grande, com a área da guarda marcada no chão enquanto ela está de pé. */
  private drawHoard(m: Match): void {
    const k = m.hoard;
    if (!k || !this.onScreen(k.x, k.y, m.cfg.hoard.watch + 1)) {
      this.chest?.setVisible(false);
      return;
    }
    const x = k.x * CELL;
    const y = k.y * CELL;
    const r = m.cfg.hoard.watch * CELL;
    const g = this.lines;
    if (!k.free) {
      // Traços que rodam bem devagar: daqui para dentro a guarda ataca.
      g.fillStyle(0xffc21a, 0.09).fillCircle(x, y, r);
      for (const [wide, color] of [[0.15, 0x2a1636], [0.07, 0xffc21a]] as const) {
        g.lineStyle(CELL * wide, color, 0.8);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + this.clock * 0.05;
          g.beginPath().arc(x, y, r, a, a + 0.24).strokePath();
        }
      }
    } else if (this.effectsOn && this.frameNo % 16 === 0) this.fx.burst('spark', k.x + (Math.random() - 0.5) * 1.4, k.y - 1.2, 1, { speed: 0.4, up: 1.1, life: 1, from: 1, to: 0.1, tint: 0xffe27a });
    g.fillStyle(0x2a1636, 0.24).fillEllipse(x, y + 0.1 * CELL, 2.9 * CELL, 1.1 * CELL);
    const name = k.free ? 'bau-livre' : 'bau';
    this.chest = this.chest ? this.pool.dress(this.chest, name) : this.pool.take(name);
    const grow = popScale(Math.min(1, ((m.tick - k.at) / TICK_RATE) * 2.4 + 0.05));
    this.chest.setVisible(true).setPosition(x, (k.y + 0.12) * CELL).setScale(SCALE * 1.15 * grow, SCALE * 1.15 * grow * (k.free ? 1 + Math.sin(this.clock * 2.4) * 0.02 : 1)).setDepth(depthAt(k.y + 0.12));
  }
  private dropOrb(v: OrbView): void {
    this.pool.give(v.base);
    this.pool.give(v.item);
    if (v.sign) this.pool.give(v.sign);
  }

  /** Flecha, cometa, laser ou rojão chegando no lugar marcado. */
  private land(power: PowerId, x: number, y: number): void {
    const { icon, spot } = powerOf(power);
    const r = (spot ?? 0.8) * 1.15;
    if (icon === 'flechas' && power === 'flechas') this.fx.fly('arrowShot', x - 1.2, y - 5, x, y - 0.3, 0.16, 0.12, true);
    this.spells.land(power, x, y, r);
    this.pulses.push({ x, y, r, age: 0, color: colorOf(power) });
  }

  private drawMerchant(m: Match, alpha: number, dt: number): void {
    const t = m.merchant;
    if (!t) return;
    const s = (this.seller ??= { body: this.pool.take('merchant'), shadow: this.pool.take('shadow'), sign: this.pool.take('i-coin'), walk: 0 });
    const x = t.px + (t.x - t.px) * alpha;
    const y = t.py + (t.y - t.py) * alpha;
    const show = this.onScreen(x, y, 2);
    const moving = t.until === 0;
    s.walk += dt * (moving ? 8 : 1.8);
    const bob = moving ? (1 - Math.cos(s.walk * 2)) * 0.024 : 0;
    const breathe = moving ? 0 : Math.sin(s.walk) * 0.018;
    const beat = Math.floor((s.walk / (Math.PI * 2)) * 4) % 4;
    const look = !moving || beat % 2 ? 'merchant' : beat === 0 ? 'merchant-0' : 'merchant-1';
    s.body = this.pool.dress(s.body, look);
    const f = this.atlas.need(look);
    s.body
      .setVisible(show)
      .setPosition(x * CELL, (y + 0.12 - bob) * CELL)
      .setFlipX(t.face < 0)
      .setOrigin(t.face < 0 ? 1 - f.ox : f.ox, f.oy)
      .setScale(SCALE * 1.12, SCALE * 1.12 * (1 + breathe))
      .setAngle(moving ? Math.sin(s.walk) * 1.5 : 0)
      .setDepth(depthAt(y + 0.12));
    s.shadow.setVisible(show).setPosition(x * CELL, (y + 0.12) * CELL).setScale(SCALE * 1.4).setDepth(-4);
    // A moeda em cima da cabeça diz que ele está vendendo.
    s.sign.setVisible(show && !moving).setPosition(x * CELL, (y - 2.35 - (1 + Math.sin(this.clock * 2.6)) * 0.05) * CELL).setScale(SCALE * 0.95).setDepth(TOP - 3);
  }

  /** Os três terrenos em volta dele: o que se leva em cima, quanto custa embaixo. */
  private drawShop(m: Match): void {
    const e = m.empires[this.human];
    for (const p of shopPads(m, this.human)) {
      if (!this.onScreen(p.x, p.y, 2)) continue;
      const progress = e.works[`shop-${p.ware}`] ?? 0;
      const left = Math.max(0, p.cost - Math.floor(progress * p.cost + 1e-6));
      this.drawPad(`m${p.ware}`, { x: p.x, y: p.y, icon: wareIcon(p), text: String(left), progress, can: e.coin >= left, size: 0.92, good: 'coin', pay: 'coin' });
    }
  }

  private drawPulses(dt: number): void {
    keep(this.pulses, (p) => (p.age += dt) < 0.55);
    for (const p of this.pulses) {
      if (p.age < 0) continue;
      const k = p.age / 0.55;
      const r = p.r * CELL * (1 - (1 - k) * (1 - k) * (1 - k));
      this.lines.fillStyle(p.color, 0.28 * (1 - k)).fillCircle(p.x * CELL, p.y * CELL, r);
      this.lines.lineStyle(CELL * 0.2 * (1 - k) + 2, p.color, 1 - k * 0.6).strokeCircle(p.x * CELL, p.y * CELL, r);
    }
  }

  /** Terra nova: a cor de quem ganhou sai do posto em ondas. A da pessoa é maior e vem em dobro. */
  private claimWave(empire: number, x: number, y: number): void {
    const c = FEEL.gain;
    const color = parseInt(this.looks[empire].color.slice(1), 16);
    const own = empire === this.human;
    this.pulses.push({ x, y, r: own ? c.wave : c.wave * 0.6, age: 0, color });
    if (!own || this.still) return;
    this.pulses.push({ x, y, r: c.wave * 0.8, age: -c.waveGapSec, color: 0xfff4d6 }, { x, y, r: c.wave * 0.7, age: -2 * c.waveGapSec, color });
  }

  // ------------------------------------------------------------ câmera

  private moveCamera(m: Match, alpha: number, dt: number): void {
    const cam = this.cameras.main;
    this.finale = m.wave && this.human >= 0 ? Math.min(1, this.finale + dt / 1.3) : 0;
    const base = Math.min(cam.width / VIEW.across, cam.height / VIEW.down) / CELL;
    this.zoomKick = Math.max(0, this.zoomKick - dt * 0.35);
    if (this.human >= 0) {
      const e = m.empires[this.human];
      const want = 1 - 0.18 * clamp((e.soldiers + e.pets - 6) / 18, 0, 1);
      this.zoomBand += (want - this.zoomBand) * (1 - Math.exp(-0.9 * dt));
      const h = heroOf(m, this.human);
      const yard = e.alive && inYard(m.cfg.wall, m.sites[e.throneSite], Math.floor(h.x), Math.floor(h.y)) ? VIEW.yard : 1;
      this.zoomYard += (yard - this.zoomYard) * (1 - Math.exp(-1.6 * dt));
    }
    this.breath = Math.max(0, this.breath - dt);
    const sigh = this.still ? 0 : FEEL.breath.zoom * Math.sin((this.breath / FEEL.breath.sec) * Math.PI);
    const near = base * (this.human < 0 ? 0.62 : this.zoomBand * this.zoomYard) * (1 + this.zoomKick) * (1 - sigh);
    // Onda final: sobe até o mapa caber inteiro embaixo do placar.
    const up = this.finale * this.finale * (3 - 2 * this.finale);
    const top = cam.width > cam.height ? 0.28 : 0.17;
    const fit = Math.min(cam.width / (m.map.w * CELL), (cam.height * (0.98 - top)) / (m.map.h * CELL));
    cam.setZoom(near * Math.pow(fit / near, up));

    let tx: number;
    let ty: number;
    if (this.human < 0) {
      // Vitrine: segue de leve quem está na frente.
      const lead = m.empires.reduce((a, b) => (b.cells > a.cells ? b : a));
      const h = heroOf(m, lead.id);
      tx = h.x;
      ty = h.y;
    } else {
      const h = heroOf(m, this.human);
      // Caiu: a câmera fica um instante com ele e só então vai para casa, onde ele volta.
      this.linger = h.alive ? FEEL.hero.lingerSec : Math.max(0, this.linger - dt);
      const at = h.alive || this.linger > 0 || !m.empires[this.human].alive || isGhost(m, this.human) ? h : m.sites[m.empires[this.human].throneSite];
      tx = at === h ? h.px + (h.x - h.px) * alpha + this.lead.x + this.lead.vx * 0.16 : at.x;
      ty = at === h ? h.py + (h.y - h.py) * alpha + this.lead.y + this.lead.vy * 0.16 : at.y;
      // Chefe é alto e o placar ocupa o topo: perto dele a câmera sobe um pouco, para o rosto não ficar tapado.
      const boss = at === h ? bossUnit(m) : null;
      const close = boss !== null && (boss.x - h.x) * (boss.x - h.x) + (boss.y - h.y) * (boss.y - h.y) < BOSS_VIEW * BOSS_VIEW;
      const slow = 1 - Math.exp(-1.8 * dt);
      this.leanX += ((boss && close ? clamp((boss.x - h.x) * 0.4, -1.5, 1.5) : 0) - this.leanX) * slow;
      this.leanY += ((boss && close ? clamp((boss.y - 3.4 - h.y) * 0.5, -2.9, 0.8) : 0) - this.leanY) * slow;
      tx += this.leanX;
      ty += this.leanY;
    }
    const k = 1 - Math.pow(this.human < 0 ? 0.55 : 0.0009, dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    // O herói fica um pouco abaixo do meio, porque o placar ocupa o topo.
    const lift = (cam.height * 0.035) / (cam.zoom * CELL);
    // Perto da borda a câmera para: sobra só uma faixa de água, e no topo o espaço do placar.
    const halfW = cam.width / cam.zoom / 2;
    const halfH = cam.height / cam.zoom / 2;
    const side = CELL * 1.2;
    const head = this.human < 0 ? side : halfH * 0.44;
    let x = clamp(this.camX * CELL, halfW - side, m.map.w * CELL - halfW + side);
    let y = clamp((this.camY - lift) * CELL, halfH - head, m.map.h * CELL - halfH + side * 1.6);
    this.shakeLeft = Math.max(0, this.shakeLeft - dt);
    if (this.shakeOn && this.human >= 0 && this.shakeLeft > 0) {
      x += (Math.random() - 0.5) * 14 * this.shakeLeft;
      y += (Math.random() - 0.5) * 14 * this.shakeLeft;
    }
    if (up > 0) {
      x += (m.map.w * CELL * 0.5 - x) * up;
      y += (m.map.h * CELL * 0.5 - (cam.height * top * 0.5) / fit - y) * up;
    }
    cam.centerOn(x, y);
  }

  private shake(sec: number): void {
    this.shakeLeft = Math.max(this.shakeLeft, sec);
  }

  private onScreen(x: number, y: number, pad = 1): boolean {
    const v = this.cameras.main.worldView;
    return x * CELL > v.x - pad * CELL && x * CELL < v.right + pad * CELL && y * CELL > v.y - pad * CELL && y * CELL < v.bottom + pad * CELL;
  }

  /** Posição do herói na tela, em pixels de CSS, para o mouse mirar. */
  heroOnScreen(): { x: number; y: number } | null {
    if (!this.session || this.human < 0) return null;
    const h = heroOf(this.session.match, this.human);
    return this.toScreen(h.x + this.lead.x, h.y + this.lead.y - 0.6);
  }
  /** Um lugar do mapa na tela, em pixels de CSS, mesmo fora dela. */
  toScreen(x: number, y: number): { x: number; y: number } {
    const cam = this.cameras.main;
    const ratio = this.scale.displaySize.width / this.scale.width;
    return { x: (x * CELL - cam.worldView.x) * cam.zoom * ratio, y: (y * CELL - cam.worldView.y) * cam.zoom * ratio };
  }

  // ------------------------------------------------------------ unidades

  private drawUnits(m: Match, alpha: number, dt: number): void {
    // Quem caiu não deixa o nome no ar.
    for (const n of this.nicks) n.setVisible(false);
    this.crowd.settle(dt);
    this.crowd.begin();
    for (let i = 0; i < this.openings; i++) this.crowd.add(this.spots[i]!);
    const me = this.human >= 0 ? heroOf(m, this.human) : null;
    if (this.halo) this.halo.setVisible(false);
    // Os passos do herói da pessoa são pintados um por quadro no começo: todos na primeira corrida davam um tranco.
    if (this.human >= 0) {
      const next = STEPS[this.human].find((k) => !this.atlas.frames.has(k));
      if (next) this.atlas.need(next);
    }
    let alive = 0;
    for (const u of m.units) {
      let v = this.units.get(u.id);
      if (!u.alive) continue;
      const beast = u.kind === 'beast';
      // O gigante solto é enorme; domado encolhe um pouco para não cobrir o herói.
      const boss = beast && isBoss(u);
      const big = bulk(u);
      const frozen = m.tick < u.frozenUntil;
      if (!v) {
        v = this.unitView(u, boss);
      }
      // O nome da peça só muda quando a unidade troca de dono: montar o texto a cada quadro era lixo.
      if (v.owner !== u.owner) {
        v.owner = u.owner;
        v.frame = !beast ? `${u.kind}${u.owner}` : u.owner === NEUTRAL ? `wild-${u.species}` : `beast${u.owner}-${u.species}`;
        v.ouch = `ai-${v.frame}`;
      }
      if (u.kind === 'soldier') {
        const top = m.empires[u.owner].elite > 0;
        v.frame = (top ? ELITE : SOLDIER)[u.owner];
        v.ouch = (top ? ELITE_OUCH : SOLDIER_OUCH)[u.owner];
      }
      const nap = u.kind === 'hero' && asleep(m, u);
      const rows = u.kind === 'hero' && u.raft > 0;
      // O herói da pessoa responde ao comando na hora: pernas, lado e lugar vêm dele, e não da regra, que chega depois.
      const mine = u === me && u.alive;
      const vx = mine ? this.lead.vx : u.vx;
      const vy = mine ? this.lead.vy : u.vy;
      const face = mine && Math.abs(vx) > 0.3 ? Math.sign(vx) : u.face;
      const speed = Math.sqrt(vx * vx + vy * vy);
      const moving = speed > 0.35;
      // A pé e andando: as pernas se revezam. Montado, na jangada ou dormindo, não.
      const strides = moving && v.air === 0 && u.kind !== 'beast' && u.raft === 0 && u.mount < 0 && !nap;
      if (strides) v.stride += dt * (3.4 + speed * 1.9);
      const up = flying(m, u.rider >= 0 ? u.rider : u.id);
      v.air += ((up ? 1 : 0) - v.air) * (1 - Math.exp(-(up ? 5 : 8) * dt));
      if (!up && v.air < 0.01) v.air = 0;
      const frame = v.air > 0.12 && beast && u.owner !== NEUTRAL ? AT_SEA[u.owner][u.species][Math.floor(this.clock * 8) % SWIM] : nap ? NAP[u.owner] : rows ? this.pullOf(m, u, moving) : strides ? this.strideOf(u, v) : u.raft > 0 ? this.seaOf(m, u, v, moving) : boss && u.owner === NEUTRAL ? this.bossFrame(m, u, v, moving) : v.frame;
      const rise = strides && frame !== v.frame && u.kind === 'hero' ? RISE : 0;
      alive++;
      v.seen = this.frameNo;
      v.born += dt;
      v.flash = Math.max(0, v.flash - dt);
      v.calm -= dt;
      v.lunge = Math.max(0, v.lunge - dt * 5);
      v.hop = Math.max(0, v.hop - dt);
      v.whirl = Math.max(0, v.whirl - dt);
      v.rush = Math.max(0, v.rush - dt);
      v.pain -= dt;
      v.kick = Math.max(0, v.kick - dt / FEEL.blow.sec);

      // Animal montado sai exatamente debaixo do herói.
      const at = u.rider >= 0 ? (m.byId.get(u.rider) ?? u) : u;
      let x = at.px + (at.x - at.px) * alpha;
      let y = at.py + (at.y - at.py) * alpha;
      if (at === me) {
        x += this.lead.x;
        y += this.lead.y;
      }
      const gap = (x - v.baseX) * (x - v.baseX) + (y - v.baseY) * (y - v.baseY);
      if (u.kind !== 'hero' && u.rider < 0 && gap < 4) {
        // Cada um tem a sua pressa: o bando segue como gente, não como um bloco.
        const k = 1 - Math.exp(-(12 + (u.id % 5) * 1.8) * dt);
        x = v.baseX + (x - v.baseX) * k;
        y = v.baseY + (y - v.baseY) * k;
      }
      v.baseX = x;
      v.baseY = y;
      if (u.rider < 0 && !v.fixed) {
        x += v.offX;
        y += v.offY;
      }
      v.x = x;
      v.y = y;
      // Longe da câmera a regra continua valendo, mas não há boneco para mexer.
      if (!this.onScreen(x, y, 3.2)) {
        if (v.body) this.dropUnit(v);
        v.born = 9;
        v.offX = v.offY = 0;
        continue;
      }
      if (u.rider < 0) this.crowd.add(v);
      const body = (v.body = v.body ? this.pool.dress(v.body, frame) : this.pool.take(frame));
      v.walk += dt * (moving ? 6 + speed * 0.4 : 1.8);
      // Passo leve: sobe pouco e devagar, senão a tela cheia de gente parece tremer.
      const bob = u.raft > 0 ? Math.sin(this.clock * 1.9 + u.id) * 0.022 : moving ? (1 - Math.cos((strides ? v.stride : v.walk) * 2)) * 0.024 : 0;
      const sea = u.raft > 0 && u.kind === 'beast' && u.owner !== NEUTRAL ? AFLOAT[u.species] : null;
      // Quem voa plana por cima da água, subindo e descendo com a batida das asas.
      const hop = v.air > 0 ? v.air * (FLY_UP + Math.sin(this.clock * 2.4) * 0.07) : sea?.way === 'fly' ? 0.72 + Math.sin(this.clock * 2.4 + u.id) * 0.07 : v.hop > 0 ? Math.abs(Math.sin(v.hop * 9)) * 0.7 : 0;
      const breathe = moving ? 0 : Math.sin(v.walk) * 0.018;
      const pop = v.born < 0.32 ? popScale(v.born / 0.32) : 1;
      const weak = u.owner === NEUTRAL && u.mood === 'weak';
      const push = Math.sin(v.lunge * Math.PI) * 0.16;
      // O chefe cresce e se inclina para trás enquanto arma o golpe, e desce com o peso todo quando ele cai.
      let coil = 0;
      let drop = 0;
      if (boss && u.owner === NEUTRAL && frame !== BURROW) {
        const mark = m.boss?.unit === u.id ? m.boss.mark : null;
        if (mark && m.tick < mark.at) coil = 1 - (1 - clamp((m.tick + alpha - mark.from) / (mark.at - mark.from), 0, 1)) ** 2;
        const k = (this.clock - v.slam) / 0.45;
        if (k < 1) drop = Math.sin(Math.PI * Math.sqrt(k)) * (1 - k * 0.4);
        // O Verme brota da areia.
        if (u.species === 'verme' && k < 0.5) drop = -0.2 * Math.sin(Math.PI * k * 2);
      }
      const size = SCALE * pop * (u.kind === 'hero' ? 0.92 : big * (1 + u.evolved * 0.09));
      const seat = u.mount >= 0 ? this.seatOf(m, u) : 0;
      // Apanhou: amassa no contato, estica na volta e recua um tico. Acaba sempre no lugar certo.
      const dent = v.kick > 0 ? v.heft * FEEL.blow.squash * v.kick * v.kick * Math.cos((1 - v.kick) * Math.PI * 1.5) : 0;
      const back = v.kick > 0 ? v.heft * (beast ? (boss ? FEEL.blow.back.boss : u.giant ? FEEL.blow.back.giant : FEEL.blow.back.beast) : FEEL.blow.back[u.kind as 'hero' | 'soldier']) * Math.sin(Math.PI * Math.sqrt(1 - v.kick)) : 0;
      const kx = v.kickX * back;
      const ky = v.kickY * back * 0.6;
      const long = v.rush > 0 ? 1 + Math.sin((v.rush / RUSH_SEC) * Math.PI) * 0.16 : 1;
      // Ajudante ou animal de qualquer lado na frente do herói fica meio transparente, e o herói sai por cima dele.
      const wide = u.kind !== 'beast' ? 0.8 : boss ? 2.2 : u.giant ? 1.7 : 1.15;
      const covers = me !== null && me.alive && u !== me && u.rider < 0 && (u.owner === this.human || u.kind === 'beast') && y > me.y - 0.1 && y - me.y < wide + 0.7 && Math.abs(x - me.x) < wide || (boss && this.hides(m, x, y, wide));
      const shuts = u !== me && u.owner === this.human && u.rider < 0 && this.onOpening(x, y);
      v.alpha += ((shuts ? FEEL.clear.alpha : covers ? (boss ? 0.88 : 0.55) : 1) - v.alpha) * (1 - Math.exp(-9 * dt));
      body
        .setPosition((x + v.lungeX * push + kx) * CELL, (y + 0.12 - bob - hop - seat + ky) * CELL)
        .setDepth(depthAt(y + 0.12 + (u === me ? ABOVE : 0) + v.air * 2.5) + (seat ? 0.2 : 0))
        .setAlpha(v.alpha)
        .setFlipX(face < 0 && !nap)
        .setScale(size * (1 - breathe * 0.6) * long * (1 + dent + drop * 0.09 - coil * 0.03), ((size * (1 + breathe) * (weak ? 0.84 : 1)) / long) * (1 - dent - drop * 0.13 + coil * 0.06))
        .setAngle(coil || drop ? (face < 0 ? 1 : -1) * (coil * 4 - Math.max(0, drop) * 5) : v.whirl > 0 ? (v.whirl / WHIRL_SEC) * 720 * (v.lungeX || 1) : weak ? Math.sin(this.clock * 2.6) * 3 : u.raft > 0 ? (sea ? Math.sin(this.clock * (moving ? 3.1 : 1.5) + u.id) * (moving ? 2.4 : 1.2) : 0) : moving ? Math.sin(strides ? v.stride : v.walk) * 1.5 : v.lunge * 5 * v.lungeX);
      // O apoio também espelha, para o pé não escorregar ao virar.
      const f = this.atlas.need(frame);
      body.setOrigin(face < 0 && !nap ? 1 - f.ox : f.ox, f.oy);
      if (nap) body.setPosition(x * CELL, y * CELL).setScale(SCALE * BED_SIZE, SCALE * BED_SIZE * (1 + Math.sin(this.clock * 1.7) * 0.008));
      if (v.flash > 0 && v.lit) body.setTintMode(Phaser.TintModes.ADD).setTint(boss ? BOSS_GLOW : GLOW);
      else if (v.flash > 0) body.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xff9d8f);
      else if (frozen) body.setTintMode(Phaser.TintModes.MULTIPLY).setTint(HOLD_TINT[this.holds.get(u.id) ?? 'gelo']);
      else body.clearTint();
      this.hurtFace(v, body, face < 0, v.pain > 0 && !nap && frame !== BURROW && !frame.startsWith('arma'), rows ? OAR_SINK : sea ? sea.sink : frame.startsWith('kraken') ? AFLOAT.kraken.sink : u.raft > 0 && u.kind === 'soldier' ? KNEEL : -rise);
      const afloat = u.raft > 0;
      this.unitShade(u, v, x, y, bob, hop, pop, big, afloat && !sea, !seat && !nap && (!sea || sea.way === 'fly'));
      if (afloat && sea?.way !== 'fly') this.ripple(u, v, x, y, big, moving, dt);
      if (u.kind === 'hero' && !rows) this.dressHero(m, u, v, x + kx, y - bob - hop - seat + ky - rise * (size / SCALE), size, body.depth);
      if (rows) this.rowing(m, v, x, y - bob, size, body.depth, moving, face < 0 ? -1 : 1);
      else if (v.foam) v.foam.setVisible(false);
      if (nap) {
        v.tool?.setVisible(false);
        if (this.frameNo % 46 === 0) this.fx.burst('zed', x + 0.45, y - 0.9, 1, { speed: 0.12, up: 0.75, wind: 0.25, life: 1.9, from: 0.55, to: 1.15, level: true });
      }
      if (v.hold && !frozen) {
        this.pool.give(v.hold);
        v.hold = null;
        this.holds.delete(u.id);
      }
      if (u.kind === 'hero') this.heroSigns(m, u, body, x, y, v.air > 0 ? seat + hop : seat, rows ? (moving ? HALO_ROW[this.pullAt(m, u)] : 'haloRow') : rise ? HALO_WALK[stepOf(v.stride)] : 'halo', nap, u === me);
      if (u.evolved > 0 || frozen || weak || u.kind !== 'beast' || u.owner === NEUTRAL || m.tick < u.wardUntil || m.tick < m.empires[u.owner].heartUntil) this.unitSigns(m, u, v, x, y, big, boss, frozen, weak, moving && !afloat);
    }
    if (this.units.size === alive) return;
    this.units.forEach((v, id) => {
      if (v.seen === this.frameNo) return;
      this.dropUnit(v);
      this.units.delete(id);
    });
  }

  /** Em que quadro da remada este barco está. Soldados seguem o herói com um atraso curto: é uma tripulação, não um bloco. */
  private pullAt(m: Match, u: Unit): number {
    const late = u.kind === 'hero' ? 0 : (u.id % 3) * 1.2;
    const k = Math.floor((((m.tick + ROW_TICKS - late) / ROW_TICKS) % 1) * ROWS) % ROWS;
    // Do rival, da tropa e em aparelho fraco basta um quadro sim, outro não.
    return u.owner === this.human && u.kind === 'hero' && this.shadows > 0 ? k : k & ~1;
  }
  private pullOf(m: Match, u: Unit, moving: boolean): string {
    return moving ? ROW_PULL[u.owner][this.pullAt(m, u)] : ROW[u.owner];
  }
  /** Na água: soldado ajoelhado remando, e cada bicho do seu jeito. Bicho sem dono continua na jangada. */
  private seaOf(m: Match, u: Unit, v: UnitView, moving: boolean): string {
    if (u.kind === 'soldier') return CREW.get(v.frame)![moving ? this.pullAt(m, u) >> 1 : ROWS / 2];
    if (u.owner === NEUTRAL) return v.frame;
    const { way } = AFLOAT[u.species];
    const beat = way === 'fly' ? 7 : moving ? 5 : 1.6;
    const k = Math.floor(this.clock * beat + u.id * 1.7) % SWIM;
    // Só asas e patas precisam dos quatro quadros; para a espuma mexer bastam dois.
    return AT_SEA[u.owner][u.species][way === 'fly' || way === 'swim' ? k : k & 2];
  }

  /** O Kraken na água fica com a parte de baixo escondida, e o Verme anda e mergulha por baixo do chão. */
  private bossFrame(m: Match, u: Unit, v: UnitView, moving: boolean): string {
    if (u.mood === 'weak') return v.frame;
    if (u.species === 'verme') return wormUp(m) ? v.frame : BURROW;
    const mark = m.boss?.mark;
    const arms = mark != null && m.tick < mark.at;
    if (u.species !== 'kraken' || m.map.terrain[Math.floor(u.y) * m.map.w + Math.floor(u.x)] !== WATER) return arms ? BOSS_ARMS[u.species as BossId] : v.frame;
    if (arms) return 'arma-mar';
    if (moving && this.frameNo % 12 === 0) this.wake.add(u.x, u.y + 0.3, 3.4, 1.4);
    return KRAKEN_SEA[Math.floor(this.clock * 2) % KRAKEN_SEA.length];
  }

  /** O quadro do passo. O herói da pessoa tem os oito; o rival, quatro; o soldado, que é pequeno e são muitos, dois e a pose parada. */
  private strideOf(u: Unit, v: UnitView): string {
    if (u.kind === 'soldier') {
      const k = Math.floor((v.stride / (Math.PI * 2)) * 4) % 4;
      return k % 2 ? v.frame : MARCH.get(v.frame)![k / 2];
    }
    const k = stepOf(v.stride);
    if (u.owner === this.human) return WALK[u.owner][k];
    // Aparelho fraco não guarda os passos dos rivais.
    return this.shadows === 0 ? v.frame : WALK[u.owner][k & ~1];
  }

  private unitView(u: Unit, boss: boolean): UnitView {
    const v: UnitView = {
      body: null,
      shadow: null,
      frame: '',
      owner: -9,
      walk: (u.id * 0.7) % 6,
      stride: (u.id * 1.3) % 6,
      born: 0,
      flash: 0,
      calm: 0,
      lunge: 0,
      lungeX: 0,
      hop: 0, air: 0,
      whirl: 0,
      rush: 0,
      alpha: 1,
      seen: 0,
      x: u.x,
      y: u.y,
      tool: null,
      tag: null,
      badges: [],
      foam: null,
      stroke: 0,
      ring: 0,
      wince: null,
      ouch: '',
      pain: -9,
      slam: -9,
      kick: 0,
      kickX: 0,
      kickY: 0,
      heft: 0,
      lit: false,
      arc: null,
      hold: null,
      toil: false,
      baseX: u.x,
      baseY: u.y,
      offX: 0,
      offY: 0,
      fixed: u.kind === 'hero' || boss,
    };
    this.units.set(u.id, v);
    return v;
  }

  /** Sombra, anel do herói ou jangada. */
  private unitShade(u: Unit, v: UnitView, x: number, y: number, bob: number, hop: number, pop: number, big: number, afloat: boolean, show: boolean): void {
    // Jangada não é enfeite: aparece em toda qualidade.
    if (afloat || u.kind === 'hero' || this.shadows === 2 || (this.shadows === 1 && u.kind !== 'soldier')) {
      const under = afloat ? 'raft' : u.kind === 'hero' ? RING[u.owner] : 'shadow';
      v.shadow = v.shadow ? this.pool.dress(v.shadow, under) : this.pool.take(under);
    } else if (v.shadow) {
      this.pool.give(v.shadow);
      v.shadow = null;
    }
    if (v.shadow && afloat) v.shadow.setVisible(true).setPosition(x * CELL, (y + 0.12) * CELL).setScale(SCALE * (u.kind === 'beast' ? 1.25 * big : u.kind === 'hero' ? 1.05 : 0.85)).setDepth(depthAt(y + 0.12) - 0.3).setY((y + 0.12 - bob) * CELL);
    else v.shadow
      ?.setVisible(show)
      .setPosition(x * CELL, (y + 0.12) * CELL)
      .setScale(SCALE * pop * (u.kind === 'hero' ? 1.15 : u.kind === 'beast' ? 1.35 * big : 0.8) * (1 - hop * 0.4))
      .setDepth(-4);
  }

  /** Contorno de quem a pessoa controla, e a barra de vida de todo herói. */
  private heroSigns(m: Match, u: Unit, body: Phaser.GameObjects.Image, x: number, y: number, seat: number, ring: string, nap: boolean, mine: boolean): void {
    if (mine) {
      this.halo = this.halo ? this.pool.dress(this.halo, ring) : this.pool.take(ring);
      const h = this.atlas.need(ring);
      this.halo
        .setVisible(!nap)
        .setPosition(body.x, body.y)
        .setOrigin(body.flipX ? 1 - h.ox : h.ox, h.oy)
        .setFlipX(body.flipX)
        .setAngle(body.angle)
        .setScale(body.scaleX, body.scaleY)
        .setDepth(body.depth - 0.02);
      this.bar(x, y - (nap ? 1.75 : 2.12) - seat, 1.7, u.hp / u.maxHp, u.hp < u.maxHp * 0.35 ? 0xff5a4e : 0x57e07a, true, 1.5);
    } else if (allied(m, u.owner, this.human)) this.bar(x, y - 2 - seat, 1.3, u.hp / u.maxHp, 0x57e07a, true); // O parceiro: barra verde, sempre à vista.
    else this.bar(x, y - 2 - seat, 1.1, u.hp / u.maxHp, 0xff6a5e, u.hp < u.maxHp);
  }

  /** O que pendura no corpo: estrela, bolha, brasa, flocos e barras. À parte, para o laço das unidades ficar curto e rápido. */
  private unitSigns(m: Match, u: Unit, v: UnitView, x: number, y: number, big: number, boss: boolean, frozen: boolean, weak: boolean, onFoot: boolean): void {
    if (u.evolved > 0 && this.onScreen(x, y)) {
      v.tag ??= this.pool.take('star');
      v.tag.setPosition(x * CELL, (y - 1.5 * big) * CELL).setDepth(TOP - 3).setScale(SCALE * (0.9 + u.evolved * 0.35));
    }
    const ward = u.owner === NEUTRAL ? u.wardUntil : Math.max(u.wardUntil, m.empires[u.owner].heartUntil);
    if (m.tick < ward && this.onScreen(x, y)) this.bubble(u.kind === 'hero', x, y, big, (ward - m.tick) / TICK_RATE);
    if (u.kind === 'soldier' && u.owner >= 0 && m.tick < m.empires[u.owner].feastUntil && (this.frameNo + u.id * 5) % 40 === 0 && this.onScreen(x, y)) {
      this.fx.burst('ember', x, y - 0.9, 1, { speed: 0.4, up: 0.8, life: 0.6, from: 1.6, to: 0.2 });
    }
    if (u.kind === 'hero' && this.onScreen(x, y)) {
      this.glow(m, u, x, y);
      // Personagem lendário solta uma estrelinha de vez em quando: dá para reconhecer de longe.
      if (u.alive && (this.frameNo + u.id * 7) % 48 === 0 && HEROES[m.empires[u.owner].hero].rarity === 'lendario') {
        this.fx.burst('star', x + ((this.frameNo * 7 + u.id) % 9) / 10 - 0.4, y - 1.2, 1, { speed: 0.35, up: 0.7, life: 0.9, from: 0.75, to: 0.1 });
      }
    }
    if (frozen) {
      const held = this.holds.get(u.id) ?? 'gelo';
      if (held === 'gelo' && this.frameNo % 12 === 0) this.fx.burst('flake', x, y - 0.6 * big, 1, { speed: 0.8, up: 0.3, life: 0.6, from: 1, to: 0.2 });
      v.hold = v.hold ? this.pool.dress(v.hold, `preso-${held}`) : this.pool.take(`preso-${held}`);
      // No fim ele afina: dá para ver que vai se soltar.
      const left = Math.min(1, (u.frozenUntil - m.tick) / 8);
      const wide = (u.kind === 'beast' ? 1.15 * big : 0.8) * SCALE;
      v.hold.setPosition(x * CELL, (y + 0.14) * CELL).setDepth(depthAt(y + 0.14) + 0.3).setScale(wide * (0.8 + 0.2 * left), wide * left);
    }
    if (u.owner === NEUTRAL && (u.giant || u.mood === 'angry')) this.bar(x, y - (boss ? 2.45 : 1.45) * big, boss ? 3 : u.giant ? 1.8 : 0.9, u.hp / u.maxHp, 0xffc21a, true);
    if (weak && this.frameNo % 14 === 0 && this.onScreen(x, y)) {
      this.fx.burst('spark', x + 0.3 * u.face, y - 1.35, 1, { speed: 0.5, up: 0.4, life: 0.6, from: 0.7, to: 0.1 });
    }
    if (u.kind === 'hero' && onFoot && this.effectsOn && this.frameNo % 9 === 0 && u.owner === this.human) {
      this.fx.burst('puff', x, y + 0.1, 1, { speed: 0.3, up: 0.2, life: 0.35, from: 0.4, to: 0.05 });
    }
  }

  /** O rosto que aperta os olhos e abre a boca, colado no corpo: mesma pose, mesmo tamanho, mesma cor. */
  private hurtFace(v: UnitView, body: Phaser.GameObjects.Image, flip: boolean, on: boolean, sink: number): void {
    if (!on) {
      if (v.wince) this.pool.give(v.wince);
      v.wince = null;
      return;
    }
    const w = (v.wince = v.wince ? this.pool.dress(v.wince, v.ouch) : this.pool.take(v.ouch));
    const f = this.atlas.need(v.ouch);
    w.setPosition(body.x, body.y + sink * body.scaleY * ART)
      .setOrigin(flip ? 1 - f.ox : f.ox, f.oy)
      .setFlipX(flip)
      .setAngle(body.angle)
      .setScale(body.scaleX, body.scaleY)
      .setAlpha(body.alpha)
      .setDepth(body.depth + 0.01);
    if (body.isTinted) w.setTintMode(body.tintMode).setTint(body.tintTopLeft);
    else w.clearTint();
  }

  /** Anéis atrás de quem navega. Parado, a água só respira em volta da jangada. */
  private ripple(u: Unit, v: UnitView, x: number, y: number, big: number, moving: boolean, dt: number): void {
    v.ring -= dt;
    if (v.ring > 0) return;
    // Bando inteiro na água: cada ajudante abre menos anéis, para não virar rabisco.
    const lead = u.kind === 'hero' ? 1 : 0.7;
    v.ring = (moving ? 0.42 / lead : 1.7) / Math.max(0.4, this.fx.amount);
    if (moving && this.running) this.wake.add(x - u.vx * 0.2, y + 0.26 - u.vy * 0.14, 0.95 * lead * big, 0.95);
    else if (this.running) this.wake.add(x, y + 0.26, 1.35 * big, 1.6);
  }

  /** A água em volta da pá: o remo já vem desenhado nas mãos, e a espuma nasce onde a pá deste quadro está. */
  private rowing(m: Match, v: UnitView, x: number, y: number, size: number, depth: number, moving: boolean, side: number): void {
    if (v.tool) this.pool.give(v.tool);
    v.tool = null;
    const t = (m.tick / ROW_TICKS) % 1;
    const [px, py] = BLADES[Math.floor(t * ROWS) % ROWS];
    const k = size / SCALE;
    const bx = x + side * px * k;
    const by = y + 0.12 + py * k;
    const wet = moving && t < PULL;
    v.foam ??= this.pool.take('foam');
    v.foam.setVisible(wet).setPosition(bx * CELL, by * CELL).setDepth(depth + 0.06).setScale(size * (0.75 + 0.5 * Math.sin((t / PULL) * Math.PI))).setAlpha(0.95);
    const beat = !moving ? 0 : t >= PULL ? 5 : 1 + Math.floor((t / PULL) * 4);
    if (beat === v.stroke) return;
    const old = v.stroke;
    v.stroke = beat;
    if (beat === 0 || !this.running) return;
    if (beat < 5) this.wake.add(bx, by, beat === 1 ? 0.95 : 0.6, 1);
    // Entra espirrando e sai pingando.
    if (beat === 1) this.fx.burst('flake', bx, by, 7, OAR_IN);
    else if (beat === 5 && old > 0) this.fx.burst('flake', bx, by, 4, OAR_OUT);
  }

  /** Barbatana que ronda a beirada do mar, e o pulo por cima do barco. */
  private drawSharks(m: Match, alpha: number, dt: number): void {
    const leap = ticks(m.cfg.shark.leapSec);
    for (let i = 0; i < m.sharks.length; i++) {
      const s = m.sharks[i];
      const v = (this.sharks[i] ??= { img: null, ring: 0 });
      const x = s.px + (s.x - s.px) * alpha;
      const y = s.py + (s.y - s.py) * alpha;
      const jump = s.leapAt >= 0;
      // Com o mar congelado ele fica debaixo do gelo.
      if (!this.onScreen(x, y, 4) || (!jump && !m.paths.float[Math.floor(y) * m.map.w + Math.floor(x)])) {
        if (v.img) this.pool.give(v.img);
        v.img = null;
        continue;
      }
      const name = jump ? (s.fed ? 'shark-1' : 'shark-0') : (this.clock * 3 + i) % 1 < 0.5 ? 'fin-0' : 'fin-1';
      const img = (v.img = v.img ? this.pool.dress(v.img, name) : this.pool.take(name));
      const f = this.atlas.need(name);
      if (jump) {
        // Sai da água de um lado, passa por cima do barco no meio do pulo e mergulha do outro.
        const prey = m.byId.get(s.prey);
        const at = !s.fed && prey ? prey : s;
        const ax = at.px + (at.x - at.px) * alpha + (at === prey && prey.owner === this.human ? this.lead.x : 0);
        const ay = at.py + (at.y - at.py) * alpha + (at === prey && prey.owner === this.human ? this.lead.y : 0);
        const p = Math.min(1, (m.tick + alpha - s.leapAt) / (leap * 2));
        const side = i % 2 ? -1 : 1;
        const up = Math.sin(p * Math.PI);
        img
          .setPosition((ax + side * (p - 0.5) * 4.2) * CELL, (ay + 0.5 - up * 1.5) * CELL)
          .setFlipX(side < 0)
          .setOrigin(side < 0 ? 1 - f.ox : f.ox, f.oy)
          .setAngle(side * (p - 0.5) * 120)
          .setScale(SCALE * 1.2)
          .setAlpha(Math.min(1, p * 9, (1 - p) * 9))
          .setDepth(depthAt(ay) + ABOVE * 100);
        continue;
      }
      const near = s.prey >= 0;
      if (Math.abs(s.vx) > 0.2) img.setFlipX(s.vx < 0);
      img
        .setOrigin(img.flipX ? 1 - f.ox : f.ox, f.oy)
        .setPosition(x * CELL, (y + Math.sin(this.clock * 2.2 + i) * 0.05) * CELL)
        .setAngle(0)
        .setAlpha(1)
        .setScale(SCALE * (near ? 1.12 : 0.95))
        .setDepth(depthAt(y));
      v.ring -= dt;
      if (v.ring > 0 || !this.running) continue;
      v.ring = near ? 0.22 : 0.7;
      this.wake.add(x - s.vx * 0.12, y + 0.1, near ? 0.9 : 0.75, 0.9);
    }
  }

  /** O chefe está na frente de algum herói, de quem for? */
  private hides(m: Match, x: number, y: number, wide: number): boolean {
    for (const e of m.empires) {
      const h = m.byId.get(e.heroId);
      if (h?.alive && y > h.y - 0.1 && y - h.y < wide + 0.7 && Math.abs(x - h.x) < wide) return true;
    }
    return false;
  }
  /** Bolha do escudo: um círculo claro que some aos poucos no fim. */
  private bubble(hero: boolean, x: number, y: number, big: number, left: number): void {
    const k = Math.min(1, left * 2);
    if (!hero) {
      // Vinte bolhas juntas tampariam a luta: no bando o escudo é um aro no chão.
      this.lines.fillStyle(0x9fd4ff, 0.3 * k).fillEllipse(x * CELL, y * CELL, 0.95 * big * CELL, 0.5 * big * CELL);
      this.lines.lineStyle(CELL * 0.07, 0xdff4ff, 0.9 * k).strokeEllipse(x * CELL, y * CELL, 0.95 * big * CELL, 0.5 * big * CELL);
      return;
    }
    // Bolha de vidro: miolo quase limpo, borda firme e dois brilhos. Respira de leve.
    const r = (0.98 + Math.sin(this.clock * 3) * 0.02) * big * CELL * k;
    const [cx, cy] = [x * CELL, (y - 0.62 * big) * CELL];
    this.sky.fillStyle(0x9fd4ff, 0.13).fillCircle(cx, cy, r);
    this.sky.lineStyle(CELL * 0.13, 0x3f8fe0, 0.55).strokeCircle(cx, cy, r);
    this.sky.lineStyle(CELL * 0.055, 0xdff4ff, 1).strokeCircle(cx, cy, r);
    this.sky.lineStyle(CELL * 0.11, 0xffffff, 0.85).beginPath().arc(cx, cy, r * 0.8, Math.PI * 1.08, Math.PI * 1.36).strokePath();
    this.sky.beginPath().arc(cx, cy, r * 0.8, Math.PI * 1.44, Math.PI * 1.5).strokePath();
  }

  /** Relíquia que dá para ver no corpo: brasas da Fúria e folhas da Terra viva. */
  private glow(m: Match, u: Unit, x: number, y: number): void {
    const e = m.empires[u.owner];
    // Correndo com poder: riscos de vento atrás. Tropa motivada: anel dourado no pé do herói.
    if (m.tick < e.hasteUntil && (u.vx !== 0 || u.vy !== 0)) {
      const d = Math.sqrt(u.vx * u.vx + u.vy * u.vy);
      const [dx, dy] = [u.vx / d, u.vy / d];
      for (let i = 0; i < 4; i++) {
        const go = (this.clock * 3.4 + i * 0.37) % 1;
        const side = (i - 1.5) * 0.3;
        const [ox, oy] = [x - dx * (0.4 + go) - dy * side, y - 0.5 - dy * (0.4 + go) + dx * side];
        this.lines.lineStyle(CELL * 0.08, 0xffffff, 0.85 * (1 - go)).lineBetween(ox * CELL, oy * CELL, (ox - dx * 0.7) * CELL, (oy - dy * 0.7) * CELL);
      }
    }
    if (m.tick < e.feastUntil) this.lines.lineStyle(CELL * 0.08, 0xffc21a, 0.6 + 0.25 * Math.sin(this.clock * 4)).strokeEllipse(x * CELL, (y + 0.1) * CELL, CELL * 1.75, CELL * 0.85);
    if (e.armed && this.frameNo % 22 === 0) this.fx.burst('spark', x + 0.6 * u.face, y - 1.3, 1, { speed: 0.4, up: 0.5, life: 0.6, from: 0.8, to: 0.1 });
    if (furious(e, u) && this.frameNo % 6 === 0) this.fx.burst('ember', x, y - 1, 1, { speed: 0.7, up: 1.6, life: 0.6, from: 2.4, to: 0.4 });
    if (has(e, 'terra') && this.frameNo % 26 === 0 && ownerAt(m, u.x, u.y) === u.owner) this.fx.burst('leaf', x, y - 0.3, 1, { speed: 0.7, up: 1.1, gravity: 1.2, life: 0.9, from: 1, to: 0.5 });
  }

  /** Altura do lombo do animal montado. */
  private seatOf(m: Match, hero: Unit): number {
    const b = m.byId.get(hero.mount);
    if (!b) return 0;
    // Nos ombros do gigante de pedra o herói fica bem mais alto.
    return (isBoss(b) ? BOSS_SEAT[b.species as BossId] : 0.62) * bulk(b) * (1 + b.evolved * 0.09);
  }

  private dropUnit(v: UnitView): void {
    if (v.body) this.pool.give(v.body);
    if (v.shadow) this.pool.give(v.shadow);
    if (v.tool) this.pool.give(v.tool);
    if (v.tag) this.pool.give(v.tag);
    if (v.foam) this.pool.give(v.foam);
    if (v.wince) this.pool.give(v.wince);
    if (v.arc) this.pool.give(v.arc);
    if (v.hold) this.pool.give(v.hold);
    v.hold = null;
    for (const b of v.badges) this.pool.give(b);
    v.body = v.shadow = v.tool = v.tag = v.foam = v.wince = v.arc = null;
    v.badges.length = 0;
  }

  /** A ferramenta fica na mão e gira no golpe. Rival leva o apelido em cima da cabeça. */
  private dressHero(m: Match, u: Unit, v: UnitView, x: number, y: number, size: number, depth: number): void {
    const armed = m.empires[u.owner].armed;
    const frame = armed ? `arm-${weaponIdOf(m.empires[u.owner].hero)}` : `tool-${u.tool}`;
    v.tool = v.tool ? this.pool.dress(v.tool, frame) : this.pool.take(frame);
    const swing = Math.sin(v.lunge * Math.PI);
    const side = v.body!.flipX ? -1 : 1;
    const rest = u.tool === 'bow' ? 0 : u.tool === 'sword' ? 28 : 18;
    const turn = u.tool === 'bow' ? -12 * swing : rest + swing * 88 - (v.lunge > 0.7 ? 40 : 0);
    const f = this.atlas.need(frame);
    v.tool
      .setPosition((x + side * (0.42 + swing * 0.12) + v.lungeX * swing * 0.16) * CELL, (y - 0.42 + swing * 0.04) * CELL)
      .setFlipX(side < 0)
      .setOrigin(side < 0 ? 1 - f.ox : f.ox, f.oy)
      .setAngle(turn * side)
      .setScale(size * (armed ? 0.98 : 1.08))
      // Por trás do punho e na frente do contorno branco: a mão fecha no cabo e o rosto fica sempre livre.
      .setDepth(depth - 0.01)
      .setVisible(this.onScreen(x, y, 2));
    this.swoosh(u, v, armed, rest, side, size, depth);
    if (u.owner === this.human) return;
    const show = this.onScreen(x, y, 2);
    this.nicks[u.owner].setPosition(x * CELL, (y - 2.52) * CELL).setVisible(show);
    const { relics } = m.empires[u.owner];
    while (v.badges.length < relics.length) v.badges.push(this.pool.take(`i-r-${relics[v.badges.length]}`));
    for (let i = 0; i < v.badges.length; i++) v.badges[i].setPosition((x + (i - (relics.length - 1) / 2) * 0.5) * CELL, (y - 3.12) * CELL).setDepth(TOP - 3).setScale(SCALE * 0.6).setVisible(show);
  }

  /** A lua atrás da arma: gira com ela na ida, para na ponta do golpe e some na volta. */
  private swoosh(u: Unit, v: UnitView, armed: boolean, rest: number, side: number, size: number, depth: number): void {
    const on = v.lunge > 0.04 && v.lunge < 0.86 && u.tool !== 'bow' && !u.raft;
    if (!on) {
      if (v.arc) this.pool.give(v.arc);
      v.arc = null;
      return;
    }
    const c = FEEL.arc;
    v.arc ??= this.pool.take('arc');
    const f = this.atlas.need('arc');
    const go = v.lunge > 0.5 ? Math.sin(v.lunge * Math.PI) : 1;
    v.arc
      .setPosition(v.tool!.x, v.tool!.y)
      .setFlipX(side < 0)
      .setOrigin(side < 0 ? 1 - f.ox : f.ox, f.oy)
      .setAngle((rest + go * 88 + 6) * side)
      .setScale(size * 1.08 * (armed ? c.relic : u.tool === 'axe' ? c.axe : c.sword))
      .setAlpha((v.toil ? c.work : u.owner === this.human ? c.mine : c.others) * (v.lunge > 0.5 ? 1 : v.lunge * 2))
      .setDepth(depth - 0.015)
      .setVisible(v.tool!.visible);
    if (armed) v.arc.setTint(0xffe9a8);
  }

  private bar(x: number, y: number, width: number, part: number, color: number, show: boolean, thick = 1): void {
    if (!show || !this.onScreen(x, y)) return;
    let b = this.bars[this.barCount];
    if (!b) {
      b = { back: this.pool.take('dot').setOrigin(0, 0.5), fill: this.pool.take('dot').setOrigin(0, 0.5) };
      this.bars.push(b);
    }
    this.barCount++;
    const unit = (CELL / 9.6) * thick;
    const w = width * CELL;
    const left = x * CELL - w / 2;
    b.back.setVisible(true).setOrigin(0, 0.5).setTint(0x2a1636).setDepth(TOP - 2);
    b.back.setPosition(left - 4, y * CELL).setDisplaySize(w + 8, unit * 2 + 4);
    b.fill.setVisible(part > 0).setOrigin(0, 0.5).setTint(color).setDepth(TOP - 1);
    b.fill.setPosition(left, y * CELL).setDisplaySize(Math.max(1, w * Math.min(1, part)), unit * 1.5);
  }

  // ------------------------------------------------------------ recursos e construções

  private drawNodes(m: Match, dt: number): void {
    this.seeThrough(m);
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodeShake[i] <= 0) continue;
      this.nodeShake[i] = Math.max(0, this.nodeShake[i] - dt * 4);
      const k = this.nodeShake[i];
      this.nodes[i].img?.setAngle(Math.sin(k * Math.PI) * 3).setScale(SCALE * (1 + k * 0.04), SCALE * (1 - k * 0.04));
    }
  }

  /** Árvore na frente do herói ou de um terreno de escolha fica transparente. */
  private seeThrough(m: Match): void {
    if (this.human < 0) return;
    const spots = [heroOf(m, this.human) as { x: number; y: number }];
    for (const u of m.units) {
      if (u.alive && u.mood === 'weak' && (u.captor === this.human || isBoss(u))) spots.push({ x: u.huntX, y: u.huntY }, { x: u.tameX, y: u.tameY });
    }
    for (const p of this.faded) p.img?.setAlpha(1);
    this.faded.length = 0;
    const { w, h } = m.map;
    for (const s of spots) {
      for (let y = Math.max(0, Math.floor(s.y - 0.3)); y <= Math.min(h - 1, Math.floor(s.y + 2.1)); y++) {
        for (let x = Math.max(0, Math.floor(s.x - 1.25)); x <= Math.min(w - 1, Math.floor(s.x + 1.25)); x++) {
          const n = m.nodes[m.nodeAt[y * w + x]];
          if (!n || n.kind !== 'wood' || n.left <= 0 || n.y <= s.y - 0.3 || n.y - s.y >= 2.1 || Math.abs(n.x - s.x) >= 1.25) continue;
          const p = this.nodes[n.id];
          p.img?.setAlpha(0.42);
          this.faded.push(p);
        }
      }
    }
  }

  /** Cama ao lado da casa de quem ainda tem casa. Fica por baixo de quem passa. */
  private drawBeds(m: Match): void {
    for (const e of m.empires) {
      const b = bedOf(m, e.id);
      const show = e.alive && this.onScreen(b.x, b.y, 2);
      const img = this.beds[e.id] ?? null;
      if (show && !img) this.beds[e.id] = this.pool.take(BED[e.id]).setPosition(b.x * CELL, b.y * CELL).setScale(SCALE * BED_SIZE).setDepth(depthAt(b.y - 0.45));
      else if (!show && img) {
        this.pool.give(img);
        this.beds[e.id] = null;
      }
    }
  }

  private drawSites(m: Match, dt: number): void {
    const me = this.human >= 0 ? heroOf(m, this.human) : null;
    for (const s of m.sites) {
      const v = this.sites[s.id];
      // Longe da tela não há imagem, e quem mudou por lá não refaz o pulo de nascer quando a câmera chega.
      const far = !this.onScreen(s.x, s.y, 4);
      const look = s.owner === NEUTRAL ? -1 : s.owner * 16 + (s.throne ? 8 + m.empires[s.owner].house : s.level);
      const frame = look === v.look ? v.frame : this.buildingFrame(m, s);
      v.look = look;
      if (frame !== v.frame || far === (v.building !== null)) {
        const old = v.frame;
        if (frame !== old) {
          v.pop = far ? 9 : -v.late;
          v.late = 0;
        }
        v.frame = frame;
        for (const img of [v.building, v.crack]) if (img) this.pool.give(img);
        // A casa subiu de nível: o desenho antigo não volta mais.
        if (frame !== old && s.throne && old !== '' && frame !== '') this.atlas.release(old);
        v.crack = null;
        v.building = frame && !far ? this.pool.take(frame).setPosition(s.x * CELL, (s.y + 0.35) * CELL).setDepth(depthAt(s.y + 0.35)) : null;
      }
      if (v.building) {
        v.pop += dt;
        v.shake = Math.max(0, v.shake - dt * 5);
        v.building.setVisible(v.pop >= 0);
        if (v.pop < 0) continue;
        const k = v.pop < 0.42 ? v.pop / 0.42 : 1;
        const drop = k < 0.45 ? (1 - k / 0.45) * 1.6 : 0;
        const squash = k < 0.45 ? 1 : 1 + Math.sin(((k - 0.45) / 0.55) * Math.PI * 2) * 0.13 * (1 - k);
        // Construção na frente do herói também fica meio transparente.
        const hides = me !== null && me.alive && s.y > me.y - 0.2 && s.y - me.y < (s.throne ? 2.1 : 1.8) && Math.abs(s.x - me.x) < (s.throne ? 1.3 : 0.95);
        v.alpha += ((hides ? 0.45 : 1) - v.alpha) * (1 - Math.exp(-9 * dt));
        v.building
          .setAlpha(v.alpha)
          .setPosition((s.x + this.jolt(v.shake)) * CELL, (s.y + 0.35 - drop) * CELL)
          .setScale(SCALE * (2 - squash), SCALE * squash);
        const worn = wear(s.hp, s.maxHp);
        if (worn > 0 && this.onScreen(s.x, s.y, 2)) {
          v.crack = v.crack ? this.pool.dress(v.crack, `crack${worn}`) : this.pool.take(`crack${worn}`);
          v.crack
            .setVisible(true)
            .setAlpha(v.alpha)
            .setPosition(v.building.x, (s.y + 0.35) * CELL)
            .setScale(SCALE * (s.throne ? 1 : 0.78))
            .setDepth(v.building.depth + 0.05);
          // Quase caindo, solta poeira de vez em quando.
          if (worn === 3 && this.effectsOn && this.frameNo % 40 === 0) this.fx.burst('puff', s.x + (Math.random() - 0.5), s.y - 0.9, 1, { speed: 0.3, up: 0.9, life: 0.9, from: 0.8, to: 0.1 });
        } else v.crack?.setVisible(false);
        if (s.hp < s.maxHp - 0.5) {
          this.bar(s.x, s.y + 0.98, s.throne ? 2.2 : 1.4, s.hp / s.maxHp, allied(m, s.owner, this.human) ? 0x57e07a : 0xff6a5e, true);
        }
      }
    }
  }

  private buildingFrame(m: Match, s: Site): string {
    if (s.owner === NEUTRAL) return '';
    if (s.throne) return `house${s.owner}-${m.empires[s.owner].house}`;
    return `${s.level === 2 ? 'tower' : 'post'}${s.owner}`;
  }

  /** Terra livre que você acabou de limpar e torre exposta: um anel que se fecha mostra quanto tempo resta. */
  private drawTimers(m: Match): void {
    for (const s of m.sites) {
      // Debaixo d'água não há o que contar.
      if (m.tide[s.cy * m.map.w + s.cx] === 1) continue;
      if (s.exposedUntil > m.tick && s.level > 0 && this.onScreen(s.x, s.y, 1)) this.ring(s.x, s.y + 0.25, 1.15, (s.exposedUntil - m.tick) / ticks(m.cfg.post.exposedSec), 0xe23d4b);
      if (s.owner === NEUTRAL && s.spoilBy === this.human && s.spoilUntil > m.tick && s.progress === 0 && this.onScreen(s.x, s.y, 1)) {
        this.ring(s.x, s.y, 1.12, Math.min(1, (s.spoilUntil - m.tick) / ticks(m.cfg.post.spoilSec)), 0xffc21a);
      } else if (s.owner === NEUTRAL && s.richUntil > m.tick && s.progress === 0 && this.onScreen(s.x, s.y, 1)) {
        this.ring(s.x, s.y, 1.12, Math.min(1, (s.richUntil - m.tick) / ticks(m.cfg.disasters.richSec)), 0x57e07a);
      }
    }
  }

  /** Uma ida e volta para o lado, bem curta. `k` desce de 1 a 0 depois do golpe. */
  private jolt(k: number): number {
    return this.joltOn && k > 0 ? Math.sin(k * Math.PI * 2) * 0.055 * k : 0;
  }
  /** Lascas do que foi golpeado. `hard`: rachou agora. */
  private chips(what: Material, x: number, y: number, hard: boolean, own: boolean): void {
    if (!this.onScreen(x, y)) return;
    const n = hard ? 9 : own ? 4 : 2;
    this.fx.burst(what === 'wood' ? 'chipWood' : 'chipStone', x, y, n, { speed: hard ? 3 : 1.9, up: hard ? 3.4 : 2.5, gravity: 9, life: hard ? 0.7 : 0.45, from: hard ? 1.6 : 1.1, to: 0.4, tint: CHIP_TINT[what] });
    if (hard) this.fx.dust(x, y + 0.2);
  }
  /** O bando que derrubou a casa comemora depois do silêncio. */
  private drawCheers(m: Match, dt: number): void {
    if (this.cheers.length === 0) return;
    this.cheers = this.cheers.filter((c) => {
      c.wait -= dt;
      if (c.wait > 0) return true;
      for (const u of m.units) {
        if (u.owner !== c.empire || !u.alive || (u.x - c.x) * (u.x - c.x) + (u.y - c.y) * (u.y - c.y) > 100) continue;
        const v = this.units.get(u.id);
        if (v) v.hop = 1.05 + (u.id % 4) * 0.09;
        if (this.onScreen(u.x, u.y)) this.fx.burst('spark', u.x, u.y - 1, 2, { speed: 2.4, up: 1.6, life: 0.6, from: 0.9, to: 0.1, tint: 0xffe27a });
      }
      return false;
    });
  }

  /** Muralhas: uma imagem por pedaço, mais os dois batentes de cada porta. */
  private drawWalls(m: Match, dt: number): void {
    for (const w of m.walls) {
      let v = this.walls.get(w.id);
      const level = Math.max(1, m.empires[w.empire].wall);
      if (!v) {
        v = { img: null, shake: 0, born: 0, seen: 0, look: -1 };
        this.walls.set(w.id, v);
      }
      v.seen = this.frameNo;
      v.shake = Math.max(0, v.shake - dt * 5);
      v.born += dt;
      if (!this.onScreen(w.x, w.y, 1.5)) {
        if (v.img) this.pool.give(v.img);
        v.img = null;
        continue;
      }
      const pop = v.born < 0.3 ? popScale(v.born / 0.3) : 1;
      const look = level * 4 + wear(w.hp, w.maxHp);
      if (!v.img || v.look !== look) {
        const frame = `wall${level}-${look % 4}`;
        v.look = look;
        v.img = v.img ? this.pool.dress(v.img, frame) : this.pool.take(frame);
      }
      v.img
        .setPosition((w.x + this.jolt(v.shake)) * CELL, w.y * CELL)
        .setScale(SCALE * 0.985, SCALE * pop)
        .setDepth(depthAt(w.y + 0.3));
      if (w.hp < w.maxHp && m.tick - w.lastHit < 90) this.bar(w.x, w.y - 1.1, 0.8, w.hp / w.maxHp, allied(m, w.empire, this.human) ? 0x57e07a : 0xff6a5e, true);
    }
    if (this.walls.size > m.walls.length) {
      this.walls.forEach((v, id) => {
        if (v.seen === this.frameNo) return;
        if (v.img) this.pool.give(v.img);
        this.walls.delete(id);
      });
    }
    let n = 0;
    const c = m.cfg.wall;
    for (const e of m.empires) {
      if (!e.alive || e.wall === 0) continue;
      const s = m.sites[e.throneSite];
      const ways = [[s.x + c.doors[e.door], s.y + c.down, c.doorHalf]];
      if (backOpen(m, e.id)) ways.push([s.x, s.y - c.up, c.backHalf]);
      ways.forEach(([at, y, half], i) => {
        for (const side of [-1, 1]) {
          const x = at + side * (half + 0.62);
          this.gates[n] ??= this.pool.take(`gate${e.id}`);
          this.pool.dress(this.gates[n], `gate${e.id}`);
          this.gates[n].setVisible(this.onScreen(x, y, 2)).setPosition(x * CELL, y * CELL).setDepth(depthAt(y + 0.34));
          n++;
        }
        this.drawDoor(m, e.id, e.id * 2 + i, at, y, dt);
      });
    }
    for (; n < this.gates.length; n++) this.gates[n].setVisible(false);
    // Muralha que caiu leva as duas portas.
    this.doors.forEach((d, i) => {
      const e = m.empires[i >> 1];
      if (!e.alive || e.wall === 0) for (const l of d.leaves) l.setVisible(false);
    });
  }

  /** A porta abre sozinha para o dono e para a tropa. Na regra o vão é livre: rival que chega também a empurra. */
  private drawDoor(m: Match, empire: number, id: number, x: number, y: number, dt: number): void {
    const d = (this.doors[id] ??= { leaves: [this.pool.take('leaf1'), this.pool.take('leaf1')], open: 0 });
    const show = this.onScreen(x, y, 4);
    for (const l of d.leaves) l.setVisible(show);
    if (!show) return;
    let near = false;
    for (const u of m.units) {
      if (!u.alive || u.owner === NEUTRAL || (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) >= DOOR.near * DOOR.near) continue;
      near = true;
      break;
    }
    d.open = clamp(d.open + (near ? dt : -dt) * DOOR.perSec, 0, 1);
    const k = d.open * d.open * (3 - 2 * d.open);
    const frame = `leaf${m.empires[empire].wall}`;
    const f = this.atlas.need(frame);
    d.leaves.forEach((l, i) => {
      const side = i === 0 ? -1 : 1;
      this.pool.dress(l, frame);
      l.setFlipX(side > 0)
        .setOrigin(side > 0 ? 1 - f.ox : f.ox, f.oy)
        .setPosition((x + side * (m.cfg.wall.doorHalf + 0.48)) * CELL, (y - k * 0.3) * CELL)
        .setScale(SCALE * 1.05 * (1 - k * (1 - DOOR.side)), SCALE * (1 + k * 0.12))
        .setDepth(depthAt(y + 0.28 - k * 0.4));
    });
  }

  /** Terrenos de obra perto da pessoa: postos, torres, recrutar, casa, porta e muralha. */
  private drawPads(m: Match): void {
    const e = this.human >= 0 ? m.empires[this.human] : null;
    const hero = e ? heroOf(m, this.human) : null;
    this.feet = hero?.alive && hero.mount < 0 ? hero : null;
    this.padReach = 0.9 * m.cfg.pad.radius * m.cfg.pad.radius;
    this.openings = 0;
    // Na onda final não há mais o que construir: o mapa fica limpo.
    if (e?.alive && !m.wave) {
      for (const s of m.sites) {
        if (!this.onScreen(s.x, s.y, 3) || m.tide[s.cy * m.map.w + s.cx] === 1) continue;
        const pad = sitePad(m, s, this.human);
        if (!pad || !padShown(m, e, pad)) continue;
        const full = pad.kind === 'recruit' && e.soldiers >= soldierCap(m, this.human);
        const { good: kind, cost, progress } = padBill(m, e, pad);
        const left = leftOf(cost, progress);
        this.drawPad(`s${s.id}`, {
          x: pad.x,
          y: pad.y,
          icon: pad.kind === 'recruit' ? 'i-soldier' : pad.kind === 'corner' ? 'i-tower' : `i-${kind}`,
          text: full ? `${e.soldiers}/${soldierCap(m, this.human)}` : String(left),
          progress,
          can: !full && e[kind] >= left && (left > 0 || (pad.kind === 'post' && e.freePosts > 0)),
          full,
          size: pad.kind === 'post' ? 1 : 0.82,
          good: full || (pad.kind !== 'recruit' && pad.kind !== 'corner') ? undefined : kind,
          pay: kind,
        });
      }
      let plan = false;
      for (const p of basePads(m, this.human)) {
        if (!payable(e, p.good, p.cost, p.progress)) continue;
        plan ||= p.kind === 'door';
        const left = leftOf(p.cost, p.progress);
        this.drawPad(`b${p.kind}${p.door}`, {
          x: p.x,
          y: p.y,
          icon: `i-${p.kind}`,
          text: String(left),
          progress: p.progress,
          can: e[p.good] >= left,
          size: 0.86,
          good: p.good,
          pay: p.good,
        });
      }
      this.drawWorks(m);
      this.drawShop(m);
      this.drawTimers(m);
      if (plan) this.planWall(m, this.human);
    }
    for (const [key, v] of this.pads) {
      if (v.seen === this.frameNo) continue;
      this.dropPad(v);
      this.pads.delete(key);
    }
  }

  /** Obras extras aparecem só de perto: o mapa não pode virar um mar de placas. */
  private drawWorks(m: Match): void {
    const e = m.empires[this.human];
    const h = heroOf(m, this.human);
    if (!h.alive) return;
    const doors = new Set<number>();
    for (const w of worksNear(m, this.human, h.x, h.y, WORK_VIEW)) {
      const progress = e.works[w.key] ?? 0;
      if (HOME_WORKS.has(w.kind) && !payable(e, w.good, w.cost, progress)) continue;
      const left = leftOf(w.cost, progress);
      const can = e[w.good] >= left;
      const d = Math.abs(w.x - h.x) + Math.abs(w.y - h.y);
      if (w.kind === 'road' && (d > 6 || (!can && progress === 0))) continue;
      if (w.kind === 'bridge') doors.add(w.id >> 1);
      this.drawPad(`w${w.key}${w.id}`, { x: w.x, y: w.y, icon: WORK_ICON[w.kind], text: String(left), progress, can, size: 0.78, good: w.good, pay: w.good });
    }
    // Sombra tracejada de onde a ponte vai ficar.
    this.lines.lineStyle(CELL * 0.08, 0xfff8e7, 0.7);
    for (const i of doors) {
      for (const c of m.map.bridges[i].cells) {
        const x = (c % m.map.w) * CELL;
        const y = Math.floor(c / m.map.w) * CELL;
        this.lines.strokeRect(x + CELL * 0.16, y + CELL * 0.16, CELL * 0.68, CELL * 0.68);
      }
    }
  }

  /** Antes da muralha: linha tracejada mostra onde ela vai passar. */
  private planWall(m: Match, empire: number): void {
    const s = m.sites[m.empires[empire].throneSite];
    const c = m.cfg.wall;
    this.lines.lineStyle(CELL * 0.09, 0x2a1636, 0.32);
    const run = (x0: number, y0: number, x1: number, y1: number) => {
      const n = Math.round((Math.abs(x1 - x0) + Math.abs(y1 - y0)) / 0.8);
      for (let i = 0; i < n; i++) {
        const a = i / n;
        const b = (i + 0.55) / n;
        this.lines.lineBetween((x0 + (x1 - x0) * a) * CELL, (y0 + (y1 - y0) * a) * CELL, (x0 + (x1 - x0) * b) * CELL, (y0 + (y1 - y0) * b) * CELL);
      }
    };
    run(s.x - c.side, s.y - c.up, s.x + c.side, s.y - c.up);
    run(s.x + c.side, s.y - c.up, s.x + c.side, s.y + c.down);
    run(s.x + c.side, s.y + c.down, s.x - c.side, s.y + c.down);
    run(s.x - c.side, s.y + c.down, s.x - c.side, s.y - c.up);
  }

  private dropPad(v: PadView): void {
    this.pool.give(v.pad);
    this.pool.give(v.icon);
    if (v.good) this.pool.give(v.good);
    v.cost.clear();
  }

  /** O terreno marcado mostra ícone, quanto falta e um anel que enche. */
  private drawPad(key: string, p: PadLook): void {
    // O terreno do soldado troca de cara quando a tropa enche: aí não há preço.
    let v = this.pads.get(key);
    if (!v) {
      v = { pad: this.pool.take('pad'), icon: this.pool.take(p.icon), good: null, cost: new Label(this.pool), seen: 0, cover: { at: -9 } };
      this.pads.set(key, v);
    }
    if (!p.full) this.opening(p.x, p.y, v.cover);
    const above = !p.full && this.covered(v.cover);
    // Com a pessoa em cima, o corpo dela e a tropa tapam o preço: ele sobe para cima da cabeça, junto do que se paga.
    const head = !p.full && this.standing(p.x, p.y);
    const good = p.good ?? (head ? p.pay : undefined);
    if (good && !v.good) v.good = this.pool.take(`i-${good}`);
    else if (!good && v.good) {
      this.pool.give(v.good);
      v.good = null;
    }
    v.seen = this.frameNo;
    this.pool.dress(v.pad, p.can || p.progress > 0 ? 'padReady' : 'pad');
    const pulse = p.can ? 1 + Math.sin(this.clock * 2.6) * 0.025 : 1;
    v.pad.setPosition(p.x * CELL, p.y * CELL).setScale(SCALE * pulse * p.size).setDepth(-6).setAlpha(p.full ? 0.5 : 1);
    this.pool.dress(v.icon, p.icon);
    const lift = p.can ? (1 + Math.sin(this.clock * 2.6)) * 0.02 : 0;
    v.icon.setPosition(p.x * CELL, (p.y - 0.2 - lift) * CELL).setScale(SCALE * p.size).setDepth(above ? TOP - 6 : -3).setAlpha(p.full ? 0.5 : 1);
    const shift = v.good ? 0.17 : 0;
    const x = head ? this.feet!.x : p.x;
    const y = head ? this.feet!.y - PRICE_UP : p.y + 0.39;
    const big = head ? 1.3 : 1;
    const deep = head || above ? TOP - 5 : -2;
    v.good?.setPosition((x - (0.15 * p.text.length + 0.12) * big) * CELL, (y - 0.02) * CELL).setScale(SCALE * 0.5 * big).setDepth(deep);
    v.cost.set(p.text, (x + shift * big) * CELL, y * CELL, head ? 0.78 : (p.full ? 0.5 : 0.62) * p.size, deep, 1, p.full || p.can || p.progress > 0 ? 0xffffff : 0xffd9c9);
    // Quem conta é o pé, e o corpo tapa o desenho: a borda acende quando a pessoa está mesmo dentro.
    const on = above ? this.front : this.lines;
    if (head || above) this.ring(p.x, p.y, 1.06 * p.size, 1, 0xfff8e7, on);
    if (p.progress > 0) this.ring(p.x, p.y, 0.92 * p.size, p.progress, 0x2f5bea, on);
  }

  /** Guarda o lugar de um terreno que a pessoa precisa enxergar, na lista fixa que `drawUnits` lê no quadro seguinte. */
  private opening(x: number, y: number, cover: Cover): void {
    const h = this.feet;
    if (!h || Math.abs(h.x - x) > FEEL.clear.near || Math.abs(h.y - y) > FEEL.clear.near) return;
    const o = (this.spots[this.openings] ??= { x: 0, y: 0, offX: 0, offY: 0, fixed: true, cover });
    o.cover = cover;
    o.x = x;
    o.y = y;
    this.openings++;
  }

  /** Este ajudante está desenhado em cima de um terreno aberto? */
  private onOpening(x: number, y: number): boolean {
    const c = FEEL.clear;
    let on = false;
    for (let i = 0; i < this.openings; i++) {
      const o = this.spots[i]!;
      if (Math.abs(x - o.x) >= c.wide || y <= o.y - c.up || y >= o.y + c.down) continue;
      o.cover.at = this.clock;
      on = true;
    }
    return on;
  }

  /** O herói da pessoa está dentro deste terreno, com a mesma conta da regra? */
  private standing(x: number, y: number): boolean {
    const h = this.feet;
    return h !== null && (h.x - x) * (h.x - x) + (h.y - y) * (h.y - y) <= this.padReach;
  }

  /** A tropa está, ou estava agora mesmo, em cima dele? A folga evita que o desenho pisque quando passa gente em fila. */
  private covered(c: Cover): boolean {
    return this.clock - c.at < FEEL.clear.holdSec;
  }

  private ring(x: number, y: number, r: number, part: number, color: number, on = this.lines): void {
    on.lineStyle(CELL * 0.16, color, 1);
    on.beginPath();
    on.arc(x * CELL, y * CELL, r * CELL, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, part), false);
    on.strokePath();
  }

  // ------------------------------------------------------------ caçar ou domar

  private drawChoices(m: Match): void {
    let open: Set<number> | null = null;
    if (this.human >= 0) {
      for (const u of m.units) {
        // Chefe rendido é de quem chegar: os terrenos aparecem para todo mundo.
        if (!u.alive || u.owner !== NEUTRAL || u.mood !== 'weak' || (u.captor !== this.human && !isBoss(u))) continue;
        (open ??= new Set()).add(u.id);
        this.drawChoice(m, u);
      }
    }
    if (this.choices.size > 0) for (const id of [...this.choices.keys()]) if (!open?.has(id)) this.dropChoice(id);
  }

  private drawChoice(m: Match, u: Unit): void {
    let v = this.choices.get(u.id);
    if (!v) {
      v = {
        pads: [this.pool.take('padHunt'), this.pool.take('padTame')],
        // A terceira é a maçã ao lado do preço de domar: um número com menos na frente não dizia o que se gasta.
        icons: [this.pool.take('i-food'), this.pool.take('i-heart'), this.pool.take('i-food')],
        labels: [new Label(this.pool), new Label(this.pool)],
        covers: [{ at: -9 }, { at: -9 }],
      };
      this.choices.set(u.id, v);
    }
    const cost = tameCost(m, this.human, u);
    const paid = isBoss(u) && m.boss ? m.boss.tame[this.human] : u.tame;
    const left = cost - Math.floor(paid * cost + 1e-6);
    const can = m.empires[this.human].food >= left;
    const spots = [
      { x: u.huntX, y: u.huntY, text: `+${huntPrize(u).food}`, part: u.hunt, ok: true, color: 0xb4603f },
      { x: u.tameX, y: u.tameY, text: `-${left}`, part: paid, ok: can, color: 0xc2185b },
    ];
    spots.forEach((s, i) => {
      this.opening(s.x, s.y, v.covers[i]);
      const above = this.covered(v.covers[i]);
      const on = above ? this.front : this.lines;
      if (above) this.ring(s.x, s.y, 1.04, 1, 0xfff8e7, on);
      const pulse = s.ok ? 1 + Math.sin(this.clock * 2.6 + i * 2) * 0.025 : 0.94;
      v.pads[i].setPosition(s.x * CELL, s.y * CELL).setScale(SCALE * 0.98 * pulse).setDepth(-6).setAlpha(s.ok ? 1 : 0.65);
      v.icons[i].setPosition(s.x * CELL, (s.y - 0.22) * CELL).setScale(SCALE * 1.05 * pulse).setDepth(above ? TOP - 6 : -3).setAlpha(s.ok ? 1 : 0.7);
      v.labels[i].set(s.text, s.x * CELL, (s.y + 0.4) * CELL, 0.6, above ? TOP - 5 : -2, 1, s.ok ? 0xffffff : 0xff8a7a);
      if (s.part > 0) this.ring(s.x, s.y, 0.9, s.part, s.color, on);
    });
    const deep = this.covered(v.covers[1]) ? TOP - 5 : -2;
    v.labels[1].set(spots[1].text, (u.tameX - 0.2) * CELL, (u.tameY + 0.4) * CELL, 0.6, deep, 1, can ? 0xffffff : 0xff8a7a);
    v.icons[2].setPosition((u.tameX + 0.42) * CELL, (u.tameY + 0.4) * CELL).setScale(SCALE * 0.56).setDepth(deep).setAlpha(can ? 1 : 0.8);
  }

  private dropChoice(id: number): void {
    const v = this.choices.get(id);
    if (!v) return;
    for (const img of [...v.pads, ...v.icons]) this.pool.give(img);
    for (const l of v.labels) l.clear();
    this.choices.delete(id);
  }

  // ------------------------------------------------------------ setas

  private drawMarkers(m: Match): void {
    const want: { x: number; y: number; tint: number; size?: number }[] = [];
    const me = this.human >= 0 ? heroOf(m, this.human) : null;
    if (this.guide) want.push({ x: this.guide.x, y: this.guide.y, tint: this.guide.flee ? SAFE : 0xffffff, size: this.guide.flee ? 1.7 : 1 });
    if (this.human >= 0) {
      let alerts = 0;
      for (const s of m.sites) {
        if (s.owner !== this.human || m.tick - s.lastHit > 40 || this.onScreen(s.x, s.y, 0) || alerts >= 2) continue;
        alerts++;
        want.push({ x: s.x, y: s.y, tint: 0xff5a5a });
      }
    }
    while (this.markers.length > want.length) this.pool.give(this.markers.pop()!);
    while (this.markers.length < want.length) this.markers.push(this.pool.take('arrow'));
    const v = this.cameras.main.worldView;
    const pad = CELL * 1.1;
    // O topo da tela é do placar: a seta para um pouco antes.
    const head = v.height * 0.27;
    want.forEach((w, i) => {
      const img = this.markers[i];
      const bounce = (1 + Math.sin(this.clock * 3)) * 0.1;
      const wx = w.x * CELL;
      const wy = w.y * CELL;
      // Chegou no lugar: a seta some para não tampar o rosto do herói.
      const near = me ? clamp((Math.hypot(w.x - me.x, w.y - me.y) - 1.2) / 0.8, 0, 1) : 1;
      img.setDepth(TOP + 20).setTint(w.tint).setAlpha(near);
      if (wx > v.x + pad && wx < v.right - pad && wy > v.y + head && wy < v.bottom - pad) {
        img.setRotation(0).setPosition(wx, wy - (1.05 + bounce) * CELL).setScale(SCALE * (w.size ?? 1));
        return;
      }
      const cx = v.centerX;
      const cy = v.centerY;
      const dx = wx - cx;
      const dy = wy - cy;
      const tx = (v.width / 2 - pad) / Math.max(1, Math.abs(dx));
      const ty = (dy < 0 ? v.height / 2 - head : v.height / 2 - pad) / Math.max(1, Math.abs(dy));
      const k = Math.min(tx, ty);
      const a = Math.atan2(dy, dx);
      img
        .setRotation(a - Math.PI / 2)
        .setPosition(cx + dx * k - Math.cos(a) * bounce * CELL, cy + dy * k - Math.sin(a) * bounce * CELL)
        .setScale(SCALE * 1.05 * (w.size ?? 1));
    });
  }

  // ------------------------------------------------------------ resposta a cada evento da partida

  private react(events: readonly SimEvent[]): void {
    const m = this.session!.match;
    const g = this.ground!;
    const mine = (e: number) => e === this.human && this.human >= 0;
    for (const e of events) {
      switch (e.type) {
        case 'claim':
          g.spread(e.cells, e.empire, e.x, e.y, e.wave);
          if (!e.wave && this.onScreen(e.x, e.y, 3)) this.claimWave(e.empire, e.x, e.y);
          break;
        case 'free':
          g.spread(e.cells, NEUTRAL, e.x, e.y);
          break;
        case 'postDown': {
          const s = m.sites[e.site];
          if (!this.onScreen(s.x, s.y, 2)) break;
          this.fx.dust(s.x, s.y, true, depthAt(s.y + 0.4));
          this.fx.burst('chipWood', s.x, s.y - 0.5, 14, { speed: 3.2, up: 3.4, gravity: 9, life: 0.7, from: 1.3, to: 0.4 });
          if (mine(e.by) || mine(e.empire)) this.shake(0.3);
          break;
        }
        case 'gather': {
          const n = m.nodes[e.node];
          this.lungeTo(e.unit, n.x, true);
          this.nodeShake[n.id] = 1;
          if (e.depleted) this.scenery.dress(this.nodes[n.id], nodeFrame(m, n, false));
          if (!this.onScreen(n.x, n.y)) break;
          this.fx.burst(CHIP[n.kind], n.x, n.y - 0.4, 3, { speed: 1.5, up: 2.6, gravity: 9, life: 0.45, from: 1, to: 0.5 });
          if (mine(e.empire)) this.fx.number(`+${e.amount}`, n.x, n.y - 1.1, `i-${n.kind}`, e.extra ? 0.8 : 0.58, e.extra ? 0xa8f08a : 0xffffff);
          break;
        }
        case 'regrow': {
          const n = m.nodes[e.node];
          this.scenery.dress(this.nodes[n.id], nodeFrame(m, n, true));
          this.nodeShake[n.id] = 1;
          break;
        }
        case 'pay': {
          const h = heroOf(m, e.empire);
          if (this.onScreen(e.x, e.y)) this.fx.fly(`i-${e.kind}`, h.x, h.y - 0.9, e.x, e.y, 0.26, 0.7);
          break;
        }
        case 'built': {
          const s = m.sites[e.site];
          if (!this.onScreen(s.x, s.y)) break;
          this.fx.dust(s.x, s.y + 0.2, true, depthAt(s.y + 0.4));
          if (mine(e.empire)) {
            this.shake(0.3);
            this.fx.burst('spark', s.x, s.y - 0.8, 10, { speed: 3.4, up: 1.2, life: 0.6, from: 1, to: 0.1 });
          }
          break;
        }
        case 'loot':
          if (mine(e.empire)) this.fx.number(`+${e.coin}`, e.x, e.y - 1.4, 'i-coin', 0.9);
          else if (mine(e.from)) this.fx.number(`-${e.coin}`, e.x, e.y - 1.4, 'i-coin', 0.8, 0xff8a7a);
          if (this.onScreen(e.x, e.y)) {
            const h = heroOf(m, e.empire);
            for (let k = 0; k < Math.min(6, e.coin); k++) this.fx.fly('i-coin', e.x, e.y - 0.6, h.x, h.y - 0.7, 0.32 + k * 0.05, 0.9);
          }
          break;
        case 'house':
          this.fx.dust(e.x, e.y + 0.2, true);
          if (this.onScreen(e.x, e.y)) this.fx.burst('spark', e.x, e.y - 1, 18, { speed: 4.2, up: 1.6, life: 0.8, from: 1.3, to: 0.1 });
          if (mine(e.empire)) {
            this.shake(0.4);
            this.zoomKick = 0.14;
          }
          break;
        case 'wall':
          if (mine(e.empire)) this.shake(0.4);
          for (const w of m.walls) if (w.empire === e.empire && w.id % 3 === 0 && this.onScreen(w.x, w.y)) this.fx.dust(w.x, w.y);
          break;
        case 'hitWall': {
          const v = this.walls.get(e.wall);
          if (v && v.shake <= 0) v.shake = 1;
          const w = m.walls.find((k) => k.id === e.wall);
          if (w) this.chips(wallMaterial(m, w), w.x, w.y - 0.3, wear(w.hp, w.maxHp) > wear(w.hp + e.damage, w.maxHp), e.hero && mine(e.by));
          break;
        }
        case 'wallDown':
          if (this.onScreen(e.x, e.y)) {
            this.fx.dust(e.x, e.y, true);
            this.shake(0.25);
          }
          break;
        case 'towerDown':
          this.fx.dust(m.sites[e.site].x, m.sites[e.site].y - 0.5, true);
          if (mine(e.by) || mine(e.empire)) this.shake(0.4);
          break;
        case 'arrow': {
          const u = m.byId.get(e.unit);
          if (e.power && this.onScreen(e.x, e.y, 3)) this.land(e.power, e.x, e.y);
          else if (u && this.onScreen(u.x, u.y, 4)) this.fx.fly('arrowShot', u.x + u.face * 0.5, u.y - 0.5, e.x, e.y - 0.4, 0.14, 0.12, true);
          if (u) this.lungeTo(e.unit, e.x);
          break;
        }
        case 'wrongTool': {
          const n = m.nodes[e.node];
          this.nodeShake[n.id] = Math.max(this.nodeShake[n.id], 0.35);
          if (mine(e.empire)) this.fx.number('!', n.x, n.y - 1.1, 'i-axe', 0.8, 0xffe08a);
          break;
        }
        case 'dash': {
          const v = this.units.get(m.empires[e.empire].heroId);
          if (v) v.rush = RUSH_SEC;
          if (this.onScreen(e.x, e.y, 2)) this.fx.burst('puff', e.x - e.dx * 0.3, e.y + 0.05, 7, { speed: 1.4, up: 0.5, life: 0.4, from: 0.9, to: 0.1 });
          break;
        }
        case 'mount': {
          const h = heroOf(m, e.empire);
          const v = this.units.get(h.id);
          if (v) v.hop = e.thrown ? 0.7 : 0.35;
          if (this.onScreen(h.x, h.y)) this.fx.dust(h.x, h.y, e.thrown);
          break;
        }
        case 'shark':
          if (e.stage === 'eat') this.eaten = m.empires[e.empire].heroId;
          if (!this.onScreen(e.x, e.y, 4)) break;
          if (e.stage === 'near') this.wake.add(e.x, e.y, 1.6, 1.2);
          else {
            this.fx.burst('flake', e.x, e.y, e.stage === 'eat' ? 26 : 16, { speed: 3.4, up: 4, gravity: 9, life: 0.8, from: 2, to: 0.4 });
            for (const r of [2.4, 1.6, 0.9]) this.wake.add(e.x, e.y + 0.1, r, 1.4);
          }
          // O barco vira lascas; do herói só fica o susto.
          if (e.stage === 'eat') {
            this.fx.burst('chipWood', e.x, e.y - 0.2, 14, { speed: 3.4, up: 3.8, gravity: 9, life: 0.9, from: 1.5, to: 0.5 });
            if (mine(e.empire)) this.shake(0.35);
          }
          break;
        case 'raft':
          if (!this.onScreen(e.x, e.y)) break;
          this.fx.burst('flake', e.x, e.y, 14, { speed: 2.4, up: 2.4, gravity: 8, life: 0.6, from: 1.6, to: 0.4 });
          this.wake.add(e.x, e.y + 0.2, 1.7, 1.2);
          this.wake.add(e.x, e.y + 0.2, 1.1, 0.8);
          break;
        case 'road':
          for (const c of e.cells) {
            this.layRoad(c);
            const x = (c % m.map.w) + 0.5;
            const y = Math.floor(c / m.map.w) + 0.5;
            if (this.onScreen(x, y)) this.fx.burst('puff', x, y, 1, { speed: 0.6, up: 0.4, life: 0.5, from: 1, to: 0.1 });
          }
          break;
        case 'bridge': {
          this.layBridge(m, e.bridge);
          for (const p of m.map.bridges[e.bridge].pads) if (this.onScreen(p.x, p.y, 2)) this.fx.dust(p.x, p.y, true);
          break;
        }
        case 'ram':
          if (this.onScreen(e.x, e.y)) this.fx.dust(e.x, e.y, true);
          break;
        case 'ramHit': {
          for (const r of m.rams) {
            const v = this.rams.get(`${r.foe}:${r.x}:${r.y}`);
            const near = (r.x - e.x) * (r.x - e.x) + (r.y - e.y) * (r.y - e.y) < 9;
            if (v && near) v.push = 1;
          }
          if (this.onScreen(e.x, e.y)) this.fx.burst('chipStone', e.x, e.y - 0.4, 8, { speed: 2.6, up: 3, gravity: 9, life: 0.5, from: 1.2, to: 0.4 });
          break;
        }
        case 'feast':
          for (const u of m.units) {
            const v = this.units.get(u.id);
            if (v && u.owner === e.empire && u.kind !== 'hero') v.hop = 0.35 + (u.id % 5) * 0.05;
          }
          if (this.onScreen(e.x, e.y)) this.fx.burst('ember', e.x, e.y - 0.6, 20, { speed: 3, up: 2, gravity: 2, life: 0.9, from: 1.8, to: 0.3 });
          break;
        case 'elite':
          for (const u of m.units) {
            if (u.owner !== e.empire || u.kind !== 'soldier' || !u.alive || !this.onScreen(u.x, u.y)) continue;
            const v = this.units.get(u.id);
            if (v) v.hop = 0.35 + (u.id % 5) * 0.05;
            this.fx.burst('spark', u.x, u.y - 0.6, 4, { speed: 2.2, up: 1.8, life: 0.7, from: 1, to: 0.1 });
          }
          break;
        case 'evolve': {
          const v = this.units.get(e.unit);
          if (v) {
            v.born = 0;
            v.hop = 0.7;
          }
          if (this.onScreen(e.x, e.y)) this.fx.burst('spark', e.x, e.y - 0.6, 18, { speed: 3.4, up: 1.8, life: 0.8, from: 1.3, to: 0.1 });
          break;
        }
        case 'power': {
          const what = powerOf(e.power);
          const hero = m.empires[e.empire].heroId;
          const inside = (p: { x: number; y: number }, r: number) => (p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y) <= r * r;
          // Quem ficou preso leva o desenho do que prendeu.
          if (what.durationSec > 0 && what.kind === 'blow') for (const u of m.units) if (u.alive && u.frozenUntil > m.tick && inside(u, what.radius + 0.5)) this.holds.set(u.id, holdOf(e.power));
          if (!this.onScreen(e.x, e.y, 6)) break;
          const reach = what.radius || 7;
          const pals = m.units.filter((u) => u.alive && u.owner === e.empire && u.rider < 0 && inside(u, reach) && this.onScreen(u.x, u.y));
          const foes: { x: number; y: number }[] =
            what.kind === 'mend'
              ? [...m.sites.filter((s) => s.owner === e.empire && s.level > 0 && inside(s, reach)), ...m.walls.filter((w, i) => w.empire === e.empire && i % 3 === 0 && inside(w, reach))]
              : what.kind === 'befriend'
                ? m.units.filter((u) => u.alive && u.kind === 'beast' && u.owner === NEUTRAL && u.mood === 'weak' && inside(u, reach))
                : m.units.filter((u) => u.alive && u.owner !== e.empire && inside(u, reach + 0.5));
          this.spells.cast(e.power, e.x, e.y, e.radius, hero, foes.map(spotOf), pals.map(spotOf));
          if (!what.warns && what.radius > 0) this.pulses.push({ x: e.x, y: e.y, r: e.radius, age: 0, color: colorOf(e.power) });
          this.lungeTo(hero, e.x + 1);
          if (e.power === 'pulo') {
            const v = this.units.get(hero);
            if (v) v.hop = 0.35;
          }
          if (what.kind === 'heal' && mine(e.empire)) this.fx.number(`+${what.amount}`, e.x, e.y - 2.1, 'i-heart', 0.95, 0xa8f08a);
          if (what.wreck && mine(e.empire)) this.shake(0.4);
          break;
        }
        case 'income':
          if (mine(e.empire) && this.onScreen(m.sites[e.site].x, m.sites[e.site].y)) {
            this.fx.number('+1', m.sites[e.site].x, m.sites[e.site].y - 1.3, `i-${e.kind}`, 0.42);
          }
          break;
        case 'hit':
          this.struck(m, e);
          break;
        case 'hitSite': {
          const s = m.sites[e.site];
          const v = this.sites[s.id];
          // Muitos golpes juntos não podem virar tremedeira: um balanço por vez.
          if (v.shake <= 0) v.shake = 1;
          this.chips(siteMaterial(m, s), s.x, s.y - 0.6, wear(s.hp, s.maxHp) > wear(s.hp + e.damage, s.maxHp), e.hero && mine(e.by));
          break;
        }
        case 'bolt':
          if (!this.onScreen(e.x, e.y, 4)) break;
          for (const p of e.to) {
            this.zap(e.x, e.y, p.x, p.y, e.storm);
            this.fx.burst('spark', p.x, p.y - 0.6, 5, { speed: 2.6, up: 0.8, life: 0.35, from: 0.9, to: 0.1, tint: e.storm ? 0xcdb0ff : 0xffe27a });
          }
          break;
        case 'blast':
          if (!this.onScreen(e.x, e.y, 2)) break;
          this.pulses.push({ x: e.x, y: e.y, r: e.radius, age: 0, color: 0xff7a2b });
          this.fx.burst('ember', e.x, e.y - 0.4, 9, { speed: 3.2, up: 2, gravity: 4, life: 0.5, from: 2.4, to: 0.4 });
          if (e.fireworks) for (const tint of [0xff6a7d, 0xffd84f, 0x6fd0ff]) this.fx.burst('spark', e.x, e.y - 0.9, 6, { speed: 4.4, up: 2.6, gravity: 5, life: 0.75, from: 1.1, to: 0.2, tint });
          break;
        case 'drain': {
          const u = m.byId.get(e.unit);
          if (u && this.onScreen(e.x, e.y)) this.fx.fly('drop', e.x, e.y - 0.7, u.x, u.y - 0.7, 0.3, 0.5);
          break;
        }
        case 'chance': {
          const v = this.units.get(m.empires[e.empire].heroId);
          if (v) v.hop = 0.5;
          if (!this.onScreen(e.x, e.y, 2)) break;
          this.pulses.push({ x: e.x, y: e.y, r: 2.4, age: 0, color: 0xffd84f });
          this.fx.burst('heart', e.x, e.y - 0.7, 8, { speed: 2.4, up: 2.6, gravity: 2, life: 0.9, from: 1.2, to: 0.3 });
          this.fx.burst('spark', e.x, e.y - 0.7, 12, { speed: 3.8, up: 1, life: 0.6, from: 1.2, to: 0.1, tint: 0xffe27a });
          break;
        }
        case 'relic': {
          const h = heroOf(m, e.empire);
          if (h.alive && this.onScreen(h.x, h.y)) this.fx.burst('spark', h.x, h.y - 0.8, 12, { speed: 3.4, up: 1.4, life: 0.6, from: 1.1, to: 0.1, tint: parseInt(RELICS[e.relic].color.slice(1), 16) });
          if (!mine(e.empire)) this.fx.fly(`i-r-${e.relic}`, h.x, h.y - 1.2, h.x, h.y - 2.6, 0.6, 0.6);
          break;
        }
        case 'merchant':
          if (this.onScreen(e.x, e.y)) this.fx.dust(e.x, e.y);
          break;
        case 'orb': {
          const h = heroOf(m, e.empire);
          if (!this.onScreen(e.x, e.y)) break;
          this.pulses.push({ x: e.x, y: e.y, r: 1.6, age: 0, color: 0xb78bff });
          this.fx.burst('spark', e.x, e.y - 0.7, 14, { speed: 3.4, up: 1.6, life: 0.6, from: 1.2, to: 0.1, tint: 0xc9a6ff });
          // O desenho do poder sobe da cabeça de quem pegou: dá para ver o que o rival ganhou.
          this.fx.fly(`i-p-${powerOf(e.power ?? m.empires[e.empire].power).icon}`, h.x, h.y - 1.2, h.x, h.y - 2.8, 0.7, 0.6);
          break;
        }
        case 'orbBorn':
          if (this.onScreen(e.x, e.y)) this.fx.burst('spark', e.x, e.y - 0.5, 8, { speed: 2, up: 1, life: 0.5, from: 1, to: 0.1 });
          break;
        case 'armed':
          this.pulses.push({ x: e.x, y: e.y, r: 2.6, age: 0, color: 0xffc21a });
          this.fx.burst('spark', e.x, e.y - 0.9, 26, { speed: 4.6, up: 2.2, life: 0.8, from: 1.5, to: 0.1 });
          this.shake(0.25);
          break;
        case 'sweep':
          if (this.onScreen(e.x, e.y)) this.pulses.push({ x: e.x, y: e.y, r: SWEEP.radius, age: 0.12, color: 0xfff4d6 });
          break;
        case 'trade': {
          const h = heroOf(m, e.empire);
          if (!this.onScreen(e.x, e.y)) break;
          this.fx.burst('spark', e.x, e.y - 0.4, 9, { speed: 3, up: 1.2, life: 0.5, from: 1, to: 0.1 });
          if (e.ware === 'heal') this.fx.burst('heart', h.x, h.y - 0.7, 12, { speed: 2.8, up: 2.4, gravity: 2, life: 0.9, from: 1.2, to: 0.3 });
          else if (e.ware === 'trade') {
            for (let k = 0; k < 5; k++) this.fx.fly(`i-${e.kind}`, e.x, e.y - 0.3, h.x, h.y - 0.7, 0.32 + k * 0.05, 0.9);
            if (mine(e.empire)) this.fx.number(`+${e.amount}`, e.x, e.y - 1, `i-${e.kind}`, 0.9);
          }
          break;
        }
        case 'tide':
          this.scenery.soak(e.cells);
          break;
        case 'impact':
          this.storm.hear(m, e, this.human);
          if (this.onScreen(e.x, e.y, 2)) this.pulses.push({ x: e.x, y: e.y, r: e.radius * 1.3, age: 0, color: 0xff7a2b });
          break;
        case 'crash': {
          const v = m.boss ? this.units.get(m.boss.unit) : undefined;
          if (v && this.clock - v.slam > 0.5) v.slam = this.clock;
          if (!this.onScreen(e.x, e.y, 2)) break;
          this.pulses.push({ x: e.x, y: e.y, r: e.radius * 1.15, age: 0, color: BOSS_LIGHT[e.boss] });
          // O especial já deixa a lâmina, o espinho ou o fogo no lugar: poeira por cima esconderia o desenho.
          if (!e.special) this.fx.dust(e.x, e.y, true);
          this.fx.burst(BOSS_CHIP[e.boss], e.x, e.y - 0.2, e.special ? 6 : 18, { speed: 4.6, up: 3.2, gravity: 9, life: 0.7, from: 1.8, to: 0.4 });
          if (e.special && BOSS_STAKE[e.boss]) {
            const big = e.radius * (e.boss === 'brasa' ? 0.98 : 0.9);
            const img = this.pool.take(BOSS_STAKE[e.boss]!);
            img.setPosition(e.x * CELL, (e.y + 0.3) * CELL).setDepth(depthAt(e.y + 0.3)).setAlpha(1).setAngle(0).setFlipX(this.stakes.length % 2 === 0).setScale(SCALE * big, 0.01);
            this.stakes.push({ img, at: this.clock, big });
          }
          // Na fila do especial só a última pancada balança a tela.
          if (!e.special || m.boss?.mark === null) this.shake(0.35);
          break;
        }
        case 'bossFury':
          if (!this.onScreen(e.x, e.y, 3)) break;
          for (const r of [3.4, 5.4]) this.pulses.push({ x: e.x, y: e.y, r, age: 0, color: 0xff3b3b });
          this.fx.burst('ember', e.x, e.y - 1.6, 30, { speed: 5, up: 4, gravity: 3, life: 1.1, from: 1.9, to: 0.3 });
          break;
        case 'bossBorn':
          if (!this.onScreen(e.x, e.y, 3)) break;
          this.pulses.push({ x: e.x, y: e.y, r: 5, age: 0, color: BOSS_LIGHT[e.boss] });
          for (const dx of [-1, 0, 1]) this.fx.dust(e.x + dx, e.y, true);
          this.fx.burst(BOSS_CHIP[e.boss], e.x, e.y - 0.5, 26, { speed: 5.4, up: 5, gravity: 10, life: 1, from: 2, to: 0.5 });
          break;
        case 'bossWeak':
          if (this.onScreen(e.x, e.y, 3)) this.fx.burst('spark', e.x, e.y - 1.6, 24, { speed: 4, up: 2.4, life: 0.9, from: 1.5, to: 0.2 });
          break;
        case 'bossOver':
          if (e.how === 'gone' && this.onScreen(e.x, e.y, 3)) for (const dx of [-1, 0, 1]) this.fx.dust(e.x + dx, e.y, true);
          break;
        case 'bossShare': {
          const h = heroOf(m, e.empire);
          if (mine(e.empire)) this.fx.number(`+${e.coin}`, h.x, h.y - 2, 'i-coin', 1);
          break;
        }
        case 'item':
          if (!this.onScreen(e.x, e.y)) break;
          this.pulses.push({ x: e.x, y: e.y, r: 2.4, age: 0, color: parseInt(ITEMS[e.item].color.slice(1), 16) });
          this.fx.burst('spark', e.x, e.y - 0.8, 14, { speed: 3.4, up: 2, life: 0.7, from: 1.2, to: 0.1, tint: parseInt(ITEMS[e.item].color.slice(1), 16) });
          if (e.item === 'pocao') this.fx.burst('heart', e.x, e.y - 0.7, 12, { speed: 2.8, up: 2.4, gravity: 2, life: 0.9, from: 1.2, to: 0.3 });
          break;
        case 'hoardFree':
        case 'hoardOpen':
        case 'hoardGone': {
          if (!this.onScreen(e.x, e.y, 2)) break;
          const won = e.type === 'hoardOpen';
          if (e.type === 'hoardFree') this.fx.burst('chipStone', e.x, e.y - 0.8, 14, { speed: 3.6, up: 3, gravity: 8, life: 0.7, from: 1.4, to: 0.5, tint: 0xb9c1d6 });
          else this.fx.dust(e.x, e.y, true);
          if (won) {
            this.pulses.push({ x: e.x, y: e.y, r: 4, age: 0, color: 0xffc21a });
            for (const piece of ['i-coin', 'spark']) this.fx.burst(piece, e.x, e.y - 0.9, 16, { speed: 4.4, up: 4, gravity: 8, life: 1, from: piece === 'spark' ? 1.5 : 0.7, to: 0.3 });
          }
          break;
        }
        case 'rare': {
          if (!this.onScreen(e.x, e.y)) break;
          const tint = parseInt(RARES[e.item].color.slice(1), 16);
          this.pulses.push({ x: e.x, y: e.y, r: 3.2, age: 0, color: tint });
          this.fx.burst('spark', e.x, e.y - 0.8, 26, { speed: 4.8, up: 2.6, gravity: 3, life: 0.9, from: 1.5, to: 0.2, tint });
          break;
        }
        case 'fly':
        case 'breath':
        case 'rise':
        case 'call':
        case 'shipAim':
        case 'shipHit':
        case 'shipTaken':
        case 'gate':
        case 'tatu':
        case 'tatuGone':
          this.wonders.hear(m, e, this.human);
          break;
        case 'flew':
        case 'swept':
        case 'gift':
          this.storm.hear(m, e, this.human);
          break;
        case 'tossed': {
          const v = this.units.get(e.unit);
          if (v) v.whirl = v.hop = WHIRL_SEC;
          break;
        }
        case 'spin': {
          const h = heroOf(m, e.empire);
          this.pulses.push({ x: h.x, y: h.y, r: 3, age: 0, color: 0xffc21a });
          for (const tint of [0xff6a7d, 0xffd84f, 0x6fd0ff]) this.fx.burst('spark', h.x, h.y - 1, 10, { speed: 4.6, up: 2.8, gravity: 4, life: 0.9, from: 1.3, to: 0.2, tint });
          break;
        }
        case 'wave':
          this.pulses.push({ x: e.x, y: e.y, r: 7, age: 0, color: parseInt(this.looks[e.empire].color.slice(1), 16) });
          break;
        case 'shot': {
          const s = m.sites[e.site];
          if (this.onScreen(s.x, s.y, 4)) this.fx.fly('dart', s.x, s.y - 1.4, e.x, e.y - 0.4, 0.16, 0.25, true);
          break;
        }
        case 'down':
          this.topple(m, e);
          if (mine(e.empire) && e.kind === 'hero') this.shake(0.6);
          break;
        case 'hunt':
          this.fx.dust(e.x, e.y - 0.4);
          if (mine(e.empire)) {
            this.fx.number(`+${e.food}`, e.x, e.y - 1, 'i-food', 1);
            this.fx.number(`+${e.coin}`, e.x, e.y - 0.3, 'i-coin', 0.8);
          }
          if (this.onScreen(e.x, e.y)) {
            const h = heroOf(m, e.empire);
            for (let k = 0; k < 6; k++) this.fx.fly(k % 2 ? 'i-coin' : 'i-food', e.x, e.y - 0.4, h.x, h.y - 0.7, 0.34 + k * 0.06, 0.9);
          }
          break;
        case 'tame': {
          const v = this.units.get(e.unit);
          if (v) v.hop = 1.05;
          if (!mine(e.empire)) break;
          this.slowLeft = 0.75;
          this.zoomKick = 0.22;
          this.fx.burst('heart', e.x, e.y - 0.8, 16, { speed: 3.2, up: 2.6, gravity: 2, life: 1.1, from: 1.3, to: 0.3 });
          this.fx.burst('spark', e.x, e.y - 0.5, 10, { speed: 4.5, up: 0.6, life: 0.6, from: 1.2, to: 0.1 });
          break;
        }
        case 'eliminated':
          if (this.onScreen(e.x, e.y)) this.shake(0.8);
          this.collapse(m, e.empire, e.by, e.x, e.y);
          break;
        default:
          break;
      }
    }
    this.onEvents(events);
  }

  /** Alguém apanhou: cara de dor para todos, e o peso inteiro só no golpe da pessoa ou no que ela leva. */
  private struck(m: Match, e: Extract<SimEvent, { type: 'hit' }>): void {
    const u = m.byId.get(e.unit);
    const v = this.units.get(e.unit);
    if (e.by >= 0 && !e.relic) this.lungeTo(e.by, u?.x ?? v?.x ?? e.x);
    if (!v) return;
    // Quem caiu de vez já saiu da lista da regra: vale onde o corpo está desenhado.
    const x = u?.x ?? v.x;
    const y = u?.y ?? v.y;
    const hero = this.human >= 0 ? m.empires[this.human].heroId : -9;
    const given = e.by === hero && !e.relic;
    const taken = e.unit === hero;
    const maxHp = u?.maxHp ?? e.damage;
    const last = !u || !u.alive || u.hp <= 0;
    const strong = last || e.damage >= maxHp * FEEL.blow.heavyPart || (given && m.empires[this.human].armed);
    // Um clarão curto, no máximo três por segundo: apanhar de muitos não pode virar pisca-pisca.
    if (v.calm <= 0) {
      v.flash = 0.12;
      v.calm = 0.33;
      v.lit = given;
      if (!this.still) {
        const d = Math.hypot(x - e.x, y - e.y) || 1;
        v.kick = 1;
        v.kickX = (x - e.x) / d;
        v.kickY = (y - e.y) / d;
        v.heft = given || taken ? (strong ? FEEL.blow.heavy : 1) : FEEL.blow.others;
      }
    }
    // No chefe vinte batem ao mesmo tempo: ele faz a careta de vez em quando, e no resto continua com cara de chefe.
    if (v.pain <= -(u && isBoss(u) ? FEEL.pain.bossRestSec : FEEL.pain.restSec)) v.pain = FEEL.pain.sec;
    if (!this.onScreen(x, y)) return;
    if (e.relic === 'espinhos') this.fx.burst('thorn', x, y - 0.5, 6, { speed: 2.4, up: 1.6, gravity: 5, life: 0.45, from: 1.5, to: 0.6 });
    else if (e.relic === 'rastro') this.fx.burst('ember', x, y - 0.4, 3, { speed: 1, up: 1.8, life: 0.45, from: 2, to: 0.3 });
    const text = String(Math.max(1, Math.round(e.damage)));
    if (e.by === hero) {
      const tall = u?.giant ? bulk(u) : 1;
      if (given) this.blows.strike(u?.kind === 'beast' ? u.species : (u?.kind ?? 'soldier'), x + clamp((e.x - x) * 0.15, -0.3, 0.3), y - 0.6 * tall, x >= e.x ? 1 : -1, strong, depthAt(Math.max(e.y + ABOVE, y) + 0.12) - 0.03);
      this.fx.number(text, x, y - 1.2 * tall, null, strong ? 0.78 : 0.56, strong ? 0xffb03a : 0xffe08a);
    } else if (taken) {
      this.ache += e.damage;
      this.shake(0.1);
    }
  }

  /** O que a pessoa levou sai somado, de tempo em tempo: muitos batendo juntos viram um número que dá para ler. */
  private acheOut(m: Match, dt: number): void {
    this.acheWait -= dt;
    if (this.ache <= 0 || this.acheWait > 0 || this.human < 0) return;
    const h = heroOf(m, this.human);
    this.fx.number(String(Math.max(1, Math.round(this.ache))), h.x, h.y - 1.6, null, this.ache >= h.maxHp * FEEL.blow.heavyPart ? 0.78 : 0.6, 0xff8a7a);
    this.ache = 0;
    this.acheWait = FEEL.blow.sumSec;
  }

  /** Quem cai é jogado para longe de quem bateu, e a poeira marca onde ele parou. */
  private topple(m: Match, e: Extract<SimEvent, { type: 'down' }>): void {
    const v = this.units.get(e.unit);
    if (!this.onScreen(e.x, e.y)) return;
    if (e.unit === this.eaten) {
      this.eaten = -1;
      return;
    }
    const from = m.byId.get(e.foe) ?? (e.by >= 0 ? heroOf(m, e.by) : null);
    const dir = v && v.kick > 0 && v.kickX ? Math.sign(v.kickX) : from ? (e.x >= from.x ? 1 : -1) : 1;
    const hero = e.kind === 'hero';
    if (v?.body && this.blows.knock(v.body, v.ouch, dir, hero)) v.body = null;
    else this.fx.dust(e.x, e.y - 0.4, hero);
    if (!hero) return;
    // Herói que cai tem fecho: onda na cor de quem derrubou e faíscas.
    this.fx.dust(e.x, e.y - 0.1);
    this.pulses.push({ x: e.x, y: e.y, r: 2.6, age: 0, color: e.by >= 0 ? parseInt(this.looks[e.by].color.slice(1), 16) : 0xfff4d6 });
    if (e.empire === this.human || e.by === this.human) this.fx.burst('spark', e.x, e.y - 0.7, 16, { speed: 4.6, up: 2.6, gravity: 5, life: 0.75, from: 1.4, to: 0.2, tint: 0xffe27a });
  }

  /** Guarda o desenho da casa para ela cair devagar: na regra ela já não existe. */
  private collapse(m: Match, empire: number, by: number, x: number, y: number): void {
    if (!this.onScreen(x, y, 3)) return;
    const color = (id: number) => parseInt(this.looks[id].color.slice(1), 16);
    this.falls.start(`house${empire}-${m.empires[empire].house}`, x, y, depthAt(y + 0.35) + 0.1, color(empire));
    const c = FEEL.fall;
    const site = m.sites.find((s) => s.x === x && s.y === y);
    if (site) this.sites[site.id].late = AUDIO.fallSec * 0.7;
    // A cor de quem derrubou sai de dentro da poeira.
    if (by >= 0) this.pulses.push({ x, y, r: c.wave, age: -c.prepSec, color: color(by) }, { x, y, r: c.wave * 0.7, age: -c.prepSec - FEEL.gain.waveGapSec, color: 0xfff4d6 });
    if (by === this.human || empire === this.human) this.breath = FEEL.breath.sec;
    if (!m.wave) this.cheers.push({ empire: by, x, y, wait: AUDIO.fallSec + AUDIO.hushSec });
  }

  private lungeTo(unit: number, x: number, toil = false): void {
    const v = this.units.get(unit);
    const u = this.session!.match.byId.get(unit);
    if (!v || !u) return;
    v.lunge = 1;
    v.toil = toil;
    v.lungeX = x >= u.x ? 1 : -1;
  }
}

/** Cor das lascas: madeira já é pintada; pedra clara; torre de barro; muralha escura. */
const CHIP_TINT: Record<Material, number> = { wood: 0xffffff, stone: 0xffffff, tower: 0xf0b48a, wall: 0xc9bbe6 };
const CHIP: Record<ResourceKind, string> = { wood: 'chipWood', stone: 'chipStone', food: 'chipFood' };

function nodeFrame(m: Match, n: ResourceNode, full: boolean): string {
  if (!full) return n.kind === 'wood' ? 'stump' : n.kind === 'stone' ? 'rubble' : 'twig';
  const biome = m.map.biome[Math.floor(n.y) * m.map.w + Math.floor(n.x)];
  return `${n.kind === 'wood' ? 'tree' : n.kind === 'stone' ? 'rock' : 'bush'}${biome}-${n.id % 2}`;
}
/** Tamanho do animal na tela: gigante solto é enorme, e domado encolhe um pouco para não cobrir o herói. */
function bulk(u: Unit): number {
  if (!u.giant) return SPECIES[u.species].fera ? (u.owner === NEUTRAL ? FERA_SIZE : FERA_SIZE * 0.88) : 1;
  const wild = u.owner === NEUTRAL;
  return isBoss(u) ? (wild ? (u.species === 'kraken' ? 1.75 : 1.6) : u.species === 'kraken' ? 0.88 : 1.05) : wild ? GIANT.size : GIANT.size * 0.86;
}
/** Altura do lombo de cada chefe domado, em vezes o tamanho dele. */
const BOSS_SEAT: Record<BossId, number> = { colosso: 1.75, geleira: 1.8, brasa: 1.28, kraken: 2.45, verme: 1.5 };
const BOSS_LIGHT: Record<BossId, number> = { colosso: 0xffb02e, geleira: 0x8fdcff, brasa: 0xff7a2b, kraken: 0x5fe0f0, verme: 0xebc27a };
/** O que voa do chão em cada pancada e quando cada chefe levanta. */
const BOSS_CHIP: Record<BossId, string> = { colosso: 'chipStone', geleira: 'flake', brasa: 'ember', kraken: 'flake', verme: 'chipStone' };
/** O que brota do chão no golpe especial de cada um. O Kraken usa os tentáculos, e o Verme, ele mesmo. */
const BOSS_STAKE: Partial<Record<BossId, string>> = { colosso: 'estaca-pedra', geleira: 'estaca-gelo', brasa: 'estaca-fogo' };
const BURROW = 'verme-fundo';
const BOSS_ARMS: Record<BossId, string> = { colosso: 'arma-colosso', geleira: 'arma-geleira', brasa: 'arma-brasa', kraken: 'arma-kraken', verme: BURROW };
const KRAKEN_SEA = ['kraken-mar~0', 'kraken-mar~1', 'kraken-mar~2', 'kraken-mar~3'];
const WORK_VIEW = 9;
const WORK_ICON: Record<WorkKind, string> = { road: 'i-road', bridge: 'i-bridge', ram: 'i-ram', feast: 'i-feast', evolve: 'i-evolve', elite: 'i-elite' };
/** Quanto dura o corpo esticado da arrancada. */
/** Quantas casas para baixo o seu herói continua desenhado por cima do que estiver na frente. */
const ABOVE = 2.6;
/** Nome das peças de quem rema e de quem dorme, prontos para não montar texto a cada quadro. */
const ROW = Array.from({ length: 6 }, (_, i) => `row${i}`);
const ROW_PULL = ROW.map((n) => Array.from({ length: ROWS }, (_, k) => `${n}-${k}`));
const HALO_ROW = Array.from({ length: ROWS }, (_, k) => `haloRow-${k}`);
/** Como cada bicho aparece na água, por império e por quadro. */
const AT_SEA = ROW.map((_, i) => Object.fromEntries(Object.keys(AFLOAT).map((id) => [id, Array.from({ length: SWIM }, (_, k) => `beast${i}-${id}~${k}`)]))) as unknown as Record<SpeciesId, string[]>[];
/** Sombra com aro na cor do império, só dos heróis. */
const RING = Array.from({ length: 6 }, (_, i) => `ring${i}`);
const SOLDIER = Array.from({ length: 6 }, (_, i) => `soldier${i}`);
const ELITE = Array.from({ length: 6 }, (_, i) => `elite${i}`);
const SOLDIER_OUCH = SOLDIER.map((k) => `ai-${k}`);
const ELITE_OUCH = ELITE.map((k) => `ai-${k}`);
/** Passou disto ao abrir uma partida, as folhas de desenho começam de novo. Cada uma são 4 MB na placa de vídeo. */
const PAGES_KEPT = 3;
/** O passo do herói por império e por quadro, e o contorno dele. */
const WALK = Array.from({ length: 6 }, (_, i) => Array.from({ length: STRIDE }, (_, k) => `walk${i}-${k}`));
const HALO_WALK = Array.from({ length: STRIDE }, (_, k) => `haloWalk-${k}`);
const STEPS = WALK.map((w) => [...w, ...HALO_WALK]);
const stepOf = (at: number): number => Math.floor((at / (Math.PI * 2)) * STRIDE) % STRIDE;
const MARCH = new Map([...SOLDIER, ...ELITE].map((k) => [k, [`${k}-0`, `${k}-1`]]));
/** O soldado remando: metade dos quadros do herói, e o descanso por último. */
const CREW = new Map([...SOLDIER, ...ELITE].map((n) => [n, Array.from({ length: ROWS / 2 + 1 }, (_, k) => `${n}-r${k * 2}`)]));
const NAP = Array.from({ length: 6 }, (_, i) => `nap${i}`);
const BED = Array.from({ length: 6 }, (_, i) => `bed${i}`);
const BED_SIZE = 1.06;
/** Uma remada inteira em passos da regra. */
const ROW_TICKS = BALANCE.move.raft.rowSec * TICK_RATE;
const OAR_IN = { speed: 1.5, up: 2.3, gravity: 8, life: 0.5, from: 1.5, to: 0.4 };
const OAR_OUT = { speed: 0.7, up: 1.3, gravity: 7, life: 0.45, from: 1.2, to: 0.4 };
const RUSH_SEC = 0.26;
/** Luz somada ao corpo de quem a pessoa acertou: clareia sem virar branco. */
const GLOW = 0x5c4630;
/** Corpo do tamanho do chefe não pode clarear inteiro a cada pancada: só um sopro de luz. */
const BOSS_GLOW = 0x2e2414;
/** Quanto dura a volta no ar de quem o tornado jogou. */
const WHIRL_SEC = 0.8;
/** A cor de quem está preso: azul só no gelo. */
const HOLD_TINT: Record<HoldId, number> = { gelo: 0x8fd3ff, rede: 0xe6ddd0, armadilha: 0xdcd4e0, gelatina: 0xb4f0a8, farinha: 0xfff4dc, pedra: 0xe0c8b4, cogumelo: 0xd8f0b0 };
const BOLT_SEC = 0.36;
const wareIcon = (p: ShopPad): string => (p.ware === 'relic' ? 'i-relic' : p.ware === 'heal' ? 'i-heart' : `i-${p.kind}`);
const spotOf = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x, y: p.y });
/** Filtra a lista nela mesma, sem criar outra a cada quadro. */
function keep<T>(list: T[], stays: (item: T) => boolean): void {
  let n = 0;
  for (const item of list) if (stays(item)) list[n++] = item;
  list.length = n;
}
function clamp(v: number, min: number, max: number): number {
  return max < min ? (min + max) / 2 : Math.min(max, Math.max(min, v));
}
function depthAt(y: number): number {
  return y * 10;
}
function popScale(k: number): number {
  const s = 1.7;
  const t = k - 1;
  return t * t * ((s + 1) * t + s) + 1;
}
