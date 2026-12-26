import { WorkerEntrypoint } from 'cloudflare:workers';
import { NOTICE_KINDS, type Bug, type LogEntry, type NoticeKind, type Notices } from '../shared/api';
import { whoIs } from './access';
import type { PanelEnv } from './env';
import { buildHome, severity } from './home';
import { deliver, getPrefs, routine, sendOne, setSetting } from './notices';
import { isPushHost } from './push';

const NAMES: Record<NoticeKind, string> = { player: 'novo jogador', country: 'país novo', mark: 'marcos', bug: 'bug grave', outage: 'queda', daily: 'resumo diário', limit: 'limite de eventos' };

const SAFE: Record<string, string> = {
  'content-security-policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'x-robots-tag': 'noindex, nofollow',
  'strict-transport-security': 'max-age=31536000',
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...SAFE, 'cache-control': 'no-store' } });

/** Porta interna: o coletor avisa que há recado na fila. Não recebe nem devolve dado. */
export class Desk extends WorkerEntrypoint<PanelEnv> {
  async poke(): Promise<void> {
    await deliver(this.env, Date.now());
  }
}

export default {
  async fetch(request: Request, env: PanelEnv): Promise<Response> {
    // Vale para tudo, até para imagem. Sem crachá válido, nem o endereço das páginas existe.
    if (!(await whoIs(request, env))) return new Response('Acesso negado.', { status: 403, headers: { ...SAFE, 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' } });
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      const page = await env.ASSETS.fetch(request);
      const out = new Response(page.body, page);
      for (const [k, v] of Object.entries(SAFE)) out.headers.set(k, v);
      // Página nunca fica guardada; arquivo com número no nome pode ficar.
      out.headers.set('cache-control', url.pathname.startsWith('/assets/') ? 'private, max-age=31536000, immutable' : 'no-store');
      return out;
    }
    if (request.method !== 'GET' && (request.headers.get('origin') !== url.origin || request.headers.get('content-type') !== 'application/json')) return json({ error: 'Pedido recusado.' }, 403);
    try {
      return await api(route(request), request, env, Date.now());
    } catch (e) {
      console.error(route(request), e instanceof Error ? e.message : e);
      return json({ error: 'O servidor falhou. Tente de novo.' }, 500);
    }
  },
  async scheduled(event: ScheduledController, env: PanelEnv): Promise<void> {
    await routine(env, event.scheduledTime);
  },
} satisfies ExportedHandler<PanelEnv>;

const route = (r: Request) => `${r.method} ${new URL(r.url).pathname}`;

async function api(name: string, request: Request, env: PanelEnv, now: number): Promise<Response> {
  const db = env.DB;
  const log = (what: string, result = 'feito') => db.prepare('INSERT INTO log (at, what, result) VALUES (?,?,?)').bind(now, what, result).run();
  const body = async () => (await request.json().catch(() => ({}))) as Record<string, unknown>;
  switch (name) {
    case 'GET /api/home':
      return json(await buildHome(env, now));
    case 'GET /api/bugs': {
      const { results } = await db.prepare('SELECT * FROM bugs ORDER BY fatal DESC, last_at DESC LIMIT 100').all<Omit<Bug, 'severity'> & { fatal: number }>();
      return json(results.map(({ fatal, ...b }) => ({ ...b, severity: severity({ fatal, n: b.n }) })) satisfies Bug[]);
    }
    case 'GET /api/log':
      return json((await db.prepare('SELECT * FROM log ORDER BY id DESC LIMIT 100').all<LogEntry>()).results);
    case 'GET /api/notices': {
      const [devices, recent] = await db.batch<Record<string, unknown>>([
        db.prepare('SELECT id, label, at FROM devices ORDER BY at'),
        db.prepare('SELECT id, title, body, at, due, sent, result FROM notices ORDER BY at DESC LIMIT 20'),
      ]);
      const out: Notices = {
        prefs: await getPrefs(db),
        pushKey: env.VAPID_PUBLIC && env.VAPID_PRIVATE ? env.VAPID_PUBLIC : null,
        telegram: !!(env.TELEGRAM_TOKEN && env.TELEGRAM_CHAT),
        gameUrl: !!env.GAME_URL,
        devices: devices.results as unknown as Notices['devices'],
        recent: recent.results as unknown as Notices['recent'],
      };
      return json(out);
    }
    case 'POST /api/notices': {
      const { kind, on } = await body();
      if (!NOTICE_KINDS.includes(kind as NoticeKind) || typeof on !== 'boolean') return json({ error: 'Aviso desconhecido.' }, 400);
      const prefs = await getPrefs(db);
      prefs[kind as NoticeKind] = on;
      await setSetting(db, 'prefs', prefs);
      await log(`${on ? 'Ligou' : 'Desligou'} o aviso: ${NAMES[kind as NoticeKind]}`);
      return json(prefs);
    }
    case 'POST /api/devices': {
      const { endpoint, p256dh, auth, label } = await body();
      const b64 = (v: unknown, n: number): v is string => typeof v === 'string' && v.length <= n && /^[\w-]+$/.test(v);
      if (typeof endpoint !== 'string' || endpoint.length > 1000 || !isPushHost(endpoint) || !b64(p256dh, 100) || !b64(auth, 40)) return json({ error: 'Este navegador não mandou um endereço de aviso válido.' }, 400);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)));
      const id = [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
      const name = String(label ?? '').slice(0, 40) || 'Aparelho';
      await db.prepare('INSERT INTO devices VALUES (?,?,?,?,?,?) ON CONFLICT DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth').bind(id, endpoint, p256dh, auth, name, now).run();
      await log(`Ligou os avisos neste aparelho: ${name}`);
      return json({ id });
    }
    case 'DELETE /api/devices': {
      const { id } = await body();
      await db.prepare('DELETE FROM devices WHERE id = ?').bind(String(id)).run();
      await log('Tirou um aparelho da lista de avisos');
      return json({ ok: true });
    }
    case 'POST /api/test': {
      const result = await sendOne(env, { id: `test:${now}`, kind: 'mark', title: 'Aviso de teste', body: 'Se você leu isto, os avisos funcionam.' }, now).catch(() => 'falhou');
      await log('Mandou um aviso de teste', result);
      return json({ result });
    }
    default:
      return json({ error: 'Não existe.' }, 404);
  }
}
