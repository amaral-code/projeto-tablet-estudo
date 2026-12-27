import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { DISASTER_IDS } from '../../src/config/disasters';
import { HERO_IDS, HEROES, RARITY } from '../../src/config/heroes';
import { ITEM_IDS, RARE_IDS, type ItemId } from '../../src/config/items';
import { MAPS } from '../../src/config/empires';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { guard, hurt } from '../../src/sim/combat';
import { inYard } from '../../src/sim/base';
import { inside } from '../../src/sim/disasters';
import { canStorm, glow, takeRare } from '../../src/sim/items';
import { createMatch, fingerprint } from '../../src/sim/match';
import { hasteOf, cooldownOf, hitPower, pace } from '../../src/sim/mods';
import { NEUTRAL, type Match, type Orb } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { newMatch, run, teleport } from './helpers';

const sec = (s: number) => Math.round(s * TICK_RATE);
const quiet = (seed = 3): Match => {
  const m = newMatch(seed);
  m.storm.at = Infinity;
  m.bossAt = -1;
  return m;
};
const use = (m: Match, item: ItemId) => run(m, 1, () => ({ dx: 0, dy: 0, item }));

describe('consumíveis', () => {
  it.each(ITEM_IDS)('%s faz o que a loja promete', (item) => {
    const m = quiet();
    const e = m.empires[0];
    const h = heroOf(m, 0);
    const friend = spawnUnit(m, 'soldier', 0, h.x + 0.5, h.y + 0.5);
    e.soldiers = 1;
    h.hp = 20;
    friend.hp = 1;
    if (item === 'isca') {
      const w = m.units.find((u) => u.kind === 'beast' && u.owner === NEUTRAL && !u.giant && m.paths.landAt(u.x, u.y) === 1)!;
      teleport(m, 0, w.x - 2, w.y);
    }
    const before = { wood: e.wood, stone: e.stone, food: e.food, soldiers: e.soldiers };
    const seen = use(m, item);
    expect(seen.some((k) => k.type === 'item' && k.item === item && k.empire === 0)).toBe(true);
    expect(e.items.used).toBe(1);
    const c = m.cfg.items;
    const check: Record<ItemId, () => void> = {
      pocao: () => {
        expect(h.hp).toBeCloseTo(20 + h.maxHp * c.heal, 0);
        expect(friend.hp).toBeGreaterThan(friend.maxHp * 0.5);
      },
      tonico: () => expect(hitPower(m, friend, 10)).toBeGreaterThan(10),
      bolha: () => expect([h.ward, friend.ward]).toEqual([c.shield, c.shield]),
      cesta: () => expect([e.wood, e.stone, e.food]).toEqual([before.wood + c.goods, before.stone + c.goods, before.food + c.goods]),
      corneta: () => expect(e.soldiers).toBe(before.soldiers + c.soldiers),
      isca: () => expect(m.units.some((u) => u.mood === 'weak' && u.captor === 0)).toBe(true),
    };
    check[item]();
  });

  it('três por partida, com espera entre um e outro, e o recusado não conta', () => {
    const m = quiet();
    const e = m.empires[0];
    const count = () => use(m, 'cesta').filter((k) => k.type === 'item').length;
    expect(count()).toBe(1);
    expect(count()).toBe(0);
    for (let k = 2; k <= m.cfg.items.perMatch; k++) {
      run(m, sec(m.cfg.items.againSec));
      expect(count()).toBe(1);
      expect(e.items.used).toBe(k);
    }
    run(m, sec(m.cfg.items.againSec));
    expect(count()).toBe(0);
    expect(e.items.used).toBe(m.cfg.items.perMatch);
  });

  it('isca sem animal por perto não é gasta', () => {
    const m = quiet();
    for (const u of m.units) if (u.owner === NEUTRAL) u.alive = false;
    const seen = use(m, 'isca');
    expect(seen.some((k) => k.type === 'noTarget')).toBe(true);
    expect(seen.some((k) => k.type === 'item')).toBe(false);
    expect(m.empires[0].items.used).toBe(0);
  });
});

