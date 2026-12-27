export const OWNER: string;
export interface Stack {
  mf: import('miniflare').Miniflare;
  db: D1Database;
  team: string;
  collectorUrl: string;
  badge(email: string, bad?: { iss?: string; aud?: string; exp?: string | number; key?: CryptoKey }): Promise<string>;
  login(email: string | null): void;
  stop(): Promise<void>;
}
export function startStack(o?: {
  country?: string;
  persist?: string;
  assets?: string;
  collectorPort?: number;
  accessPort?: number;
  origins?: string;
  panel?: Record<string, string>;
  collector?: Record<string, string>;
  noLimits?: boolean;
}): Promise<Stack>;
export function migrate(db: D1Database): Promise<void>;
