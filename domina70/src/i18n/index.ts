import { en } from './en';
import { pt } from './pt';

export type Lang = 'pt' | 'en';
export type TextId = keyof typeof pt;
const tables: Record<Lang, Record<TextId, string>> = { pt, en };
let lang: Lang = 'pt';

export function setLang(l: Lang): void {
  lang = l;
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
}
export function getLang(): Lang {
  return lang;
}
export function detectLang(): Lang {
  return navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}
export function t(id: TextId, values: Record<string, string | number> = {}): string {
  return tables[lang][id].replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}
