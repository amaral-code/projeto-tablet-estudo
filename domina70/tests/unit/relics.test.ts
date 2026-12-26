import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { MAPS } from '../../src/config/empires';
import { MOD_CAP } from '../../src/config/mods';
import { COMBO_IDS, COMBOS, RELIC_IDS, RELIC_RULES, RELICS, type RelicId } from '../../src/config/relics';
import { attackSite, attackUnit, gatherHit } from '../../src/sim/combat';
import { step } from '../../src/sim/match';
import { priceOf, shopPads } from '../../src/sim/merchant';
import { bonus, cooldownOf, hitPower, soldierCost, wreckPower } from '../../src/sim/mods';
import { grant, heroStruck } from '../../src/sim/relics';
import { share } from '../../src/sim/territory';
import { NEUTRAL, type Match, type SimEvent, type Unit } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { botsFor, newMatch, run, teleport } from './helpers';

const secs = (s: number) => Math.round(s * TICK_RATE);
const kinds = (events: readonly SimEvent[]) => events.map((e) => e.type);

/** Partida só com o império 0 e o 1 perto do meio do mapa, sem bicho para atrapalhar. */
function duel(mine: RelicId[], theirs: RelicId[] = []): { m: Match; me: Unit; foe: Unit } {
  const m = newMatch();
  for (const u of m.units) if (u.owner === NEUTRAL || u.owner > 1) Object.assign(u, { x: m.map.w - 2, y: m.map.h - 2, frozenUntil: 1e9 });
  m.empires[0].relics = mine;
  m.empires[1].relics = theirs;
  const at = m.map.thrones.map((t) => m.sites[t])[0];
  teleport(m, 0, at.x, at.y + 6);
  teleport(m, 1, at.x + 0.8, at.y + 6);
  // O herói 0 pisa em terra dele, e os eventos do nascimento do mapa não contam.
  m.owner[Math.floor(at.y + 6) * m.map.w + Math.floor(at.x)] = 0;
  m.events.length = 0;
  return { m, me: heroOf(m, 0), foe: heroOf(m, 1) };
}

describe('oferta e escolha', () => {
  it('a primeira chega aos 60 s para todo mundo, com três cartas diferentes', () => {
    const m = newMatch();
    run(m, secs(RELIC_RULES.firstSec) - 1);
    expect(m.empires.every((e) => e.offer === null)).toBe(true);
    const events = run(m, 2);
    expect(events.filter((e) => e.type === 'offer')).toHaveLength(6);
    for (const e of m.empires) expect(new Set(e.offer!.cards).size).toBe(3);
  });

  it('um toque escolhe; a carta fora da mesa não vale; sem pressa, a mesa espera', () => {
    const m = newMatch();
    run(m, secs(60) + 2);
    const cards = m.empires[0].offer!.cards.slice();
    run(m, secs(30), () => ({ dx: 0, dy: 0, pick: 7 }));
    expect(m.empires[0].offer!.cards).toEqual(cards);
    const seen = run(m, 1, () => ({ dx: 0, dy: 0, pick: 1 }));
    expect(seen).toContainEqual({ type: 'relic', empire: 0, relic: cards[1], combo: null });
    expect(m.empires[0].relics).toEqual([cards[1]]);
    expect(m.empires[0].offer).toBeNull();
  });

  it('sem pausa, a primeira carta sai sozinha em 8 segundos', () => {
    const m = newMatch();
    m.setup.choiceSec = RELIC_RULES.hurrySec;
    run(m, secs(60) + 1);
    const first = m.empires[0].offer!.cards[0];
    run(m, secs(8) - 2);
    expect(m.empires[0].relics).toEqual([]);
    run(m, 3);
    expect(m.empires[0].relics).toEqual([first]);
  });

  it('trocar as três custa 60 moedas, uma vez por partida, e nenhuma volta', () => {
    const m = newMatch();
    run(m, secs(60) + 2);
    const e = m.empires[0];
    const before = e.offer!.cards.slice();
    const swap = () => run(m, 1, () => ({ dx: 0, dy: 0, swap: true }));
    e.coin = 59;
    swap();
    expect(e.offer!.cards).toEqual(before);
    e.coin = 200;
    swap();
    expect(e.coin).toBe(140);
    expect(e.offer!.cards.filter((c) => before.includes(c))).toEqual([]);
    const after = e.offer!.cards.slice();
    swap();
    expect(e.offer!.cards).toEqual(after);
    expect(e.coin).toBe(140);
  });

  it('nunca passa de cinco, nem repete, venha de onde vier', () => {
    const m = newMatch();
    for (let i = 0; i < 9; i++) grant(m, 0);
    expect(m.empires[0].owed).toBe(5);
    run(m, 40, () => ({ dx: 0, dy: 0, pick: 0 }));
    expect(new Set(m.empires[0].relics).size).toBe(5);
    run(m, secs(60), () => ({ dx: 0, dy: 0, pick: 0 }));
    expect(m.empires[0].relics).toHaveLength(5);
    expect(m.empires[0].offer).toBeNull();
  });

  it('o mesmo começo sorteia as mesmas cartas', () => {
    const cards = () => {
      const m = newMatch(5);
      run(m, secs(60) + 1);
      return m.empires.map((e) => e.offer!.cards);
    };
    expect(cards()).toEqual(cards());
  });
});

