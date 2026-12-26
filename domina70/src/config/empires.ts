/** Cor e símbolo de cada império. Dentro das regras o índice 0 é sempre a pessoa. */
export type SymbolId = 'estrela' | 'triangulo' | 'folha' | 'lua' | 'sol' | 'onda';

export interface EmpireLook {
  color: string;
  dark: string;
  light: string;
  symbol: SymbolId;
  /** Nome do bot. Aparece sempre com a etiqueta BOT. */
  name: string;
}

export const EMPIRE_LOOKS: EmpireLook[] = [
  { color: '#2F5BEA', dark: '#1B2F96', light: '#7FA0FF', symbol: 'estrela', name: '' },
  { color: '#E23D4B', dark: '#8E1B33', light: '#FF8A8A', symbol: 'triangulo', name: 'Áspide' },
  { color: '#1FA35B', dark: '#0E5E3C', light: '#6FDB95', symbol: 'folha', name: 'Papiro' },
  { color: '#8A46D8', dark: '#4C1F8C', light: '#BE92F5', symbol: 'lua', name: 'Íbis' },
  { color: '#F28A1C', dark: '#9A4A0C', light: '#FFC070', symbol: 'sol', name: 'Oásis' },
  { color: '#E04FA8', dark: '#8A2167', light: '#FF9AD4', symbol: 'onda', name: 'Lótus' },
];

export const PHASE1 = { empires: 6, mapSeed: 7 };

/** Mapas conferidos: os cinco gigantes nascem, sobra pouco canto sem dono e abrem rápido. Cada partida sorteia um. */
export const MAPS = [4, 10, 20, 23, 30, 33, 37, 51];
