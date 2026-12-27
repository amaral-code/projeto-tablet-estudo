// Coletor, painel e banco de verdade (o motor da Cloudflare, na máquina), com um Access de mentira na frente.
// O Access de mentira assina o crachá como o real: o painel passa pela mesma conferência nos dois casos.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';

const root = fileURLToPath(new URL('..', import.meta.url));
const AUD = 'aplicativo-local';
export const OWNER = 'dona@exemplo.local';

async function bundle(entry) {
  const r = await build({ entryPoints: [`${root}server/${entry}.ts`], bundle: true, write: false, format: 'esm', target: 'es2022', conditions: ['workerd', 'worker', 'browser'], external: ['cloudflare:workers'], logLevel: 'error' });
  return r.outputFiles[0].text;
}

/** @param {{country?: string, persist?: string, assets?: string, collectorPort?: number, accessPort?: number, origins?: string, panel?: Record<string,string>, collector?: Record<string,string>, noLimits?: boolean}} o */
export async function startStack(o = {}) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'local', alg: 'RS256', use: 'sig' };
  let mf;
  let user = null;

  const access = createServer(async (req, res) => {
    const base = `http://127.0.0.1:${access.address().port}`;
    const url = new URL(req.url, base);
    if (url.pathname === '/cdn-cgi/access/certs') return res.setHeader('content-type', 'application/json').end(JSON.stringify({ keys: [jwk] }));
    // Troca de pessoa, só para teste: /entrar?email=...
    if (url.pathname === '/entrar') {
      user = url.searchParams.get('email');
      return res.writeHead(302, { location: '/' }).end();
    }
    const headers = new Headers(Object.entries(req.headers).filter(([k, v]) => typeof v === 'string' && k !== 'host' && k !== 'cf-access-jwt-assertion' && k !== 'connection'));
    if (user) headers.set('cf-access-jwt-assertion', await badge(user));
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try {
      const panel = await mf.getWorker('painel');
      const r = await panel.fetch(url.href, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
      const out = Object.fromEntries(r.headers);
      delete out['content-encoding'];
      delete out['content-length'];
      res.writeHead(r.status, out).end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(502).end();
    }
  });
  await new Promise((ok) => access.listen(o.accessPort ?? 0, '127.0.0.1', ok));
  const team = `http://127.0.0.1:${access.address().port}`;

  /** Crachá assinado; os campos trocados servem para testar crachá errado. */
  async function badge(email, bad = {}) {
    return new SignJWT({ email, type: 'app' })
      .setProtectedHeader({ alg: 'RS256', kid: 'local' })
      .setIssuer(bad.iss ?? team)
      .setAudience(bad.aud ?? AUD)
      .setIssuedAt()
      .setExpirationTime(bad.exp ?? '1h')
      .sign(bad.key ?? privateKey);
  }

  const [collector, panel] = await Promise.all([bundle('collector'), bundle('panel')]);
  const shared = { modules: true, compatibilityDate: '2026-12-01', d1Databases: { DB: 'terraboom' } };
  const options = convertV4MiniflareOptions({
    host: '127.0.0.1',
    port: o.collectorPort ?? 0,
    cf: { country: o.country ?? 'BR' },
    ...(o.persist ? { defaultPersistRoot: o.persist, d1Persist: true } : {}),
    workers: [
      {
        ...shared,
        name: 'coletor',
        script: collector,
        bindings: { ORIGINS: o.origins ?? 'https://jogo.exemplo', MAX_EVENTS_DAY: '30000', ...o.collector },
        serviceBindings: { DESK: { name: 'painel', entrypoint: 'Desk' } },
        ratelimits: o.noLimits ? {} : { LIMIT: { namespace_id: '1001', simple: { limit: 60, period: 60 } }, LIMIT_PULSE: { namespace_id: '1002', simple: { limit: 60, period: 60 } } },
      },
      {
        ...shared,
        name: 'painel',
        script: panel,
        bindings: { AMBIENTE: 'desenvolvimento', TEAM_DOMAIN: team, POLICY_AUD: AUD, ADMIN_EMAIL: OWNER, MAX_EVENTS_DAY: '30000', ...o.panel },
        ...(o.assets ? { assets: { directory: o.assets, binding: 'ASSETS', routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: true } } } : {}),
      },
    ],
  });
  mf = new Miniflare(options);
  const db = await mf.getD1Database('DB', 'coletor');
  await migrate(db);
  return {
    mf,
    db,
    team,
    badge,
    collectorUrl: (await mf.ready).origin,
    login: (email) => (user = email),
    async stop() {
      await mf.dispose();
      access.closeAllConnections();
      await new Promise((ok) => access.close(ok));
    },
  };
}

export async function migrate(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS d1_migrations (name TEXT PRIMARY KEY)').run();
  for (const f of readdirSync(`${root}migrations`).sort()) {
    if (await db.prepare('SELECT 1 FROM d1_migrations WHERE name = ?').bind(f).first()) continue;
    const sql = readFileSync(`${root}migrations/${f}`, 'utf8').replace(/--.*$/gm, '');
    // Gatilho tem ponto e vírgula por dentro: só corta no fim do comando.
    const parts = sql.match(/\s*CREATE TRIGGER[\s\S]*?\bEND;|[^;]+;/g).map((s) => s.trim()).filter((s) => s.length > 1);
    await db.batch(parts.map((s) => db.prepare(s)));
    await db.prepare('INSERT INTO d1_migrations VALUES (?)').bind(f).run();
  }
}