describe('itens fortes do mapa', () => {
  const take = (m: Match, item: (typeof RARE_IDS)[number]) => {
    const h = heroOf(m, 0);
    takeRare(m, m.empires[0], { id: 1, x: h.x, y: h.y, kind: 'rare', item } as Orb);
  };

  it('aparecem durante a partida, um de cada vez, e quem chega leva', () => {
    const m = quiet(11);
    const kinds = new Set<string>();
    let got = 0;
    for (let t = 0; t < 700; t++) {
      const list = m.orbs.filter((o) => o.kind === 'rare');
      expect(list.length).toBeLessThanOrEqual(1);
      if (list.length) {
        kinds.add(list[0].item!);
        teleport(m, 0, list[0].x, list[0].y);
      }
      got += run(m, TICK_RATE).filter((e) => e.type === 'rare' && e.empire === 0).length;
    }
    expect(got).toBeGreaterThan(4);
    expect(kinds.size).toBeGreaterThan(2);
    expect(m.empires[0].stats.rares).toBe(got);
  }, 120_000);

  it('cada um cumpre o que diz', () => {
    const m = quiet();
    const e = m.empires[0];
    const h = heroOf(m, 0);
    const friend = spawnUnit(m, 'soldier', 0, h.x + 9, h.y + 0.5);
    const c = m.cfg.rares;
    take(m, 'coroa');
    expect(hitPower(m, friend, 100)).toBeCloseTo(100 * (1 + c.might));
    const walk = pace(m, h, 1);
    take(m, 'asas');
    expect(pace(m, h, 1) / walk).toBeCloseTo(c.haste);
    friend.hp = h.hp = 1;
    take(m, 'coracao');
    expect([h.hp, friend.hp, guard(m, friend)]).toEqual([h.maxHp, friend.maxHp, c.shield]);
    // Poder de pressa ou de escudo por cima não gasta o que o item ainda ia render: vale o melhor dos dois.
    e.hasteUntil = m.tick + sec(1);
    e.hasteBy = 1.6;
    h.wardUntil = m.tick + sec(1);
    h.ward = 0.7;
    expect([hasteOf(m, 0), guard(m, h)]).toEqual([1.6, 0.7]);
    e.hasteUntil = h.wardUntil = m.tick;
    expect([hasteOf(m, 0), guard(m, h)]).toEqual([c.haste, c.shield]);
    expect(glow(m, e).map((k) => k.item)).toEqual(['coroa', 'asas', 'coracao']);
    take(m, 'ovo');
    expect(m.units.some((u) => u.owner === 0 && u.giant)).toBe(true);
    expect(e.pets).toBe(1);
    for (let k = 0; k < 5; k++) take(m, 'totem');
    expect(e.storms).toBe(c.storms);
    run(m, sec(c.mightSec) + 1);
    expect(glow(m, e)).toEqual([]);
  });
});

