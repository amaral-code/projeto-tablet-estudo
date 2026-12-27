import type { SymbolId } from '../../config/empires';
import { ITEM_ICONS, type ItemIconId } from './itemIcons';
import { gleam, relief, type C } from './brush';
import { POWER_ICONS, type PowerIconId } from './powerIcons';
import { RELIC_ICONS, type RelicIconId } from './relicIcons';
import { STORM_ICONS, type StormIconId } from './stormIcons';

/**
 * Ícones numa caixa de 24 x 24, com o mesmo pincel das peças. O mesmo desenho serve ao placar (imagem) e ao mapa.
 * Cada parte é [cor, caminho]; as partes sem contorno usam o terceiro valor 0.
 */
export type IconId =
  | 'wood' | 'stone' | 'food' | 'coin' | 'soldier' | 'wolf' | 'hammer' | 'heart' | 'crown' | 'tower' | 'skull' | 'clock'
  | 'axe' | 'sword' | 'bow' | 'house' | 'wall' | 'door' | 'goal'
  | 'mail' | 'gear' | 'person'
  | 'dash' | 'saddle' | 'bed' | 'road' | 'bridge' | 'ram' | 'feast' | 'evolve'
  | PowerIconId
  | RelicIconId
  | StormIconId
  | ItemIconId;

export const INK = '#2A1636';

export type Part = [fill: string, path: string, line?: number];

