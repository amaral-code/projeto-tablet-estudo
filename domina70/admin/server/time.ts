const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' });

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** Hora cheia em São Paulo, de 0 a 23. */
export function hourOf(ms: number): number {
  return Number(CLOCK.format(ms));
}
/** Silêncio das 23h às 8h. */
export function isQuiet(ms: number): boolean {
  const h = hourOf(ms);
  return h >= 23 || h < 8;
}
/** Primeiro momento, a partir de `ms`, fora do silêncio. */
export function nextLoud(ms: number): number {
  let at = ms;
  while (isQuiet(at)) at = Math.floor(at / HOUR) * HOUR + HOUR;
  return at;
}