describe('desastre chamado', () => {
  it.each(DISASTER_IDS)('%s cai onde a pessoa escolheu, em qualquer ponto dos 8 mapas, com o aviso de sempre', (kind) => {
    for (const map of MAPS) {
      for (const [px, py] of [[0.3, 0.3], [0.5, 0.5], [0.72, 0.6]]) {
        const m = newMatch(2, 6, map);
        m.storm.at = Infinity;
        m.bossAt = -1;
        const e = m.empires[0];
        e.storms = 1;
        const x = m.map.main.x + m.map.main.w * px;
        const y = m.map.main.y + m.map.main.h * py;
        const seen = run(m, 1, () => ({ dx: 0, dy: 0, storm: { kind, x, y } }));
        expect(seen.find((k) => k.type === 'warn')).toMatchObject({ disaster: kind, sec: 12, by: 0 });
        expect(e.storms).toBe(0);
        const d = m.disaster!;
        // O ponto fica dentro da área, de verdade. Só o quintal das casas escapa da onda, e vira ilha.
        const yard = m.empires.some((k) => inYard(m.cfg.wall, m.sites[k.throneSite], Math.floor(x), Math.floor(y), 1));
        if (kind === 'tsunami' && yard) continue;
        if (kind === 'tsunami') expect(inside(m, d, x, y), `${map} ${px} ${py}`).toBe(true);
        else expect(Math.abs(d.x - x) + Math.abs(d.y - y)).toBeLessThan(2);
        // Só quem tem um guardado chama.
        expect(canStorm(m, e)).toBe(false);
      }
    }
  });

  it('sem nenhum guardado, ou com outro acontecendo, nada acontece e nada se perde', () => {
    const m = quiet();
    const call = () => run(m, 1, () => ({ dx: 0, dy: 0, storm: { kind: 'tornado', x: 20, y: 20 } }));
    expect(call().some((k) => k.type === 'warn')).toBe(false);
    m.empires[0].storms = 2;
    expect(call().some((k) => k.type === 'warn')).toBe(true);
    expect(call().some((k) => k.type === 'warn')).toBe(false);
    expect(m.empires[0].storms).toBe(1);
  });

  it('o passe da loja entra na partida com um desastre guardado, e isso sobrevive a guardar e continuar', () => {
    const s = new Session(planMatch(5, 'normal', { hero: 'padeiro', outfit: 4, fast: false, storms: 1 }));
    expect(s.match.empires[0]).toMatchObject({ hero: 'padeiro', outfit: 4, storms: 1 });
    expect(s.match.empires.slice(1).every((e) => e.storms === 0)).toBe(true);
    s.input = { dx: 0, dy: 0, item: 'cesta' };
    s.advance(1 / TICK_RATE + 1e-9, () => {});
    expect(s.match.empires[0].items.used).toBe(1);
    // O comando de um toque só vale uma vez.
    expect(s.input.item).toBeUndefined();
    const back = unpack(JSON.parse(JSON.stringify(pack(s))))!;
    expect(back.match.empires[0].items).toEqual(s.match.empires[0].items);
    for (const k of [s, back]) for (let t = 0; t < 20; t++) k.advance(1, () => {});
    expect(fingerprint(back.match)).toBe(fingerprint(s.match));
  });
});

describe('raridade', () => {
  it('quanto maior, mais dano da mão, menos dano levado e poder mais cedo; entre pessoas fica desligada', () => {
    const make = (hero: (typeof HERO_IDS)[number], ranks?: boolean) => createMatch({ mapSeed: 7, seed: 1, ranks, empires: [{ civ: 'egito', bot: false, hero }, { civ: 'egito', bot: true }] });
    for (const hero of HERO_IDS) {
      const b = RARITY[HEROES[hero].rarity].bonus;
      const m = make(hero);
      expect(hitPower(m, heroOf(m, 0), 100)).toBeCloseTo(100 * (1 + b));
      const off = make(hero, false);
      expect(hitPower(off, heroOf(off, 0), 100)).toBeCloseTo(100);
      expect(cooldownOf(m, m.empires[0]) / cooldownOf(off, off.empires[0])).toBeCloseTo(1 - b);
      const lost = (x: typeof m) => {
        const h = heroOf(x, 0);
        const was = h.hp;
        hurt(x, h, 1, 10, -1, h.x, h.y);
        return was - h.hp;
      };
      expect(lost(m)).toBeCloseTo(10 * (1 - b));
      expect(lost(off)).toBeCloseTo(10);
    }
    const order = ['comum', 'incomum', 'raro', 'epico', 'lendario'] as const;
    for (let i = 1; i < order.length; i++) expect(RARITY[order[i]].bonus).toBeGreaterThan(RARITY[order[i - 1]].bonus);
  });

  it('rival nunca vem de secreto, e no fácil nunca vem de lendário', () => {
    for (let k = 0; k < 14; k++) {
      for (const level of ['facil', 'normal'] as const) {
        const s = new Session(planMatch(k, level, { hero: 'novato', outfit: 0, fast: false }));
        const rivals = s.match.empires.slice(1);
        expect(rivals.some((e) => HEROES[e.hero].feat)).toBe(false);
        expect(new Set(s.match.empires.map((e) => e.hero)).size).toBe(6);
        if (level === 'facil') expect(rivals.some((e) => HEROES[e.hero].rarity === 'lendario')).toBe(false);
      }
    }
  });
});
