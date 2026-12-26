import { dayOf } from '../../src/services/events';
import { NOTICE_KINDS, type NoticeKind } from '../shared/api';
import type { PanelEnv } from './env';
import { sendPush, type Subscription } from './push';
import { DAY, HOUR, hourOf, isQuiet, nextLoud } from './time';

/** Um por um até este número por dia. Depois, resumo por hora. */
export const SINGLE_PER_DAY = 20;
const MARKS = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];
/** Estes furam o silêncio. */
const URGENT: readonly NoticeKind[] = ['bug', 'outage'];
const BUGS_PER_HOUR = 5;
const TRIES = 3;
const KEEP_DAYS = 90;

export interface NewNotice {
  id: string;
  kind: NoticeKind;
  title: string;
  body: string;
}

const REGION = new Intl.DisplayNames(['pt-BR'], { type: 'region' });
export function countryName(code: string): string {
  return code === 'XX' ? 'país desconhecido' : (REGION.of(code) ?? code);
}
export const PLATFORM_NAME: Record<string, string> = { android: 'Android', ios: 'iPhone', computador: 'computador' };
const num = (n: number) => n.toLocaleString('pt-BR');
const many = (n: number, one: string, more: string) => `${num(n)} ${n === 1 ? one : more}`;

export async function getSetting<T>(db: D1Database, key: string, empty: T): Promise<T> {
  const v = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<string>('value');
  return v === null ? empty : (JSON.parse(v) as T);
}
export async function setSetting(db: D1Database, key: string, value: unknown): Promise<void> {
  await db.prepare('INSERT INTO settings VALUES (?1, ?2) ON CONFLICT DO UPDATE SET value = ?2').bind(key, JSON.stringify(value)).run();
}
export async function getPrefs(db: D1Database): Promise<Record<NoticeKind, boolean>> {
  const saved = await getSetting<Partial<Record<NoticeKind, boolean>>>(db, 'prefs', {});
  return Object.fromEntries(NOTICE_KINDS.map((k) => [k, saved[k] !== false])) as Record<NoticeKind, boolean>;
}

/** Põe na fila. No silêncio, o que não é urgente fica para as 8h. Devolve se entrou. */
export async function queue(db: D1Database, n: NewNotice, now: number): Promise<boolean> {
  if (!(await getPrefs(db))[n.kind]) return false;
  const due = URGENT.includes(n.kind) ? now : nextLoud(now);
  const r = await db
    .prepare('INSERT INTO notices (id, kind, title, body, at, due) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id')
    .bind(n.id, n.kind, n.title, n.body, now, due)
    .first();
  return r !== null;
}

interface Arrivals {
  arrivals: string[];
  fatal: { id: string; message: string }[];
  country: string;
  platform: string;
  version: string;
}

/** Decide os avisos de quem acabou de chegar e de erro que impede o jogo de abrir. */
export async function planArrivals(db: D1Database, a: Arrivals, now: number): Promise<boolean> {
  let queued = false;
  const put = async (n: NewNotice) => {
    if (await queue(db, n, now)) queued = true;
  };
  const k = a.arrivals.length;
  if (k) {
    const row = (await db
      .prepare('INSERT INTO countries VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET n = n + ?3 RETURNING n')
      .bind(a.country, now, k)
      .first<{ n: number }>())!;
    if (!isQuiet(now)) {
      const day = dayOf(now);
      let used = (await db.prepare('SELECT COUNT(*) AS n FROM notices WHERE id >= ? AND id < ?').bind(`player:${day}:`, `player:${day};`).first<number>('n')) ?? 0;
      for (const id of a.arrivals) {
        if (used++ >= SINGLE_PER_DAY) break;
        await put({ id: `player:${day}:${id}`, kind: 'player', title: 'Novo jogador', body: `${countryName(a.country)}, ${PLATFORM_NAME[a.platform]}` });
      }
    }
    if (row.n === k && a.country !== 'XX') await put({ id: `country:${a.country}`, kind: 'country', title: `País novo: ${countryName(a.country)}`, body: 'Primeira pessoa de lá abriu o jogo.' });
    const total = (await db.prepare('SELECT SUM(n) AS n FROM countries').first<number>('n')) ?? 0;
    const mark = MARKS.findLast((m) => m <= total && m > total - k);
    if (mark) await put({ id: `mark:${mark}`, kind: 'mark', title: `${num(mark)} jogadores`, body: 'O jogo chegou a este número de primeiros acessos.' });
  }
  for (const f of a.fatal) {
    const lately = (await db.prepare("SELECT COUNT(*) AS n FROM notices WHERE id >= 'bug:' AND id < 'bug;' AND at > ?").bind(now - HOUR).first<number>('n')) ?? 0;
    // Erro inventado por alguém de fora não pode encher o celular.
    if (lately < BUGS_PER_HOUR) await put({ id: `bug:${f.id}`, kind: 'bug', title: 'Bug grave: o jogo não abriu', body: `Versão ${a.version}. ${f.message}`.slice(0, 180) });
    else await put({ id: `bugs:${Math.floor(now / HOUR)}`, kind: 'bug', title: 'Vários bugs graves', body: 'Mais de 5 tipos diferentes na última hora. Veja a lista no painel.' });
  }
  return queued;
}