describe('bônus somados num lugar só', () => {
  it('param no teto de 35% de velocidade e 60% de dano', () => {
    const { m, me } = duel(['furia', 'marreta', 'terra']);
    const e = m.empires[0];
    me.hp = me.maxHp * 0.2;
    e.fast = true;
    me.straight = 999;
    m.road[Math.floor(me.y) * m.map.w + Math.floor(me.x)] = 1;
    expect(bonus(m, 'speed', e, 'hero', me)).toBe(MOD_CAP.speed);
    expect(hitPower(m, me, 10, true)).toBeCloseTo(16);
    expect(hitPower(m, me, 10)).toBeLessThanOrEqual(16);
  });
  it('cada relíquia de número muda só o seu assunto', () => {
    const { m, me } = duel([]);
    const e = m.empires[0];
    const at = (...relics: RelicId[]) => ((e.relics = relics), m);
    const base = cooldownOf(m, e);
    expect(cooldownOf(at('pressa'), e) / base).toBeCloseTo(0.78);
    expect(soldierCost(at(), 0)).toBe(5);
    expect(soldierCost(at('enxame'), 0)).toBe(3);
    expect(wreckPower(at('marreta'), 0, 100)).toBeCloseTo(118);
    expect(hitPower(at('marreta'), me, 100)).toBe(100);
    expect(bonus(at('torre'), 'damage', e, 'tower', null)).toBe(0.6);
    expect(bonus(m, 'damage', e, 'hero', me)).toBe(0);
    expect(bonus(at('alcateia'), 'damage', e, 'beast', null)).toBe(0.25);
    expect(bonus(m, 'damage', e, 'soldier', null)).toBe(0);
    expect(bonus(at('terra'), 'heal', e, 'hero', me)).toBeCloseTo(RELICS.terra.mods[0].add);
    m.owner[Math.floor(me.y) * m.map.w + Math.floor(me.x)] = NEUTRAL;
    expect(bonus(m, 'heal', e, 'hero', me)).toBe(0);
  });
});

