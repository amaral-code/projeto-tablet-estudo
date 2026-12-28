import { describe, expect, it } from 'vitest';
import { Bot } from '../../src/ai/bot';
import { TICK_RATE } from '../../src/config/balance';
import { BOT_PROFILES } from '../../src/config/bots';
import { BOSS_IDS, SPECIES } from '../../src/config/species';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { bossTime, bossUnit, summon, truce, woundBoss, wormUp } from '../../src/sim/boss';
import { start } from '../../src/sim/disasters';
import { fingerprint, step } from '../../src/sim/match';
import { foundPost } from '../../src/sim/pads';
import { NEUTRAL, WATER, type Match, type Unit } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { newMatch, run, teleport } from './helpers';

const sec = (s: number) => Math.round(s * TICK_RATE);
/** Uma partida com o chefe já de pé, sem desastre para atrapalhar. */
function withBoss(kind = BOSS_IDS[0], seed = 4): { m: Match; boss: Unit } {
  const m = newMatch(seed);
  m.storm.at = Infinity;
  summon(m, kind);
  run(m, sec(m.cfg.boss.warnSec) + 1);
  return { m, boss: bossUnit(m)! };
}
/** Bate nele até ele se render, como se `empire` fizesse tudo sozinho. */
const weaken = (m: Match, boss: Unit, empire = 0) => woundBoss(m, boss, empire, boss.hp - boss.maxHp * 0.05);

