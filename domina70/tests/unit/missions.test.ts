import { describe, expect, it, vi } from 'vitest';
import { FIRST_ROUND, MISSION_SLOTS, MISSIONS, ROUND, type MissionId } from '../../src/config/missions';
import { MODES } from '../../src/config/modes';
import { missionAt, missionRows, openMissions, settleMissions, termsOf } from '../../src/game/missions';
import { en } from '../../src/i18n/en';
import { pt } from '../../src/i18n/pt';
import { setLang } from '../../src/i18n';
import { migrate, type SaveData } from '../../src/services/storage';
import { missionText } from '../../src/ui/missions';
import type { Match } from '../../src/sim/types';
import { newMatch } from './helpers';

vi.stubGlobal('document', { documentElement: {} });
const end = { finished: true, won: false };
/** Montar o mapa é o que demora: um só serve a todos, e cada teste leva a sua cópia dos números. */
const BASE = newMatch(3);
const freshMatch = (): Match => ({ ...BASE, empires: structuredClone(BASE.empires) });
const quickMatch = (): Match => ({ ...freshMatch(), cfg: MODES.rapida.cfg });
/** Uma partida em que tudo foi feito, para fechar qualquer missão. */
function greatMatch(): Match {
  const m = freshMatch();
  const e = m.empires[0];
  Object.assign(e.stats, Object.fromEntries(Object.keys(e.stats).filter((k) => k !== 'gathered').map((k) => [k, 500])));
  Object.assign(e, { bestShare: 0.9, house: 5, place: 1, relics: Array(5).fill('corrente'), powers: Array(5).fill(e.power) });
  return m;
}

