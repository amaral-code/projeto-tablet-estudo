// Servidor da conta e banco de verdade (o motor da Cloudflare, na máquina), com um Google e um correio de mentira.
// O Google de mentira assina como o real: a conferência é a mesma nos dois casos. Nada sai para a internet.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';

const root = fileURLToPath(new URL('..', import.meta.url));
export const GOOGLE_ID = 'jogo-local.apps.googleusercontent.com';

export async function startStack(o = {}) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'local', alg: 'RS256', use: 'sig' };
  /** Cartas que o correio de mentira recebeu, da mais nova para a mais velha. */
  const mails = [];
  const post = { down: false };
  const r = await build({ entryPoints: [`${root}server/conta.ts`], bundle: true, write: false, format: 'esm', target: 'es2022', conditions: ['workerd', 'worker', 'browser'], logLevel: 'error' });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      host: '127.0.0.1',
      port: o.port ?? 0,
      ...(o.persist ? { defaultPersistRoot: o.persist, d1Persist: true } : {}),
      workers: [
        {
          name: 'conta',
          modules: true,
          script: r.outputFiles[0].text,
          compatibilityDate: '2026-12-01',
          d1Databases: { DB: 'contas' },
          bindings: { ORIGINS: o.origins ?? 'https://jogo.exemplo', GOOGLE_IDS: GOOGLE_ID, MAIL_FROM: 'Domina 80 <codigo@exemplo.local>', MAX_MAILS_DAY: '1000', HASH_KEY: 'chave-so-para-teste-na-maquina-0123456789', MAIL_KEY: 'chave-local', ...o.env },
          ratelimits: o.noLimits ? {} : { LIMIT: { namespace_id: '1101', simple: { limit: o.limit ?? 1000, period: 60 } }, LIMIT_MAIL: { namespace_id: '1102', simple: { limit: o.limitMail ?? 1000, period: 60 } } },
          async outboundService(request) {
            const url = new URL(request.url);
            if (url.href === 'https://www.googleapis.com/oauth2/v3/certs') return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'content-type': 'application/json' } });
            if (url.href === 'https://api.resend.com/emails') {
              if (post.down) return new Response('{}', { status: 500 });
              const m = await request.json();
              mails.unshift({ to: m.to[0], subject: m.subject, text: m.text, code: /\d{6}/.exec(m.text)[0] });
              o.onMail?.(mails[0]);
              return new Response('{"id":"1"}');
            }
            return new Response('fora do ensaio', { status: 599 });
          },
        },
      ],
    }),
  );
  const db = await mf.getD1Database('DB', 'conta');
  await db.prepare('CREATE TABLE IF NOT EXISTS d1_migrations (name TEXT PRIMARY KEY)').run();
  for (const f of readdirSync(`${root}migrations`).sort()) {
    if (await db.prepare('SELECT 1 FROM d1_migrations WHERE name = ?').bind(f).first()) continue;
    const parts = readFileSync(`${root}migrations/${f}`, 'utf8').replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean);
    await db.batch(parts.map((s) => db.prepare(s)));
    await db.prepare('INSERT INTO d1_migrations VALUES (?)').bind(f).run();
  }
  return {
    mf,
    db,
    mails,
    post,
    url: (await mf.ready).origin,
    /** Crachá do Google assinado; os campos trocados servem para testar crachá errado. */
    badge: (claims, bad = {}) =>
      new SignJWT({ email_verified: true, ...claims })
        .setProtectedHeader({ alg: 'RS256', kid: 'local' })
        .setIssuer(bad.iss ?? 'https://accounts.google.com')
        .setAudience(bad.aud ?? GOOGLE_ID)
        .setIssuedAt()
        .setExpirationTime(bad.exp ?? '1h')
        .sign(bad.key ?? privateKey),
    stop: () => mf.dispose(),
  };
}
