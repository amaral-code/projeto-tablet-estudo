import { dayOf, EVENTS, PULSE_SEC } from '../../src/services/events';
import type { Bug, Home, Level, LiveItem, Metric } from '../shared/api';
import type { PanelEnv } from './env';
import { getSetting } from './notices';
import { DAY, HOUR } from './time';

export const PULSE_SLOT_MS = 20_000;
/** Erro que não impede o jogo de abrir vira "médio" a partir desta quantidade. */
const MEDIUM_FROM = 10;

export const severity = (b: { fatal: number; n: number }): Bug['severity'] => (b.fatal ? 'high' : b.n >= MEDIUM_FROM ? 'medium' : 'low');

/** Compara 0.10.0 com 0.9.0 do jeito certo. */
export function newer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

export async function buildHome(env: PanelEnv, now: number): Promise<Home> {
  const db = env.DB;
  const day = dayOf(now);
  const yesterday = dayOf(now - DAY);
  const slot = Math.floor(now / PULSE_SLOT_MS);
  const [counts, last, pulses, players, bugs, devices, failed] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT day, measure, version, SUM(n) AS n FROM counts WHERE day IN (?, ?) GROUP BY day, measure, version').bind(day, yesterday),
    // Uma busca no índice por nome de evento, em vez de varrer a tabela.
    db.prepare('SELECT MAX((SELECT MAX(received) FROM events WHERE name = j.value)) AS m FROM json_each(?) AS j').bind(JSON.stringify(Object.keys(EVENTS))),
    db.prepare('SELECT SUM(n) AS n FROM pulses WHERE slot > ?').bind(slot - (PULSE_SEC * 1000) / PULSE_SLOT_MS),
    db.prepare("SELECT id, received, country, platform FROM events WHERE name = 'first_open' ORDER BY received DESC LIMIT 25"),
    db.prepare("SELECT id, message, fatal, n, version, last_at FROM bugs WHERE state <> 'corrigido' ORDER BY last_at DESC LIMIT 500"),
    db.prepare('SELECT COUNT(*) AS n FROM devices'),
    db.prepare("SELECT COUNT(*) AS n FROM notices WHERE result = 'falhou' AND at > ?").bind(now - DAY),
  ]);
  const rows = counts.results as { day: string; measure: string; version: string; n: number }[];
  const sum = (d: string, m: string) => rows.filter((r) => r.day === d && r.measure === m).reduce((n, r) => n + r.n, 0);
  const lastEvent = (last.results[0]?.m as number | null) ?? null;
  const known = lastEvent !== null;
  const hadBefore = rows.some((r) => r.day === yesterday && r.version !== '');
  const metric = (m: string): Metric => ({ value: known ? sum(day, m) : null, before: hadBefore ? sum(yesterday, m) : null });

  const open = bugs.results as unknown as { id: string; message: string; fatal: number; n: number; version: string; last_at: number }[];
  const level = (l: Bug['severity']) => open.filter((b) => severity(b) === l).length;

  const active = rows.filter((r) => r.day === day && r.measure === 'active');
  const latest = active.reduce<string | null>((a, r) => (a === null || newer(r.version, a) ? r.version : a), null);
  const onLatest = active.filter((r) => r.version === latest).reduce((n, r) => n + r.n, 0);

  const live: LiveItem[] = [
    ...(players.results as { id: string; received: number; country: string; platform: string }[]).map((p) => ({ id: p.id, at: p.received, kind: 'player' as const, country: p.country, platform: p.platform })),
    ...open.slice(0, 5).map((b) => ({ id: `bug-${b.id}`, at: b.last_at, kind: 'bug' as const, country: '', platform: '', text: b.message })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 25);

  const bad: string[] = [];
  const warn: string[] = [];
  const down = await getSetting<{ fails: number }>(db, 'down', { fails: 0 });
  if (env.GAME_URL && down.fails >= 2) bad.push('O jogo está fora do ar.');
  const grave = open.filter((b) => b.fatal && b.last_at > now - DAY).length;
  if (grave) bad.push(grave === 1 ? 'Um bug grave nas últimas 24 horas.' : `${grave} bugs graves nas últimas 24 horas.`);
  if (!known) warn.push('Nenhum evento chegou do jogo ainda.');
  else if (now - lastEvent > 48 * HOUR) warn.push('Faz mais de 2 dias que o jogo não manda nada.');
  if (!(devices.results[0]?.n as number) && !env.TELEGRAM_TOKEN) warn.push('Nenhum celular recebe os avisos.');
  if (failed.results[0]?.n) warn.push('Um aviso não chegou ao celular.');
  if (sum(day, 'received') > Number(env.MAX_EVENTS_DAY ?? Infinity)) warn.push('O limite de eventos do dia foi atingido.');
  const refused = sum(day, 'refused');
  if (refused > 50 && refused > sum(day, 'received') / 5) warn.push(`${refused} envios estranhos foram recusados hoje.`);
  const lvl: Level = bad.length ? 'bad' : warn.length ? 'warn' : 'good';

  return {
    now,
    day,
    lastEvent,
    status: { level: lvl, reasons: bad.length || warn.length ? [...bad, ...warn] : ['Eventos chegando e nenhum bug grave nas últimas 24 horas.'] },
    playing: known ? ((pulses.results[0]?.n as number | null) ?? 0) : null,
    newPlayers: metric('first_open'),
    active: metric('active'),
    matches: metric('match_start'),
    errors: metric('error'),
    bugs: known ? { high: level('high'), medium: level('medium'), low: level('low') } : null,
    version: latest ? { latest, share: onLatest / active.reduce((n, r) => n + r.n, 0) } : null,
    live,
  };
}
