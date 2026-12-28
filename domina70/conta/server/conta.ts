import { createRemoteJWKSet, jwtVerify } from 'jose';
import { cleanProgress } from '../../src/services/progress';
import type { Env } from './env';
import { sendCode } from './mail';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CODE_LIFE = 10 * MINUTE;
const CODE_TRIES = 5;
const CODE_GAP = MINUTE;
const CODES_HOUR = 5;
const SESSION_LIFE = 180 * DAY;
/** Faltando menos que isto, a visita renova a entrada. */
const SESSION_RENEW = 150 * DAY;
const MAX_BODY = 24_000;
/** Parte do teto de e-mails que quem ainda não tem conta pode gastar. O resto fica para quem já joga conseguir entrar. */
const NEW_SHARE = 2 / 3;
const OPS_KEPT = 40;
/** Aparelhos ligados à mesma conta. O décimo primeiro tira o que está parado há mais tempo. */
const DEVICES = 10;
const MAIL = /^[^\s@<>"',;:()[\]\\]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Embaralha com a chave secreta: quem levar o banco embora não descobre e-mail nenhum. */
async function seal(env: Env, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.HASH_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}
/** Seis números sem vício: o resto da divisão favoreceria os menores. */
function newCode(): string {
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0] >= 4_294_000_000);
  return String(box[0] % 1_000_000).padStart(6, '0');
}
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function cleanMail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const mail = raw.trim().toLowerCase();
  return mail.length <= 254 && MAIL.test(mail) ? mail : null;
}

interface Player {
  id: string;
  rev: number;
  save: string | null;
  ops: string;
}

