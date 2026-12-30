import type { EmpireLook } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import type { HatId, PantsId, ShoesId } from '../../config/wear';
import { curve, gleam, line, oval, poly, rod, tone, type C } from './brush';
import { INK } from './icons';
import { squint } from './pain';
import { ears, tucked } from './people';
import { dots, stitches, strands, within } from './textures';

/**
 * Os personagens que não são heróis lendários, e os dois secretos. Corpo, botas e cinto são os mesmos de `people.ts`;
 * aqui ficam o que vai na cabeça, no peito e nas costas de cada um.
 */
export interface Outfit {
  skin: string;
  hair: string;
  /** Roupa: cor principal, segunda cor e enfeite. */
  cloth: string;
  second: string;
  trim: string;
  cape: boolean;
  /** Peças do Passe de Estilo, por cima da roupa. */
  hat?: HatId | null;
  pants?: PantsId | null;
  shoes?: ShoesId | null;
}
export type Mood = 'bravo' | 'alegre' | 'calmo' | 'sono' | 'dor' | 'triste';
export type FacePainter = (c: C, id: HeroId, skin: string, mood: Mood) => void;

const GOLD = '#FFC21A';
const STEEL = '#C9D2E6';
const LEATHER = '#8A4E28';

/** Cinco roupas: a de sempre, duas trocas de cor e as duas mais raras, iguais em estilo para todo mundo. */
export function wardrobe(own: Outfit, second?: Outfit, third?: Outfit): readonly Outfit[] {
  return [
    own,
    second ?? { ...own, cloth: '#3E9E4B', second: '#2B5E3A', trim: '#F3CE92' },
    third ?? { ...own, cloth: '#F0802E', second: '#8E1B33', trim: '#FFE08A' },
    { ...own, cloth: '#3A3F8F', second: '#23265C', trim: '#8FD3FF', cape: true },
    { ...own, cloth: '#FFE7A6', second: '#B9781C', trim: GOLD, cape: true },
  ];
}

export const NEW_OUTFITS = {
  padeiro: wardrobe({ skin: '#E8A877', hair: '#5A3A22', cloth: '#F4EFE4', second: '#8FA0B8', trim: '#E8564A', cape: false }),
  pescadora: wardrobe({ skin: '#A9683C', hair: '#2F1C16', cloth: '#2F8FC4', second: '#27507A', trim: '#FFC94A', cape: false }),
  carteiro: wardrobe({ skin: '#F2B98C', hair: '#C9702E', cloth: '#3E63C4', second: '#2B3F80', trim: '#FFD95A', cape: false }),
  ferreira: wardrobe({ skin: '#8A5230', hair: '#B23A2A', cloth: '#7A6A86', second: '#4A3F56', trim: '#F0902E', cape: false }),
  pirata: wardrobe({ skin: '#D99A66', hair: '#23202E', cloth: '#F4F1EA', second: '#8E1B33', trim: '#2F3448', cape: true }),
  alquimista: wardrobe({ skin: '#F7CFA8', hair: '#9BE05A', cloth: '#7C4FC4', second: '#4A2F78', trim: '#5BE0B0', cape: false }),
  cavaleira: wardrobe({ skin: '#F2B98C', hair: '#E9B84A', cloth: '#DCE4F4', second: '#46557E', trim: '#E8362F', cape: true }),
  cogumelo: wardrobe({ skin: '#FBE6C8', hair: '#E8453C', cloth: '#FFF6E6', second: '#C9A27A', trim: '#E8453C', cape: true }),
  robo: wardrobe({ skin: '#B9C6DC', hair: '#5BE0FF', cloth: '#8FA3C4', second: '#51627F', trim: '#FF8A2B', cape: false }),
} satisfies Partial<Record<HeroId, readonly Outfit[]>>;

