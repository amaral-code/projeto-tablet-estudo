import { describe, expect, it, vi } from 'vitest';
import { COMBO_IDS, RELIC_IDS, RELICS } from '../../src/config/relics';
import { NICKS } from '../../src/config/nicks';
import { pack, salvage, unpack } from '../../src/game/snapshot';
import { planMatch, Session } from '../../src/game/session';
import { Wardrobe } from '../../src/game/wardrobe';
import { setLang } from '../../src/i18n';
import { comboName, comboText, relicName, relicText } from '../../src/i18n/names';
import { ICONS } from '../../src/render/art/icons';
import { migrate } from '../../src/services/storage';

vi.stubGlobal('document', { documentElement: {} });

describe('texto das cartas', () => {
  for (const lang of ['pt', 'en', 'es'] as const) {
    it(`toda relíquia tem nome curto e uma frase só (${lang})`, () => {
      setLang(lang);
      for (const id of RELIC_IDS) {
        expect(relicName(id).length, id).toBeLessThanOrEqual(15);
        const text = relicText(id);
        // Curta para ler as três cartas em poucos segundos.
        expect(text.length, `${id}: ${text}`).toBeLessThanOrEqual(50);
        expect(text.split(' ').length, `${id}: ${text}`).toBeLessThanOrEqual(10);
        expect(text.match(/[.!?](\s|$)/g), `${id}: ${text}`).toHaveLength(1);
      }
      for (const id of COMBO_IDS) {
        expect(comboName(id).length, id).toBeLessThanOrEqual(19);
        expect(comboText(id).length, id).toBeLessThanOrEqual(48);
      }
      expect(new Set(RELIC_IDS.map(relicName)).size).toBe(RELIC_IDS.length);
    });
  }

  it('cada relíquia e cada combinação têm desenho próprio e família', () => {
    const seen = new Set<string>();
    for (const id of [...RELIC_IDS.map((r) => `r-${r}`), ...COMBO_IDS.map((c) => `c-${c}`)]) seen.add(JSON.stringify(ICONS[id as keyof typeof ICONS]));
    expect(seen.size).toBe(RELIC_IDS.length + COMBO_IDS.length);
    expect(seen.has('undefined')).toBe(false);
    for (const id of RELIC_IDS) expect(['luta', 'defesa', 'bando', 'riqueza']).toContain(RELICS[id].family);
  });
});

describe('partida guardada de uma versão antiga', () => {
  const old = (): string => {
    const s = new Session(planMatch(5, 'normal', null));
    s.match.empires[0].bestShare = 0.4;
    s.match.tick = 30 * 60 * 8;
    return JSON.stringify({ ...JSON.parse(pack(s)), format: 1 });
  };

  it('não abre, mas paga em ouro o que ela valia', () => {
    const text = old();
    expect(unpack(text)).toBeNull();
    const save = migrate({ v: 2, gold: 300, owned: ['novato-0', 'arqueira-0'], hero: 'arqueira', wins: 4 });
    const gold = new Wardrobe(save).refund(salvage(text, 0)!);
    expect(gold).toBeGreaterThan(0);
    expect(save.gold).toBe(300 + gold);
    // O resto do progresso não é tocado.
    expect(save).toMatchObject({ owned: ['novato-0', 'arqueira-0', 'robo-0'], hero: 'arqueira', wins: 4 });
  });

  it('texto estragado ou mexido não dá ouro', () => {
    expect(salvage('{', 0)).toBeNull();
    expect(salvage('null', 0)).toBeNull();
    const d = JSON.parse(old()) as { plain: { empires: { bestShare: number }[] } };
    d.plain.empires[0].bestShare = 9000;
    expect(salvage(JSON.stringify(d), 0)).toBeNull();
  });
});

describe('apelido dos rivais', () => {
  it('são muitos, curtos e sem repetição', () => {
    expect(NICKS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(NICKS.map((n) => n.toLowerCase())).size).toBe(NICKS.length);
    for (const n of NICKS) expect(n, n).toMatch(/^[\p{L}\d_]{3,10}$/u);
  });

  it('cada império tem o seu, muda de partida para partida e volta igual ao continuar', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const s = new Session(planMatch(seed, 'normal', null));
      expect(new Set(s.names).size).toBe(6);
      seen.add(s.names.join());
      expect(unpack(pack(s))!.names).toEqual(s.names);
    }
    expect(seen.size).toBe(6);
  });
});
