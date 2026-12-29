import { describe, expect, it } from 'vitest';
import { nameKey } from '../../src/config/names';

describe('nick sem repetição', () => {
  it('maiúscula, acento, espaço, ponto e número no lugar de letra não fazem um nick novo', () => {
    for (const same of ['BIA', 'bía', 'b i a', 'b.i.a', 'b1a', 'Bi4']) expect(nameKey(same), same).toBe(nameKey('Bia'));
  });
  it('nicks diferentes continuam diferentes, inclusive pelo número do fim', () => {
    expect(new Set(['Leo', 'Leo22', 'Leo29', 'Lea', 'Nina'].map(nameKey)).size).toBe(5);
  });
});