interface Row {
  id: string;
  kind: NoticeKind;
  title: string;
  body: string;
  tries: number;
}

/** Manda o que está na hora: push em todos os aparelhos; se nenhum receber, Telegram. */
export async function deliver(env: PanelEnv, now: number): Promise<void> {
  const db = env.DB;
  // Marca antes de enviar: duas rotinas ao mesmo tempo não mandam o mesmo aviso.
  const { results } = await db
    .prepare(
      `UPDATE notices SET sent = ?1, tries = tries + 1
       WHERE id IN (SELECT id FROM notices WHERE sent IS NULL AND due <= ?1 ORDER BY due LIMIT 5) RETURNING id, kind, title, body, tries`,
    )
    .bind(now)
    .all<Row>();
  for (const n of results) {
    const result = await sendOne(env, n, now).catch(() => 'falhou');
    if (result === 'falhou' && n.tries < TRIES) {
      await db.prepare('UPDATE notices SET sent = NULL, due = ?, result = ? WHERE id = ?').bind(now + 5 * 60_000, 'tentando de novo', n.id).run();
    } else await db.prepare('UPDATE notices SET result = ? WHERE id = ?').bind(result, n.id).run();
  }
}

export async function sendOne(env: PanelEnv, n: { id: string; kind: NoticeKind; title: string; body: string }, now: number): Promise<string> {
  const { results: devices } = await env.DB.prepare('SELECT id, endpoint, p256dh, auth FROM devices LIMIT 8').all<Subscription & { id: string }>();
  let reached = 0;
  if (env.VAPID_PUBLIC && env.VAPID_PRIVATE) {
    const vapid = { publicKey: env.VAPID_PUBLIC, privateKey: env.VAPID_PRIVATE, subject: env.VAPID_SUBJECT ?? 'mailto:painel@example.com' };
    for (const d of devices) {
      const status = await sendPush(d, { id: n.id, title: n.title, body: n.body }, vapid, now, URGENT.includes(n.kind)).catch(() => 0);
      if (status >= 200 && status < 300) reached++;
      // O aparelho cancelou ou desinstalou: não existe mais.
      else if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM devices WHERE id = ?').bind(d.id).run();
    }
  }
  if (reached) return `push em ${reached}`;
  if (env.TELEGRAM_TOKEN && env.TELEGRAM_CHAT) {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, text: `${n.title}\n${n.body}` }),
    });
    await r.body?.cancel();
    if (r.ok) return 'Telegram';
  } else if (!devices.length) return 'sem aparelho';
  return 'falhou';
}

/** De 5 em 5 minutos: resumos, vigia do jogo, limpeza e o que ficou na fila. */
export async function routine(env: PanelEnv, now: number): Promise<void> {
  await hourly(env.DB, now);
  await daily(env.DB, now);
  if (env.GAME_URL) await watch(env.DB, env.GAME_URL, now);
  await deliver(env, now);
  await clean(env.DB, now);
}

