import type { Span } from '../config/pass';
import type { HatId, PantsId, Piece, ShoesId } from '../config/wear';
import { getLang, type Lang } from './index';

/** Os textos do Passe de Estilo, juntos: cada um precisa existir nas três línguas para o jogo compilar. */
const TEXT = {
  pt: {
    title: 'Passe de Estilo', short: 'Passe', free: 'Baú se ganha jogando: de graça e sem prazo. As peças são só enfeite.',
    gifts: 'Baús', worn: 'usando', opens: 'Provando. Sai em baú de {n} estrelas.', tap: 'Toque numa peça para provar ou vestir.', gold: '{n} de ouro', odds: '{n}% dos baús',
    up: 'Você ganhou um baú!', put: 'Vestir', on: 'Vestido!', always: 'Sem prazo', count: '{n} de {all} peças',
    next: 'Próximo baú', open: 'Abrir baú', more: 'Abrir outro', sure: 'O {n}º baú vem com {s} estrelas ou mais!', sureTop: 'O {n}º baú vem com 5 estrelas!',
    tapOpen: 'Toque para abrir!', chest1: 'Baú Comum', chest2: 'Baú Bom', chest3: 'Baú Raro', chest4: 'Baú Épico', chest5: 'Baú Lendário', yours: 'É seu!',
  },
  en: {
    title: 'Style Pass', short: 'Pass', free: 'Chests come from playing: free, and they never expire. Pieces are just for looks.',
    gifts: 'Chests', worn: 'wearing', opens: 'Trying it on. Found in {n}-star chests.', tap: 'Tap a piece to try it or wear it.', gold: '{n} gold', odds: '{n}% of chests',
    up: 'You won a chest!', put: 'Put on', on: 'It is on!', always: 'No deadline', count: '{n} of {all} pieces',
    next: 'Next chest', open: 'Open chest', more: 'Open another', sure: 'Chest number {n} has {s} stars or more!', sureTop: 'Chest number {n} has 5 stars!',
    tapOpen: 'Tap to open!', chest1: 'Common Chest', chest2: 'Good Chest', chest3: 'Rare Chest', chest4: 'Epic Chest', chest5: 'Legendary Chest', yours: 'It is yours!',
  },
  es: {
    title: 'Pase de Estilo', short: 'Pase', free: 'Los cofres se ganan jugando: gratis y sin plazo. Las piezas son solo adorno.',
    gifts: 'Cofres', worn: 'en uso', opens: 'Probando. Sale en cofres de {n} estrellas.', tap: 'Toca una pieza para probarla o vestirla.', gold: '{n} de oro', odds: '{n}% de los cofres',
    up: '¡Ganaste un cofre!', put: 'Vestir', on: '¡Puesto!', always: 'Sin plazo', count: '{n} de {all} piezas',
    next: 'Próximo cofre', open: 'Abrir cofre', more: 'Abrir otro', sure: '¡El cofre {n} trae {s} estrellas o más!', sureTop: '¡El cofre {n} trae 5 estrellas!',
    tapOpen: '¡Toca para abrir!', chest1: 'Cofre Común', chest2: 'Cofre Bueno', chest3: 'Cofre Raro', chest4: 'Cofre Épico', chest5: 'Cofre Legendario', yours: '¡Es tuyo!',
  },
} satisfies Record<Lang, Record<string, string>>;
export type PassText = keyof (typeof TEXT)['pt'];
export function pt(id: PassText, values: Record<string, string | number> = {}): string {
  return TEXT[getLang()][id].replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}

const SPAN_NAMES: Record<Lang, Record<Span, readonly [name: string, until: string]>> = {
  pt: { day: ['Hoje', 'trocam amanhã'], week: ['Esta semana', 'trocam na segunda'], month: ['Este mês', 'trocam no dia 1'] },
  en: { day: ['Today', 'new ones tomorrow'], week: ['This week', 'new ones on Monday'], month: ['This month', 'new ones on the 1st'] },
  es: { day: ['Hoy', 'cambian mañana'], week: ['Esta semana', 'cambian el lunes'], month: ['Este mes', 'cambian el día 1'] },
};
export const spanName = (s: Span): string => SPAN_NAMES[getLang()][s][0];
export const spanUntil = (s: Span): string => SPAN_NAMES[getLang()][s][1];

const PIECE_NAMES: Record<Lang, { hat: Record<HatId, string>; pants: Record<PantsId, string>; shoes: Record<ShoesId, string> }> = {
  pt: {
    hat: { bone: 'Boné da Estrela', gorro: 'Gorro de Inverno', palha: 'Chapéu de Palha', festa: 'Chapéu de Festa', cartola: 'Cartola', viking: 'Elmo de Chifres', astro: 'Capacete Espacial', coroa: 'Coroa Real', dragao: 'Capuz de Dragão' },
    pants: { jeans: 'Calça Jeans', moletom: 'Moletom', xadrez: 'Calça Xadrez', camuflada: 'Calça Camuflada', gelo: 'Calça de Gelo', lava: 'Calça de Lava', dourada: 'Calça Dourada' },
    shoes: { branco: 'Tênis Branco', vermelho: 'Tênis Vermelho', galocha: 'Galocha', cano: 'Tênis de Cano Alto', neon: 'Tênis Neon', foguete: 'Tênis Foguete', dourado: 'Tênis Dourado' },
  },
  en: {
    hat: { bone: 'Star Cap', gorro: 'Winter Beanie', palha: 'Straw Hat', festa: 'Party Hat', cartola: 'Top Hat', viking: 'Horned Helmet', astro: 'Space Helmet', coroa: 'Royal Crown', dragao: 'Dragon Hood' },
    pants: { jeans: 'Jeans', moletom: 'Track Pants', xadrez: 'Plaid Pants', camuflada: 'Camo Pants', gelo: 'Ice Pants', lava: 'Lava Pants', dourada: 'Golden Pants' },
    shoes: { branco: 'White Sneakers', vermelho: 'Red Sneakers', galocha: 'Rain Boots', cano: 'High Tops', neon: 'Neon Sneakers', foguete: 'Rocket Sneakers', dourado: 'Golden Sneakers' },
  },
  es: {
    hat: { bone: 'Gorra de la Estrella', gorro: 'Gorro de Invierno', palha: 'Sombrero de Paja', festa: 'Gorro de Fiesta', cartola: 'Sombrero de Copa', viking: 'Casco con Cuernos', astro: 'Casco Espacial', coroa: 'Corona Real', dragao: 'Capucha de Dragón' },
    pants: { jeans: 'Vaqueros', moletom: 'Pantalón Deportivo', xadrez: 'Pantalón a Cuadros', camuflada: 'Pantalón Camuflado', gelo: 'Pantalón de Hielo', lava: 'Pantalón de Lava', dourada: 'Pantalón Dorado' },
    shoes: { branco: 'Zapatillas Blancas', vermelho: 'Zapatillas Rojas', galocha: 'Botas de Lluvia', cano: 'Zapatillas Altas', neon: 'Zapatillas Neón', foguete: 'Zapatillas Cohete', dourado: 'Zapatillas Doradas' },
  },
};
export const pieceName = ({ slot, id }: Piece): string => (PIECE_NAMES[getLang()][slot] as Record<string, string>)[id];
