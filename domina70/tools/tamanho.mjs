// Confere o tamanho do jogo pronto contra o limite combinado (docs/TAMANHO.md). Uso: node tools/tamanho.mjs [pasta]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const KB = 1024;
/** Limites em KB já compactados, que é o que a pessoa baixa, menos o do aplicativo, que é o arquivo inteiro. */
const LIMIT = { total: 1024, motor: 150, letras: 60, app: 10 * KB };

const dir = process.argv[2] ?? 'dist';
const list = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(join(d, e.name)) : join(d, e.name)));
const size = (f) => {
  const b = readFileSync(f);
  // Letra, imagem e som já vêm compactados.
  return /\.(woff2|png|webp|mp3|ogg|m4a)$/.test(f) ? b.length : gzipSync(b, { level: 9 }).length;
};
const files = list(dir).map((f) => ({ f, raw: statSync(f).size, zip: size(f) }));
const sum = (ok) => files.filter(({ f }) => ok(f)).reduce((n, x) => n + x.zip, 0) / KB;
const rows = [
  ['jogo inteiro', sum(() => true), LIMIT.total],
  ['motor gráfico', sum((f) => /motor-[^/]*\.js$/.test(f)), LIMIT.motor],
  ['letras', sum((f) => f.endsWith('.woff2')), LIMIT.letras],
];
const apk = 'android/app/build/outputs/apk/release/app-release.apk';
if (existsSync(apk)) rows.push(['aplicativo', statSync(apk).size / KB, LIMIT.app]);

let bad = false;
for (const [name, kb, max] of rows) {
  const over = kb > max || kb === 0;
  bad ||= over;
  console.log(`${over ? 'PASSOU' : 'ok    '}  ${name.padEnd(14)} ${kb.toFixed(0).padStart(6)} KB de ${max} KB`);
}
if (bad) {
  console.error('\nO jogo passou do tamanho combinado. Os maiores arquivos:');
  for (const x of files.sort((a, b) => b.zip - a.zip).slice(0, 5)) console.error(`  ${(x.zip / KB).toFixed(0)} KB  ${x.f}`);
  process.exit(1);
}
