import { expect, it } from 'vitest';
import { SPECIES } from '../../src/config/species';
import { AFLOAT } from '../../src/render/art/afloat';
import { BLADES, PULL, ROWS } from '../../src/render/art/people';

it('todo bicho tem o seu jeito de atravessar a água, e há mais de quatro jeitos', () => {
  expect(Object.keys(AFLOAT).sort()).toEqual(Object.keys(SPECIES).sort());
  expect(new Set(Object.values(AFLOAT).map((a) => a.way)).size).toBeGreaterThanOrEqual(5);
});

it('a pá entra na frente, empurra para trás e volta mais alta', () => {
  const wet = BLADES.filter((_, k) => (k + 0.5) / ROWS < PULL);
  for (let i = 1; i < wet.length; i++) expect(wet[i][0]).toBeLessThan(wet[i - 1][0]);
  const dry = BLADES.slice(wet.length);
  expect(Math.min(...dry.map((b) => b[1]))).toBeLessThan(Math.min(...wet.map((b) => b[1])) + 0.05);
});