export function newBack(c: C, look: EmpireLook, id: HeroId, o: Outfit): void {
  switch (id) {
    case 'pescadora':
      // Vara de pescar com a boia
      rod(c, [[-0.42, -0.2], [-0.62, -1.75]], '#C98446', 0.05);
      strands(c, [[-0.62, -1.75, -0.95, -1.5, -0.86, -1.1]], '#FFF6E0', 0.025);
      oval(c, -0.86, -1.04, 0.08, 0.08, '#FFFFFF', 0.04);
      curve(c, 'M-.94 -1.05A.08 .08 0 0 0 -.78 -1.05Z', '#E8453C', 0.03, 0.02);
      break;
    case 'carteiro':
      // Bolsa cheia de cartas
      for (const [x, y, r] of [[-0.58, -0.86, -0.2], [-0.42, -0.92, 0.1]] as const) {
        c.save();
        c.translate(x, y);
        c.rotate(r);
        poly(c, [[-0.13, -0.09], [0.13, -0.09], [0.13, 0.12], [-0.13, 0.12]], '#FFFDF4', 0.04);
        line(c, [[-0.12, -0.08], [0, 0.02], [0.12, -0.08]], '#C9A27A', 0.026);
        c.restore();
      }
      curve(c, 'M-.74 -.76L-.28 -.76C-.24 -.5 -.26 -.34 -.34 -.28L-.66 -.28C-.76 -.36 -.78 -.52 -.74 -.76Z', LEATHER, 0.06);
      stitches(c, [-0.7, -0.68], [-0.32, -0.68], '#F3CE92', 0.024);
      break;
    case 'ferreira':
      rod(c, [[-0.3, -0.3], [-0.52, -1.12]], '#A8693C', 0.07);
      poly(c, [[-0.78, -1.1], [-0.36, -1.24], [-0.29, -1.02], [-0.71, -0.88]], '#7C86A3', 0.06, 0.05);
      gleam(c, -0.62, -1.08, 0.08, 0.025, -0.3, 0.6);
      break;
    case 'alquimista': {
      // Frasco grande borbulhando
      const flask = 'M-.56 -1.1L-.4 -1.1 -.4 -.92C-.18 -.84 -.2 -.44 -.48 -.44 -.76 -.44 -.78 -.84 -.56 -.92Z';
      curve(c, flask, '#DFF7FF', 0.06, 0.03);
      within(c, flask, () => {
        c.fillStyle = o.trim;
        c.fillRect(-0.9, -0.72, 0.9, 0.4);
        dots(c, [[-0.56, -0.64, 0.03], [-0.42, -0.56, 0.022], [-0.5, -0.78, 0.018]], '#FFFFFF');
      });
      curve(c, flask, null, 0.06);
      poly(c, [[-0.58, -1.18], [-0.38, -1.18], [-0.39, -1.07], [-0.57, -1.07]], LEATHER, 0.04);
      break;
    }
    case 'cavaleira': {
      const mane = 'M-.44 -1.3C-.66 -1 -.62 -.66 -.5 -.42 -.34 -.5 -.3 -.9 -.3 -1.2ZM.46 -1.3C.68 -1 .64 -.66 .52 -.42 .36 -.5 .32 -.9 .32 -1.2Z';
      curve(c, mane, o.hair, 0.06);
      strands(c, [[-0.48, -1.1, -0.54, -0.8, -0.46, -0.56], [0.5, -1.1, 0.56, -0.8, 0.48, -0.56]], tone(o.hair, -0.3), 0.032);
      break;
    }
    case 'robo':
      // Escapamentos
      for (const x of [-0.42, 0.44]) {
        rod(c, [[x, -0.6], [x, -1.0]], '#7C86A3', 0.12);
        oval(c, x, -1.03, 0.09, 0.05, INK, 0);
        line(c, [[x - 0.07, -0.86], [x + 0.07, -0.86]], look.color, 0.05);
      }
      break;
    default:
      break;
  }
}

