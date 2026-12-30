import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../../src/config/balance';
import { LAND_IDS } from '../../src/config/lands';
import { LEAGUE } from '../../src/config/league';
import { MODE_IDS, MODES } from '../../src/config/modes';
import { enterRanked, leagueAt, settleRanked } from '../../src/game/league';
import { OnlineSession, placesOf } from '../../src/game/online';
import { planMatch, Session } from '../../src/game/session';
import { pack, unpack } from '../../src/game/snapshot';
import type { Link } from '../../src/net/link';
import { cleanCode, NET_MODES, newCode, tagOf } from '../../src/net/tag';
import { migrate } from '../../src/services/storage';
import { attackable } from '../../src/sim/combat';
import { coverage, easyMap, generateMap, landOf, treesNear } from '../../src/sim/map';
import { fingerprint } from '../../src/sim/match';
import { allied, DUOS, mateOf, pairSeats, teamCells, teamShare } from '../../src/sim/team';

const play = (seed: number, mode: (typeof MODE_IDS)[number]) => {
  const s = new Session(planMatch(seed, 'normal', null, undefined, mode));
  while (!s.match.over) s.advance(0.2, () => {});
  return s.match;
};

describe('tamanhos de partida', () => {
  it('duram o combinado: 10, 5, 2, 3, 10 e 6 minutos', () => {
    expect(MODE_IDS.map((id) => MODES[id].cfg.match.durationSec / 60)).toEqual([10, 5, 2, 3, 10, 6]);
  });

  it.each([...MODE_IDS])('%s: todo mapa da lista sai de primeira, inteiro e com árvore perto de casa, e há de todos os terrenos', (id) => {
    const { cfg, empires, maps } = MODES[id];
    expect(new Set(maps.map((k) => landOf(k, cfg)))).toEqual(new Set(LAND_IDS));
    expect(new Set(maps).size).toBe(maps.length);
    for (const seed of maps) {
      expect(easyMap(seed, empires, cfg), String(seed)).toBe(true);
      const map = generateMap(seed, empires, cfg);
      expect(map.thrones).toHaveLength(empires);
      expect(coverage(map, cfg), String(seed)).toBeGreaterThanOrEqual(cfg.map.coverSpare);
      for (const k of map.thrones) expect(treesNear(map.nodes, map.sites[k], cfg), String(seed)).toBeGreaterThanOrEqual(6);
    }
  });

  it('a curta acaba no relógio, e vence quem tem mais terra', { timeout: 40_000 }, () => {
    let clock = 0;
    for (const mode of ['relampago', 'ranqueada'] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const m = play(seed, mode);
        // O relógio mais a onda final.
        expect(m.tick / TICK_RATE).toBeLessThan(m.cfg.match.durationSec + 15);
        if (m.over!.cause !== 'time') continue;
        clock++;
        expect(m.empires[m.over!.winner].cells).toBe(Math.max(...m.empires.filter((e) => e.alive).map((e) => e.cells)));
      }
    expect(clock).toBeGreaterThan(2);
  });
});

describe('duplas', () => {
  it('três times de dois, e o parceiro nasce como vizinho', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { match: m } = new Session(planMatch(seed, 'normal', null, undefined, 'duplas'));
      expect(m.empires.map((e) => e.team)).toEqual([...DUOS]);
      expect(mateOf(m, 0)).toBe(3);
      const far = (a: number, b: number) => Math.hypot(m.sites[m.empires[a].throneSite].x - m.sites[m.empires[b].throneSite].x, m.sites[m.empires[a].throneSite].y - m.sites[m.empires[b].throneSite].y);
      const mates = [far(0, 3), far(1, 5), far(2, 4)];
      const all: number[] = [];
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) all.push(far(a, b));
      expect(mates.reduce((a, b) => a + b) / 3).toBeLessThan(all.reduce((a, b) => a + b) / all.length);
    }
  });

  it('casas em pares: soma a menor distância', () => {
    const at = [0, 10, 1, 11, 20, 21];
    expect(pairSeats([0, 1, 2, 0, 2, 1], [0, 1, 2, 3, 4, 5], (a, b) => Math.abs(at[a] - at[b]))).toEqual([0, 1, 4, 2, 5, 3]);
  });

  it('parceiro nunca se machuca: nem tropa, nem posto, nem casa', { timeout: 40_000 }, () => {
    const s = new Session(planMatch(5, 'normal', null, undefined, 'duplas'));
    const m = s.match;
    let hits = 0;
    let owners = m.sites.map((k) => k.owner);
    while (!m.over)
      s.advance(0.034, (events) => {
        for (const e of events) {
          if (e.type === 'hitSite' && e.by >= 0) hits++, expect(allied(m, e.by, owners[e.site])).toBe(false);
          if (e.type === 'eliminated' && e.by >= 0) expect(allied(m, e.by, e.empire)).toBe(false);
        }
        // De quem era antes do próximo passo: posto derrubado muda de dono na hora.
        owners = m.sites.map((k) => k.owner);
      });
    expect(hits).toBeGreaterThan(20);
    const { winner } = m.over;
    const mate = mateOf(m, winner);
    expect(m.empires[mate].place === 1 || !m.empires[mate].alive).toBe(true);
    for (const e of m.empires) expect(e.place).toBeLessThanOrEqual(3);
    expect(attackable(m, m.sites[m.empires[mate].throneSite], winner)).toBe(false);
  });

  it('a terra dos dois soma, e sem duplas cada um é o seu time', () => {
    const { match: d } = new Session(planMatch(2, 'normal', null, undefined, 'duplas'));
    expect(teamCells(d, 0)).toBe(d.empires[0].cells + d.empires[3].cells);
    const { match: n } = new Session(planMatch(2, 'normal', null));
    expect(teamShare(n, 1)).toBe(n.empires[1].cells / n.map.conquerable);
    expect(mateOf(n, 0)).toBe(-1);
    expect(allied(n, 0, 3)).toBe(false);
  });

  it('guardada no meio, continua igual e com os mesmos times', { timeout: 30_000 }, () => {
    const s = new Session(planMatch(9, 'normal', { hero: 'novato', outfit: 0, fast: false }, undefined, 'duplas'));
    for (let i = 0; i < 60; i++) s.advance(1, () => {});
    const back = unpack(pack(s))!;
    for (let i = 0; i < 20; i++) for (const x of [s, back]) x.advance(1, () => {});
    expect(back.match.empires.map((e) => e.team)).toEqual([...DUOS]);
    expect(fingerprint(back.match)).toBe(fingerprint(s.match));
  });
});

