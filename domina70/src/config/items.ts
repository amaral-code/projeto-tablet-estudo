import type { DisasterId } from './disasters';

/** Consumíveis da loja: ficam no inventário da pessoa e se gastam na partida. Os efeitos em número estão em `balance.ts`. */
export type ItemId = 'pocao' | 'tonico' | 'bolha' | 'cesta' | 'corneta' | 'isca';
export const ITEM_IDS: readonly ItemId[] = ['pocao', 'tonico', 'bolha', 'cesta', 'corneta', 'isca'];
/** Preço em ouro ganho jogando, e a cor do frasco. */
export const ITEMS: Record<ItemId, { price: number; color: string }> = {
  pocao: { price: 20, color: '#F2545B' },
  cesta: { price: 25, color: '#C98A2B' },
  tonico: { price: 30, color: '#FF7A2B' },
  bolha: { price: 30, color: '#4FB6F2' },
  corneta: { price: 35, color: '#FFC21A' },
  isca: { price: 45, color: '#B78BFF' },
};
/** Quantos de cada um cabem no inventário. */
export const ITEM_MAX = 99;

/** Itens fortes que nascem no mapa, um por vez. Valem para quem chegar primeiro, pessoa ou rival. */
export type RareId = 'coroa' | 'asas' | 'coracao' | 'totem' | 'ovo';
export const RARE_IDS: readonly RareId[] = ['coroa', 'asas', 'coracao', 'totem', 'ovo'];
export const RARES: Record<RareId, { color: string }> = {
  coroa: { color: '#FFC21A' },
  asas: { color: '#8FE3FF' },
  coracao: { color: '#FF5C7A' },
  totem: { color: '#9A86C9' },
  ovo: { color: '#6FDB95' },
};

/** Desastre chamado por alguém: qual e onde. */
export interface StormCall {
  kind: DisasterId;
  x: number;
  y: number;
}
