export interface CollectorEnv {
  DB: D1Database;
  /** Porta interna do painel: só avisa que há recado na fila. */
  DESK: { poke(): Promise<void> };
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Freio do sinal de "estou jogando". */
  LIMIT_PULSE?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** "1": sem os freios ligados, não recebe nada. */
  FREIO?: string;
  /** Endereços onde o jogo roda, separados por vírgula. */
  ORIGINS: string;
  MAX_EVENTS_DAY: string;
  /** Sinais de "estou jogando" guardados por vez (20 s). Passou disso, para de gravar. */
  MAX_PULSES?: string;
}

export interface PanelEnv {
  DB: D1Database;
  ASSETS: { fetch(r: Request): Promise<Response> };
  AMBIENTE: string;
  /** Endereço da equipe no Cloudflare Access e código do aplicativo. */
  TEAM_DOMAIN?: string;
  POLICY_AUD?: string;
  /** Segredos: ficam só no servidor. */
  ADMIN_EMAIL?: string;
  VAPID_PUBLIC?: string;
  VAPID_PRIVATE?: string;
  VAPID_SUBJECT?: string;
  TELEGRAM_TOKEN?: string;
  TELEGRAM_CHAT?: string;
  /** Mesmo teto do coletor, para o painel avisar quando bater. */
  MAX_EVENTS_DAY?: string;
  /** Página do jogo que a rotina visita para saber se está no ar. */
  GAME_URL?: string;
}
