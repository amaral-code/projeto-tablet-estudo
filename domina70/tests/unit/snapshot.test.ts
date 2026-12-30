import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { MAPS } from '../../src/config/empires';
import { planMatch, Session } from '../../src/game/session';
import { pack, salvage, unpack } from '../../src/game/snapshot';
import { migrate } from '../../src/services/storage';
import { fingerprint } from '../../src/sim/match';
import { grant } from '../../src/sim/relics';

const go = (s: Session, sec: number) => {
  for (let t = 0; t < sec; t++) s.advance(1, () => {});
};

describe('guardar e continuar a partida', () => {
  it.each([
    [3, 45],
    [6, 200],
    [11, 360],
  ])('semente %i guardada aos %i s termina igual à que nunca parou', { timeout: 30_000 }, (seed, at) => {
    const plan = planMatch(seed, 'normal', null, MAPS[seed % MAPS.length]);
    const whole = new Session(plan);
    go(whole, at);
    // Pega um pouco de tudo que é novo: relíquia que carrega golpe, fogo no chão, mercador e cartas na mesa.
    const m = whole.match;
    for (const e of m.empires) e.relics = ['rastro', 'corrente'];
    for (let t = 0; t < 40 && m.fires.length === 0; t++) go(whole, 1);
    expect(m.fires.length).toBeGreaterThan(0);
    if (at > 95) expect(m.merchant).not.toBeNull();
    const alive = m.empires.find((e) => e.alive)!;
    grant(m, alive.id);
    whole.advance(0.1, () => {});
    expect(alive.offer?.cards).toHaveLength(3);
    while (m.tick % TICK_RATE) whole.advance(1 / TICK_RATE + 1e-9, () => {});
    at = whole.match.tick / TICK_RATE;
    const text = pack(whole);
    const back = unpack(text)!;
    expect(fingerprint(back.match)).toBe(fingerprint(whole.match));
    go(whole, 60);
    go(back, 60);
    expect(back.match.tick).toBe((at + 60) * TICK_RATE);
    expect(fingerprint(back.match)).toBe(fingerprint(whole.match));
    for (const k of ['tick', 'cell', 'owner'] as const) expect(back.history[k]).toEqual(whole.history[k]);
    // Cabe folgado no espaço que o navegador dá (5 MB), e gravar no meio da partida não engasga.
    expect(text.length).toBeLessThan(450_000);
  });

  it.each([
    ['empires', 'heartUntil'],
    ['empires', 'spin'],
    ['units', 'wardUntil'],
    ['sites', 'richUntil'],
  ])('guardada antes de existir %s.%s: não abre quebrada, e o ouro dela ainda se lê', (list, field) => {
    const s = new Session(planMatch(4, 'normal', null, MAPS[0]));
    go(s, 5);
    const old = JSON.parse(pack(s));
    for (const x of old.plain[list]) delete x[field];
    expect(unpack(JSON.stringify(old))).toBeNull();
    expect(salvage(JSON.stringify(old), 0)?.tick).toBe(s.match.tick);
  });

  it('texto estragado ou de outro formato não derruba o jogo', () => {
    expect(unpack('')).toBeNull();
    expect(unpack('{"format":99}')).toBeNull();
    const text = pack(new Session(planMatch(1, 'normal', null)));
    expect(unpack(text.slice(0, -40))).toBeNull();
    expect(unpack(text.replace('"units":', '"unidades":'))).toBeNull();
    expect(unpack(text)).not.toBeNull();
    // Mapa guardado com pedaço a menos ou a mais.
    for (const change of [(t: string) => t.slice(0, -8), (t: string) => t + t]) {
      const d = JSON.parse(text);
      d.cells.owner = change(d.cells.owner);
      expect(unpack(JSON.stringify(d))).toBeNull();
    }
  });
});

describe('salvamento', () => {
  it('o progresso da versão 2 passa inteiro para a 3, e o que é novo nasce ligado', () => {
    const old = { v: 2, matches: 9, wins: 4, best: 0.62, lang: 'en' as const, shake: true, gold: 312, owned: ['novato-0', 'novato-1', 'maga-0'], hero: 'maga', outfit: 0, ads: 3 };
    expect(migrate(old)).toEqual({ ...old, v: 3, items: {}, music: true, sound: true, vibrate: true, auto: true, steer: null, jolt: true, trip: true, quality: 'auto', seen: [], missions: { next: 0, open: [] }, rivals: 'auto', form: { at: 'normal', run: 0 }, region: null, nick: -1, name: '', renamed: false, rank: { points: 0, owed: 0, played: 0 }, album: [], pal: null, day: { n: 0, best: 0, plays: 0 }, worn: { hat: null, pants: null, shoes: null }, pass: { stars: 0, opened: 0, seed: 0, open: {} } });
  });
  it('a versão 1, vazia ou estragada nunca derruba o jogo', () => {
    expect(migrate({})).toMatchObject({ v: 3, matches: 0, gold: 0, owned: ['novato-0'], hero: 'novato' });
    // Na versão 1 o tremor vinha ligado de fábrica: ninguém pediu, então desliga.
    expect(migrate({ v: 1, matches: 2, shake: true }).shake).toBe(false);
    // O balanço das construções é novo: nasce ligado e respeita quem desligar.
    expect(migrate({ v: 3 }).jolt).toBe(true);
    expect(migrate({ v: 3, jolt: false }).jolt).toBe(false);
    // Quem já gastou a troca do nick não ganha outra ao reabrir.
    expect(migrate({ v: 3, renamed: true } as never).renamed).toBe(true);
    expect(migrate({ v: 3, quality: 'low' }).quality).toBe('low');
    expect(migrate({ v: 3, quality: 'ultra' as never }).quality).toBe('auto');
    expect(migrate({ v: 2, gold: -5, matches: 'x', owned: 'maga', lang: 'fr' } as never)).toMatchObject({ gold: 0, matches: 0, owned: ['novato-0'], lang: null });
  });
  it('guardar e abrir de novo não muda nada', () => {
    const s = migrate({ music: false, auto: false, seen: ['road'], gold: 10 });
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});