export function newChest(c: C, look: EmpireLook, id: HeroId, o: Outfit): void {
  switch (id) {
    case 'padeiro':
      curve(c, 'M-.2 -.8L.22 -.8 .26 -.24 -.24 -.24Z', '#FFFFFF', 0.045);
      line(c, [[-0.2, -0.8], [-0.28, -0.86]], '#FFFFFF', 0.05);
      line(c, [[0.22, -0.8], [0.3, -0.86]], '#FFFFFF', 0.05);
      // Pãozinho no bolso
      curve(c, 'M-.1 -.66C-.08 -.78 .12 -.78 .14 -.66Z', '#E0A050', 0.035, 0.03);
      strands(c, [[-0.02, -0.73, 0, -0.71, 0, -0.68], [0.06, -0.73, 0.08, -0.71, 0.07, -0.68]], '#8A4E28', 0.02);
      poly(c, [[-0.14, -0.66], [0.18, -0.66], [0.17, -0.5], [-0.13, -0.5]], tone('#FFFFFF', -0.08), 0.035);
      break;
    case 'pescadora':
      poly(c, [[-0.2, -0.64], [0.22, -0.64], [0.24, -0.46], [-0.22, -0.46]], o.second, 0.04);
      line(c, [[-0.22, -0.84], [-0.16, -0.62]], o.trim, 0.07);
      line(c, [[0.24, -0.84], [0.18, -0.62]], o.trim, 0.07);
      // Peixinho no peito
      curve(c, 'M-.09 -.55C-.03 -.63 .08 -.62 .11 -.55L.18 -.6 .18 -.5 .11 -.55C.08 -.48 -.03 -.47 -.09 -.55Z', '#8FE3FF', 0.026, 0.02);
      dots(c, [[-0.03, -0.56, 0.014]], INK);
      break;
    case 'carteiro':
      line(c, [[0.28, -0.82], [-0.28, -0.44]], INK, 0.13);
      line(c, [[0.28, -0.82], [-0.28, -0.44]], LEATHER, 0.085);
      for (const y of [-0.7, -0.56]) oval(c, 0.16, y, 0.03, 0.03, o.trim, 0.02);
      poly(c, [[-0.14, -0.84], [0.01, -0.72], [0.16, -0.84]], '#FFFDF4', 0.035);
      break;
    case 'ferreira':
      curve(c, 'M-.22 -.8L.24 -.8 .3 -.22 -.28 -.22Z', LEATHER, 0.05);
      stitches(c, [-0.2, -0.74], [-0.25, -0.5], '#F3CE92', 0.024);
      stitches(c, [0.22, -0.74], [0.27, -0.5], '#F3CE92', 0.024);
      curve(c, 'M.01 -.76C.08 -.68 .1 -.62 .05 -.55 .03 -.6 0 -.61 -.01 -.55 -.08 -.6 -.06 -.68 .01 -.76Z', o.trim, 0.032, 0.02);
      break;
    case 'pirata':
      // Camiseta listrada sob o colete
      for (const y of [-0.74, -0.62, -0.5]) line(c, [[-0.18, y], [0.2, y]], look.color, 0.05);
      curve(c, 'M-.3 -.84L-.08 -.84C-.16 -.64 -.16 -.46 -.14 -.24L-.34 -.24Z', o.trim, 0.045);
      curve(c, 'M.31 -.84L.1 -.84C.18 -.64 .18 -.46 .16 -.24L.35 -.24Z', o.trim, 0.045);
      dots(c, [[-0.2, -0.66, 0.022], [-0.22, -0.52, 0.022], [0.22, -0.66, 0.022], [0.24, -0.52, 0.022]], GOLD);
      break;
    case 'alquimista':
      line(c, [[-0.28, -0.76], [0.28, -0.48]], INK, 0.12);
      line(c, [[-0.28, -0.76], [0.28, -0.48]], LEATHER, 0.075);
      for (const [x, y, color] of [[-0.14, -0.7, '#F2545B'], [0.02, -0.62, '#5BE0B0'], [0.18, -0.54, '#FFC21A']] as const) {
        poly(c, [[x - 0.045, y - 0.06], [x + 0.045, y - 0.06], [x + 0.05, y + 0.09], [x - 0.05, y + 0.09]], color, 0.03, 0.02);
        poly(c, [[x - 0.03, y - 0.1], [x + 0.03, y - 0.1], [x + 0.03, y - 0.05], [x - 0.03, y - 0.05]], '#FFF3D6', 0.02, 0);
      }
      break;
    case 'cavaleira':
      curve(c, 'M-.26 -.82C-.1 -.76 .12 -.76 .27 -.82L.28 -.54C.12 -.44 -.1 -.44 -.27 -.54Z', STEEL, 0.05);
      gleam(c, -0.14, -0.7, 0.05, 0.028, -0.4, 0.8);
      curve(c, 'M.01 -.76L.06 -.66 .16 -.65 .08 -.58 .1 -.48 .01 -.53 -.08 -.48 -.06 -.58 -.14 -.65 -.04 -.66Z', o.trim, 0.03, 0.02);
      for (const x of [-0.34, 0.36]) {
        oval(c, x, -0.74, 0.15, 0.12, STEEL, 0.055);
        gleam(c, x - 0.05, -0.79, 0.045, 0.022, -0.4, 0.75);
      }
      break;
    case 'cogumelo':
      dots(c, [[-0.18, -0.68, 0.045], [0.16, -0.62, 0.055], [-0.04, -0.54, 0.03]], tone(o.trim, 0.25));
      curve(c, 'M-.32 -.86C-.2 -.72 .22 -.72 .34 -.86 .3 -.94 -.28 -.94 -.32 -.86Z', o.trim, 0.05);
      break;
    case 'robo':
      poly(c, [[-0.2, -0.76], [0.22, -0.76], [0.22, -0.5], [-0.2, -0.5]], '#24304A', 0.045);
      strands(c, [[-0.15, -0.6, -0.08, -0.72, -0.02, -0.6], [-0.02, -0.6, 0.03, -0.54, 0.08, -0.62]], o.hair, 0.03);
      dots(c, [[0.15, -0.69, 0.028]], o.trim);
      dots(c, [[0.15, -0.58, 0.022]], '#9BE05A');
      dots(c, [[-0.27, -0.78, 0.018], [0.28, -0.78, 0.018], [-0.3, -0.28, 0.018], [0.31, -0.28, 0.018]], tone(o.cloth, -0.4));
      break;
    default:
      break;
  }
}

