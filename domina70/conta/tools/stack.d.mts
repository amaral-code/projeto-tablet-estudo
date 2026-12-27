import type { Miniflare } from 'miniflare';

export const GOOGLE_ID: string;
export interface Mail {
  to: string;
  subject: string;
  text: string;
  code: string;
}
export interface Stack {
  mf: Miniflare;
  db: Awaited<ReturnType<Miniflare['getD1Database']>>;
  mails: Mail[];
  post: { down: boolean };
  url: string;
  badge(claims: Record<string, unknown>, bad?: { iss?: string; aud?: string; exp?: string | number; key?: unknown }): Promise<string>;
  stop(): Promise<void>;
}
export function startStack(o?: { port?: number; persist?: string; origins?: string; limit?: number; limitMail?: number; noLimits?: boolean; env?: Record<string, string>; onMail?: (m: Mail) => void }): Promise<Stack>;
