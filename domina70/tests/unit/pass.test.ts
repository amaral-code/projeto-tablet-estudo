import { describe, expect, it } from 'vitest';
import { CHESTS, LATE, ODDS, PASS, SPAN, SPANS, STARS } from '../../src/config/pass';
import { HERO_IDS, OUTFITS } from '../../src/config/heroes';
import { cleanLook, HATS, lookOf, outfitIn, PANTS, PIECES, pieceKey, PLAIN, SHOES, wornIn } from '../../src/config/wear';
import { chestsOf, missionsOf, openChest, settlePass, sureStars, spanRows, whenOf } from '../../src/game/pass';
import { planMatch, Session } from '../../src/game/session';
import { Wardrobe } from '../../src/game/wardrobe';
import { migrate } from '../../src/services/storage';

const when = whenOf(new Date(2026, 11, 30));
const end = { finished: true, won: false };

describe('peças de roupa', () => {
  it('o visual inteiro cabe num número e volta igual', () => {
    const seen = new Set<number>();
    for (let o = 0; o < OUTFITS; o++) for (const hat of [null, ...HATS]) for (const pants of [null, ...PANTS]) for (const shoes of [null, ...SHOES]) {
      const n = lookOf(o, { hat, pants, shoes });
      expect(outfitIn(n)).toBe(o);
      expect(wornIn(n)).toEqual({ hat, pants, shoes });
      expect(cleanLook(n, OUTFITS)).toBe(n);
      seen.add(n);
    }
    expect(seen.size).toBe(OUTFITS * 10 * 8 * 8);
  });
  it('número torto vindo de fora vira a roupa comum', () => {
    for (const v of [-1, 1.5, 'x', null, NaN, 1e12, 7, 8 * 15]) expect(outfitIn(cleanLook(v, OUTFITS))).toBeLessThan(OUTFITS);
    expect(wornIn(cleanLook(8 * 15, OUTFITS)).hat).toBeNull();
  });
  it('só veste o que tem, e peça alheia no salvamento sai', () => {
    const save = migrate({ v: 3, owned: ['novato-0', 'hat-1'], worn: { hat: 'dragao', pants: null, shoes: null } } as never);
    const w = new Wardrobe(save);
    expect(save.worn.hat).toBeNull();
    w.dress('hat', 'dragao');
    expect(save.worn.hat).toBeNull();
    w.dress('hat', 'bone');
    expect(w.look(0)).toBe(lookOf(0, { ...PLAIN, hat: 'bone' }));
  });
  it('rival do computador pode usar peça sem mudar quem senta em cada lugar', () => {
    let some = 0;
    for (let s = 1; s <= 30; s++) for (const c of new Session(planMatch(s, 'normal', null)).match.empires) {
      expect(HERO_IDS).toContain(c.hero);
      if (c.outfit >= 8) some++;
    }
    expect(some).toBeGreaterThan(15);
    expect(some).toBeLessThan(100);
  });
});

