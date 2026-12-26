const REGION = new Intl.DisplayNames(['pt-BR'], { type: 'region' });
const TZ = 'America/Sao_Paulo';
const CLOCK = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const DATE = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });

export const country = (code: string) => (code === 'XX' ? 'País desconhecido' : (REGION.of(code) ?? code));
export const PLATFORM: Record<string, string> = { android: 'Android', ios: 'iPhone', computador: 'computador' };
export const num = (n: number) => n.toLocaleString('pt-BR');
export const clock = (ms: number) => CLOCK.format(ms);
/** Hora se for hoje; dia e hora se não for. */
export const when = (ms: number, now = Date.now()) => (DATE.format(ms) === DATE.format(now) ? `às ${CLOCK.format(ms)}` : `em ${DATE.format(ms)}, ${CLOCK.format(ms)}`);
export function ago(ms: number, now: number): string {
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  return DATE.format(ms) === DATE.format(now) ? CLOCK.format(ms) : DATE.format(ms);
}
