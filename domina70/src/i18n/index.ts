import { en } from './en';
import { es } from './es';
import { pt } from './pt';

export const LANGS = ['pt', 'en', 'es'] as const;
export type Lang = (typeof LANGS)[number];
export type TextId = keyof typeof pt;
const tables: Record<Lang, Record<TextId, string>> = { pt, en, es };
let lang: Lang = 'pt';

export function setLang(l: Lang): void {
  lang = l;
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : l;
}
export function getLang(): Lang {
  return lang;
}
export function detectLang(): Lang {
  return LANGS.find((l) => navigator.language.toLowerCase().startsWith(l)) ?? 'en';
}
/** O nome do idioma escrito nele mesmo, para a pessoa se achar. */
export const langName = (l: Lang): string => tables[l].langName;
export function t(id: TextId, values: Record<string, string | number> = {}): string {
  return tables[lang][id].replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}
