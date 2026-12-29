import type { ModeId } from '../config/modes';

/** Os tamanhos que se procuram na tela do online, nesta ordem. Um grupo de amigos pode jogar qualquer um, menos a ranqueada. */
export const NET_MODES = ['relampago', 'ranqueada', 'duplas'] as const satisfies readonly ModeId[];
export type NetMode = ModeId;

/** Letras do código de amigo: sem as que se confundem ao ditar ou ao ler. */
const LETTERS = 'ABCDEFGHJKLMNPRSTUVXYZ';
export const CODE_SIZE = 4;

/** Só o que vale no código, em maiúsculas. */
export function cleanCode(raw: string): string {
  return [...raw.toUpperCase()].filter((c) => LETTERS.includes(c)).join('').slice(0, CODE_SIZE);
}
export function newCode(roll: () => number = Math.random): string {
  return Array.from({ length: CODE_SIZE }, () => LETTERS[Math.floor(roll() * LETTERS.length)]).join('');
}

/**
 * A fila de cada um: só senta junto quem tem as mesmas regras, o mesmo tamanho de partida e o mesmo código de amigo. O servidor já
 * separa as filas por este número de dez algarismos; ele não precisa saber o que há dentro.
 */
export function tagOf(mode: NetMode, code = '', rules: string = __RULES__): string {
  const text = `${rules}|${mode}|${code}`;
  let a = 2166136261;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = (Math.imul(b, 33) + text.charCodeAt(i)) | 0;
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return (hex(a) + hex(b)).slice(0, 10);
}