describe('chefe secreto', () => {
  it('avisa dez segundos antes, no lugar certo, e só depois levanta do chão', () => {
    const m = newMatch(4);
    m.storm.at = Infinity;
    const b = summon(m, 'colosso');
    expect(m.events.some((e) => e.type === 'bossWarn' && e.x === b.x && e.sec === 10)).toBe(true);
    const early = run(m, sec(10) - 1);
    expect(early.some((e) => e.type === 'bossBorn')).toBe(false);
    const born = run(m, 3).find((e) => e.type === 'bossBorn');
    expect(born).toMatchObject({ boss: 'colosso', x: b.x, y: b.y });
    // Nasce no continente e longe de toda casa.
    expect(m.paths.landAt(b.x, b.y)).toBe(1);
    for (const e of m.empires) {
      const s = m.sites[e.throneSite];
      expect(Math.sqrt((s.x - b.x) ** 2 + (s.y - b.y) ** 2)).toBeGreaterThan(m.cfg.boss.clear - 1);
    }
  });

  it('não aparece em toda partida, e quando aparece é no meio dela', () => {
    const cfg = newMatch(1).cfg;
    const times = Array.from({ length: 400 }, (_, i) => bossTime(cfg, i + 1));
    const comes = times.filter((t) => t.at >= 0);
    expect(comes.length / 400).toBeGreaterThan(0.78);
    expect(comes.length / 400).toBeLessThan(0.92);
    for (const t of comes) {
      expect(t.at).toBeGreaterThanOrEqual(sec(cfg.boss.fromSec[0]));
      expect(t.at).toBeLessThanOrEqual(sec(cfg.boss.fromSec[1]) + 1);
    }
    expect(new Set(comes.map((t) => t.kind)).size).toBe(BOSS_IDS.length);
  });

  it.each(BOSS_IDS)('%s vai de base em base, derruba postos e nunca derruba uma casa', (kind) => {
    const { m, boss } = withBoss(kind);
    // Todos com casa rachada e posto em volta, e ele com tempo de sobra.
    for (const e of m.empires) {
      const home = m.sites[e.throneSite];
      home.hp = home.maxHp * 0.3;
      const near = m.sites.filter((s) => s.kind === 'post' && s.owner === NEUTRAL && (s.x - home.x) ** 2 + (s.y - home.y) ** 2 < 116).slice(0, 2);
      near.forEach((s) => foundPost(m, s, e.id));
    }
    m.boss!.until = Infinity;
    const seen = new Set<number>();
    let lost = 0;
    for (let t = 0; t < 150; t++) {
      for (const e of run(m, TICK_RATE)) if (e.type === 'swept' && e.disaster === null) lost++;
      for (const e of m.empires) {
        const home = m.sites[e.throneSite];
        if ((home.x - boss.x) ** 2 + (home.y - boss.y) ** 2 < 12) seen.add(e.id);
        expect(e.alive).toBe(true);
        expect(home.hp).toBeGreaterThan(0);
      }
    }
    expect(boss.alive).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(3);
    expect(lost).toBeGreaterThan(1);
  }, 120_000);

  it('o pisão avisa no chão antes de cair, e quem sai de baixo não apanha', () => {
    const { m, boss } = withBoss();
    m.boss!.until = Infinity;
    const stay = heroOf(m, 0);
    const flee = heroOf(m, 1);
    let marked = false;
    for (let t = 0; t < sec(6) && !marked; t++) {
      teleport(m, 0, boss.x + 0.8, boss.y + 0.8);
      teleport(m, 1, boss.x - 0.8, boss.y + 0.8);
      marked = run(m, 1).some((e) => e.type === 'stomp');
    }
    expect(marked).toBe(true);
    stay.hp = stay.maxHp;
    flee.hp = flee.maxHp;
    teleport(m, 1, boss.x - 6, boss.y);
    const seen = run(m, sec(m.cfg.boss.stomp.aimSec) + 1);
    expect(seen.some((e) => e.type === 'crash')).toBe(true);
    expect(stay.hp).toBeLessThan(stay.maxHp);
    expect(flee.hp).toBe(flee.maxHp);
  });

  it('perto dele ninguém bate em ninguém: todos batem nele', () => {
    const { m, boss } = withBoss();
    m.boss!.until = Infinity;
    m.boss!.nextAt = Infinity;
    for (const i of [0, 1]) teleport(m, i, boss.x + (i ? 1 : -1), boss.y + 0.5);
    const a = spawnUnit(m, 'soldier', 0, boss.x - 0.6, boss.y + 0.9);
    const b = spawnUnit(m, 'soldier', 1, boss.x + 0.6, boss.y + 0.9);
    expect(truce(m, a.x, a.y)).toBe(true);
    const hits = run(m, sec(3)).filter((e) => e.type === 'hit');
    expect(hits.length).toBeGreaterThan(4);
    expect(hits.every((e) => e.type === 'hit' && e.unit === boss.id)).toBe(true);
    expect([a.hp, b.hp]).toEqual([a.maxHp, b.maxHp]);
    expect(m.boss!.hurt[0]).toBeGreaterThan(0);
    expect(m.boss!.hurt[1]).toBeGreaterThan(0);
  });

  it('quem ajuda divide as moedas conforme o dano; quem não ajuda não leva', () => {
    const { m, boss } = withBoss();
    const before = m.empires.map((e) => e.coin);
    woundBoss(m, boss, 2, boss.maxHp * 0.3);
    woundBoss(m, boss, 3, boss.maxHp * 0.65);
    expect(boss.mood).toBe('weak');
    const won = m.empires.map((e, i) => e.coin - before[i]);
    expect(won[0]).toBe(0);
    expect(won[3]).toBeGreaterThan(won[2]);
    expect(won[2]).toBeGreaterThan(0);
    expect(Math.abs(won[2] + won[3] - m.cfg.boss.coin)).toBeLessThanOrEqual(1);
  });

  it('rendido, é de quem tiver comida: outro império pode chegar e domar', () => {
    const { m, boss } = withBoss('brasa');
    weaken(m, boss, 0);
    // O 0 bateu, mas está sem comida. O 1 chega com a conta certa.
    m.empires[0].food = 0;
    const e = m.empires[1];
    e.food = SPECIES.brasa.tameCost;
    const o = m.cfg.beast.choiceOffset * 1.7;
    const pads = [[boss.x - o, boss.y], [boss.x + o, boss.y], [boss.x, boss.y - o], [boss.x, boss.y + o]];
    let done = false;
    for (const [x, y] of pads) {
      for (let t = 0; t < sec(5) && !done; t++) {
        if (boss.mood !== 'weak') break;
        teleport(m, 1, x, y);
        done = run(m, 1).some((k) => k.type === 'bossOver' && k.how === 'tame' && k.empire === 1);
      }
      if (done || boss.owner !== NEUTRAL) break;
    }
    expect(done).toBe(true);
    expect(boss.owner).toBe(1);
    expect(e.food).toBe(0);
    expect(m.boss).toBeNull();
    // No bando ele é forte, não invencível.
    expect(boss.maxHp).toBe(SPECIES.brasa.hp);
    expect(e.stats.bosses).toBe(1);
  });

  it('ninguém quis: ele levanta de novo, e quando o tempo acaba vai embora', () => {
    const { m, boss } = withBoss();
    weaken(m, boss);
    expect(run(m, sec(m.cfg.boss.weakSec) + 2).some((e) => e.type === 'recovered')).toBe(true);
    expect(boss.mood).toBe('angry');
    expect(boss.hp / boss.maxHp).toBeCloseTo(m.cfg.boss.wakeAt, 1);
    m.boss!.until = m.tick + 5;
    const seen = run(m, 10);
    expect(seen.some((e) => e.type === 'bossOver' && e.how === 'gone')).toBe(true);
    expect(m.boss).toBeNull();
    expect(bossUnit(m)).toBeNull();
  });

  it('o desastre espera o chefe e o chefe espera o desastre', () => {
    const { m } = withBoss();
    m.storm.at = m.tick;
    expect(run(m, sec(20)).some((e) => e.type === 'warn')).toBe(false);
    const other = newMatch(6);
    other.bossAt = 2;
    start(other, 'nevasca');
    expect(run(other, sec(20)).some((e) => e.type === 'bossWarn')).toBe(false);
  });

  it('partida guardada com o chefe no mapa continua igual', () => {
    const s = new Session(planMatch(8, 'normal', { hero: 'novato', outfit: 0, fast: false }));
    s.match.storm.at = 1e9;
    summon(s.match, 'geleira');
    const go = (k: Session, n: number) => {
      for (let t = 0; t < n; t++) k.advance(1, () => {});
    };
    go(s, 30);
    expect(bossUnit(s.match)).not.toBeNull();
    const back = unpack(JSON.parse(JSON.stringify(pack(s))))!;
    go(s, 40);
    go(back, 40);
    expect(fingerprint(back.match)).toBe(fingerprint(s.match));
  });

  it('quem fica em cima dele sem comida não o segura no chão: ele levanta na hora marcada', () => {
    const { m, boss } = withBoss();
    weaken(m, boss);
    expect(boss.mood).toBe('weak');
    teleport(m, 0, boss.tameX, boss.tameY);
    m.empires[0].food = 0;
    run(m, sec(m.cfg.boss.weakSec) + 2);
    expect(boss.mood).not.toBe('weak');
  });

  it('os rivais vão até ele, batem e às vezes o levam', () => {
    let helped = 0;
    let ended = 0;
    for (const seed of [1, 2, 3]) {
      const m = newMatch(seed);
      const bots = m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, 'normal', seed));
      m.storm.at = Infinity;
      const all = (n: number) => {
        const out = [];
        for (let t = 0; t < n; t++) {
          step(m, bots.map((b) => b.command(m)));
          out.push(...m.events);
        }
        return out;
      };
      all(sec(260));
      summon(m, BOSS_IDS[seed - 1]);
      for (const e of all(sec(m.cfg.boss.warnSec + m.cfg.boss.staySec + m.cfg.boss.extraSec + m.cfg.boss.weakSec) + 10)) {
        if (e.type === 'bossShare') helped++;
        if (e.type === 'bossOver') ended++;
      }
    }
    expect(ended).toBe(3);
    expect(helped).toBeGreaterThan(1);
  }, 120_000);
});