export const ICONS: Record<IconId, Part[]> = {
  ...RELIC_ICONS,
  ...POWER_ICONS,
  ...STORM_ICONS,
  ...ITEM_ICONS,
  // Bota correndo, com riscos de vento.
  dash: [
    ['#2A1636', 'M1.6 8.2 6 8.2M1 12.4 5 12.4M2.2 16.6 6 16.6', 1.7],
    ['#C2703A', 'M9 3 16.4 3 16 12.2C18.8 13 22.4 13.6 22.6 17.2L22.6 18.6 8 18.6Z'],
    ['#FFF6E0', 'M8.4 2.4 17 2.4 16.8 5.8 8.6 5.8Z'],
    ['#8A4E28', 'M7.4 18 23 18 23 21 7.4 21Z'],
    ['#FFC21A', 'M13.6 10.2 17 9.2 16.6 12.6 13.4 13Z', 0],
  ],
  // Cama de lado, com travesseiro, coberta e um Z.
  bed: [
    ['#8A4E28', 'M1.6 7.4 4.6 7.4 4.6 21.6 1.6 21.6Z'],
    ['#8A4E28', 'M19.6 13 22.6 13 22.6 21.6 19.6 21.6Z'],
    ['#FFF6E0', 'M4.4 13.6 19.8 13.6 19.8 18.6 4.4 18.6Z'],
    ['#FFFFFF', 'M5 10.4C6.4 9.4 9 9.4 10.2 10.6 10.8 12 10.4 13.8 9.6 14.2L5 14.2Z'],
    ['#3F7BE0', 'M10.4 12C13 10.8 17.6 11 20 12.6L20 18.6 10.4 18.6Z'],
    ['#2A1636', 'M13.6 2.4 19 2.4 13.8 8 19.4 8', 1.8],
  ],
  // Sela com manta e estribo.
  saddle: [
    ['#E23D4B', 'M3 9 21 9 19.6 19 4.4 19Z'],
    ['#FFC21A', 'M4 15.4 20 15.4 19.6 18.4 4.4 18.4Z', 0],
    ['#A35F30', 'M4 5.4C5.4 8.6 9 9.2 12 9.2 15 9.2 18 8.4 20 4.4 22 8 20.6 13.4 12 13.4 3.4 13.4 2 8.6 4 5.4Z'],
    ['#C9D2E6', 'M10 17 14 17 14.8 22.4 9.2 22.4Z'],
  ],
  // Estrada que some no horizonte.
  road: [
    ['#98CC66', 'M1.6 5.6 22.4 5.6 22.4 21.6 1.6 21.6Z'],
    ['#E2B877', 'M9.8 5.4 14.2 5.4 20.4 21.6 3.6 21.6Z'],
    ['#FFF6E0', 'M11.6 7.4 12.4 7.4 12.7 10 11.3 10Z', 0],
    ['#FFF6E0', 'M11.2 11.8 12.8 11.8 13.2 15 10.8 15Z', 0],
    ['#FFF6E0', 'M10.6 16.8 13.4 16.8 13.9 20.6 10.1 20.6Z', 0],
  ],
  bridge: [
    ['#43B4D0', 'M1.4 14.4 22.6 14.4 22.6 21.6 1.4 21.6Z'],
    ['#B8713C', 'M1.4 10.2C6.4 6.4 17.6 6.4 22.6 10.2L22.6 14.8C17.6 11.4 6.4 11.4 1.4 14.8Z'],
    ['#8A4E28', 'M6.4 8.4 6.4 12.2M12 7.4 12 11.4M17.6 8.4 17.6 12.2', 1.1],
    ['#8A4E28', 'M3 3.4 5.4 3.4 5.4 13.4 3 13.4Z'],
    ['#8A4E28', 'M18.6 3.4 21 3.4 21 13.4 18.6 13.4Z'],
  ],
  // Tronco com ponta de ferro sobre rodas.
  ram: [
    ['#B8713C', 'M1.8 7.4 15 7.4 15 14.4 1.8 14.4Z'],
    ['#8A4E28', 'M4 9.8 12.4 9.8M4 12.2 12.4 12.2', 1],
    ['#7C86A3', 'M14.4 6 18.6 6 23 10.9 18.6 15.8 14.4 15.8Z'],
    ['#FFF6E0', 'M16.4 8 18 8 20.4 10.7 16.4 10.7Z', 0],
    ['#8A4E28', 'M5.4 14a3.6 3.6 0 1 0 .01 0Z'],
    ['#8A4E28', 'M13.2 14a3.6 3.6 0 1 0 .01 0Z'],
    ['#FFC21A', 'M5.4 16.4a1.2 1.2 0 1 0 .01 0Z', 0],
    ['#FFC21A', 'M13.2 16.4a1.2 1.2 0 1 0 .01 0Z', 0],
  ],
  // Coxa assada na bandeja.
  feast: [
    ['#C9D2E6', 'M1.4 17.6 22.6 17.6 19.8 21.6 4.2 21.6Z'],
    ['#FFF6E0', 'M15 6.4 19.2 2.2C20.8 1.4 21.8 2.6 21.4 3.6 22.8 3.8 23 5.4 21.8 6.2L17.6 10Z'],
    ['#C2602A', 'M4 12.6C4 6.6 11 3.6 15.6 6.4 20 9.6 17.4 17.8 10 17.8 6 17.8 4 16 4 12.6Z'],
    ['#F0A060', 'M6.6 11.4C7 8.6 9.6 7.2 11.8 7.4 9.8 8.6 8.2 10.4 8 12.8Z', 0],
  ],
  // Pata com seta para cima.
  evolve: [
    ['#1FA35B', 'M12 1.4 19.4 9 15.4 9 15.4 13 8.6 13 8.6 9 4.6 9Z'],
    ['#A97BE0', 'M12 14.4C15.6 14.4 17.8 17.4 17.6 20 17.4 22.6 14.6 22.4 12 22.2 9.4 22.4 6.6 22.6 6.4 20 6.2 17.4 8.4 14.4 12 14.4Z'],
    ['#A97BE0', 'M4.6 12.8a2.2 2.6 0 1 0 .01 0Z'],
    ['#A97BE0', 'M19.4 12.8a2.2 2.6 0 1 0 .01 0Z'],
  ],
  // Duas toras cortadas, com anéis na ponta.
  wood: [
    ['#A35F30', 'M7.5 3.2 19.6 5.6C22 6.2 22.2 10.6 19.8 11L8 9.4Z'],
    ['#F7D79E', 'M7.6 3a3 3.3 0 1 0 .01 0Z'],
    ['#C98A4B', 'M7.6 4.7a1.4 1.6 0 1 0 .01 0Z', 0],
    ['#B8713C', 'M7.5 10.6 19 12.4C22.6 13.2 22.8 19.6 19.2 20.4L7.5 20.6Z'],
    ['#8F5029', 'M12 13.2 17 13.9M13.5 17.4 19 17.6', 1.1],
    ['#F7D79E', 'M7.6 10.4a4.2 5.1 0 1 0 .01 0Z'],
    ['#C98A4B', 'M7.6 12.6a2.3 2.9 0 1 0 .01 0Z', 0],
    ['#F7D79E', 'M7.6 14.2a1 1.3 0 1 0 .01 0Z', 0],
  ],
  // Pedra lapidada em facetas, com outra menor na frente.
  stone: [
    ['#A79DBD', 'M3 17.5 4.6 8.6 10.4 3.4 17.4 5.2 21.4 12 20 18.6 6 20.4Z'],
    ['#F4F0FB', 'M4.8 8.6 10.4 3.6 12.8 8.8 7.4 12Z', 0],
    ['#D5CDE4', 'M10.6 3.6 17.3 5.3 18.6 10.6 12.8 8.8Z', 0],
    ['#C1B7D3', 'M7.4 12 12.8 8.8 18.6 10.6 16.4 18.8 8.6 19.8Z', 0],
    ['#D9D2E8', 'M12.6 21 13.2 16.2 17 14.4 21.4 16.4 22 20.6 18.4 22Z'],
    ['#FFFFFF', 'M13.8 16.4 17 14.8 20.4 16.5 17 17.6Z', 0],
  ],
  // Maçã com brilho, talo e folha.
  food: [
    ['#7A4522', 'M11.2 8.2C11 5.8 10.6 4.2 9.4 2.8L11.6 2C12.8 3.6 13.2 5.6 13.2 8Z'],
    ['#E8362F', 'M12.2 7.6C8 5 3 7.4 3 13.2 3 18.6 7 22.6 9.8 22 11.2 21.7 12.8 21.7 14.2 22 17.4 22.6 21 18.4 21 13 21 7.4 16.4 5 12.2 7.6Z'],
    ['#4FB84A', 'M13 6.6C13.4 3 16.6 1.2 20.6 2 20.2 5.4 17 7.6 13 6.6Z'],
  ],
  // Carta fechada, com o selo dourado do jogo.
  gear: [
    ['#C9D2E6', 'M10 1.8 14 1.8 14.7 4.7 16.9 5.6 19.5 4.1 22 7.2 20.1 9.5 20.6 12 23 13.4 21.6 17.2 18.6 17 16.9 18.8 17.1 21.8 13.2 22.6 12 20 10.2 19.9 8.2 22.2 4.6 20.2 5.3 17.3 4 15.3 1 14.8 1.2 10.8 4.2 10 5.1 7.9 3.7 5.2 6.8 2.8 9.2 4.7Z'],
    ['#FFC21A', 'M12 7.8a4.3 4.3 0 1 0 .01 0Z', 1.5],
  ],
  person: [
    ['#3F7BE0', 'M3 22.2C2.8 16.4 6.6 14 12 14 17.4 14 21.2 16.4 21 22.2Z'],
    ['#F2B98C', 'M12 2.4a5.6 5.9 0 1 0 .01 0Z'],
  ],
  mail: [
    ['#8FD0F2', 'M2.6 5.4 21.4 5.4 21.4 19 2.6 19Z'],
    ['#D8F0FF', 'M2.6 5.4 12 13.6 21.4 5.4Z'],
    ['#FFC21A', 'M12 10.4a2.7 2.7 0 1 0 .01 0Z', 1.2],
  ],
  coin: [
    ['#F2A71B', 'M12 2a10 10 0 1 0 .01 0Z'],
    ['#FFD84F', 'M12 4.8a7.2 7.2 0 1 0 .01 0Z', 1.1],
    ['#F2A71B', 'M12 7 13.6 10.5 17.4 10.9 14.6 13.4 15.4 17.2 12 15.3 8.6 17.2 9.4 13.4 6.6 10.9 10.4 10.5Z', 0],
  ],
  // Escudo de verdade: aro de metal, campo pintado e pino dourado.
  soldier: [
    ['#D9D3E4', 'M12 1.6C15 3.4 18.2 4.2 21.4 4.2 22 12.4 19 19.2 12 22.6 5 19.2 2 12.4 2.6 4.2 5.8 4.2 9 3.4 12 1.6Z'],
    ['#3D6BF0', 'M12 4.8C14.2 6.1 16.6 6.7 18.8 6.8 19 12.6 16.8 17 12 19.6 7.2 17 5 12.6 5.2 6.8 7.4 6.7 9.8 6.1 12 4.8Z', 1.2],
    ['#FFF3D6', 'M10.7 5.6 13.3 5.6 13.3 19 10.7 19Z M5.4 10 18.6 10 18.4 12.6 5.7 12.6Z', 0],
    ['#FFC21A', 'M12 8.2a3.1 3.1 0 1 0 .01 0Z', 1.2],
  ],
  // Pegada: vale para qualquer animal do bando.
  wolf: [
    ['#C98A4B', 'M12 11C15.6 11 19 14.6 18.6 18.2 18.3 21 15.2 21.2 12 20.4 8.8 21.2 5.7 21 5.4 18.2 5 14.6 8.4 11 12 11Z'],
    ['#C98A4B', 'M4.4 7.4a2.3 3 0 1 0 .01 0Z M9 2.6a2.4 3.2 0 1 0 .01 0Z M15.2 2.6a2.4 3.2 0 1 0 .01 0Z M19.8 7.4a2.3 3 0 1 0 .01 0Z'],
  ],
  hammer: [
    ['#B8713C', 'M10.4 9.6 13.8 9.6 13.8 22 10.4 22Z'],
    ['#C9C2D6', 'M3.4 3.4 17.6 3.4 21.2 6.6 21.2 10.4 3.4 10.4Z'],
  ],
  heart: [['#FF5D8F', 'M12 21C4 15.4 2 11.2 2.6 8 3.4 3.8 8.8 2.4 12 7 15.2 2.4 20.6 3.8 21.4 8 22 11.2 20 15.4 12 21Z']],
  crown: [
    ['#FFC21A', 'M2.6 6.4 7.6 11 12 3.4 16.4 11 21.4 6.4 19.2 20 4.8 20Z'],
    ['#E8362F', 'M12 13.4a1.9 1.9 0 1 0 .01 0Z', 1],
  ],
  tower: [
    ['#D3CBE2', 'M4 2.6 8 2.6 8 5.4 10.4 5.4 10.4 2.6 13.6 2.6 13.6 5.4 16 5.4 16 2.6 20 2.6 20 9 18 11 19 21.4 5 21.4 6 11 4 9Z'],
    ['#5A3A66', 'M10 21C9.6 16 10 13.6 12 13.4 14 13.6 14.4 16 14 21Z', 1.1],
  ],
  skull: [['#FFF3D6', 'M12 2.6C6.4 2.6 3.2 6.4 3.2 11 3.2 14.2 4.8 16.4 7 17.4L7 21 17 21 17 17.4C19.2 16.4 20.8 14.2 20.8 11 20.8 6.4 17.6 2.6 12 2.6Z']],
  clock: [
    ['#FFF3D6', 'M12 2.6a9.4 9.4 0 1 0 .01 0Z'],
    ['#2A1636', 'M11.2 6.6 12.8 6.6 12.8 11.6 16 13.6 15.2 15 11.2 12.6Z', 0],
  ],
  axe: [
    ['#B8713C', 'M4.2 20.2 14.6 5.6 17.6 7.8 7 22.2 4.4 22.2Z'],
    ['#DDE3F0', 'M10.4 7.8C8.6 4.4 9.6 1.8 12.4 1.4 15.6 4.4 19.4 6.8 23 8.2 23.4 11.8 20.6 14.4 16.6 13.6 16 11 13.4 8.8 10.4 7.8Z'],
    ['#FFFFFF', 'M19.4 7.2 23 8.4C23.2 11 21 13.4 18 13.6 20 11.8 20.4 9.4 19.4 7.2Z', 0],
  ],
  sword: [
    ['#E8ECF7', 'M22 2 21 7.4 10.6 17.2 6.8 13.4 16.6 3Z'],
    ['#AAB2C8', 'M21.4 2.6 9 15.6', 1.3],
    ['#FFC21A', 'M4.6 12.4 11.6 19.4 9.8 21.2 2.8 14.2Z'],
    ['#8A3B2A', 'M5.8 16 8 18.2 4.4 22 2 19.6Z'],
  ],
  // Arco armado, de lado, com a flecha na corda.
  bow: [
    ['#8A6A4A', 'M6.6 2.6 6.6 21.4', 1.2],
    ['#C97F3E', 'M5.4 1.4C14.6 2.4 20 6.8 20 12 20 17.2 14.6 21.6 5.4 22.6L5.2 19.8C12.2 18.8 16.4 15.8 16.4 12 16.4 8.2 12.2 5.2 5.2 4.2Z'],
    ['#FFF3D6', 'M2 10.9 18.4 10.9 18.4 13.1 2 13.1Z', 1.1],
    ['#DDE3F0', 'M17.4 8.4 23 12 17.4 15.6Z', 1.4],
    ['#E8362F', 'M1.2 8.6 5 10.2 5 13.8 1.2 15.4 2.4 12Z', 1.2],
  ],
  house: [
    ['#F7E3B8', 'M4.4 10.6 19.6 10.6 19.6 21.4 4.4 21.4Z'],
    ['#8A3B2A', 'M9.8 21.2 9.8 14.8 14.2 14.8 14.2 21.2Z', 1.2],
    ['#E8543F', 'M12 2.2 22.6 11.8 1.4 11.8Z'],
  ],
  wall: [
    ['#B9AFCB', 'M2 7 6 7 6 4 10 4 10 7 14 7 14 4 18 4 18 7 22 7 22 20.6 2 20.6Z'],
    ['#8B809F', 'M2.6 11.6 21.4 11.6M2.6 16 21.4 16M8 7.6 8 11.4M15 7.6 15 11.4M5 12 5 15.8M12 12 12 15.8M19 12 19 15.8M8 16.4 8 20M15 16.4 15 20', 1.1],
  ],
  door: [
    ['#B9AFCB', 'M2.4 21.6 2.4 9C4 3.6 20 3.6 21.6 9L21.6 21.6Z'],
    ['#A35F30', 'M6.4 21.4 6.4 11.4C8 7.8 16 7.8 17.6 11.4L17.6 21.4Z', 1.4],
    ['#FFC21A', 'M14.6 14.6a1.3 1.3 0 1 0 .01 0Z', 0.8],
  ],
  goal: [
    ['#FFF6E4', 'M12 2.4a9.6 9.6 0 1 0 .01 0Z'],
    ['#E8362F', 'M12 5.6a6.4 6.4 0 1 0 .01 0Z', 1.2],
    ['#FFF6E4', 'M12 9a3 3 0 1 0 .01 0Z', 1],
  ],
  // Poderes dos heróis.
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

const SHINE: Partial<Record<IconId, [number, number, number, number]>> = {
  food: [7, 11.6, 1.5, 2.6],
  coin: [7.6, 7.4, 1.2, 2.4],
  heart: [6.6, 8, 1.4, 2.2],
  soldier: [6.8, 7.6, 0.8, 2.2],
};

/** Desenha o ícone na caixa de 24 x 24 já posicionada. */
export function paintIcon(c: C, id: IconId): void {
  for (const [fill, d, w] of ICONS[id]) {
    const p = new Path2D(d);
    if (!/Z\s*$/.test(d)) {
      // Traço aberto: veio da madeira, junta do muro, corda do arco.
      c.lineWidth = w ?? 1.1;
      c.strokeStyle = id === 'bow' ? INK : fill;
      c.lineCap = 'round';
      c.stroke(p);
      continue;
    }
    relief(c, p, fill, w ?? 1.9, w === 0 ? 0 : 1.25);
  }
  const s = SHINE[id];
  if (s) gleam(c, s[0], s[1], s[2], s[3], 0.5);
}

const cache = new Map<string, string>();
/** O ícone como imagem, para o placar e as telas em HTML. `size` maior para desenho de carta. */
export function iconSvg(id: IconId, size = 4): string {
  const key = `${id}@${size}`;
  let src = cache.get(key);
  if (!src) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 28 * size;
    const c = canvas.getContext('2d')!;
    c.scale(size, size);
    c.translate(2, 2);
    paintIcon(c, id);
    src = canvas.toDataURL();
    cache.set(key, src);
  }
  return `<img class="ico" src="${src}" alt="" draggable="false">`;
}

export function symbolSvg(id: SymbolId, fill = '#fff'): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SYMBOLS[id]}" fill="${fill}" fill-rule="evenodd"/></svg>`;
}