/** Quem chegou sem aviso próprio, por ser de madrugada ou por ter passado dos 20 do dia. */
async function hourly(db: D1Database, now: number): Promise<void> {
  if (isQuiet(now)) return;
  const last = await getSetting<number>(db, 'summary', 0);
  if (Math.floor(last / HOUR) === Math.floor(now / HOUR)) return;
  await setSetting(db, 'summary', now);
  if (!last) return;
  const all = (await db.prepare("SELECT COUNT(*) AS n FROM events WHERE name = 'first_open' AND received > ? AND received <= ?").bind(last, now).first<number>('n')) ?? 0;
  const told = (await db.prepare("SELECT COUNT(*) AS n FROM notices WHERE id >= 'player:' AND id < 'player;' AND at > ? AND at <= ?").bind(last, now).first<number>('n')) ?? 0;
  const rest = all - told;
  if (rest > 0) await queue(db, { id: `hour:${Math.floor(now / HOUR)}`, kind: 'player', title: `Mais ${many(rest, 'jogador novo', 'jogadores novos')}`, body: now - last > 2 * HOUR ? 'Chegaram durante a noite.' : 'Chegaram na última hora.' }, now);
}

async function daily(db: D1Database, now: number): Promise<void> {
  if (hourOf(now) < 9) return;
  const id = `daily:${dayOf(now)}`;
  if (await db.prepare('SELECT 1 FROM notices WHERE id = ?').bind(id).first()) return;
  const y = dayOf(now - DAY);
  // Antes do primeiro dia com dados não há o que resumir.
  if (!(await db.prepare("SELECT 1 FROM counts WHERE day <= ? AND measure = 'session_start' LIMIT 1").bind(y).first())) return;
  const { results } = await db.prepare('SELECT measure, SUM(n) AS n FROM counts WHERE day = ? GROUP BY measure').bind(y).all<{ measure: string; n: number }>();
  const of = (m: string) => results.find((r) => r.measure === m)?.n ?? 0;
  const body = [many(of('first_open'), 'jogador novo', 'jogadores novos'), many(of('active'), 'ativo', 'ativos'), many(of('match_start'), 'partida', 'partidas'), many(of('error'), 'erro', 'erros')].join(', ');
  await queue(db, { id, kind: 'daily', title: 'Resumo de ontem', body: `${body}.` }, now);
}

/** Duas falhas seguidas, com 5 minutos entre elas, valem como queda. */
async function watch(db: D1Database, url: string, now: number): Promise<void> {
  const before = await getSetting<{ fails: number; since: number }>(db, 'down', { fails: 0, since: 0 });
  const ok = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: 'no-store' })
    .then(async (r) => {
      await r.body?.cancel();
      return r.ok;
    })
    .catch(() => false);
  if (ok) {
    if (before.fails === 0) return;
    await setSetting(db, 'down', { fails: 0, since: 0 });
    if (before.fails >= 2) await queue(db, { id: `back:${before.since}`, kind: 'outage', title: 'O jogo voltou', body: `Ficou fora por ${Math.round((now - before.since) / 60_000)} minutos.` }, now);
    return;
  }
  const after = { fails: before.fails + 1, since: before.since || now };
  await setSetting(db, 'down', after);
  if (after.fails === 2) await queue(db, { id: `outage:${after.since}`, kind: 'outage', title: 'O jogo está fora do ar', body: 'A página não abriu em duas tentativas seguidas.' }, now);
}

async function clean(db: D1Database, now: number): Promise<void> {
  const today = dayOf(now);
  if ((await getSetting<string>(db, 'cleaned', '')) === today) return;
  await setSetting(db, 'cleaned', today);
  const old = now - KEEP_DAYS * DAY;
  await db.batch([
    db.prepare('DELETE FROM events WHERE received < ?').bind(old),
    db.prepare('DELETE FROM notices WHERE at < ? AND kind = ?').bind(old, 'player'),
    db.prepare('DELETE FROM pulses WHERE slot < ?').bind(Math.floor((now - DAY) / 20_000)),
  ]);
}