/** Conta do jogador. Guarda o progresso e uma marca embaralhada do e-mail; nunca o e-mail, o nome ou o IP. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get('origin') ?? '';
    const known = env.ORIGINS.split(',').some((o) => o.trim() === origin);
    const answer = (status: number, body?: object) =>
      new Response(body ? JSON.stringify(body) : null, {
        status,
        headers: {
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'strict-transport-security': 'max-age=31536000',
          vary: 'origin',
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...(known ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, DELETE', 'access-control-max-age': '86400' } : {}),
        },
      });
    if (!known) return answer(403);
    if (request.method === 'OPTIONS') return answer(204);
    // Sem a chave, o embaralhado seria adivinhável: melhor ninguém entrar.
    if (!env.HASH_KEY || env.HASH_KEY.length < 32) return answer(503);
    if (env.FREIO === '1' && !(env.LIMIT && env.LIMIT_MAIL)) return answer(503);

    const now = Date.now();
    const route = `${request.method} ${pathname}`;
    const guarded = route === 'POST /codigo' || route === 'POST /entrar' || route === 'POST /google';
    // O IP só serve de chave para frear excesso, na memória. Não é gravado nem registrado.
    const from = { key: request.headers.get('cf-connecting-ip') ?? 'sem-ip' };
    if (guarded && env.LIMIT && !(await env.LIMIT.limit(from)).success) return answer(429, { wait: 60 });
    // Pedir código custa um e-mail: freio próprio, para uma pessoa só não gastar o teto do dia de todo mundo.
    if (route === 'POST /codigo' && env.LIMIT_MAIL && !(await env.LIMIT_MAIL.limit(from)).success) return answer(429, { wait: 60 });

    let body: Record<string, unknown> = {};
    if (request.method === 'POST' || request.method === 'PUT') {
      if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return answer(413);
      const text = await request.text();
      if (text.length > MAX_BODY) return answer(413);
      try {
        const raw: unknown = JSON.parse(text);
        if (!raw || typeof raw !== 'object') return answer(400);
        body = raw as Record<string, unknown>;
      } catch {
        return answer(400);
      }
    }

    if (route === 'POST /codigo') return await askCode(env, body, now, answer);
    if (route === 'POST /entrar') {
      const mail = cleanMail(body.mail);
      if (!mail || typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) return answer(400);
      const who = await seal(env, `mail:${mail}`);
      // Conta a tentativa antes de conferir: pedidos ao mesmo tempo não ganham chance extra.
      const row = await env.DB.prepare('UPDATE codes SET tries = tries + 1 WHERE who = ? AND expires > ? AND tries < ? RETURNING code, tries').bind(who, now, CODE_TRIES).first<{ code: string; tries: number }>();
      if (!row) return answer(410);
      if (!sameText(row.code, await seal(env, `code:${who}:${body.code}`))) return answer(401, { left: CODE_TRIES - row.tries });
      // Vale uma vez só. A linha fica, para o limite por hora continuar contando.
      if (!(await env.DB.prepare('UPDATE codes SET expires = 0 WHERE who = ? AND code = ? AND expires > 0 RETURNING who').bind(who, row.code).first())) return answer(410);
      return answer(200, await enter(env, [who], now));
    }
    if (route === 'POST /google') {
      const ids = env.GOOGLE_IDS.split(',').map((s) => s.trim()).filter(Boolean);
      if (!ids.length || typeof body.credential !== 'string') return answer(400);
      let who: string[];
      try {
        const { payload } = await jwtVerify(body.credential, googleKeys, { issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: ids, algorithms: ['RS256'] });
        if (!payload.sub) return answer(401);
        who = [await seal(env, `google:${payload.sub}`)];
        // Só junta com a conta de e-mail quando o Google é o dono daquele endereço; o dos outros pode ter mudado de mão.
        const mail = cleanMail(payload.email);
        if (mail && payload.email_verified === true && (mail.endsWith('@gmail.com') || typeof payload.hd === 'string')) who.push(await seal(env, `mail:${mail}`));
      } catch {
        return answer(401);
      }
      return answer(200, await enter(env, who, now));
    }

    // Daqui para baixo, só quem já entrou.
    const bearer = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization') ?? '')?.[1];
    const token = bearer && (await seal(env, `token:${bearer}`));
    const s = token ? await env.DB.prepare('SELECT player, expires FROM sessions WHERE token = ? AND expires > ?').bind(token, now).first<{ player: string; expires: number }>() : null;
    if (!token || !s) return answer(401);

    if (route === 'GET /progresso') {
      if (s.expires - now < SESSION_RENEW) await env.DB.prepare('UPDATE sessions SET expires = ? WHERE token = ?').bind(now + SESSION_LIFE, token).run();
      const p = await player(env, s.player);
      return p ? answer(200, { rev: p.rev, save: p.save && JSON.parse(p.save), ...(await owns(env, p.id)) }) : answer(401);
    }
    if (route === 'PUT /progresso') {
      const save = cleanProgress(body.save);
      if (!save || !Number.isInteger(body.rev) || typeof body.op !== 'string' || !/^[0-9a-f-]{36}$/.test(body.op)) return answer(400);
      // Duas voltas: entre ler e gravar, outro aparelho pode ter gravado.
      for (let i = 0; i < 2; i++) {
        const p = await player(env, s.player);
        if (!p) return answer(401);
        const ops = JSON.parse(p.ops) as string[];
        const done = ops.includes(body.op);
        if (done || p.rev !== body.rev) return answer(409, { rev: p.rev, save: p.save && JSON.parse(p.save), done });
        const next = JSON.stringify([...ops, body.op].slice(-OPS_KEPT));
        if (await env.DB.prepare('UPDATE players SET rev = rev + 1, save = ?, ops = ? WHERE id = ? AND rev = ? RETURNING rev').bind(JSON.stringify(save), next, p.id, p.rev).first()) return answer(200, { rev: p.rev + 1 });
      }
      return answer(503);
    }
    if (route === 'DELETE /sessao') {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
      return answer(204);
    }
    if (route === 'DELETE /conta') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM codes WHERE who IN (SELECT who FROM logins WHERE player = ?)').bind(s.player),
        env.DB.prepare('DELETE FROM logins WHERE player = ?').bind(s.player),
        env.DB.prepare('DELETE FROM sessions WHERE player = ?').bind(s.player),
        env.DB.prepare('DELETE FROM players WHERE id = ?').bind(s.player),
      ]);
      return answer(204);
    }
    return answer(404);
  },

  /** Uma vez por dia: joga fora o que venceu. */
  async scheduled(_: unknown, env: Env): Promise<void> {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM codes WHERE expires < ? AND since < ?').bind(now, now - DAY),
      env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
      env.DB.prepare('DELETE FROM mails WHERE day < ?').bind(new Date(now - 30 * DAY).toISOString().slice(0, 10)),
    ]);
  },
};

const player = (env: Env, id: string) => env.DB.prepare('SELECT id, rev, save, ops FROM players WHERE id = ?').bind(id).first<Player>();

