import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { DISASTER_IDS, PRIZE_IDS, type DisasterId, type PrizeId } from '../../src/config/disasters';
import { MAPS } from '../../src/config/empires';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { frontOf, inside, refuge, start } from '../../src/sim/disasters';
import { fingerprint } from '../../src/sim/match';
import { foundPost, postCost } from '../../src/sim/pads';
import { recountPosts } from '../../src/sim/territory';
import { NEUTRAL, type Match, type SimEvent, type Site } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';
import { freeSpin, needHelp, slices } from '../../src/sim/wheel';
import { newMatch, run, teleport } from './helpers';

const LOADOUT = { hero: 'novato' as const, outfit: 0, fast: false };
const calm = (m: Match, sec = 120): SimEvent[] => {
  const seen: SimEvent[] = [];
  for (let t = 0; t < sec * TICK_RATE && m.disaster; t++) seen.push(...run(m, 1));
  expect(m.disaster).toBeNull();
  return seen;
};
/** Ergue posto (ou torre) de todos os impérios por toda a região do desastre. */
const settleAll = (m: Match, level: 1 | 2): Site[] => {
  const d = m.disaster!;
  const list = m.sites.filter((s) => s.kind === 'post' && s.owner === NEUTRAL && inside(m, d, s.x, s.y));
  list.forEach((s, i) => {
    foundPost(m, s, i % m.empires.length);
    if (level === 2) {
      s.level = 2;
      s.maxHp = s.hp = m.cfg.tower.hp;
    }
  });
  recountPosts(m);
  return list;
};

