import { describe, expect, it, vi } from 'vitest';
import { MISSION_IDS, MISSION_SLOTS, MISSIONS } from '../../src/config/missions';
import { missionRows, openMissions, settleMissions } from '../../src/game/missions';
import { migrate } from '../../src/services/storage';
import { newMatch } from './helpers';

vi.stubGlobal('document', { documentElement: {} });
const end = { finished: true, won: false };

describe('missões', () => {
  it('quem já jogava antes delas começa com as três primeiras e nada do que tinha muda', () => {
    const save = migrate({ v: 3, gold: 77, owned: ['novato-0', 'maga-0'], hero: 'maga', matches: 9 });
    expect(openMissions(save).map((o) => o.id)).toEqual(MISSION_IDS.slice(0, MISSION_SLOTS));
    expect(save).toMatchObject({ gold: 77, owned: ['novato-0', 'maga-0'], hero: 'maga', matches: 9 });
  });

  it('a contagem soma de uma partida para outra, paga uma vez só e abre a próxima', () => {
    const save = migrate({ gold: 10 });
    const m = newMatch(3);
    m.empires[0].stats.postsBuilt = 35;
    let rows = settleMissions(save, m, 0, end);
    // Terminar uma partida fecha a primeira; os postos ficam pela metade.
    expect(rows.map((r) => [r.id, r.now, r.done])).toEqual([['joga', 1, true], ['postos', 35, false], ['doma', 0, false]]);
    expect(save.gold).toBe(10 + MISSIONS.joga.gold);
    rows = settleMissions(migrate(JSON.parse(JSON.stringify(save))), m, 0, end);
    expect(rows.find((r) => r.id === 'postos')).toMatchObject({ from: 35, now: 60, done: true });
    expect(missionRows(save).map((r) => r.id)).toEqual(['postos', 'doma', 'poder']);
  });

  it('sair no meio soma o que foi feito, mas não conta como partida terminada nem vitória', () => {
    const save = migrate({});
    const m = newMatch(3);
    m.empires[0].stats.tamed = 2;
    const rows = settleMissions(save, m, 0, { finished: false, won: false });
    expect(rows.every((r) => !r.done)).toBe(true);
    expect(missionRows(save).map((r) => r.now)).toEqual([0, 0, 2]);
    expect(save.gold).toBe(0);
  });

  it('a fatia do mapa vale pela melhor partida, sem somar', () => {
    const save = migrate({ missions: { next: 6, open: [{ id: 'mapa20', n: 12 }] } });
    const m = newMatch(3);
    m.empires[0].bestShare = 0.15;
    expect(settleMissions(save, m, 0, end).find((r) => r.id === 'mapa20')).toMatchObject({ from: 12, now: 15, done: false });
  });

  it('a lista dá a volta sem repetir missão aberta e aguenta salvamento mexido', () => {
    const save = migrate({ missions: { next: 1e12, open: [{ id: 'nada', n: 3 }, { id: 'chefe', n: -4 }, { id: 'chefe', n: 1 }, null, 7] } as never });
    const m = newMatch(3);
    Object.assign(m.empires[0].stats, Object.fromEntries(Object.keys(m.empires[0].stats).filter((k) => k !== 'gathered').map((k) => [k, 500])));
    m.empires[0].bestShare = 0.9;
    for (let i = 0; i < 30; i++) {
      const ids = openMissions(save).map((o) => o.id);
      expect(new Set(ids).size).toBe(MISSION_SLOTS);
      expect(settleMissions(save, m, 0, { finished: true, won: true }).every((r) => r.done)).toBe(true);
    }
    expect(save.missions.next).toBeGreaterThan(0);
  });
});