describe('efeitos', () => {
  it('corrente: no quarto golpe o raio salta em dois, e guarda a carga se não houver em quem', () => {
    const { m, me, foe } = duel(['corrente']);
    const others = [1, 2, 3].map((k) => spawnUnit(m, 'soldier', 1, foe.x + k * 0.6, foe.y));
    const seen: SimEvent[] = [];
    for (let i = 0; i < 4; i++) heroStruck(m, me, foe.x, foe.y, foe);
    seen.push(...m.events.splice(0));
    expect(seen.filter((e) => e.type === 'bolt')).toHaveLength(1);
    expect(seen.filter((e) => e.type === 'hit')).toHaveLength(2);
    expect(others[0].hp).toBeCloseTo(others[0].maxHp - RELICS.corrente.damage);
    expect(foe.hp).toBe(foe.maxHp);
    for (const o of others) o.alive = false;
    for (let i = 0; i < 9; i++) heroStruck(m, me, foe.x, foe.y, foe);
    expect(kinds(m.events)).not.toContain('bolt');
    others[2].alive = true;
    heroStruck(m, me, foe.x, foe.y, foe);
    expect(kinds(m.events)).toContain('bolt');
  });

  it('rastro: a arrancada deixa fogo, que queima por 3 s e nunca passa de 40 no mapa', () => {
    const { m, me, foe } = duel(['rastro']);
    run(m, secs(0.4), (q) => ({ dx: 1, dy: 0, dash: q.tick === 0 }));
    expect(m.fires.length).toBeGreaterThan(2);
    const f = m.fires[1];
    Object.assign(foe, { x: f.x, y: f.y, safeUntil: -1, frozenUntil: 1e9 });
    teleport(m, 0, me.x + 6, me.y);
    const hp = foe.hp;
    const burns = run(m, secs(1)).filter((e) => e.type === 'hit' && e.relic === 'rastro' && e.unit === foe.id);
    expect(hp - foe.hp).toBeGreaterThan(15);
    expect(burns.length).toBeLessThanOrEqual(5);
    run(m, secs(3));
    expect(m.fires).toHaveLength(0);
    for (let i = 0; i < 90; i++) m.fires.push({ empire: 0, x: 5, y: 5, until: m.tick + 900 });
    m.fires.length = RELIC_RULES.firesMax;
    me.dashAt = 0;
    run(m, secs(0.4), () => ({ dx: 1, dy: 0, dash: true }));
    expect(m.fires.length).toBeLessThanOrEqual(RELIC_RULES.firesMax);
  });

  it('estouro: o soldado que cai machuca quem está perto, e só Fogos de artifício acende outra', () => {
    const blasts = (relics: RelicId[]) => {
      const { m, foe } = duel(relics);
      const mine = spawnUnit(m, 'soldier', 0, foe.x, foe.y + 0.5);
      const a = spawnUnit(m, 'soldier', 1, foe.x + 0.4, foe.y + 0.5);
      const b = spawnUnit(m, 'soldier', 1, a.x + 1.3, a.y);
      a.hp = b.hp = 1;
      attackUnit(m, foe, mine, 999);
      return { m, a, b, n: m.events.filter((e) => e.type === 'blast').length };
    };
    const one = blasts(['estouro']);
    expect([one.n, one.a.alive, one.b.alive]).toEqual([1, false, true]);
    const two = blasts(['estouro', 'enxame']);
    expect([two.n, two.a.alive, two.b.alive]).toEqual([2, false, false]);
    expect(blasts([]).n).toBe(0);
  });

  it('espinhos: devolve parte do golpe de perto, nunca o de longe nem outro espinho', () => {
    const { m, me, foe } = duel(['espinhos'], ['espinhos']);
    attackUnit(m, foe, me, 20, { near: true });
    expect(foe.hp).toBeCloseTo(foe.maxHp - 20 * RELICS.espinhos.back);
    expect(me.hp).toBeCloseTo(me.maxHp - 20);
    const hp = foe.hp;
    attackUnit(m, foe, me, 20);
    expect(foe.hp).toBe(hp);
  });

  it('segunda chance: levanta em vez de cair, e só de novo depois de 60 s', () => {
    const { m, me, foe } = duel(['chance']);
    attackUnit(m, foe, me, 999);
    expect(me.alive).toBe(true);
    expect(me.hp).toBeCloseTo(me.maxHp * RELICS.chance.hp);
    expect(kinds(m.events)).toContain('chance');
    m.tick += secs(5);
    attackUnit(m, foe, me, 999);
    expect(me.alive).toBe(false);
  });

  it('vampiro: o herói se cura do que causa; com Alcateia, os animais também; soldado nunca', () => {
    const { m, me, foe } = duel(['vampiro']);
    const wolf = spawnUnit(m, 'beast', 0, me.x, me.y);
    const man = spawnUnit(m, 'soldier', 0, me.x, me.y);
    for (const u of [me, wolf, man]) u.hp = 10;
    for (const u of [me, wolf, man]) attackUnit(m, u, foe, 20);
    expect([me.hp, wolf.hp, man.hp]).toEqual([10 + 20 * RELICS.vampiro.part, 10, 10]);
    m.empires[0].relics.push('alcateia');
    attackUnit(m, wolf, foe, 20);
    expect(wolf.hp).toBeGreaterThan(10);
  });

  it('fúria: só bate mais forte quando está ferido', () => {
    const { m, me } = duel(['furia']);
    expect(hitPower(m, me, 10)).toBe(10);
    me.hp = me.maxHp * (RELICS.furia.below - 0.05);
    expect(hitPower(m, me, 10)).toBeCloseTo(10 * (1 + RELICS.furia.mods[0].add));
  });

  it('colheita: um a mais a cada dois golpes, sem gastar o lugar mais rápido', () => {
    const { m, me } = duel(['colheita']);
    const node = m.nodes.find((n) => n.kind === 'wood')!;
    const left = node.left;
    const e = m.empires[0];
    const wood = e.wood;
    for (let i = 0; i < 4; i++) gatherHit(m, me, node);
    expect(e.wood - wood).toBe(left - node.left + 2 * RELICS.colheita.extra);
  });

  it('fortaleza viva: a torre devolve o golpe de perto; torre comum, não', () => {
    const back = (relics: RelicId[]) => {
      const { m, me } = duel([], relics);
      const s = m.sites.find((o) => o.kind === 'post' && o.owner === NEUTRAL)!;
      Object.assign(s, { owner: 1, level: 2, hp: 500, maxHp: 500 });
      attackSite(m, me, s, 20);
      return me.maxHp - me.hp;
    };
    expect(back(['torre'])).toBe(0);
    expect(back(['torre', 'espinhos'])).toBeCloseTo(20 * RELICS.espinhos.back);
  });

  it('dano de relíquia não ativa outra relíquia', () => {
    const all = RELIC_IDS.slice();
    const { m, me, foe } = duel(all, all);
    me.hp = me.maxHp / 2;
    attackUnit(m, me, foe, 5, { relic: 'corrente' });
    expect(kinds(m.events)).toEqual(['hit']);
    expect(me.hp).toBe(me.maxHp / 2);
  });

  it('cada combinação tem duas relíquias que existem', () => {
    for (const c of COMBO_IDS) for (const r of COMBOS[c].of) expect(RELIC_IDS).toContain(r);
    expect(RELIC_IDS).toHaveLength(14);
  });
});

