import { expect, it, vi } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { landRank, LAND_RANKS, rankPart } from '../../src/config/ranks';
import { setLang } from '../../src/i18n';
import { rankName } from '../../src/i18n/names';

vi.stubGlobal('document', { documentElement: {} });

it('os degraus só sobem, cabem antes da meta e têm nome nas três línguas', () => {
  for (let i = 1; i < LAND_RANKS.length; i++) expect(LAND_RANKS[i]).toBeGreaterThan(LAND_RANKS[i - 1]!);
  expect(LAND_RANKS.at(-1)).toBeLessThan(BALANCE.match.winShare);
  for (const lang of ['pt', 'en', 'es'] as const) {
    setLang(lang);
    expect(new Set(LAND_RANKS.map((_, i) => rankName(i))).size).toBe(LAND_RANKS.length);
  }
  setLang('pt');
});

it('a barra enche do degrau de agora até o próximo e nunca passa das pontas', () => {
  expect([0, 0.079, 0.08, 0.5, 1].map(landRank)).toEqual([0, 0, 1, 9, 10]);
  expect(rankPart(0.095, 1, 0.8)).toBeCloseTo(0.5);
  // Perdeu terra depois de subir: a barra zera, o degrau fica.
  expect(rankPart(0.02, 3, 0.8)).toBe(0);
  expect(rankPart(0.9, 10, 0.8)).toBe(1);
});
