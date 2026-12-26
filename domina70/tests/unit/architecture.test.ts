import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}
const code = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');

describe('separação entre regras e tela', () => {
  for (const file of [...files('src/sim'), ...files('src/ai'), ...files('src/config')]) {
    it(`${file} não depende de tela nem de relógio`, () => {
      const text = code(file);
      expect(text).not.toMatch(/phaser|\bwindow\b|\bdocument\b|localStorage/i);
      expect(text).not.toMatch(/from '\.\.\/(render|ui|services|i18n)/);
      expect(text).not.toMatch(/Math\.(random|sin|cos|tan|atan2?|pow|exp|log\w*|hypot|cbrt)\b|\*\*/);
      expect(text).not.toMatch(/\bDate\b|performance\.now/);
    });
  }

  it('as regras não conhecem os bots', () => {
    for (const f of files('src/sim')) expect(code(f)).not.toMatch(/from '\.\.\/ai/);
  });
});
