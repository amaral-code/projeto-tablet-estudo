import { describe, expect, it } from 'vitest';
import { full, PAGES, pals, STICKERS } from '../../src/config/album';
import { BOSS_IDS } from '../../src/config/species';
import { DAY, dayMap, TWIST_IDS } from '../../src/config/day';
import { MODES } from '../../src/config/modes';
import { SPECIES } from '../../src/config/species';
import { stick, stickerOf } from '../../src/game/album';
import { dayOf, settleDay, today } from '../../src/game/day';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import { migrate } from '../../src/services/storage';
import type { SimEvent } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';

describe('álbum', () => {
  it('todo bicho e todo chefe do jogo tem uma figura, e nenhuma se repete', () => {
    expect(new Set(STICKERS).size).toBe(STICKERS.length);
    for (const id of [...Object.keys(SPECIES), ...BOSS_IDS]) expect(STICKERS, id).toContain(id);
  });

  it('cola uma vez só; página cheia paga uma vez e solta o filhote dela', () => {
    const save = migrate({ gold: 10 });
    const { stickers, gold, pal } = PAGES.feras;
    for (const [i, id] of stickers.entries()) {
      const got = stick(save, id);
      expect(got).toEqual(i === stickers.length - 1 ? { page: 'feras', gold } : { page: null, gold: 0 });
      expect(stick(save, id)).toBeNull();
    }
    expect(save.gold).toBe(10 + gold);
    expect(full(save, 'feras')).toBe(true);
    expect(pals(save)).toEqual([pal]);
    expect(save.pal).toBe(pal);
  });

  it('só o que a própria pessoa fez vale figura', () => {
    const m = new Session(planMatch(5, 'normal', { hero: 'novato', outfit: 0, fast: false })).match;
    const wolf = m.units.find((u) => u.kind === 'beast')!;
    const e = { type: 'tame', empire: 0, unit: wolf.id, x: 0, y: 0 } as unknown as SimEvent;
    expect(stickerOf(m, e, 0)).toBe(wolf.species);
    expect(stickerOf(m, e, 1)).toBeNull();
    expect(stickerOf(m, { type: 'fly', empire: 0, on: false, x: 0, y: 0 }, 0)).toBeNull();
    expect(stickerOf(m, { type: 'fly', empire: 0, on: true, x: 0, y: 0 }, 0)).toBe('voo');
  });

  it('progresso guardado: quem vem de antes começa vazio, e valor estranho não passa', () => {
    const old = migrate({ v: 2, gold: 300, owned: ['novato-0'] });
    expect([old.gold, old.album, old.pal, old.day]).toEqual([300, [], null, { n: 0, best: 0, plays: 0 }]);
    const odd = migrate({ album: ['lobo', 'lobo', 'unicornio'], pal: 'lobo', day: { n: 5, best: 900, plays: -3 } });
    expect([odd.album, odd.pal, odd.day]).toEqual([['lobo'], null, { n: 5, best: 100, plays: 0 }]);
    const good = migrate({ album: [...PAGES.terra.stickers], pal: 'lobo' });
    expect(migrate(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(good.pal).toBe('lobo');
  });
});

describe('Mapa do Dia', () => {
  it('o dia muda à meia-noite de quem joga, e a semana passa por todas as regras', () => {
    expect(dayOf(new Date(2027, 0, 2, 0, 1)) - dayOf(new Date(2027, 0, 1, 23, 59))).toBe(1);
    const week = Array.from({ length: 7 }, (_, i) => dayMap(20_818 + i));
    expect(new Set(week.map((d) => d.twist)).size).toBe(TWIST_IDS.length);
    for (const d of week) expect(MODES[DAY.mode].maps).toContain(d.map);
    expect(dayMap(20_818)).toEqual(dayMap(20_818));
  });

  it('paga só a primeira do dia, guarda a melhor marca e esquece a de ontem', () => {
    const save = migrate({});
    expect(settleDay(save, 9, 40)).toEqual({ gold: DAY.gold, best: 40, record: false });
    expect(settleDay(save, 9, 30)).toEqual({ gold: 0, best: 40, record: false });
    expect(settleDay(save, 9, 55)).toEqual({ gold: 0, best: 55, record: true });
    expect(save.gold).toBe(DAY.gold);
    expect(today(save, 10)).toEqual({ n: 10, best: 0, plays: 0 });
  });

  it.each([...TWIST_IDS])('%s: a regra do dia vale igual para os quatro e volta inteira de uma partida guardada', (id) => {
    const day = 20_818 + TWIST_IDS.indexOf(id);
    const { seed, map } = dayMap(day);
    const plan = { ...planMatch(seed, 'normal', { hero: 'novato', outfit: 0, fast: false }, map, DAY.mode), nth: 9, day, twist: id };
    const a = new Session(plan);
    if (id === 'dragao') for (const e of a.match.empires) expect(a.match.units.filter((u) => u.owner === e.id && u.species === 'dragao')).toHaveLength(1);
    else expect(JSON.stringify(a.match.cfg)).not.toBe(JSON.stringify(MODES[DAY.mode].cfg));
    a.advance(2, () => {});
    a.advance(2, () => {});
    const b = unpack(pack(a))!;
    expect([b.plan.twist, b.plan.day]).toEqual([id, day]);
    expect(JSON.stringify(b.match.cfg)).toBe(JSON.stringify(a.match.cfg));
    for (let i = 0; i < 40; i++) {
      a.advance(1, () => {});
      b.advance(1, () => {});
    }
    expect(b.match.tick).toBe(a.match.tick);
    expect(b.match.empires.map((e) => [heroOf(b.match, e.id).x, e.cells])).toEqual(a.match.empires.map((e) => [heroOf(a.match, e.id).x, e.cells]));
  });
});