describe('Passe de Estilo', () => {
  it('cada peça mora em um baú só, nenhuma fica de fora e as chances somam 100', () => {
    const keys = STARS.flatMap((n) => CHESTS[n].map(pieceKey));
    expect(keys.length).toBe(PIECES.length);
    expect(new Set(keys)).toEqual(new Set(PIECES.map(pieceKey)));
    expect(STARS.reduce((n, k) => n + ODDS[k], 0)).toBe(100);
  });
  it('baú nunca repete peça, cumpre o mínimo garantido e sempre dá alguma coisa; em 60 a coleção está completa', () => {
    const tally = [0, 0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 200; seed++) {
      const save = migrate({ v: 3 } as never);
      save.pass.stars = 60 * PASS.level;
      const got = new Set<string>();
      for (let n = 1; n <= 60; n++) {
        const gold = save.gold;
        const c = openChest(save, seed)!;
        expect(c.n).toBe(n);
        expect(c.stars).toBeGreaterThanOrEqual(sureStars(n));
        if (c.piece) {
          expect(got.has(pieceKey(c.piece))).toBe(false);
          got.add(pieceKey(c.piece));
          expect(save.owned).toContain(pieceKey(c.piece));
        } else expect(save.gold).toBeGreaterThan(gold);
        if (n % 5) tally[c.stars]++;
      }
      expect(openChest(save, seed)).toBeNull();
      expect(got.size).toBe(PIECES.length);
    }
    // O que a tela promete é o que acontece.
    for (const n of STARS) expect((tally[n] / (200 * 48)) * 100).toBeCloseTo(ODDS[n], -0.6);
  });
  it('fechar o jogo no meio não perde o prêmio nem dá outra chance', () => {
    const a = migrate({ v: 3 } as never);
    a.pass.stars = 500;
    openChest(a, 77);
    const b = migrate(JSON.parse(JSON.stringify(a)));
    expect(openChest(b, 12345)).toEqual(openChest(a, 999));
  });
  it('cada período traz missões diferentes das do anterior, sem repetir no mesmo', () => {
    for (const span of SPANS) for (const early of [true, false]) for (let n = 600; n < 900; n++) {
      const a = missionsOf(span, n, early);
      const b = missionsOf(span, n + 1, early);
      expect(new Set(a).size).toBe(SPAN[span].open);
      expect(a.filter((id) => b.includes(id))).toEqual([]);
      if (early) expect(a.filter((id) => LATE.includes(id))).toEqual([]);
    }
  });
  it('a semana vira na segunda e o mês no dia 1', () => {
    const w = (d: number) => whenOf(new Date(2026, 11, d));
    expect(w(27).week).toBe(w(21).week);
    expect(w(28).week).toBe(w(27).week + 1);
    expect(whenOf(new Date(2027, 0, 1)).month).toBe(w(31).month + 1);
  });
  it('fecha missão uma vez, soma estrelas, entrega o presente do nível e não tira nada quando o dia vira', () => {
    const save = migrate({ v: 3, matches: 9 } as never);
    save.pass.open.day = { n: when.day, list: [{ id: 'postos', n: 20 }] };
    save.pass.stars = 95;
    const s = new Session(planMatch(1, 'normal', null));
    s.match.empires[0].stats.postsBuilt = 30;
    const got = settlePass(save, s.match, 0, end, when);
    expect(got.done.filter((d) => d.span === 'day').map((d) => d.row.id)).toEqual(['postos']);
    expect(got.to - got.from).toBe(PASS.match + got.done.reduce((n, d) => n + d.row.stars, 0));
    expect(chestsOf(save)).toBe(Math.floor(save.pass.stars / PASS.level));
    expect(chestsOf(save)).toBeGreaterThan(0);
    expect(settlePass(save, s.match, 0, end, when).done.filter((d) => d.span === 'day')).toEqual([]);
    const { stars } = save.pass;
    expect(spanRows(save, 'day', { ...when, day: when.day + 5 }).every((r) => r.now === 0)).toBe(true);
    expect(save.pass.stars).toBe(stars);
  });
  it('largar no meio não paga a estrela da partida', () => {
    const save = migrate({ v: 3 } as never);
    const s = new Session(planMatch(1, 'normal', null));
    const got = settlePass(save, s.match, 0, { finished: false, won: false }, when);
    expect(got.to).toBe(got.done.reduce((n, d) => n + d.row.stars, 0));
  });
  it('salvamento estragado não derruba o passe', () => {
    for (const pass of [null, 5, { stars: -3 }, { stars: 'a', opened: -4, seed: 'x', open: { day: { n: 'x' } } }, { stars: 10, open: { day: { n: when.day, list: [{ id: 'xx', n: 1 }] } } }]) {
      const save = migrate({ v: 3, pass } as never);
      expect(save.pass.stars).toBeGreaterThanOrEqual(0);
      expect(spanRows(save, 'day', when)).toHaveLength(3);
    }
  });
});
