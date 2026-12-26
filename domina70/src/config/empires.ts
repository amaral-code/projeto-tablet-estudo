/** Cor e símbolo de cada império. Dentro das regras o índice 0 é sempre a pessoa. */
export type SymbolId = 'estrela' | 'triangulo' | 'folha' | 'lua' | 'sol' | 'onda';

export interface EmpireLook {
  color: string;
  dark: string;
  light: string;
  symbol: SymbolId;
}

export const EMPIRE_LOOKS: EmpireLook[] = [
  { color: '#2F5BEA', dark: '#1B2F96', light: '#7FA0FF', symbol: 'estrela' },
  { color: '#E23D4B', dark: '#8E1B33', light: '#FF8A8A', symbol: 'triangulo' },
  { color: '#1FA35B', dark: '#0E5E3C', light: '#6FDB95', symbol: 'folha' },
  { color: '#8A46D8', dark: '#4C1F8C', light: '#BE92F5', symbol: 'lua' },
  { color: '#F28A1C', dark: '#9A4A0C', light: '#FFC070', symbol: 'sol' },
  { color: '#E04FA8', dark: '#8A2167', light: '#FF9AD4', symbol: 'onda' },
];

export const PHASE1 = { empires: 6, mapSeed: 7 };

/**
 * Mapas conferidos: os cinco gigantes nascem, 95% da terra tem posto que alcança, 8 árvores ou mais perto de cada casa,
 * e saem na primeira tentativa do gerador, para a partida abrir rápido. Cada partida sorteia um.
 */
export const MAPS = [23761, 10, 15858, 47537, 444, 7952, 95065, 39646];