describe('filas do online', () => {
  it('cada tamanho e cada código têm a sua, no formato que o servidor aceita', () => {
    const tags = [...NET_MODES.flatMap((m) => [tagOf(m, '', 'r1'), tagOf(m, 'ABCD', 'r1'), tagOf(m, 'ABCE', 'r1')]), tagOf('relampago', '', 'r2')];
    for (const x of tags) expect(x).toMatch(/^[0-9a-f]{10}$/);
    expect(new Set(tags).size).toBe(tags.length);
    expect(tagOf('duplas', 'ABCD', 'r1')).toBe(tagOf('duplas', 'ABCD', 'r1'));
  });
  it('código: só letras que não se confundem', () => {
    expect(cleanCode(' ab-1c0dzz')).toBe('ABCD');
    for (let i = 0; i < 50; i++) expect(cleanCode(newCode())).toHaveLength(4);
  });
  it('nas duplas, as duas primeiras pessoas jogam juntas, seja qual for a cadeira', () => {
    const who = { hero: 'novato' as const, outfit: 0, nick: 1 };
    expect(placesOf([who, who, who, who], false)).toEqual([0, 1, 2, 3]);
    expect(placesOf([null, who, null, who], true)).toEqual([1, 0, 5, 3]);
    const link = { turns: new Map(), known: 0 } as unknown as Link;
    const s = new OnlineSession({ k: 'go', seed: 7, you: 3, seats: [null, who, null, who], key: 'x' } as never, link, 'duplas');
    expect(s.seat).toBe(3);
    expect(s.match.empires).toHaveLength(6);
    expect(allied(s.match, s.seat, 0)).toBe(true);
    expect(s.match.cfg).toBe(MODES.duplas.cfg);
  });
});

describe('liga da ranqueada', () => {
  it('soma pelo lugar, vale metade sem outra pessoa e nunca fica abaixo de zero', () => {
    const r = migrate({}).rank;
    enterRanked(r);
    expect(settleRanked(r, 1, 2)).toBe(30);
    enterRanked(r);
    expect(r).toMatchObject({ points: 10, owed: 20 });
    expect(settleRanked(r, 1, 1)).toBe(15);
    enterRanked(r);
    expect(settleRanked(r, 4, 3)).toBe(-20);
    expect(r).toEqual({ points: 25, owed: 0, played: 3 });
    r.points = 5;
    enterRanked(r);
    expect(settleRanked(r, 4, 4)).toBe(-5);
    expect(r.points).toBe(0);
  });
  it('fechar o jogo no meio custa os pontos, e a ligação que caiu não', () => {
    const r = { points: 100, owed: 0, played: 0 };
    enterRanked(r);
    expect(migrate({ rank: { ...r } }).rank).toEqual({ points: 80, owed: 0, played: 0 });
    expect(settleRanked(r, null, 2)).toBe(0);
    expect(r).toEqual({ points: 100, owed: 0, played: 0 });
  });
  it('sobe de liga na marca certa', () => {
    for (const [i, s] of LEAGUE.steps.entries()) expect(leagueAt(s.at).step).toBe(LEAGUE.steps[i]);
    expect(leagueAt(119).next?.id).toBe('leagueSilver');
    expect(leagueAt(5000).next).toBeNull();
  });
  it('progresso antigo ganha a liga zerada sem perder nada', () => {
    expect(migrate({ v: 3, gold: 77, wins: 2 })).toMatchObject({ gold: 77, wins: 2, rank: { points: 0, owed: 0, played: 0 } });
    expect(migrate({ rank: { points: -4, owed: 9, played: Number.NaN } }).rank).toEqual({ points: 0, owed: 0, played: 0 });
  });
});
