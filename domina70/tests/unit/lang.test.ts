import { expect, it, vi } from 'vitest';
import { HERO_IDS, OUTFITS } from '../../src/config/heroes';
import { LANGS, setLang } from '../../src/i18n';
import { en } from '../../src/i18n/en';
import { es } from '../../src/i18n/es';
import { heroName, outfitName, petName, placeText, weaponPerks } from '../../src/i18n/names';
import { pt } from '../../src/i18n/pt';

vi.stubGlobal('document', { documentElement: {} });

it('as três línguas têm os mesmos textos, com as mesmas lacunas e o mesmo singular e plural', () => {
  const marks = (s: string) => [...new Set(s.match(/\{\w+\}|<\/?b>/g) ?? [])].sort().join() + s.split('|').length;
  for (const table of [en, es] as Record<string, string>[]) {
    expect(Object.keys(table).sort()).toEqual(Object.keys(pt).sort());
    for (const [id, text] of Object.entries(pt)) expect(marks(table[id]), id).toBe(marks(text));
  }
});
it('espanhol abre interrogação e exclamação', () => {
  for (const [id, s] of Object.entries(es)) {
    expect((s.match(/¿/g) ?? []).length, id).toBe((s.match(/\?/g) ?? []).length);
    expect((s.match(/¡/g) ?? []).length, id).toBe((s.match(/!/g) ?? []).length);
  }
});
it('nomes existem em toda língua', () => {
  for (const l of LANGS) {
    setLang(l);
    for (const h of HERO_IDS) {
      expect(heroName(h)).toBeTruthy();
      for (let o = 0; o < OUTFITS; o++) expect(outfitName(h, o), `${l} ${h} ${o}`).toBeTruthy();
      expect(weaponPerks(h).every(Boolean)).toBe(true);
    }
    expect(petName(3)).toBeTruthy();
    expect(placeText(2)).toMatch(/2/);
  }
  setLang('pt');
});
