import type { SymbolId } from '../../config/empires';

/**
 * Ícones em caminho SVG, numa caixa de 24 x 24. O mesmo desenho serve ao placar (HTML) e ao mapa (canvas).
 * Cada ícone é uma lista de partes: cor de preenchimento e caminho. Todas levam o contorno do jogo.
 */
export type IconId = 'wood' | 'stone' | 'food' | 'soldier' | 'wolf' | 'hammer' | 'heart' | 'crown' | 'tower' | 'skull' | 'clock';

export const INK = '#2A1636';

type Part = [fill: string, path: string];

export const ICONS: Record<IconId, Part[]> = {
  wood: [
    ['#B8713C', 'M4 9.5 15.5 4 21 7.5 21 13 9.5 19.5 3.5 15.5Z'],
    ['#F3CE92', 'M3.2 12.6a3.6 4 0 1 0 7.2 1.8 3.6 4 0 1 0 -7.2 -1.8Z'],
  ],
  stone: [
    ['#C9C2D6', 'M3 16 6 8 12.5 5 19 8.5 21.5 16 17 19.5 7 19.5Z'],
    ['#F1EDF8', 'M6 8 12.5 5 14 10 8.5 12.5Z'],
  ],
  food: [
    ['#E4563A', 'M12 7.5C7 5 3.5 9 4.5 14 5.5 18.5 9 21 12 19.5 15 21 18.5 18.5 19.5 14 20.5 9 17 5 12 7.5Z'],
    ['#4FA84A', 'M12 7.5C12 4 14.5 2.5 18 2.8 17.6 6 15.4 7.6 12 7.5Z'],
  ],
  soldier: [
    ['#FFF3D6', 'M4.5 5.5 12 3 19.5 5.5 19 13C18.5 17 15.5 19.8 12 21.5 8.5 19.8 5.5 17 5 13Z'],
    ['#FFC21A', 'M12 7 13.6 10.4 17.2 10.8 14.5 13.3 15.3 17 12 15.1 8.7 17 9.5 13.3 6.8 10.8 10.4 10.4Z'],
  ],
  wolf: [
    ['#8E93A8', 'M4 3 9 7 15 7 20 3 20.5 12 16 18 12 21 8 18 3.5 12Z'],
    ['#EEF0F7', 'M12 12 16 14.5 14 18.5 12 20 10 18.5 8 14.5Z'],
  ],
  hammer: [
    ['#B8713C', 'M10.6 10.2 13.8 10.2 13.8 21.5 10.6 21.5Z'],
    ['#D9D3E4', 'M4 4 18 4 21 7 21 10.5 4 10.5Z'],
  ],
  heart: [['#FF5D8F', 'M12 20.5C4 15 2.5 11 3 8 3.6 4.2 8.8 2.6 12 7 15.2 2.6 20.4 4.2 21 8 21.5 11 20 15 12 20.5Z']],
  crown: [['#FFC21A', 'M3 7 8 11.5 12 4 16 11.5 21 7 19 19 5 19Z']],
  tower: [['#E9B872', 'M4 3 8 3 8 6 10.5 6 10.5 3 13.5 3 13.5 6 16 6 16 3 20 3 20 9.5 18 11.5 19 21 5 21 6 11.5 4 9.5Z']],
  skull: [['#FFF3D6', 'M12 3C6.5 3 3.5 6.5 3.5 11 3.5 14 5 16 7 17L7 20.5 17 20.5 17 17C19 16 20.5 14 20.5 11 20.5 6.5 17.5 3 12 3Z']],
  clock: [
    ['#FFF3D6', 'M12 3a9 9 0 1 0 .01 0Z'],
    ['#2A1636', 'M11.2 7 12.8 7 12.8 11.6 16 13.6 15.2 15 11.2 12.6Z'],
  ],
};

/** Símbolos dos impérios, também em 24 x 24. */
export const SYMBOLS: Record<SymbolId, string> = {
  estrela: 'M12 1.5 15.2 8.4 22.6 9.3 17.1 14.3 18.6 21.7 12 18 5.4 21.7 6.9 14.3 1.4 9.3 8.8 8.4Z',
  triangulo: 'M12 2.5 22.5 21 1.5 21Z M12 10.5 8.4 17 15.6 17Z',
  folha: 'M12 1.5C19 6 20.5 14 13.3 18.6L13.3 22.5 10.7 22.5 10.7 18.6C3.5 14 5 6 12 1.5Z',
  lua: 'M16.5 2.5C9 .8 2.5 5.8 2.5 12.2 2.5 18.6 9.5 23.2 16.8 21.3 11.8 19.2 9.8 15.6 9.8 11.9 9.8 8.2 12 4.6 16.5 2.5Z',
  sol: 'M12 .8 14.2 5.4 19 3.4 18.2 8.5 23.2 10.6 19 13.6 21.4 18.2 16.2 18.4 14.8 23.4 12 19.2 9.2 23.4 7.8 18.4 2.6 18.2 5 13.6 .8 10.6 5.8 8.5 5 3.4 9.8 5.4Z',
  onda: 'M1.5 11C4.5 5 8.5 5 12 9.6 15 13.4 18.5 13.2 22.5 7.5L22.5 14.4C19 19.6 15 20 11.6 15.8 8.8 12.2 5.2 12.4 1.5 17.8Z',
};

export function iconSvg(id: IconId): string {
  const parts = ICONS[id].map(
    ([fill, d]) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>`,
  );
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${parts.join('')}</svg>`;
}

export function symbolSvg(id: SymbolId, fill = '#fff'): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SYMBOLS[id]}" fill="${fill}" fill-rule="evenodd"/></svg>`;
}