describe('desastres', () => {
  it.each(MAPS)('mapa %i: todos passam e o mapa volta a ser exatamente o que era', (map) => {
    const m = newMatch(map % 97, 6, map);
    const blocked = m.paths.blocked.slice();
    const float = m.paths.float.slice();
    const near = m.nearBlocked.slice();
    for (const kind of DISASTER_IDS) {
      start(m, kind);
      const seen = calm(m);
      expect(seen.some((e) => e.type === 'strike' && e.disaster === kind)).toBe(true);
      m.storm.at = Infinity;
      expect(m.tide.some((v) => v !== 0), kind).toBe(false);
      expect(Buffer.compare(Buffer.from(m.paths.blocked), Buffer.from(blocked)), kind).toBe(0);
      expect(Buffer.compare(Buffer.from(m.paths.float), Buffer.from(float)), kind).toBe(0);
      expect(Buffer.compare(Buffer.from(m.nearBlocked), Buffer.from(near)), kind).toBe(0);
      expect(m.empires.every((e) => e.alive), kind).toBe(true);
    }
  }, 120_000);

  it('avisa doze segundos antes e, até lá, não mexe em nada', () => {
    for (const kind of DISASTER_IDS) {
      const m = newMatch(5);
      start(m, kind);
      expect(m.events.some((e) => e.type === 'warn' && e.sec === 12)).toBe(true);
      const posts = settleAll(m, 1);
      const seen = run(m, 12 * TICK_RATE - 1);
      expect(seen.some((e) => e.type === 'tide' || e.type === 'meteor' || e.type === 'swept' || e.type === 'tossed'), kind).toBe(false);
      expect(posts.every((s) => s.level === 1), kind).toBe(true);
    }
  });

  it('o tsunami leva posto de madeira, devolve a madeira e deixa a terra barata; torre aguenta e casa vira ilha', () => {
    for (const level of [1, 2] as const) {
      const m = newMatch(9);
      const d = start(m, 'tsunami');
      const list = settleAll(m, level);
      expect(list.length).toBeGreaterThan(3);
      const homes = m.sites.filter((s) => s.throne && inside(m, d, s.x, s.y));
      expect(homes).toHaveLength(0);
      const wood = m.empires.map((e) => e.wood);
      const seen: SimEvent[] = run(m, (12 + 9 + 10) * TICK_RATE);
      const swept = seen.filter((e) => e.type === 'swept');
      expect(swept).toHaveLength(level === 1 ? list.length : 0);
      if (level === 2) {
        expect(list.every((s) => s.level === 2 && s.owner !== NEUTRAL)).toBe(true);
        continue;
      }
      for (const e of m.empires) {
        const mine = swept.filter((k) => k.type === 'swept' && k.empire === e.id).length;
        expect(e.stats.swept).toBe(mine);
        expect(e.wood).toBeGreaterThanOrEqual(wood[e.id] + mine * m.cfg.post.costWood);
      }
      calm(m);
      expect(postCost(m, 0, list[0])).toBe(Math.round(postCost(m, 0) * m.cfg.disasters.richFactor));
      run(m, m.cfg.disasters.richSec * TICK_RATE + 1);
      expect(postCost(m, 0, list[0])).toBe(postCost(m, 0));
    }
  });

  it('quem a água pega sobe na jangada e volta a pé; ninguém se afoga', () => {
    const m = newMatch(12);
    const d = start(m, 'tsunami');
    const f = frontOf(m, d);
    const wet = m.sites.find((s) => s.kind === 'post' && f[s.cy * m.map.w + s.cx] < 0.8)!;
    teleport(m, 0, wet.x, wet.y);
    m.empires[0].bot = true;
    const seen = run(m, (12 + 9 + 4) * TICK_RATE);
    const hero = heroOf(m, 0);
    expect(hero.alive).toBe(true);
    expect(hero.raft).toBeGreaterThan(0);
    expect(seen.some((e) => e.type === 'raft' && e.empire === 0 && e.on)).toBe(true);
    calm(m);
    run(m, TICK_RATE * 2);
    expect(hero.alive).toBe(true);
    expect(hero.raft).toBe(0);
  });

  it('há sempre para onde fugir a tempo, a pé, de qualquer ponto da região', () => {
    for (const [i, map] of MAPS.entries()) {
      for (const kind of ['tsunami', 'meteoros', 'tornado', 'manada'] as const) {
        const m = newMatch(40 + i, 6, map);
        const d = start(m, kind);
        for (const s of m.sites) {
          if (s.kind !== 'post' || !inside(m, d, s.x, s.y)) continue;
          const to = refuge(m, s.x, s.y);
          expect(to, `${kind} ${map}`).toBeGreaterThanOrEqual(0);
          expect(inside(m, d, (to % m.map.w) + 0.5, Math.floor(to / m.map.w) + 0.5)).toBe(false);
        }
      }
    }
  });

  it('casa nunca cai por desastre, nem quase caída', () => {
    for (const kind of ['meteoros', 'tornado'] as const) {
      const m = newMatch(3);
      const d = start(m, kind);
      const home = m.sites[m.empires[2].throneSite];
      home.hp = home.maxHp * 0.31;
      for (let t = 0; t < 60 * TICK_RATE && m.disaster; t++) {
        d.x = home.x;
        d.y = home.y;
        d.path = [{ x: home.x, y: home.y }];
        run(m, 1);
      }
      expect(m.empires[2].alive).toBe(true);
      expect(home.hp).toBeGreaterThanOrEqual(home.maxHp * m.cfg.disasters.houseFloor - 1e-6);
    }
  });

  it('o tornado solta o posto em outro terreno livre, ainda com o mesmo dono', () => {
    let flown = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const m = newMatch(seed);
      const d = start(m, 'tornado');
      const s = m.sites.find((k) => k.kind === 'post' && k.owner === NEUTRAL && inside(m, d, k.x, k.y));
      if (!s) continue;
      foundPost(m, s, 3);
      recountPosts(m);
      d.path = [{ x: s.x, y: s.y }];
      const seen = calm(m);
      const flew = seen.find((e) => e.type === 'flew' && e.from === s.id);
      if (flew?.type !== 'flew') continue;
      flown++;
      expect(seen.some((e) => e.type === 'built' && e.flown && e.empire === 3 && e.site === flew.to)).toBe(true);
      // O tornado pode passar de novo por cima do lugar novo.
      const again = seen.some((e) => (e.type === 'flew' && e.from === flew.to) || (e.type === 'swept' && e.site === flew.to));
      if (!again) expect(m.sites[flew.to].owner).toBe(3);
    }
    expect(flown).toBeGreaterThan(2);
  });

  it('a manada corre só na faixa avisada, joga gente para o lado, derruba posto e nunca a casa', () => {
    const m = newMatch(6);
    const d = start(m, 'manada');
    const [x0, y0, x1, y1] = d.box;
    expect(Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2)).toBeGreaterThan(20);
    const inLane = settleAll(m, 1);
    const outside = m.sites.filter((s) => s.kind === 'post' && s.owner === NEUTRAL).slice(0, 6);
    outside.forEach((s, i) => foundPost(m, s, i % m.empires.length));
    const home = m.sites[m.empires[1].throneSite];
    home.hp = home.maxHp * 0.31;
    const before = outside.map((s) => s.level);
    const seen = calm(m);
    const gone = seen.filter((e) => e.type === 'swept').map((e) => (e as { site: number }).site);
    if (inLane.length > 0) expect(gone.length).toBeGreaterThan(0);
    for (const id of gone) expect(inLane.some((s) => s.id === id)).toBe(true);
    expect(outside.map((s) => s.level)).toEqual(before);
    expect(m.empires.every((e) => e.alive)).toBe(true);
  });

  it('quem fica parado na faixa da manada apanha e sai jogado; quem está ao lado, não', () => {
    const m = newMatch(6);
    const d = start(m, 'manada');
    run(m, d.from - m.tick - 1);
    const [x0, y0, x1, y1] = d.box;
    const long = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2);
    const t = [0.5, 0.4, 0.6, 0.3, 0.7].find((k) => m.paths.walkable(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k))!;
    teleport(m, 0, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    const hero = heroOf(m, 0);
    hero.safeUntil = 0;
    let least = hero.hp;
    for (let i = 0; i < m.cfg.disasters.manada.everySec * TICK_RATE; i++) {
      run(m, 1);
      least = Math.min(least, hero.hp);
    }
    expect(least).toBeLessThan(hero.maxHp);
    const off = Math.abs(((hero.y - y0) * (x1 - x0) - (hero.x - x0) * (y1 - y0)) / long);
    expect(off).toBeGreaterThan(0.5);
  });

  it('na nevasca o frio atrasa e machuca, mas sozinho não derruba; a água vira caminho', () => {
    const m = newMatch(8);
    const d = start(m, 'nevasca');
    const hero = heroOf(m, 0);
    const spot = m.sites.find((s) => s.kind === 'post' && inside(m, d, s.x, s.y))!;
    teleport(m, 0, spot.x, spot.y);
    run(m, (12 + 5) * TICK_RATE);
    expect(m.tide.some((v) => v === 2)).toBe(true);
    for (let i = 0; i < m.tide.length; i++) if (m.tide[i] === 2) expect(m.paths.blocked[i]).toBe(0);
    run(m, 20 * TICK_RATE);
    expect(hero.alive).toBe(true);
    expect(hero.hp).toBeLessThan(hero.maxHp);
    expect(hero.hp).toBeGreaterThanOrEqual(hero.maxHp * m.cfg.disasters.nevasca.floor - 1);
  });

  it('os quatro aparecem antes de algum se repetir, um de cada vez', () => {
    const m = newMatch(21);
    // Com o chefe no mapa os desastres esperam; aqui só interessam eles.
    m.bossAt = -1;
    const order: DisasterId[] = [];
    let open = 0;
    for (let t = 0; t < 700 * TICK_RATE && !m.over; t++) {
      for (const e of run(m, 1)) {
        if (e.type === 'warn') {
          order.push(e.disaster);
          expect(++open).toBe(1);
        } else if (e.type === 'calm') open--;
      }
    }
    expect(order.length).toBeGreaterThan(5);
    expect(new Set(order.slice(0, 4)).size).toBe(4);
    for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]);
  });

  it.each(DISASTER_IDS)('%s no meio: guardar e continuar dá a mesma partida', (kind) => {
    const s = new Session(planMatch(17, 'normal', LOADOUT, MAPS[2]));
    const go = (k: Session, sec: number) => {
      for (let t = 0; t < sec; t++) k.advance(1, () => {});
    };
    go(s, 100);
    start(s.match, kind);
    go(s, 20);
    expect(s.match.disaster?.kind).toBe(kind);
    const back = unpack(pack(s))!;
    expect(fingerprint(back.match)).toBe(fingerprint(s.match));
    go(s, 70);
    go(back, 70);
    expect(back.match.tick).toBe(s.match.tick);
    expect(fingerprint(back.match)).toBe(fingerprint(s.match));
  }, 120_000);

  it('desligado na partida, não vem nenhum', () => {
    const s = new Session(planMatch(17, 'normal', null));
    s.match.setup.disasters = false;
    let warned = 0;
    for (let t = 0; t < 240; t++) s.advance(1, (ev) => (warned += ev.filter((e) => e.type === 'warn').length));
    expect(warned).toBe(0);
  }, 120_000);
});

