import type { Bug, Home, LogEntry, Notices } from '../../shared/api';

/** Números inventados, só para ver o painel cheio. Vivem na tela: não vêm do servidor nem vão para ele. */
const MIN = 60_000;
const t0 = Date.now();
const people: [string, string, number][] = [
  ['BR', 'android', 0.2],
  ['PT', 'ios', 4],
  ['BR', 'android', 9],
  ['JP', 'computador', 21],
  ['US', 'ios', 38],
  ['AR', 'android', 55],
  ['BR', 'computador', 74],
];

export const sampleBugs: Bug[] = [
  { id: 'a', kind: 'error', message: "TypeError: Cannot read properties of null (reading 'x')", place: 'at Stage.sync (index.js:1:48210)', severity: 'medium', n: 14, version: '0.2.0', first_at: t0 - 3 * 1440 * MIN, last_at: t0 - 26 * MIN, state: 'novo' },
  { id: 'b', kind: 'promise', message: 'NotAllowedError: play() failed', place: 'at Sound.start (index.js:1:9120)', severity: 'low', n: 3, version: '0.1.0', first_at: t0 - 6 * 1440 * MIN, last_at: t0 - 2 * 1440 * MIN, state: 'novo' },
];

export const sampleHome: Home = {
  now: t0,
  day: '',
  lastEvent: t0 - 9000,
  status: { level: 'good', reasons: ['Eventos chegando e nenhum bug grave nas últimas 24 horas.'] },
  playing: 23,
  newPlayers: { value: 48, before: 61 },
  active: { value: 212, before: 240 },
  matches: { value: 391, before: 455 },
  errors: { value: 5, before: 12 },
  bugs: { high: 0, medium: 1, low: 1 },
  version: { latest: '0.2.0', share: 0.87 },
  live: [
    ...people.map(([country, platform, m], i) => ({ id: `p${i}`, at: t0 - m * MIN, kind: 'player' as const, country, platform })),
    { id: 'bug', at: t0 - 26 * MIN, kind: 'bug' as const, country: '', platform: '', text: sampleBugs[0].message },
  ].sort((a, b) => b.at - a.at),
};

export const sampleNotices: Notices = {
  prefs: { player: true, country: true, mark: true, bug: true, outage: true, daily: true, limit: true },
  pushKey: null,
  telegram: false,
  gameUrl: true,
  devices: [{ id: 'x', label: 'Android', at: t0 - 5 * 1440 * MIN }],
  recent: [
    { id: '1', title: 'Novo jogador', body: 'Brasil, Android', at: t0 - 12_000, due: t0 - 12_000, sent: t0 - 11_000, result: 'push em 1' },
    { id: '2', title: 'País novo: Japão', body: 'Primeira pessoa de lá abriu o jogo.', at: t0 - 21 * MIN, due: t0 - 21 * MIN, sent: t0 - 21 * MIN, result: 'push em 1' },
  ],
};

export const sampleLog: LogEntry[] = [
  { id: 2, at: t0 - 4 * 1440 * MIN, what: 'Mandou um aviso de teste', result: 'push em 1' },
  { id: 1, at: t0 - 5 * 1440 * MIN, what: 'Ligou os avisos neste aparelho: Android', result: 'feito' },
];