describe('o bando e os bichos', () => {
  /** Um herói com três soldados do lado e um bicho calmo na frente. */
  function hunt() {
    const m = newMatch(3);
    m.storm.at = Infinity;
    m.bossAt = -1;
    const wild = m.units.find((u) => u.kind === 'beast' && u.owner === NEUTRAL && !u.giant && m.paths.landAt(u.x, u.y) === 1)!;
    // Só ele por perto, para a conta ser clara.
    for (const u of m.units) if (u !== wild && u.owner === NEUTRAL && (u.x - wild.x) ** 2 + (u.y - wild.y) ** 2 < 100) u.alive = false;
    wild.hp = wild.maxHp = 5000;
    const team = [0, 1, 2].map((k) => spawnUnit(m, 'soldier', 0, wild.x - 1.4 + k * 0.5, wild.y + 1.6));
    m.empires[0].soldiers += 3;
    return { m, wild, team };
  }

  it('o herói bate num animal e a equipe vai junto', () => {
    const { m, wild, team } = hunt();
    const ids = new Set(team.map((u) => u.id));
    const by = new Set<number>();
    for (let t = 0; t < sec(6); t++) {
      teleport(m, 0, wild.x - 0.9, wild.y);
      for (const e of run(m, 1, () => ({ dx: 0, dy: 0, tool: 'sword' }))) if (e.type === 'hit' && e.unit === wild.id) by.add(e.by);
    }
    expect([...by].filter((id) => ids.has(id)).length).toBeGreaterThanOrEqual(2);
    expect(by.has(heroOf(m, 0).id)).toBe(true);
  });

  it('bicho calmo que ninguém escolheu fica em paz com a equipe', () => {
    const { m, wild } = hunt();
    // O herói passa longe do alcance do golpe dele.
    const seen = [];
    for (let t = 0; t < sec(4); t++) {
      teleport(m, 0, wild.x - 4.6, wild.y);
      seen.push(...run(m, 1));
    }
    expect(seen.some((e) => e.type === 'hit' && e.unit === wild.id)).toBe(false);
  });

  it('o Kraken nasce no mar, perto da praia, e a carcaça se rende em chão firme', () => {
    for (const seed of [4, 9, 23, 41]) {
      const { m, boss } = withBoss('kraken', seed);
      const b = m.boss!;
      expect(m.map.terrain[Math.floor(b.y) * m.map.w + Math.floor(b.x)]).toBe(WATER);
      weaken(m, boss);
      expect(boss.mood).toBe('weak');
      expect(m.paths.walkable(boss.x, boss.y)).toBe(true);
    }
  });

  it('o Kraken marca lugares longe do corpo e derruba o que estiver neles', () => {
    const { m, boss } = withBoss('kraken');
    const far = m.sites.filter((s) => s.kind === 'post' && s.owner === NEUTRAL).slice(0, 1);
    const s = far[0];
    boss.x = boss.px = s.x;
    boss.y = boss.py = s.y + 5;
    foundPost(m, s, 1);
    const hp = s.hp;
    m.boss!.nextAt = m.tick;
    for (let i = 0; i < 200 && !m.boss!.mark; i++) run(m, 1);
    const { spots } = m.boss!.mark!;
    expect(spots.length).toBeGreaterThan(1);
    expect(spots.some((p) => p.x === s.x && p.y === s.y)).toBe(true);
    run(m, sec(m.cfg.boss.stomp.aimSec) + 2);
    expect(s.level === 0 || s.hp < hp).toBe(true);
  });

  it('o Verme sai do chão embaixo do alvo, fica exposto um tempo e volta a mergulhar', () => {
    const { m, boss } = withBoss('verme');
    const s = m.sites.find((k) => k.kind === 'post' && k.owner === NEUTRAL)!;
    boss.x = boss.px = s.x;
    boss.y = boss.py = s.y + 3;
    foundPost(m, s, 1);
    m.boss!.nextAt = m.tick;
    for (let i = 0; i < 200 && !m.boss!.mark; i++) run(m, 1);
    expect(m.boss!.mark!.spots[0]).toMatchObject({ x: s.x, y: s.y });
    run(m, sec(m.cfg.boss.stomp.aimSec) + 1);
    expect([boss.x, boss.y]).toEqual([s.x, s.y]);
    expect(wormUp(m)).toBe(true);
    run(m, sec(m.cfg.boss.dive.upSec) + 2);
    expect(wormUp(m)).toBe(false);
  });

  /** Põe o herói 0 ao lado do chefe e deixa o próximo golpe ser o especial. */
  const ready = (kind: (typeof BOSS_IDS)[number]) => {
    const { m, boss } = withBoss(kind);
    m.boss!.until = Infinity;
    const hero = heroOf(m, 0);
    teleport(m, 0, boss.x + 2.2, boss.y);
    m.boss!.blows = m.cfg.boss.special.every - 1;
    m.boss!.nextAt = m.tick;
    run(m, 1);
    return { m, boss, hero };
  };

  it.each(['colosso', 'geleira', 'brasa', 'kraken'] as const)('%s tem um golpe só dele, avisado por mais tempo que o pisão, e que não quebra construção', (kind) => {
    const { m } = ready(kind);
    const c = m.cfg.boss;
    const mark = m.boss!.mark!;
    expect(mark.special).toBe(true);
    expect(mark.at - mark.from).toBe(sec(c.special.aimSec));
    expect(c.special.aimSec).toBeGreaterThan(c.stomp.aimSec);
    expect(mark.spots.length).toBeGreaterThanOrEqual(5);
    expect(Math.min(...mark.spots.map((p) => p.at))).toBe(mark.at);
    const many = mark.spots.length;
    const last = Math.max(...mark.spots.map((p) => p.at));
    // Um posto bem embaixo de uma mancha sai inteiro.
    const s = m.sites.find((k) => k.kind === 'post' && k.owner === NEUTRAL)!;
    foundPost(m, s, 1);
    s.x = mark.spots[many - 1].x;
    s.y = mark.spots[many - 1].y;
    const { hp } = s;
    const events = run(m, last - m.tick + 1);
    expect(events.filter((e) => e.type === 'crash' && e.special).length).toBe(many);
    expect(s.hp).toBeGreaterThanOrEqual(hp);
    expect(m.boss!.mark?.special ?? false).toBe(false);
  });

  it('nenhuma mancha do especial cai fora da hora, e quem sai dela não se fere', () => {
    const { m, boss, hero } = ready('geleira');
    // Colado no Titã, dentro da roda, é lugar seguro.
    teleport(m, 0, boss.x + 0.6, boss.y + 0.6);
    const { hp } = hero;
    const events = run(m, m.boss!.mark!.at - m.tick + 1);
    expect(events.some((e) => e.type === 'crash' && e.special)).toBe(true);
    expect(hero.hp).toBeGreaterThanOrEqual(hp);
  });

  it('o Kraken deixa uma saída na roda de tentáculos', () => {
    const { m, boss, hero } = ready('kraken');
    const { spots } = m.boss!.mark!;
    const d = Math.sqrt((hero.x - boss.x) ** 2 + (hero.y - boss.y) ** 2);
    const way = { x: (hero.x - boss.x) / d, y: (hero.y - boss.y) / d };
    const r = m.cfg.boss.special.kraken.ring;
    for (const k of [1, 1.5]) for (const p of spots) expect(Math.sqrt((hero.x + way.x * r * k - p.x) ** 2 + (hero.y + way.y * r * k - p.y) ** 2)).toBeGreaterThan(p.r);
  });

  it('o Verme emenda mergulhos no especial e só depois fica exposto', () => {
    const { m } = ready('verme');
    const at: number[] = [];
    for (let i = 0; i < sec(6) && at.length < 3; i++) {
      for (const e of run(m, 1)) if (e.type === 'crash') at.push(m.tick);
      heroOf(m, 0).hp = heroOf(m, 0).maxHp;
      if (at.length < 3) expect(wormUp(m)).toBe(false);
    }
    expect(at.length).toBe(3);
    expect(at[1] - at[0]).toBeLessThan(sec(1.6));
    expect(wormUp(m)).toBe(true);
  });

  it('na metade da vida fica furioso uma vez só, e bate mais rápido', () => {
    const { m, boss } = withBoss('colosso');
    woundBoss(m, boss, 0, boss.maxHp * 0.4);
    expect(m.boss!.fury).toBe(false);
    m.events.length = 0;
    woundBoss(m, boss, 0, boss.maxHp * 0.15);
    woundBoss(m, boss, 0, boss.maxHp * 0.05);
    expect(m.boss!.fury).toBe(true);
    expect(m.events.filter((e) => e.type === 'bossFury').length).toBe(1);
    expect(m.cfg.boss.fury.pace).toBeLessThan(1);
  });

  it('a marca do especial volta igual de uma partida guardada', () => {
    const s = new Session(planMatch(9, 'normal', { hero: 'novato', outfit: 0, fast: false }));
    const m = s.match;
    m.storm.at = Infinity;
    summon(m, 'brasa');
    for (let i = 0; i < sec(m.cfg.boss.warnSec) + 2; i++) step(m, []);
    const boss = bossUnit(m)!;
    teleport(m, 0, boss.x + 2.2, boss.y);
    m.boss!.blows = m.cfg.boss.special.every - 1;
    m.boss!.nextAt = m.tick;
    step(m, []);
    expect(m.boss!.mark?.special).toBe(true);
    const back = unpack(JSON.parse(JSON.stringify(pack(s))))!.match;
    expect(back.boss).toEqual(m.boss);
    for (let i = 0; i < 90; i++) {
      step(m, []);
      step(back, []);
    }
    expect(fingerprint(back)).toBe(fingerprint(m));
  });
});