describe('mercador', () => {
  it.each(MAPS.map((s) => [s]))('mapa %i: chega, vende parado no terreno, e o preço sobe só para quem comprou', (mapSeed) => {
    const m = newMatch(1, 6, mapSeed);
    run(m, secs(BALANCE.merchant.firstSec) + 1);
    expect(m.merchant).not.toBeNull();
    const e = m.empires[0];
    e.offer = null;
    e.coin = 300;
    const pads = shopPads(m, 0);
    expect(pads.map((p) => p.ware)).toEqual(['relic', 'heal', 'trade']);
    const trade = pads[2];
    const had = { wood: e.wood, food: e.food, stone: e.stone };
    teleport(m, 0, trade.x, trade.y);
    // Ele dá o que mais falta na hora da venda: quem colhe enquanto paga pode mudar isso.
    let sold: Extract<SimEvent, { type: 'trade' }> | undefined;
    for (let i = 0; i < secs(4) && !sold; i++) sold = run(m, 1).find((k) => k.type === 'trade' && k.empire === 0) as typeof sold;
    expect(sold).toBeDefined();
    expect(e.coin).toBe(300 - BALANCE.merchant.trade.coin);
    const kind = sold!.kind as keyof typeof had;
    expect(e[kind]).toBeGreaterThanOrEqual(had[kind] + BALANCE.merchant.trade.amount);
    expect(priceOf(m, e, 'trade')).toBeGreaterThan(BALANCE.merchant.trade.coin);
    expect(priceOf(m, m.empires[1], 'trade')).toBe(BALANCE.merchant.trade.coin);
    // Vai embora, chega a outro lugar e continua em chão firme.
    const from = { x: m.merchant!.x, y: m.merchant!.y };
    teleport(m, 0, m.map.w - 3, m.map.h - 3);
    let moved = false;
    for (let i = 0; i < secs(70); i++) {
      run(m, 1);
      const t = m.merchant!;
      expect(m.paths.walkable(t.x, t.y)).toBe(true);
      moved ||= t.until > 0 && (t.x - from.x) ** 2 + (t.y - from.y) ** 2 > 25;
    }
    expect(moved).toBe(true);
  });
});

describe('onda final', () => {
  it.each([1, 2, 3])('semente %i: caiu a última casa, a cor passa de 80%% em 4 s e só então acaba', { timeout: 60_000 }, (seed) => {
    const m = newMatch(seed, 6, MAPS[seed]);
    const bots = botsFor(m, seed);
    let at = -1;
    let last = 0;
    while (!m.over) {
      step(m, bots.map((b) => b.command(m)));
      if (m.events.some((e) => e.type === 'wave')) at = m.tick;
      if (at >= 0 && !m.over) {
        // O número só sobe.
        expect(share(m, m.wave!.empire)).toBeGreaterThanOrEqual(last);
        last = share(m, m.wave!.empire);
      }
    }
    if (at < 0) return;
    expect(m.over.cause).toBe('last');
    expect(m.tick - at).toBeGreaterThanOrEqual(secs(4) - 1);
    expect(m.tick - at).toBeLessThanOrEqual(secs(4) + 3);
    expect(share(m, m.over.winner)).toBeGreaterThanOrEqual(BALANCE.match.winShare);
  });
});