/** A conta é de quem é dono do jogo? Só pergunta ao banco quando há dono cadastrado. */
async function owns(env: Env, id: string): Promise<{ owner?: true }> {
  const mails = (env.DONOS ?? '').split(',').flatMap((m) => cleanMail(m) ?? []).slice(0, 5);
  for (const m of mails) if (await env.DB.prepare('SELECT 1 AS y FROM logins WHERE who = ? AND player = ?').bind(await seal(env, `mail:${m}`), id).first()) return { owner: true };
  return {};
}

async function askCode(env: Env, body: Record<string, unknown>, now: number, answer: (status: number, body?: object) => Response): Promise<Response> {
  const mail = cleanMail(body.mail);
  if (!mail) return answer(400);
  if (!env.MAIL_KEY || !env.MAIL_FROM) return answer(503);
  const who = await seal(env, `mail:${mail}`);
  const code = newCode();
  // Numa tacada só: ou passa pelos dois limites e grava, ou não devolve linha.
  const row = await env.DB.prepare(
    `INSERT INTO codes (who, code, expires, last, since) VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT DO UPDATE SET code = ?2, expires = ?3, tries = 0, last = ?4,
       sent = CASE WHEN since < ?6 THEN 1 ELSE sent + 1 END, since = CASE WHEN since < ?6 THEN ?4 ELSE since END
     WHERE last <= ?5 AND (since < ?6 OR sent < ?7) RETURNING who`,
  )
    .bind(who, await seal(env, `code:${who}:${code}`), now + CODE_LIFE, now, now - CODE_GAP, now - HOUR, CODES_HOUR)
    .first();
  if (!row) {
    const old = await env.DB.prepare('SELECT last, since, sent FROM codes WHERE who = ?').bind(who).first<{ last: number; since: number; sent: number }>();
    const until = old ? Math.max(old.last + CODE_GAP, old.sent >= CODES_HOUR ? old.since + HOUR : 0) : now + CODE_GAP;
    return answer(429, { wait: Math.max(1, Math.ceil((until - now) / 1000)) });
  }
  const day = new Date(now).toISOString().slice(0, 10);
  // Pedir código para endereços inventados não tranca a porta de quem já tem conta.
  const has = await env.DB.prepare('SELECT 1 AS y FROM logins WHERE who = ?').bind(who).first();
  const max = Math.ceil(Number(env.MAX_MAILS_DAY) * (has ? 1 : NEW_SHARE));
  // Só conta o que vai mesmo sair: passado o teto, a soma para e a parte guardada continua lá.
  const n = await env.DB.prepare('INSERT INTO mails SELECT ?1, 1 WHERE ?2 > 0 ON CONFLICT DO UPDATE SET n = n + 1 WHERE n < ?2 RETURNING n').bind(day, max).first<number>('n');
  if (n !== null && (await sendCode(env, mail, code, body.lang === 'en' || body.lang === 'es' ? body.lang : 'pt'))) return answer(204);
  // Não saiu: a pessoa pode tentar de novo já, e o código que ninguém recebeu não vale.
  await env.DB.prepare('UPDATE codes SET expires = 0, last = 0 WHERE who = ?').bind(who).run();
  return answer(502);
}

/** Acha a conta por qualquer uma das marcas, ou cria. As marcas que faltavam passam a levar à mesma conta. */
async function enter(env: Env, who: string[], now: number): Promise<object> {
  let id: string | null = null;
  for (const w of who) id ??= await env.DB.prepare('SELECT player FROM logins WHERE who = ?').bind(w).first<string>('player');
  if (!id) {
    // Dois toques ao mesmo tempo: a primeira marca gravada decide de quem é.
    const mine = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO logins VALUES (?, ?) ON CONFLICT DO NOTHING').bind(who[0], mine).run();
    id = (await env.DB.prepare('SELECT player FROM logins WHERE who = ?').bind(who[0]).first<string>('player'))!;
    await env.DB.prepare('INSERT INTO players (id, day) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(id, new Date(now).toISOString().slice(0, 10)).run();
  }
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    ...who.map((w) => env.DB.prepare('INSERT INTO logins VALUES (?, ?) ON CONFLICT DO NOTHING').bind(w, id)),
    env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await seal(env, `token:${token}`), id, now + SESSION_LIFE),
    env.DB.prepare('DELETE FROM sessions WHERE player = ?1 AND token NOT IN (SELECT token FROM sessions WHERE player = ?1 ORDER BY expires DESC, rowid DESC LIMIT ?2)').bind(id, DEVICES),
  ]);
  const p = await player(env, id);
  return { token, player: id, rev: p?.rev ?? 0, save: p?.save ? JSON.parse(p.save) : null, ...(await owns(env, id)) };
}