/** O que há no rosto de cada um além dos olhos e da boca: bigode, sarda, fuligem, tapa-olho, óculos. */
export function trait(c: C, id: HeroId, o: Outfit, as?: Mood): void {
  if (id === 'padeiro') {
    strands(c, [[0.05, -0.955, -0.08, -0.99, -0.16, -0.94], [0.06, -0.955, 0.18, -0.99, 0.27, -0.94]], INK, 0.085);
    strands(c, [[0.05, -0.955, -0.08, -0.99, -0.16, -0.94], [0.06, -0.955, 0.18, -0.99, 0.27, -0.94]], o.hair, 0.05);
  } else if (id === 'carteiro') {
    dots(c, [[-0.24, -1.03, 0.014], [-0.18, -0.99, 0.014], [0.27, -1.03, 0.014], [0.33, -0.99, 0.014]], tone(o.skin, -0.35));
  } else if (id === 'ferreira') {
    // Fuligem na bochecha
    oval(c, -0.24, -0.93, 0.06, 0.028, 'rgba(42,22,54,.35)', 0, 0.3);
  } else if (id === 'pirata') {
    // Bigode fino e cavanhaque
    strands(c, [[0.05, -0.965, -0.03, -0.985, -0.1, -0.94], [0.08, -0.965, 0.16, -0.985, 0.23, -0.94]], o.hair, 0.045);
    curve(c, 'M-.03 -.85C.02 -.83 .11 -.83 .16 -.85 .16 -.74 .12 -.67 .065 -.62 .01 -.67 -.03 -.74 -.03 -.85Z', o.hair, 0.035, 0.02);
    // Tapa-olho e brinco
    if (as !== 'sono') {
      line(c, [[-0.38, -1.3], [0.42, -1.1]], INK, 0.04);
      oval(c, 0.2, -1.13, 0.12, 0.13, INK, 0);
      gleam(c, 0.17, -1.18, 0.03, 0.02, -0.5, 0.35);
    }
    oval(c, -0.44, -0.93, 0.045, 0.055, GOLD, 0.026);
  } else if (id === 'alquimista') {
    if (as !== 'sono') {
      for (const x of [-0.12, 0.2]) {
        c.globalAlpha = 0.35;
        oval(c, x, -1.12, 0.14, 0.14, '#DFF7FF', 0);
        c.globalAlpha = 1;
        c.strokeStyle = GOLD;
        c.lineWidth = 0.04;
        c.beginPath();
        c.arc(x, -1.12, 0.145, 0, Math.PI * 2);
        c.stroke();
        gleam(c, x - 0.05, -1.17, 0.03, 0.05, 0.6, 0.85);
      }
      line(c, [[0.02, -1.13], [0.06, -1.13]], GOLD, 0.04);
    }
  }
}
/** Cabelo preso dos lados, da pescadora. */
export function sideHair(c: C, hair: string): void {
  for (const s of [-1, 1]) curve(c, `M${s * 0.38 + 0.02} -1.24C${s * 0.62 + 0.02} -1.16 ${s * 0.6 + 0.02} -.8 ${s * 0.46 + 0.02} -.7 ${s * 0.34 + 0.02} -.8 ${s * 0.34 + 0.02} -1 ${s * 0.32 + 0.02} -1.16Z`, hair, 0.055);
}

