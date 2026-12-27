// Ensaio da cópia de segurança, só na máquina: grava, exporta, restaura em outro banco e compara tudo.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'terraboom-copia-'));
// Trabalha numa pasta temporária: o banco local do projeto não é tocado.
for (const f of ['wrangler.painel.jsonc', 'migrations']) cpSync(join(root, f), join(dir, f), { recursive: true });
const wrangler = (...a) => execFileSync(join(root, 'node_modules/.bin/wrangler'), ['d1', ...a, '-c', 'wrangler.painel.jsonc'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
const rows = (db, env, sql) => JSON.parse(wrangler('execute', db, '--env', env, '--local', '--json', '--command', sql))[0].results;
const FROM = ['terraboom-producao', 'producao'];
const TO = ['terraboom-teste', 'teste'];
try {
  wrangler('migrations', 'apply', FROM[0], '--env', FROM[1], '--local');
  const sql = Array.from({ length: 40 }, (_, i) => `INSERT INTO events VALUES ('e${i}', '${i % 2 ? 'first_open' : 'session_start'}', ${i}, ${i}, '2026-12-26', 'BR', 'android', '0.2.0', '{"newDay":true,"texto":"d''água; fim"}');`).join('\n');
  writeFileSync(join(dir, 'dados.sql'), `${sql}\nINSERT INTO countries VALUES ('BR', 1, 20);\nINSERT INTO settings VALUES ('prefs', '{"player":false}');`);
  wrangler('execute', FROM[0], '--env', FROM[1], '--local', '--yes', '--file', join(dir, 'dados.sql'));
  wrangler('export', FROM[0], '--env', FROM[1], '--local', '--output', join(dir, 'copia.sql'));
  wrangler('execute', TO[0], '--env', TO[1], '--local', '--yes', '--file', join(dir, 'copia.sql'));
  let ok = true;
  for (const t of ['events', 'counts', 'countries', 'settings']) {
    const [a, b] = [FROM, TO].map((x) => rows(...x, `SELECT * FROM ${t}`));
    const same = a.length > 0 && JSON.stringify(a) === JSON.stringify(b);
    ok &&= same;
    console.log(`${same ? 'igual    ' : 'DIFERENTE'} ${t}: ${a.length} e ${b.length} linhas`);
    if (!same) console.log(JSON.stringify(a).slice(0, 300), '\n', JSON.stringify(b).slice(0, 300));
  }
  // O banco restaurado precisa continuar somando.
  rows(...TO, "INSERT INTO events VALUES ('novo', 'first_open', 1, 1, '2026-12-26', 'BR', 'android', '0.2.0', '{}')");
  const n = rows(...TO, "SELECT n FROM counts WHERE measure = 'first_open'")[0].n;
  ok &&= n === 21;
  console.log(`${n === 21 ? 'soma certa' : 'SOMA ERRADA'} depois de restaurar: ${n}`);
  process.exitCode = ok ? 0 : 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