describe('missões', () => {
  it('quem já jogava antes delas começa com as três primeiras e nada do que tinha muda', () => {
    const save = migrate({ v: 3, gold: 77, owned: ['novato-0', 'maga-0'], hero: 'maga', matches: 9 });
    expect(openMissions(save).map((o) => o.id)).toEqual(FIRST_ROUND.slice(0, MISSION_SLOTS));
    expect(save).toMatchObject({ gold: 77, owned: ['novato-0', 'maga-0'], hero: 'maga', matches: 9 });
  });

  it('a contagem soma de uma partida para outra, paga uma vez só e abre a próxima', () => {
    const save = migrate({ gold: 10 });
    const m = freshMatch();
    m.empires[0].stats.postsBuilt = 35;
    let rows = settleMissions(save, m, 0, end);
    // Terminar uma partida fecha a primeira; os postos ficam pela metade.
    expect(rows.map((r) => [r.id, r.now, r.done])).toEqual([['joga', 1, true], ['postos', 35, false], ['doma', 0, false]]);
    expect(save.gold).toBe(10 + termsOf({ id: 'joga' })[1]);
    rows = settleMissions(migrate(JSON.parse(JSON.stringify(save))), m, 0, end);
    expect(rows.find((r) => r.id === 'postos')).toMatchObject({ from: 35, now: 60, done: true });
    expect(missionRows(save).map((r) => r.id)).toEqual(['postos', 'doma', 'poder']);
  });

  it('sair no meio soma o que foi feito, mas não conta como partida terminada nem vitória', () => {
    const save = migrate({});
    const m = freshMatch();
    m.empires[0].stats.tamed = 2;
    const rows = settleMissions(save, m, 0, { finished: false, won: false });
    expect(rows.every((r) => !r.done)).toBe(true);
    expect(missionRows(save).map((r) => r.now)).toEqual([0, 0, 2]);
    expect(save.gold).toBe(0);
  });

  it('a fatia do mapa vale pela melhor partida, sem somar', () => {
    const save = migrate({ missions: { next: 6, open: [{ id: 'mapa20', n: 12 }] } });
    const m = freshMatch();
    m.empires[0].bestShare = 0.15;
    expect(settleMissions(save, m, 0, end).find((r) => r.id === 'mapa20')).toMatchObject({ from: 12, now: 15, done: false });
  });

  it('a lista dá a volta sem repetir missão aberta e aguenta salvamento mexido', () => {
    const save = migrate({ missions: { next: 1e12, open: [{ id: 'nada', n: 3 }, { id: 'chefe', n: -4, turn: 'x' }, { id: 'chefe', n: 1 }, { id: 'toString', n: 2 }, null, 7] } as never });
    expect(save.missions.open).toEqual([{ id: 'nada', n: 3 }, { id: 'chefe', n: 0 }, { id: 'toString', n: 2 }]);
    const m = greatMatch();
    for (let i = 0; i < 30; i++) {
      const ids = openMissions(save).map((o) => o.id);
      expect(new Set(ids).size).toBe(MISSION_SLOTS);
      expect(settleMissions(save, m, 0, { finished: true, won: true }).every((r) => r.done || r.goal > 1)).toBe(true);
    }
    expect(save.missions.next).toBeGreaterThan(0);
  });

  it('nunca acabam nem voltam iguais: depois da primeira volta mudam a ordem, o tema e o número', () => {
    const save = migrate({});
    const m = greatMatch();
    const seen: string[] = [];
    const last = new Map<MissionId, number>();
    let gold = 0;
    for (let match = 0; match < 150; match++) {
      for (const r of settleMissions(save, m, 0, { finished: true, won: true })) {
        if (!r.done) continue;
        expect(r.gold).toBeGreaterThanOrEqual(30);
        expect(r.gold).toBeLessThanOrEqual(100);
        gold += r.gold;
        const at = seen.push(r.id) - 1;
        // O mesmo tema só volta depois de pelo menos outros doze.
        if (last.has(r.id)) expect(at - last.get(r.id)!, `${r.id} na posição ${at}`).toBeGreaterThan(12);
        last.set(r.id, at);
      }
    }
    expect(save.gold).toBe(gold);
    expect(seen.length).toBeGreaterThan(300);
    // Voo, navio, portal e tatu só caem nas missões do passe.
    expect(new Set(seen).size).toBe(Object.keys(MISSIONS).length - 4);
    // Os temas novos vêm logo depois da primeira volta.
    expect(seen.slice(0, 3)).toEqual(FIRST_ROUND.slice(0, 3));
    expect(ROUND[0]).toContain(missionAt(FIRST_ROUND.length).id);
    // Cada volta tem todos os temas, uma vez cada, e uma ordem só dela.
    const size = ROUND.flat().length;
    const round = (k: number) => Array.from({ length: size }, (_, i) => missionAt(FIRST_ROUND.length + size * k + i));
    expect(new Set(round(0).map((r) => r.id)).size).toBe(size);
    expect(round(0).map((r) => r.id)).not.toEqual(round(1).map((r) => r.id));
    expect(round(4)).toEqual(round(4));
    expect(round(4)[0].turn).toBe(5);
    // De uma volta para a seguinte o número muda. O chefe é um só mesmo.
    for (const id of ROUND.flat()) for (let turn = 0; turn < 12 && id !== 'chefe'; turn++) expect(termsOf({ id, turn })[0], id).not.toBe(termsOf({ id, turn: turn + 1 })[0]);
  });

  it('quem já dava a segunda volta na versão anterior guarda as abertas, com o número que elas pediam', () => {
    const save = migrate({ gold: 410, matches: 31, missions: { next: 23, open: [{ id: 'casa', n: 0 }, { id: 'postos', n: 48 }, { id: 'mapa40', n: 33 }] } });
    expect(missionRows(save)).toMatchObject([{ id: 'casa', goal: 1, gold: 50 }, { id: 'postos', now: 48, goal: 60, gold: 40 }, { id: 'mapa40', now: 33, goal: 40, gold: 70 }]);
    const m = freshMatch();
    m.empires[0].stats.postsBuilt = 12;
    expect(settleMissions(save, m, 0, end).filter((r) => r.done).map((r) => r.id)).toEqual(['postos']);
    expect(save.gold).toBe(450);
    // A que entrou é da volta nova, e a volta vai junto no salvamento.
    const fresh = save.missions.open[2];
    expect(fresh.turn).toBe(1);
    expect(migrate(JSON.parse(JSON.stringify(save))).missions).toEqual(save.missions);
    expect(missionRows(save)[2].goal).toBe(MISSIONS[fresh.id as MissionId].steps[1][0]);
  });

  it('missão da partida completa cede a vaga a quem joga a rápida, e não volta enquanto só houver rápida', () => {
    const save = migrate({ missions: { next: 18, open: [{ id: 'chefe', n: 0 }, { id: 'torre', n: 2 }, { id: 'postos', n: 1 }] } });
    // Na normal ela fica, mesmo sem ter andado.
    settleMissions(save, freshMatch(), 0, end);
    expect(save.missions.open.map((o) => o.id)).toContain('chefe');
    const rows = settleMissions(save, quickMatch(), 0, end);
    expect(rows.map((r) => r.id)).toEqual(['torre', 'postos']);
    // A das torres já tinha andado: ninguém perde o que fez.
    expect(save.missions.open.map((o) => o.id).slice(0, 2)).toEqual(['torre', 'postos']);
    const m = quickMatch();
    Object.assign(m.empires[0].stats, greatMatch().empires[0].stats);
    for (let i = 0; i < 80; i++) {
      settleMissions(save, m, 0, { finished: true, won: true });
      for (const o of save.missions.open) expect(MISSIONS[o.id as MissionId].full, o.id).toBeUndefined();
    }
  });

  it('das abertas, só uma pode ser das demoradas: quem nunca vence continua fechando as outras', () => {
    const save: SaveData = migrate({ missions: { next: 18, open: [] } });
    const m = greatMatch();
    Object.assign(m.empires[0], { alive: false, place: 6 });
    m.empires[0].stats.thronesTaken = m.empires[0].stats.bosses = 0;
    let done = 0;
    for (let i = 0; i < 60; i++) {
      done += settleMissions(save, m, 0, end).filter((r) => r.done).length;
      expect(save.missions.open.filter((o) => MISSIONS[o.id as MissionId].hard).length).toBeLessThanOrEqual(1);
    }
    expect(done).toBeGreaterThan(45);
  });

  it('toda missão tem texto nas três línguas, certo para uma coisa e para várias', () => {
    for (const lang of ['pt', 'en', 'es'] as const) {
      setLang(lang);
      for (const [id, { steps }] of Object.entries(MISSIONS) as [MissionId, (typeof MISSIONS)[MissionId]][]) {
        for (const [goal] of steps) {
          const text = missionText({ id, goal });
          expect(text, id).toContain(String(goal));
          expect(text, id).not.toMatch(/[{}|]/);
          expect(text.length, text).toBeLessThan(62);
          if (goal === 1 && id !== 'mapa20') expect(text, id).toMatch(/1 /);
        }
      }
    }
    setLang('pt');
    expect(Object.keys(en).filter((k) => /^mission[A-Z]/.test(k))).toEqual(Object.keys(pt).filter((k) => /^mission[A-Z]/.test(k)));
    expect(missionText({ id: 'vence', goal: 1 })).toBe('Vença 1 partida');
    expect(missionText({ id: 'vence', goal: 2 })).toBe('Vença 2 partidas');
  });
});
