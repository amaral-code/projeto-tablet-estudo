export interface Env {
  DB: D1Database;
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Freio só de pedir código por e-mail. */
  LIMIT_MAIL?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Endereços onde o jogo roda, separados por vírgula. */
  ORIGINS: string;
  /** Códigos públicos do jogo no Google, separados por vírgula. Vazio: ninguém entra pelo Google. */
  GOOGLE_IDS: string;
  /** Remetente do código, por exemplo "Terraboom <codigo@SEU-DOMINIO>". */
  MAIL_FROM: string;
  /** Teto de e-mails por dia: um ataque não vira conta para pagar. */
  MAX_MAILS_DAY: string;
  /** "1": sem os freios ligados, ninguém entra. Vale em produção, para um esquecimento não abrir a porta. */
  FREIO?: string;
  /** Segredos. */
  HASH_KEY?: string;
  /** E-mails de quem é dono do jogo, separados por vírgula: a conta deles tem tudo liberado. Segredo, para o endereço não aparecer no código. */
  DONOS?: string;
  MAIL_KEY?: string;
}