/** Dono desta cabeça? Devolve se desenhou. */
export function newHead(c: C, look: EmpireLook, id: HeroId, o: Outfit, face: FacePainter, as?: Mood): void {
  switch (id) {
    case 'padeiro': {
      ears(c, o.skin);
      face(c, id, o.skin, as ?? 'alegre');
      tucked(c, o.hair);
      // Bigode enrolado e chapéu fofo
      trait(c, id, o, as);
      const puff = 'M-.4 -1.5C-.72 -1.6 -.64 -2.02 -.3 -1.96 -.2 -2.2 .26 -2.2 .34 -1.96 .7 -2.02 .74 -1.6 .44 -1.5Z';
      curve(c, puff, '#FFFFFF');
      strands(c, [[-0.22, -1.84, -0.18, -1.7, -0.22, -1.56], [0.06, -1.9, 0.08, -1.74, 0.05, -1.58], [0.32, -1.84, 0.3, -1.7, 0.33, -1.56]], '#C9D2E6', 0.036);
      poly(c, [[-0.42, -1.54], [0.46, -1.54], [0.46, -1.34], [-0.42, -1.34]], look.color, 0.05);
      stitches(c, [-0.36, -1.4], [0.4, -1.4], look.light, 0.024);
      break;
    }
    case 'pescadora': {
      // Cabelo preso dos lados e chapéu de chuva amarelo
      sideHair(c, o.hair);
      face(c, id, o.skin, as ?? 'alegre');
      tucked(c, o.hair);
      curve(c, 'M-.38 -1.44C-.36 -1.92 .42 -1.92 .44 -1.44Z', o.trim);
      curve(c, 'M-.66 -1.28C-.5 -1.56 .54 -1.56 .72 -1.28 .5 -1.36 -.42 -1.36 -.66 -1.28Z', o.trim);
      strands(c, [[0.02, -1.78, 0.03, -1.66, 0.02, -1.5], [-0.2, -1.72, -0.24, -1.62, -0.23, -1.5], [0.24, -1.72, 0.28, -1.62, 0.28, -1.5]], tone(o.trim, -0.28), 0.032);
      gleam(c, -0.18, -1.64, 0.035, 0.08, 0.4, 0.8);
      poly(c, [[-0.36, -1.54], [0.42, -1.54], [0.42, -1.44], [-0.36, -1.44]], look.color, 0.04);
      break;
    }
    case 'carteiro':
      ears(c, o.skin);
      face(c, id, o.skin, as ?? 'alegre');
      tucked(c, o.hair);
      trait(c, id, o, as);
      curve(c, 'M-.44 -1.42C-.5 -1.84 .54 -1.88 .5 -1.42Z', o.cloth);
      strands(c, [[-0.26, -1.7, -0.32, -1.6, -0.32, -1.5]], tone(o.cloth, 0.45), 0.034);
      poly(c, [[-0.46, -1.52], [0.51, -1.52], [0.51, -1.38], [-0.46, -1.38]], look.color, 0.045);
      curve(c, 'M-.3 -1.4C-.1 -1.24 .5 -1.24 .66 -1.36 .5 -1.46 -.1 -1.46 -.3 -1.4Z', '#2A2440', 0.045);
      // Cartinha no quepe
      poly(c, [[-0.1, -1.74], [0.16, -1.74], [0.16, -1.56], [-0.1, -1.56]], '#FFFDF4', 0.035, 0.02);
      line(c, [[-0.09, -1.73], [0.03, -1.64], [0.15, -1.73]], '#C9702E', 0.026);
      break;
    case 'ferreira':
      // Coque alto, lenço e óculos de proteção na testa
      oval(c, 0.06, -1.9, 0.2, 0.18, o.hair, 0.06);
      strands(c, [[-0.04, -1.96, 0.04, -1.86, 0.16, -1.9]], tone(o.hair, -0.3), 0.032);
      ears(c, o.skin);
      face(c, id, o.skin, as ?? 'calmo');
      tucked(c, o.hair);
      curve(c, 'M-.42 -1.4C-.48 -1.66 -.24 -1.82 .04 -1.82 .34 -1.82 .52 -1.66 .46 -1.4Z', o.hair, 0.055);
      strands(c, [[-0.2, -1.72, -0.32, -1.62, -0.36, -1.46], [0.22, -1.72, 0.36, -1.62, 0.4, -1.46]], tone(o.hair, 0.35), 0.032);
      poly(c, [[-0.44, -1.52], [0.48, -1.52], [0.47, -1.36], [-0.43, -1.36]], look.color, 0.045);
      for (const x of [-0.15, 0.2]) {
        oval(c, x, -1.44, 0.15, 0.13, '#7C86A3', 0.05);
        oval(c, x, -1.44, 0.1, 0.085, '#8FE3FF', 0.03);
        gleam(c, x - 0.03, -1.47, 0.03, 0.022, -0.5, 0.9);
      }
      trait(c, id, o, as);
      break;
    case 'pirata':
      ears(c, o.skin);
      face(c, id, o.skin, as ?? 'bravo');
      tucked(c, o.hair);
      trait(c, id, o, as);
      // Chapéu de duas pontas com o símbolo do império na faixa
      curve(c, 'M-.74 -1.5C-.5 -1.42 -.3 -2.02 .02 -2.02 .36 -2.02 .56 -1.42 .8 -1.5 .7 -1.26 .4 -1.28 .02 -1.28 -.36 -1.28 -.64 -1.26 -.74 -1.5Z', '#2F3448');
      strands(c, [[-0.7, -1.47, -0.4, -1.3, 0.02, -1.33], [0.76, -1.47, 0.44, -1.3, 0.02, -1.33]], GOLD, 0.04);
      oval(c, 0.02, -1.66, 0.15, 0.14, look.color, 0.045);
      curve(c, 'M.02 -1.76L.06 -1.68 .13 -1.67 .08 -1.61 .09 -1.54 .02 -1.58 -.05 -1.54 -.04 -1.61 -.09 -1.67 -.02 -1.68Z', '#FFFFFF', 0);
      break;
    case 'alquimista': {
      // Cabelo arrepiado e óculos redondos
      curve(c, 'M-.44 -1.06C-.7 -1.1 -.6 -1.34 -.72 -1.46 -.54 -1.48 -.62 -1.72 -.6 -1.84 -.44 -1.74 -.34 -1.86 -.26 -2.02 -.14 -1.88 0 -1.94 .08 -2.1 .16 -1.9 .32 -1.92 .42 -2 .44 -1.8 .6 -1.78 .74 -1.76 .62 -1.6 .7 -1.44 .78 -1.36 .6 -1.34 .62 -1.12 .48 -1.04Z', o.hair);
      strands(c, [[-0.42, -1.66, -0.46, -1.5, -0.42, -1.36], [-0.12, -1.8, -0.12, -1.66, -0.08, -1.54], [0.2, -1.82, 0.2, -1.68, 0.18, -1.54], [0.5, -1.66, 0.54, -1.52, 0.48, -1.38]], tone(o.hair, -0.3), 0.034);
      face(c, id, o.skin, as ?? 'alegre');
      // O cabelo de cima e o de trás são um só: sem contorno no meio, senão ele parece careca.
      curve(c, 'M-.46 -1.3C-.54 -1.5 -.46 -1.74 -.2 -1.8 .1 -1.86 .4 -1.8 .5 -1.62 .56 -1.5 .54 -1.4 .5 -1.3Z', o.hair, 0, 0);
      strands(c, [[-0.3, -1.74, -0.36, -1.6, -0.34, -1.46], [0.02, -1.8, 0.0, -1.64, 0.03, -1.46], [0.34, -1.74, 0.4, -1.6, 0.37, -1.46]], tone(o.hair, -0.3), 0.034);
      strands(c, [[-0.18, -1.78, -0.22, -1.64, -0.18, -1.5], [0.18, -1.8, 0.2, -1.64, 0.19, -1.5]], tone(o.hair, 0.45), 0.034);
      trait(c, id, o, as);
      curve(c, 'M-.44 -1.46C-.24 -1.38 .28 -1.38 .48 -1.46L.46 -1.33C.26 -1.26 -.22 -1.26 -.42 -1.33Z', look.color, 0.045);
      break;
    }
    case 'cavaleira': {
      face(c, id, o.skin, as ?? 'calmo');
      tucked(c, o.hair, -1.02);
      // Asas do elmo
      for (const s of [-1, 1]) {
        curve(c, `M${s * 0.44 + 0.02} -1.42C${s * 0.62 + 0.02} -1.46 ${s * 0.82 + 0.02} -1.7 ${s * 0.84 + 0.02} -2 ${s * 0.66 + 0.02} -1.94 ${s * 0.46 + 0.02} -1.82 ${s * 0.38 + 0.02} -1.6Z`, '#FFFFFF', 0.055);
        strands(c, [[s * 0.5 + 0.02, -1.54, s * 0.66 + 0.02, -1.64, s * 0.76 + 0.02, -1.84], [s * 0.46 + 0.02, -1.62, s * 0.58 + 0.02, -1.72, s * 0.66 + 0.02, -1.84]], '#B9C6DC', 0.03);
      }
      curve(c, 'M-.48 -1.24C-.56 -1.9 .6 -1.9 .52 -1.24L.34 -1.36C.2 -1.44 -.16 -1.44 -.3 -1.36Z', STEEL);
      gleam(c, -0.22, -1.62, 0.045, 0.1, 0.4, 0.85);
      line(c, [[0.02, -1.76], [0.02, -1.44]], '#8E99B8', 0.04);
      poly(c, [[-0.06, -1.5], [0.1, -1.5], [0.02, -1.24]], GOLD, 0.035, 0.02);
      dots(c, [[-0.34, -1.4, 0.022], [0.38, -1.4, 0.022]], GOLD);
      curve(c, 'M-.04 -1.76C-.1 -2.08 .16 -2.22 .36 -2.16 .3 -2 .24 -1.86 .12 -1.74Z', look.color, 0.05);
      strands(c, [[0.04, -1.8, 0.12, -1.98, 0.26, -2.1]], look.light, 0.03);
      break;
    }
    case 'cogumelo': {
      face(c, id, o.skin, as ?? 'alegre');
      // Um chapéu enorme de cogumelo, com coroa
      const cap = 'M-.86 -1.34C-.94 -1.9 -.46 -2.26 .02 -2.26 .5 -2.26 .98 -1.9 .9 -1.34 .6 -1.24 -.56 -1.24 -.86 -1.34Z';
      curve(c, cap, o.hair);
      within(c, cap, () => {
        for (const [x, y, r] of [[-0.5, -1.62, 0.16], [0.02, -1.54, 0.12], [0.52, -1.58, 0.18], [-0.12, -1.98, 0.14], [0.36, -2.0, 0.1], [-0.78, -1.42, 0.09], [0.84, -1.4, 0.09]] as const) oval(c, x, y, r, r * 0.86, '#FFF6E6', 0.035);
      });
      curve(c, cap, null);
      curve(c, 'M-.62 -1.33C-.4 -1.43 .46 -1.43 .66 -1.33 .46 -1.25 -.4 -1.25 -.62 -1.33Z', '#F3DDB8', 0.045);
      strands(c, [[-0.36, -1.36, -0.35, -1.33, -0.36, -1.3], [-0.12, -1.38, -0.11, -1.34, -0.12, -1.29], [0.16, -1.38, 0.16, -1.34, 0.16, -1.29], [0.4, -1.36, 0.39, -1.33, 0.4, -1.3]], '#C9A27A', 0.028);
      curve(c, 'M-.18 -2.08L-.22 -2.34 -.09 -2.22 .02 -2.38 .13 -2.22 .26 -2.34 .22 -2.08Z', GOLD, 0.05);
      dots(c, [[0.02, -2.16, 0.04]], look.color);
      break;
    }
    case 'robo': {
      // Antena, cabeça de lata e tela com olhos
      if (!o.hat) {
        rod(c, [[0.02, -1.7], [0.02, -2.04]], '#7C86A3', 0.05);
        oval(c, 0.02, -2.1, 0.1, 0.1, o.trim, 0.05);
        gleam(c, -0.01, -2.13, 0.03, 0.022, -0.5, 0.9);
      }
      for (const x of [-0.48, 0.52]) oval(c, x, -1.2, 0.1, 0.16, look.color, 0.055);
      const box = 'M-.46 -1.6C-.46 -1.74 .5 -1.74 .5 -1.6L.48 -.88C.46 -.76 -.42 -.76 -.44 -.88Z';
      curve(c, box, o.skin);
      gleam(c, -0.3, -1.6, 0.09, 0.03, -0.1, 0.7);
      dots(c, [[-0.36, -0.88, 0.022], [0.4, -0.88, 0.022], [-0.38, -1.62, 0.022], [0.42, -1.62, 0.022]], tone(o.skin, -0.4));
      curve(c, 'M-.34 -1.42C-.34 -1.5 .38 -1.5 .38 -1.42L.36 -1.02C.34 -.94 -.3 -.94 -.32 -1.02Z', '#1D2740', 0.05);
      if (as === 'sono') strands(c, [[-0.2, -1.2, -0.12, -1.14, -0.04, -1.2], [0.1, -1.2, 0.18, -1.14, 0.26, -1.2]], o.hair, 0.05);
      else if (as === 'dor') {
        squint(c, -0.12, -1.24, 0.08, 1, o.hair);
        squint(c, 0.18, -1.24, 0.08, -1, o.hair);
        line(c, [[-0.1, -1.04], [-0.04, -1.08], [0.02, -1.03], [0.08, -1.08], [0.15, -1.04]], o.hair, 0.04);
      }
      else {
        for (const x of [-0.12, 0.18]) oval(c, x, -1.24, 0.065, 0.1, o.hair, 0);
        for (const x of [-0.14, 0.16]) gleam(c, x, -1.28, 0.02, 0.03, 0, 0.95);
        strands(c, [[-0.08, -1.06, 0.03, -1.0, 0.14, -1.06]], o.hair, 0.035);
      }
      line(c, [[-0.44, -1.52], [0.48, -1.52]], look.color, 0.06);
      break;
    }
    default:
      break;
  }
}

