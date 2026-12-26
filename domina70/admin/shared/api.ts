/** O que o painel recebe do servidor. `null` é "sem dados", nunca zero. */
export interface Metric {
  value: number | null;
  /** O dia anterior inteiro. */
  before: number | null;
}
export type Level = 'good' | 'warn' | 'bad';

export interface LiveItem {
  id: string;
  at: number;
  kind: 'player' | 'bug';
  country: string;
  platform: string;
  text?: string;
}

export interface Home {
  now: number;
  day: string;
  /** Hora do último evento que chegou do jogo. */
  lastEvent: number | null;
  status: { level: Level; reasons: string[] };
  playing: number | null;
  newPlayers: Metric;
  active: Metric;
  matches: Metric;
  errors: Metric;
  bugs: { high: number; medium: number; low: number } | null;
  version: { latest: string; share: number } | null;
  live: LiveItem[];
}

export interface Bug {
  id: string;
  kind: string;
  message: string;
  place: string;
  severity: 'high' | 'medium' | 'low';
  n: number;
  version: string;
  first_at: number;
  last_at: number;
  state: string;
}

export const NOTICE_KINDS = ['player', 'country', 'mark', 'bug', 'outage', 'daily', 'limit'] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export interface Notices {
  prefs: Record<NoticeKind, boolean>;
  /** Chave pública do push; `null` se ainda não foi configurada. */
  pushKey: string | null;
  telegram: boolean;
  gameUrl: boolean;
  devices: { id: string; label: string; at: number }[];
  recent: { id: string; title: string; body: string; at: number; due: number; sent: number | null; result: string | null }[];
}

export interface LogEntry {
  id: number;
  at: number;
  what: string;
  result: string;
}
