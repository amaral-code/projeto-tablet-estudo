export type Theme = 'auto' | 'light' | 'dark';

export function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sem memória no navegador: vale só até fechar.
  }
}
export function getTheme(): Theme {
  const t = read('tema');
  return t === 'light' || t === 'dark' ? t : 'auto';
}
export function applyTheme(t = getTheme()): void {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