/** O capricho das duas roupas mais raras: estrelas na épica, ombreira, broche e brilho na lendária. */
export function finery(c: C, outfit: number): void {
  if (outfit === 3) {
    for (const [x, y, r] of [[-0.42, -0.36, 0.05], [0.44, -0.3, 0.055], [-0.5, -0.18, 0.032], [0.3, -0.72, 0.035], [-0.2, -0.76, 0.03]] as const) twinkle(c, x, y, r, '#DFF4FF');
    return;
  }
  if (outfit !== 4) return;
  for (const x of [-0.34, 0.36]) {
    oval(c, x, -0.75, 0.15, 0.11, GOLD, 0.05);
    gleam(c, x - 0.05, -0.79, 0.045, 0.022, -0.4, 0.9);
    strands(c, [[x - 0.08, -0.66, x - 0.08, -0.62, x - 0.09, -0.58], [x, -0.65, x, -0.6, x, -0.56], [x + 0.08, -0.66, x + 0.08, -0.62, x + 0.09, -0.58]], '#E09A10', 0.035);
  }
  oval(c, 0.01, -0.62, 0.075, 0.085, '#E8453C', 0.04);
  gleam(c, -0.015, -0.65, 0.022, 0.02, -0.4, 0.95);
  for (const [x, y, r] of [[-0.6, -0.92, 0.075], [0.66, -1.06, 0.06], [0.6, -0.36, 0.05]] as const) twinkle(c, x, y, r, '#FFF3B0');
}

function twinkle(c: C, x: number, y: number, r: number, fill: string): void {
  poly(c, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], fill, 0, 0);
}