describe('roda da sorte', () => {
  const ready = (seed = 1): Match => {
    const m = newMatch(seed);
    m.setup.wheel = true;
    m.setup.disasters = false;
    return m;
  };
  const spin = (m: Match): PrizeId => {
    needHelp(m, m.empires[0], 'fallen');
    expect(m.empires[0].spin.open).toBe(true);
    const e = run(m, 1, () => ({ dx: 0, dy: 0, spin: true })).find((k) => k.type === 'spin');
    if (e?.type !== 'spin') throw new Error('a roda não girou');
    return e.prize;
  };

  it('as fatias somam 100% e o sorteio segue as chances que a tela mostra', () => {
    const m = ready();
    const all = slices(m);
    expect(all.map((s) => s.prize)).toEqual([...PRIZE_IDS]);
    expect(all.reduce((a, s) => a + s.chance, 0)).toBeCloseTo(1, 9);
    const n = 6000;
    const got: Partial<Record<PrizeId, number>> = {};
    const e = m.empires[0];
    for (let i = 0; i < n; i++) {
      e.spin = { open: false, used: 0, readyAt: 0 };
      e.powers = e.powers.slice(0, 1);
      const p = spin(m);
      got[p] = (got[p] ?? 0) + 1;
      // Tira o que o prêmio trouxe, para a partida não crescer.
      for (const u of m.units) if (u.owner === 0 && u.kind !== 'hero') u.alive = false;
      m.units = m.units.filter((u) => u.alive || u.kind === 'hero');
      if (m.over) throw new Error('a partida acabou no meio da conta');
      m.tick = 1;
    }
    for (const s of all) expect(Math.abs((got[s.prize] ?? 0) / n - s.chance), s.prize).toBeLessThan(0.02);
  }, 120_000);

  it('três por partida, com um minuto entre elas, e só a primeira é grátis', () => {
    const m = ready(2);
    const e = m.empires[0];
    expect(freeSpin(m, e)).toBe(true);
    spin(m);
    expect(freeSpin(m, e)).toBe(false);
    needHelp(m, e, 'storm');
    expect(e.spin.open).toBe(false);
    for (let k = 0; k < 2; k++) {
      run(m, m.cfg.wheel.againSec * TICK_RATE + 1);
      spin(m);
    }
    run(m, m.cfg.wheel.againSec * TICK_RATE + 1);
    needHelp(m, e, 'house');
    expect(e.spin.open).toBe(false);
  });

  it('é só da pessoa: rival não tem, e sem oferta o comando não faz nada', () => {
    const m = ready(3);
    needHelp(m, m.empires[1], 'fallen');
    expect(m.empires[1].spin.open).toBe(false);
    expect(run(m, 5, () => ({ dx: 0, dy: 0, spin: true })).some((e) => e.type === 'spin')).toBe(false);
    m.setup.wheel = false;
    needHelp(m, m.empires[0], 'fallen');
    expect(m.empires[0].spin.open).toBe(false);
  });

  it('caído, a volta traz o herói de volta na hora', () => {
    const m = ready(4);
    const h = heroOf(m, 0);
    h.alive = false;
    h.hp = 0;
    h.reviveAt = m.tick + 9999;
    spin(m);
    run(m, 3);
    expect(h.alive).toBe(true);
  });

  it('cada prêmio entrega o que promete', () => {
    const seen = new Set<PrizeId>();
    const m = ready();
    for (let seed = 1; seed < 400 && seen.size < PRIZE_IDS.length; seed++) {
      const e = m.empires[0];
      const h = heroOf(m, 0);
      e.spin = { open: false, used: 0, readyAt: 0 };
      h.hp = 5;
      const was = { wood: e.wood, coin: e.coin, soldiers: e.soldiers, powers: e.powers.length, pets: e.pets };
      const p = spin(m);
      if (seen.has(p)) continue;
      seen.add(p);
      const c = m.cfg.wheel;
      if (p === 'tropa') expect(e.soldiers).toBe(was.soldiers + c.soldiers);
      if (p === 'carga') expect(e.wood).toBe(was.wood + c.goods);
      if (p === 'moedas') expect(e.coin).toBe(was.coin + c.coin);
      if (p === 'cura') expect(h.hp).toBe(h.maxHp);
      if (p === 'escudo') expect(h.wardUntil).toBeGreaterThan(m.tick);
      if (p === 'poder') expect(e.powers.length).toBe(was.powers + 1);
      if (p === 'gigante') expect(m.units.some((u) => u.giant && u.owner === 0)).toBe(true);
      if (p === 'postos') {
        const s = m.sites.find((k) => k.kind === 'post' && k.owner === NEUTRAL)!;
        expect(postCost(m, 0, s)).toBe(0);
        teleport(m, 0, s.x, s.y);
        const { wood } = e;
        run(m, 2 * TICK_RATE);
        expect(s.owner).toBe(0);
        expect(e.wood).toBe(wood);
        expect(e.freePosts).toBe(c.posts - 1);
      }
    }
    expect(seen.size).toBe(PRIZE_IDS.length);
  }, 120_000);
});
