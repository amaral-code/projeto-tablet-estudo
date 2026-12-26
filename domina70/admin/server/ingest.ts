import { dayOf, EVENTS, MAX_BATCH, PLATFORMS, scrub, type EventName, type Field, type Platform } from '../../src/services/events';
import { planArrivals } from './notices';

export interface CleanEvent {
  id: string;
  name: EventName;
  age: number;
  data: Record<string, string | number | boolean>;
}
export interface CleanBatch {
  app: string;
  platform: Platform;
  events: CleanEvent[];
  refused: number;
}

/** Evento guardado sem internet por mais tempo que isto não entra: bagunçaria dias já fechados. */
const MAX_AGE_SEC = 14 * 86_400;
const SLUG = /^[a-zA-Z0-9][\w.-]{0,39}$/;

/** Qualquer pessoa pode mandar qualquer coisa para o coletor. Só passa o que está no contrato, do tamanho certo. */
export function cleanBatch(raw: unknown): CleanBatch | null {
  const b = raw as Partial<Record<keyof CleanBatch | 'v', unknown>> | null;
  if (!b || typeof b !== 'object' || b.v !== 1 || !Array.isArray(b.events) || b.events.length > MAX_BATCH) return null;
  if (typeof b.app !== 'string' || !/^\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(b.app)) return null;
  if (!PLATFORMS.includes(b.platform as Platform)) return null;
  const events = b.events.map(cleanEvent).filter((e) => e !== null);
  return { app: b.app, platform: b.platform as Platform, events, refused: b.events.length - events.length };
}

function cleanEvent(raw: unknown): CleanEvent | null {
  const e = raw as Partial<CleanEvent> | null;
  if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !/^[0-9a-f-]{36}$/.test(e.id)) return null;
  if (typeof e.name !== 'string' || !Object.hasOwn(EVENTS, e.name)) return null;
  if (typeof e.age !== 'number' || !(e.age >= 0 && e.age <= MAX_AGE_SEC)) return null;
  const given = (e.data ?? {}) as Record<string, unknown>;
  const data: CleanEvent['data'] = {};
  for (const [key, field] of Object.entries(EVENTS[e.name]) as [string, Field][]) {
    if (given[key] === undefined) continue;
    const v = cleanValue(field, given[key]);
    if (v === null) return null;
    data[key] = v;
  }
  return { id: e.id, name: e.name, age: Math.round(e.age), data };
}

function cleanValue(f: Field, v: unknown): string | number | boolean | null {
  if (f.is === 'flag') return typeof v === 'boolean' ? v : null;
  if (f.is === 'int') return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= f.max ? v : null;
  if (typeof v !== 'string') return null;
  if (f.is === 'one') return f.of.includes(v) ? v : null;
  if (f.is === 'slug') return SLUG.test(v) ? v : null;
  return scrub(v, f.max);
}

/** Grava o lote, atualiza as somas e deixa os avisos na fila. Devolve quantos eventos eram novos e se algum aviso entrou na fila. */
export async function ingest(db: D1Database, batch: CleanBatch, country: string, now: number): Promise<{ fresh: number; queued: boolean }> {
  if (!batch.events.length) return { fresh: 0, queued: false };
  const put = db.prepare('INSERT INTO events VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id');
  const rows = await db.batch<{ id: string }>(
    batch.events.map((e) => {
      const at = now - e.age * 1000;
      return put.bind(e.id, e.name, at, now, dayOf(at), country, batch.platform, batch.app, JSON.stringify(e.data));
    }),
  );
  const fresh = batch.events.filter((_, i) => rows[i].results.length > 0);
  const errors = fresh.filter((e) => e.name === 'error');
  const bugs = new Map<string, { fatal: boolean; message: string; place: string; kind: string; n: number }>();
  for (const e of errors) {
    const kind = String(e.data.kind ?? 'error');
    const message = String(e.data.message ?? '');
    const place = String(e.data.where ?? '');
    // Linha e coluna mudam a cada versão: não entram na impressão digital do erro.
    const id = await digest(`${kind}|${message}|${place.replace(/:\d+/g, '').replace(/-[\w-]{8}\.js/, '.js')}`);
    const b = bugs.get(id) ?? { fatal: false, message, place, kind, n: 0 };
    b.n++;
    b.fatal ||= e.data.fatal === true;
    bugs.set(id, b);
  }
  if (bugs.size) {
    await db.batch(
      [...bugs].map(([id, b]) =>
        db
          .prepare(
            `INSERT INTO bugs (id, kind, message, place, fatal, n, version, first_at, last_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8)
             ON CONFLICT DO UPDATE SET n = n + ?6, fatal = MAX(fatal, ?5), version = ?7, last_at = ?8`,
          )
          .bind(id, b.kind, b.message, b.place, b.fatal ? 1 : 0, b.n, batch.app, now),
      ),
    );
  }
  const arrivals = fresh.filter((e) => e.name === 'first_open').map((e) => e.id);
  const fatal = [...bugs].filter(([, b]) => b.fatal).map(([id, b]) => ({ id, message: b.message }));
  const queued = arrivals.length || fatal.length ? await planArrivals(db, { arrivals, fatal, country, platform: batch.platform, version: batch.app }, now) : false;
  return { fresh: fresh.length, queued };
}

async function digest(text: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
