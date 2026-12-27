import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HERO_IDS, OUTFITS } from '../../src/config/heroes';
import { powersOf } from '../../src/config/powers';
import { COMBO_IDS, RELIC_IDS } from '../../src/config/relics';
import { MODES } from '../../src/config/modes';
import { GAME_NAME } from '../../src/config/game';

/** A página da loja promete coisas. Mudou o jogo, este teste acusa o texto velho. */
const LIMITS = { titulo: 30, 'descricao-curta': 80, descricao: 4000, novidades: 500 } as const;
const read = (lang: string, file: string) => readFileSync(`loja/${lang}/${file}.txt`, 'utf8').trim();

describe.each(['pt-BR', 'en-US'])('textos da loja em %s', (lang) => {
  it.each(Object.entries(LIMITS))('%s cabe em %i letras', (file, max) => {
    const text = read(lang, file);
    expect(text.length).toBeGreaterThan(10);
    expect([...text].length).toBeLessThanOrEqual(max);
  });

  it('título e descrição curta não usam o que a Google Play recusa', () => {
    const text = `${read(lang, 'titulo')} ${read(lang, 'descricao-curta')}`;
    expect(text).not.toMatch(/gr[aá]tis|free|melhor|best|n[º°o]\s?1\b|#1|top\b|an[uú]ncio|\bads?\b|desconto|sale|\p{Extended_Pictographic}/iu);
    expect(text).not.toMatch(/\p{Lu}{4,}/u);
  });

  it('os números são os do jogo', () => {
    const text = read(lang, 'descricao');
    const powers = HERO_IDS.map((h) => powersOf(h)!.length);
    expect([Math.min(...powers), Math.max(...powers), OUTFITS]).toEqual([3, 5, 5]);
    expect(text).toContain(`• ${HERO_IDS.length} `);
    expect(text).toContain(`• ${RELIC_IDS.length} `);
    expect(text).toMatch(new RegExp(`(com|with) ${COMBO_IDS.length} `));
    expect(text).toMatch(new RegExp(`(contra|against) ${MODES.normal.empires - 1} `));
    expect(text).toMatch(new RegExp(`(contra|against) ${MODES.rapida.empires - 1} `));
  });

  it('diz que os rivais são do computador', () => {
    for (const file of ['descricao-curta', 'descricao', 'novidades']) expect(read(lang, file)).toMatch(/computador|computer/i);
  });
});

it('o nome é o mesmo dentro do jogo, embaixo do ícone, na página e na loja', () => {
  const { full, top, low } = GAME_NAME;
  expect(`${top}${low}`).toBe(full);
  expect(JSON.parse(readFileSync('loja/identidade.json', 'utf8')).nome).toBe(full);
  expect(JSON.parse(readFileSync('capacitor.config.json', 'utf8')).appName).toBe(`${full} (teste)`);
  expect(readFileSync('index.html', 'utf8')).toContain(`<title>${full}</title>`);
  expect(readFileSync('loja/politica-de-privacidade.html', 'utf8')).toContain(full);
  for (const lang of ['pt-BR', 'en-US']) expect(read(lang, 'titulo')).toMatch(new RegExp(`^${full}\\b`));
});
