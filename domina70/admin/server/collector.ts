import { cleanBatch, ingest } from './ingest';
import type { CollectorEnv } from './env';
import { dayOf } from '../../src/services/events';
import { PULSE_SLOT_MS } from './home';
import { queue } from './notices';

const MAX_BODY = 48_000;

/** Coletor público. Recebe eventos do jogo e mais nada. Não lê, não devolve dado, não tem chave. */
export default {
  async fetch(request: Request, env: CollectorEnv, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get('origin') ?? '';
    const known = env.ORIGINS.split(',').some((o) => o.trim() === origin);
    const answer = (status: number) =>
      new Response(null, { status, headers: { 'cache-control': 'no-store', vary: 'origin', ...(known ? { 'access-control-allow-origin': origin } : {}) } });
    if (request.method !== 'POST' || (pathname !== '/e' && pathname !== '/p')) return answer(404);
    if (!known) return answer(403);

    // O IP só serve de chave para frear excesso, na memória. Não é gravado nem registrado.
    const ip = request.headers.get('cf-connecting-ip') ?? 'sem-ip';
    if (env.FREIO === '1' && !(env.LIMIT && env.LIMIT_PULSE)) return answer(503);
    const brake = pathname === '/p' ? env.LIMIT_PULSE : env.LIMIT;
    if (brake && !(await brake.limit({ key: ip })).success) return answer(429);

    const now = Date.now();
    if (pathname === '/p') {
      const slot = Math.floor(now / PULSE_SLOT_MS);
      ctx.waitUntil(env.DB.prepare('INSERT INTO pulses VALUES (?, 1) ON CONFLICT DO UPDATE SET n = n + 1 WHERE n < ?').bind(slot, Number(env.MAX_PULSES ?? 1000)).run());
      return answer(204);
    }

    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return answer(413);
    const body = await request.text();
    if (body.length > MAX_BODY) return answer(413);
    let raw: unknown;
    try {
      raw = JSON.parse(body);
    } catch {
      raw = null;
    }
    const batch = cleanBatch(raw);
    const day = dayOf(now);
    const bump = (measure: string, n: number) =>
      env.DB.prepare(`INSERT INTO counts VALUES (?, ?, '', '', '', ?) ON CONFLICT DO UPDATE SET n = n + excluded.n RETURNING n`).bind(day, measure, n).first<number>('n');
    if (!batch) {
      await bump('refused', 1);
      return answer(400);
    }
    if (batch.refused) await bump('refused', batch.refused);
    // Teto do dia: um ataque enche a cota de eventos, não a conta.
    const max = Number(env.MAX_EVENTS_DAY);
    if (((await bump('received', batch.events.length)) ?? 0) > max) {
      await queue(env.DB, { id: `limit:${day}`, kind: 'limit', title: 'Limite de eventos do dia', body: `Passou de ${max} eventos hoje. O jogo segue normal; a contagem volta amanhã.` }, now);
      ctx.waitUntil(env.DESK.poke());
      return answer(204);
    }
    const country = request.cf?.country;
    const { queued } = await ingest(env.DB, batch, typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : 'XX', now);
    if (queued) ctx.waitUntil(env.DESK.poke());
    return answer(204);
  },
} satisfies ExportedHandler<CollectorEnv>;
