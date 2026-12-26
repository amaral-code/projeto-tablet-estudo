import type { EmpireLook } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import { curve, gleam, inside, line, oval, poly, relief, rod, tone, type C } from './brush';
import { INK, SYMBOLS } from './icons';

/**
 * Os heróis da loja. O corpo é o mesmo para todos; mudam cabelo, chapéu, roupa e enfeite.
 * Capa e cinto levam sempre a cor do império, para o time ser reconhecido de longe.
 */
interface Outfit {
  skin: string;
  hair: string;
  /** Roupa: cor principal, segunda cor e enfeite. */
  cloth: string;
  second: string;
  trim: string;
  cape: boolean;
}
const GOLD = '#FFC21A';
const STEEL = '#C9D2E6';
const LEATHER = '#8A4E28';

export const OUTFIT_COLORS: Record<HeroId, readonly [Outfit, Outfit, Outfit]> = {
  novato: [
    { skin: '#E8A877', hair: '#7A4522', cloth: '#D9C9A8', second: '#8FA0B8', trim: '#B9A47C', cape: false },
    { skin: '#E8A877', hair: '#7A4522', cloth: '#3E9E4B', second: '#8A4E28', trim: GOLD, cape: true },
    { skin: '#E8A877', hair: '#7A4522', cloth: '#5B86D8', second: '#4A5A8A', trim: '#C9D2E6', cape: false },
  ],
  lenhadora: [
    { skin: '#F2B98C', hair: '#D9622B', cloth: '#D8373B', second: '#3B4A7A', trim: '#2A1636', cape: false },
    { skin: '#F2B98C', hair: '#D9622B', cloth: '#3E9E4B', second: '#6A4A2E', trim: '#2A1636', cape: false },
    { skin: '#F2B98C', hair: '#F0C04A', cloth: '#EDE6F5', second: '#7A5A44', trim: '#8E83A6', cape: true },
  ],
  gladiador: [
    { skin: '#B8703F', hair: '#2F1C16', cloth: '#C98446', second: '#8A3B2A', trim: '#E8362F', cape: true },
    { skin: '#B8703F', hair: '#2F1C16', cloth: '#C9D2E6', second: '#46557E', trim: '#4FB3FF', cape: true },
    { skin: '#B8703F', hair: '#2F1C16', cloth: '#3A3350', second: '#241C38', trim: GOLD, cape: true },
  ],
  arqueira: [
    { skin: '#8A5230', hair: '#2F1C16', cloth: '#2E8B4E', second: '#8A4E28', trim: '#F3CE92', cape: true },
    { skin: '#8A5230', hair: '#2F1C16', cloth: '#EEF3FA', second: '#7C93B8', trim: '#8FD3EE', cape: true },
    { skin: '#8A5230', hair: '#2F1C16', cloth: '#5A2F8C', second: '#33205A', trim: '#FF9AD4', cape: true },
  ],
  maga: [
    { skin: '#F7CFA8', hair: '#EAF4FF', cloth: '#3F8FE0', second: '#2A5AA8', trim: '#DFF4FF', cape: false },
    { skin: '#F7CFA8', hair: '#B26BFF', cloth: '#4A2F78', second: '#2C1A50', trim: '#9BE05A', cape: false },
    { skin: '#F7CFA8', hair: '#5A2A4A', cloth: '#FF8FBE', second: '#C2487F', trim: '#FFF3D6', cape: false },
  ],
  domador: [
    { skin: '#C98A5A', hair: '#4A2C1C', cloth: '#8E93A8', second: '#5E637A', trim: '#EEF0F7', cape: true },
    { skin: '#C98A5A', hair: '#4A2C1C', cloth: '#F4F1EA', second: '#BFB6A6', trim: '#4A5A8A', cape: true },
    { skin: '#C98A5A', hair: '#4A2C1C', cloth: '#F0902E', second: '#4A2C1C', trim: '#FFF3D6', cape: true },
  ],
  demolidor: [
    { skin: '#E8A877', hair: '#8A4E28', cloth: '#4A6FB8', second: '#33487A', trim: '#FFC21A', cape: false },
    { skin: '#E8A877', hair: '#3A3350', cloth: '#5E6A4A', second: '#3C4530', trim: '#F0902E', cape: false },
    { skin: '#E8A877', hair: '#D8D2E4', cloth: '#3A3350', second: '#241C38', trim: '#E8362F', cape: false },
  ],
  ventania: [
    { skin: '#D99A66', hair: '#23202E', cloth: '#29B5AE', second: '#17736F', trim: '#FFF3D6', cape: false },
    { skin: '#D99A66', hair: '#23202E', cloth: '#E8362F', second: '#8E1B33', trim: GOLD, cape: false },
    { skin: '#D99A66', hair: '#F4F1EA', cloth: '#2F3448', second: '#1B1E2C', trim: '#9BE05A', cape: false },
  ],
};

export function drawSymbol(c: C, look: EmpireLook, x: number, y: number, size: number, fill: string): void {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.fillStyle = fill;
  c.fill(new Path2D(SYMBOLS[look.symbol]), 'evenodd');
  c.restore();
}

/** Olhos grandes com brilho, bochecha e boca. */
function face(c: C, skin: string, mood: 'bravo' | 'alegre' | 'calmo'): void {
  curve(c, 'M-.37 -1.42C-.42 -1 -.26 -.76 .02 -.76 .3 -.76 .44 -1 .39 -1.42 .3 -1.62 -.28 -1.62 -.37 -1.42Z', skin, 0.07, 0.05);
  for (const x of [-0.1, 0.2]) {
    oval(c, x, -1.13, 0.062, 0.095, INK, 0);
    gleam(c, x - 0.018, -1.17, 0.022, 0.03, 0, 1);
  }
  oval(c, -0.24, -0.98, 0.065, 0.04, 'rgba(232,84,63,.42)', 0);
  oval(c, 0.32, -0.98, 0.055, 0.04, 'rgba(232,84,63,.42)', 0);
  c.strokeStyle = INK;
  c.lineCap = 'round';
  c.lineWidth = 0.035;
  c.beginPath();
  if (mood === 'alegre') c.arc(0.06, -0.99, 0.08, 0.25, Math.PI - 0.25);
  else {
    c.moveTo(0, -0.93);
    c.lineTo(0.13, -0.93);
  }
  c.stroke();
  if (mood === 'bravo') {
    line(c, [[-0.19, -1.27], [-0.03, -1.23]], INK, 0.045);
    line(c, [[0.29, -1.27], [0.14, -1.23]], INK, 0.045);
  }
}

export function hero(c: C, look: EmpireLook, id: HeroId, outfit: number): void {
  const o = OUTFIT_COLORS[id][outfit] ?? OUTFIT_COLORS[id][0];
  back(c, look, id, outfit, o);
  // Pernas e botas
  poly(c, [[-0.2, -0.28], [-0.03, -0.28], [-0.04, -0.06], [-0.22, -0.06]], o.second, 0.06);
  poly(c, [[0.05, -0.28], [0.22, -0.28], [0.24, -0.06], [0.06, -0.06]], o.second, 0.06);
  poly(c, [[-0.26, -0.12], [-0.03, -0.12], [-0.02, 0.01], [-0.27, 0.01]], LEATHER, 0.055);
  poly(c, [[0.05, -0.12], [0.27, -0.12], [0.32, 0.01], [0.05, 0.01]], LEATHER, 0.055);
  // Tronco
  oval(c, -0.38, -0.5, 0.1, 0.105, o.skin, 0.06);
  if (id === 'maga') curve(c, 'M-.26 -.84 .28 -.84 .46 -.1C.2 -.02 -.2 -.02 -.44 -.1Z', o.cloth);
  else curve(c, 'M-.29 -.84 .3 -.84 .36 -.22C.2 -.16 -.2 -.16 -.35 -.22Z', o.cloth);
  chest(c, look, id, outfit, o);
  // Cinto na cor do império
  poly(c, [[-0.34, -0.46], [0.35, -0.46], [0.37, -0.32], [-0.36, -0.32]], look.color, 0.05);
  oval(c, 0.01, -0.39, 0.065, 0.065, GOLD, 0.04);
  // Ombros
  if (id === 'gladiador' || (id === 'demolidor' && outfit === 2)) {
    for (const x of [-0.34, 0.36]) oval(c, x, -0.74, 0.15, 0.12, o.cloth === '#C9D2E6' ? STEEL : o.trim, 0.055);
  }
  head(c, look, id, outfit, o);
}

/** O que fica atrás do corpo: capa, cabelo comprido, cachecol, aljava. */
function back(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit): void {
  if (o.cape) {
    curve(c, 'M-.34 -.86C-.62 -.5 -.68 -.22 -.6 -.05 -.44 -.12 -.36 0 -.2 -.06 -.04 .02 .12 -.02 .26 -.06 .4 0 .5 -.1 .58 -.06 .62 -.26 .54 -.56 .34 -.86Z', look.color);
    line(c, [[-0.42, -0.5], [-0.46, -0.16]], look.dark, 0.05);
  }
  if (id === 'maga') curve(c, 'M-.46 -1.4C-.66 -1 -.62 -.5 -.46 -.24L.48 -.24C.64 -.5 .66 -1 .48 -1.4Z', o.hair);
  if (id === 'ventania') curve(c, 'M-.2 -.84C-.5 -.96 -.72 -.8 -.98 -.92 -.9 -.74 -.98 -.62 -.86 -.5 -.6 -.62 -.4 -.5 -.16 -.68Z', look.color);
  if (id === 'arqueira') {
    poly(c, [[-0.52, -0.44], [-0.3, -0.36], [-0.12, -0.92], [-0.34, -1]], LEATHER, 0.06);
    for (const x of [-0.42, -0.32, -0.22]) rod(c, [[x + 0.08, -0.9], [x, -1.2]], '#F3CE92', 0.035, 0.045);
  }
  if (id === 'demolidor') {
    // Pavio e bomba nas costas
    oval(c, -0.42, -0.72, 0.21, 0.21, '#3A3350', 0.06);
    line(c, [[-0.5, -0.92], [-0.6, -1.06]], '#F3CE92', 0.05);
    oval(c, -0.62, -1.1, 0.06, 0.06, '#FF8A2B', 0.035);
  }
  void outfit;
}

/** Detalhes da roupa. */
function chest(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit): void {
  const clip = () => {
    c.moveTo(-0.29, -0.82);
    c.lineTo(0.3, -0.82);
    c.lineTo(0.34, -0.24);
    c.lineTo(-0.33, -0.24);
    c.closePath();
  };
  switch (id) {
    case 'novato':
      if (outfit === 0) {
        poly(c, [[0.08, -0.72], [0.24, -0.74], [0.26, -0.56], [0.1, -0.54]], '#C98A5A', 0.04);
        line(c, [[-0.2, -0.7], [-0.12, -0.62]], LEATHER, 0.03);
        line(c, [[-0.12, -0.7], [-0.2, -0.62]], LEATHER, 0.03);
      } else if (outfit === 1) {
        line(c, [[-0.26, -0.78], [0.3, -0.48]], LEATHER, 0.09);
        oval(c, 0.02, -0.63, 0.05, 0.05, GOLD, 0.035);
      } else {
        poly(c, [[-0.2, -0.82], [-0.1, -0.82], [-0.08, -0.46], [-0.2, -0.46]], o.second, 0.035);
        poly(c, [[0.12, -0.82], [0.22, -0.82], [0.22, -0.46], [0.1, -0.46]], o.second, 0.035);
      }
      break;
    case 'lenhadora':
      inside(c, clip, () => {
        for (const x of [-0.2, 0, 0.2]) line(c, [[x, -0.84], [x, -0.2]], o.trim, 0.035);
        for (const y of [-0.72, -0.56]) line(c, [[-0.4, y], [0.4, y]], o.trim, 0.035);
      });
      if (outfit === 2) curve(c, 'M-.34 -.86C-.2 -.7 .22 -.7 .36 -.86 .3 -.96 -.26 -.96 -.34 -.86Z', '#FFFFFF', 0.055);
      break;
    case 'gladiador':
      line(c, [[0.01, -0.8], [0.01, -0.5]], tone(o.cloth, -0.4), 0.04);
      curve(c, 'M-.2 -.66C-.14 -.58 -.06 -.58 -.02 -.64M.04 -.64C.08 -.58 .16 -.58 .22 -.66', null, 0.035);
      for (const x of [-0.26, -0.13, 0, 0.13, 0.26]) poly(c, [[x - 0.055, -0.32], [x + 0.055, -0.32], [x + 0.05, -0.14], [x - 0.05, -0.14]], o.second, 0.035);
      break;
    case 'arqueira':
      line(c, [[-0.24, -0.82], [0.3, -0.5]], LEATHER, 0.08);
      break;
    case 'maga':
      poly(c, [[-0.08, -0.84], [0.1, -0.84], [0.14, -0.1], [-0.12, -0.1]], o.second, 0.04);
      for (const y of [-0.72, -0.22]) oval(c, 0.01, y, 0.04, 0.04, o.trim, 0.025);
      break;
    case 'domador':
      curve(c, 'M-.36 -.86C-.3 -.62 -.14 -.7 -.08 -.58 0 -.7 .1 -.58 .16 -.68 .24 -.6 .34 -.66 .38 -.86Z', o.trim, 0.05);
      poly(c, [[-0.05, -0.6], [0.05, -0.6], [0, -0.48]], '#FFFFFF', 0.035);
      break;
    case 'demolidor':
      poly(c, [[-0.2, -0.7], [0.22, -0.7], [0.22, -0.46], [-0.2, -0.46]], o.second, 0.04);
      line(c, [[-0.22, -0.84], [-0.16, -0.68]], o.trim, 0.06);
      line(c, [[0.24, -0.84], [0.18, -0.68]], o.trim, 0.06);
      break;
    case 'ventania':
      poly(c, [[-0.29, -0.84], [0.02, -0.52], [0.3, -0.84], [0.18, -0.84], [0.02, -0.68], [-0.16, -0.84]], o.trim, 0.04);
      break;
  }
  void look;
}

function head(c: C, look: EmpireLook, id: HeroId, outfit: number, o: Outfit): void {
  const mood = id === 'gladiador' || id === 'demolidor' ? 'bravo' : id === 'maga' || id === 'ventania' ? 'calmo' : 'alegre';
  switch (id) {
    case 'novato':
      face(c, o.skin, mood);
      if (outfit === 1) {
        // Chapéu de aventureiro
        curve(c, 'M-.62 -1.38C-.4 -1.5 .44 -1.5 .66 -1.38 .5 -1.26 -.46 -1.26 -.62 -1.38Z', LEATHER);
        curve(c, 'M-.36 -1.42C-.4 -1.86 -.16 -1.94 .02 -1.82 .22 -1.94 .44 -1.86 .4 -1.42Z', LEATHER);
        poly(c, [[-0.36, -1.52], [0.4, -1.52], [0.4, -1.4], [-0.36, -1.4]], look.color, 0.045);
      } else if (outfit === 2) {
        // Balde na cabeça
        curve(c, 'M-.44 -1.24 -.34 -1.86C-.2 -1.94 .24 -1.94 .38 -1.86L.48 -1.24C.24 -1.14 -.2 -1.14 -.44 -1.24Z', '#AEB9CF');
        line(c, [[-0.4, -1.38], [0.44, -1.38]], '#7C86A3', 0.045);
        curve(c, 'M-.44 -1.24C-.36 -.98 .4 -.98 .48 -1.24', null, 0.045);
        gleam(c, -0.22, -1.62, 0.04, 0.12, 0.1);
      } else {
        curve(c, 'M-.42 -1.22C-.52 -1.66 -.28 -1.82 -.1 -1.76 -.02 -1.92 .16 -1.86 .2 -1.76 .44 -1.78 .52 -1.5 .44 -1.22 .38 -1.38 .28 -1.4 .2 -1.4 .1 -1.32 0 -1.42 -.1 -1.36 -.22 -1.42 -.36 -1.38 -.42 -1.22Z', o.hair);
        // Curativo de quem está começando
        c.save();
        c.translate(0.3, -1.3);
        c.rotate(0.5);
        poly(c, [[-0.08, -0.035], [0.08, -0.035], [0.08, 0.035], [-0.08, 0.035]], '#FFF3D6', 0.03);
        c.restore();
      }
      break;
    case 'lenhadora':
      curve(c, 'M-.4 -1.3C-.56 -1.1 -.56 -.8 -.44 -.62 -.32 -.7 -.34 -1 -.3 -1.2Z', o.hair, 0.06);
      curve(c, 'M.42 -1.3C.58 -1.1 .58 -.8 .46 -.62 .34 -.7 .36 -1 .32 -1.2Z', o.hair, 0.06);
      face(c, o.skin, mood);
      curve(c, 'M-.42 -1.26C-.4 -1.4 -.1 -1.44 0 -1.36 .1 -1.44 .4 -1.4 .44 -1.26L.44 -1.5 -.42 -1.5Z', o.hair, 0.055);
      curve(c, 'M-.44 -1.42C-.46 -1.86 .46 -1.86 .47 -1.42Z', outfit === 2 ? '#8E83A6' : o.cloth);
      poly(c, [[-0.48, -1.52], [0.51, -1.52], [0.51, -1.36], [-0.48, -1.36]], outfit === 2 ? '#FFFFFF' : o.second, 0.055);
      oval(c, 0.02, -1.82, 0.1, 0.1, '#FFF3D6', 0.05);
      break;
    case 'gladiador':
      face(c, o.skin, mood);
      curve(c, 'M-.46 -.96C-.54 -1.5 -.4 -1.78 .02 -1.78 .44 -1.78 .58 -1.5 .5 -.96L.36 -.92 .38 -1.24 .08 -1.32 .02 -1.12 -.04 -1.32 -.34 -1.24 -.32 -.92Z', o.cloth);
      curve(c, 'M-.42 -1.66C-.46 -2.02 -.16 -2.2 .1 -2.12 .4 -2.08 .56 -1.86 .52 -1.62 .36 -1.76 -.2 -1.82 -.42 -1.66Z', o.trim);
      for (const x of [-0.2, 0.02, 0.24]) line(c, [[x, -2.04], [x + 0.03, -1.82]], tone(o.trim, -0.4), 0.035);
      break;
    case 'arqueira':
      curve(c, 'M-.52 -.76C-.7 -1.3 -.44 -1.8 .02 -1.86 .5 -1.8 .74 -1.3 .56 -.76Z', o.cloth);
      face(c, o.skin, mood);
      curve(c, 'M-.42 -1.14C-.44 -1.56 -.2 -1.66 .02 -1.66 .28 -1.66 .48 -1.56 .46 -1.14 .4 -1.36 .3 -1.42 .1 -1.46 -.06 -1.3 -.3 -1.36 -.42 -1.14Z', o.hair, 0.05);
      curve(c, 'M-.5 -1.16C-.54 -1.7 -.2 -1.82 .02 -1.84 .28 -1.82 .58 -1.7 .54 -1.16', null, 0.07);
      curve(c, 'M.34 -1.7C.42 -1.98 .62 -2.06 .74 -2.04 .7 -1.88 .6 -1.68 .42 -1.58Z', look.color, 0.05);
      break;
    case 'maga':
      face(c, o.skin, mood);
      curve(c, 'M-.42 -1.04C-.46 -1.5 -.2 -1.6 .02 -1.6 .28 -1.6 .5 -1.5 .46 -1.04 .4 -1.3 .24 -1.42 .06 -1.4 -.14 -1.42 -.36 -1.3 -.42 -1.04Z', o.hair, 0.055);
      curve(c, 'M-.72 -1.36C-.4 -1.54 .44 -1.54 .76 -1.36 .5 -1.22 -.46 -1.22 -.72 -1.36Z', o.cloth);
      curve(c, 'M-.4 -1.42C-.3 -1.8 -.1 -2.1 .36 -2.3 .3 -2.1 .36 -1.8 .44 -1.42 .2 -1.34 -.2 -1.34 -.4 -1.42Z', o.cloth);
      poly(c, [[-0.39, -1.5], [0.42, -1.5], [0.44, -1.38], [-0.4, -1.38]], look.color, 0.045);
      oval(c, 0.37, -2.28, 0.085, 0.085, o.trim, 0.045);
      break;
    case 'domador': {
      // Capuz de pele com orelhas do bicho
      for (const s of [-1, 1]) {
        curve(c, `M${s * 0.24 + 0.02} -1.7L${s * 0.42 + 0.02} -2.1 ${s * 0.54 + 0.02} -1.56Z`, o.cloth, 0.065);
        curve(c, `M${s * 0.34 + 0.02} -1.72L${s * 0.42 + 0.02} -1.94 ${s * 0.48 + 0.02} -1.66Z`, '#FFB7A8', 0);
      }
      curve(c, 'M-.54 -.78C-.72 -1.3 -.46 -1.8 .02 -1.84 .5 -1.8 .76 -1.3 .58 -.78Z', o.cloth);
      if (outfit === 2) for (const x of [-0.26, 0.02, 0.3]) line(c, [[x, -1.8], [x * 0.8, -1.6]], o.second, 0.07);
      face(c, o.skin, mood);
      curve(c, 'M-.44 -1.2C-.44 -1.5 -.2 -1.62 .02 -1.62 .26 -1.62 .5 -1.5 .48 -1.2 .36 -1.42 .2 -1.36 .1 -1.44 -.04 -1.34 -.3 -1.42 -.44 -1.2Z', o.hair, 0.05);
      for (const s of [-1, 1]) line(c, [[0.05 + s * 0.24, -1.0], [0.05 + s * 0.36, -1.02]], look.color, 0.05);
      break;
    }
    case 'demolidor':
      face(c, o.skin, mood);
      // Barba
      curve(c, 'M-.38 -1.1C-.4 -.74 -.16 -.56 .04 -.58 .26 -.56 .46 -.74 .42 -1.1 .32 -.98 .2 -1.02 .06 -.98 -.1 -1.02 -.28 -.98 -.38 -1.1Z', o.hair);
      line(c, [[0, -0.86], [0.12, -0.86]], INK, 0.035);
      curve(c, 'M-.46 -1.36C-.46 -1.84 .5 -1.84 .5 -1.36Z', o.trim);
      poly(c, [[-0.52, -1.42], [0.56, -1.42], [0.56, -1.3], [-0.52, -1.3]], tone2(o.trim), 0.05);
      oval(c, 0.04, -1.56, 0.13, 0.13, '#FFF7C8', 0.055);
      gleam(c, 0, -1.6, 0.04, 0.05, 0, 0.9);
      break;
    case 'ventania':
      face(c, o.skin, mood);
      // Lenço no rosto e testeira
      curve(c, 'M-.38 -1.04C-.34 -.74 .38 -.74 .42 -1.04 .2 -.98 -.16 -.98 -.38 -1.04Z', o.cloth, 0.055);
      curve(c, 'M-.44 -1.24C-.56 -1.6 -.4 -1.76 -.26 -1.76 -.24 -1.94 0 -1.98 .06 -1.84 .2 -2.02 .4 -1.9 .38 -1.74 .56 -1.7 .56 -1.4 .47 -1.24Z', o.hair);
      poly(c, [[-0.42, -1.44], [0.46, -1.44], [0.45, -1.28], [-0.41, -1.28]], look.color, 0.05);
      drawSymbol(c, look, 0.04, -1.36, 0.13, '#fff');
      break;
  }
}
function tone2(hex: string): string {
  return hex === '#FFC21A' ? '#E09A10' : hex === '#F0902E' ? '#C06A18' : '#A82028';
}

/** Soldado: capacete, escudo com o símbolo e lança. */
export function soldier(c: C, look: EmpireLook): void {
  poly(c, [[-0.17, -0.18], [-0.03, -0.18], [-0.03, 0], [-0.2, 0]], LEATHER, 0.06);
  poly(c, [[0.04, -0.18], [0.18, -0.18], [0.21, 0], [0.04, 0]], LEATHER, 0.06);
  curve(c, 'M-.25 -.62 .25 -.62 .3 -.14 -.3 -.14Z', look.color, 0.065);
  rod(c, [[-0.36, -0.02], [-0.36, -1.02]], '#C98446', 0.055);
  poly(c, [[-0.36, -1.3], [-0.25, -1.05], [-0.36, -0.96], [-0.47, -1.05]], STEEL, 0.055);
  oval(c, -0.36, -0.42, 0.075, 0.075, '#D99A66', 0.05);
  // Cabeça e capacete
  oval(c, 0, -0.84, 0.29, 0.28, '#D99A66', 0.065);
  for (const x of [-0.06, 0.16]) {
    oval(c, x, -0.78, 0.045, 0.065, INK, 0);
    gleam(c, x - 0.012, -0.805, 0.016, 0.02, 0, 1);
  }
  curve(c, 'M-.33 -.86C-.36 -1.32 .36 -1.32 .34 -.86L.2 -.9 -.18 -.9Z', STEEL, 0.065);
  poly(c, [[-0.35, -0.98], [0.36, -0.98], [0.35, -0.86], [-0.34, -0.86]], look.color, 0.045);
  curve(c, 'M-.06 -1.16C-.1 -1.36 .1 -1.42 .2 -1.36 .16 -1.28 .14 -1.2 .1 -1.14Z', look.light, 0.045);
  // Escudo com aro de metal
  const shield = 'M.26 -.72C.36 -.66 .46 -.64 .56 -.64 .58 -.34 .46 -.12 .26 -.02 .06 -.12 -.06 -.34 -.04 -.64 .06 -.64 .16 -.66 .26 -.72Z';
  curve(c, shield, STEEL, 0.065);
  relief(c, new Path2D('M.26 -.62C.34 -.58 .42 -.57 .49 -.57 .5 -.34 .4 -.18 .26 -.1 .12 -.18 .02 -.34 .03 -.57 .1 -.57 .18 -.58 .26 -.62Z'), look.color, 0.035, 0.03);
  drawSymbol(c, look, 0.26, -0.38, 0.27, '#fff');
}

/** Mercador: chapéu de palha, bigode e uma mochila maior que ele. Não usa cor de império, porque não é de ninguém. */
export function merchant(c: C): void {
  // Mochila com rolo e panela pendurada
  curve(c, 'M-.74 -1.3C-.8 -1.6 -.2 -1.64 -.14 -1.3L-.1 -.24C-.14 -.12 -.72 -.12 -.8 -.26Z', '#C97F3E', 0.065);
  curve(c, 'M-.78 -1.12C-.8 -1.44 -.16 -1.44 -.1 -1.12L-.12 -.9C-.3 -.8 -.62 -.8 -.8 -.92Z', '#8A3B2A', 0.055);
  oval(c, -0.46, -0.86, 0.075, 0.075, GOLD, 0.045);
  curve(c, 'M-.86 -1.54C-.9 -1.72 0 -1.76 -.02 -1.56 0 -1.4 -.84 -1.38 -.86 -1.54Z', '#5FA8D8', 0.06);
  line(c, [[-0.62, -1.68], [-0.6, -1.44]], '#FFF6E0', 0.05);
  line(c, [[-0.28, -1.69], [-0.28, -1.44]], '#FFF6E0', 0.05);
  // Pernas e túnica
  poly(c, [[-0.16, -0.18], [-0.02, -0.18], [-0.02, 0], [-0.2, 0]], LEATHER, 0.06);
  poly(c, [[0.08, -0.18], [0.22, -0.18], [0.26, 0], [0.08, 0]], LEATHER, 0.06);
  curve(c, 'M-.24 -.66 .28 -.66 .36 -.12C.2 -.06 -.18 -.06 -.32 -.12Z', '#8A5CC8', 0.065);
  poly(c, [[-0.3, -0.4], [0.33, -0.4], [0.34, -0.29], [-0.31, -0.29]], '#FFF6E0', 0.045);
  // Mão com moeda
  oval(c, 0.44, -0.46, 0.085, 0.085, '#E8A877', 0.05);
  oval(c, 0.52, -0.62, 0.13, 0.13, GOLD, 0.05);
  // Cabeça, bigode e chapéu de aba larga
  oval(c, 0.05, -0.9, 0.29, 0.28, '#E8A877', 0.065);
  for (const x of [0.02, 0.24]) {
    oval(c, x, -0.92, 0.04, 0.06, INK, 0);
    gleam(c, x - 0.012, -0.945, 0.015, 0.018, 0, 1);
  }
  curve(c, 'M.13 -.8C.05 -.86 -.08 -.82 -.12 -.72 -.02 -.7 .08 -.72 .13 -.76 .18 -.72 .28 -.7 .38 -.72 .34 -.82 .21 -.86 .13 -.8Z', '#FFFFFF', 0.045);
  curve(c, 'M-.5 -1.04C-.4 -1.16 .5 -1.16 .6 -1.04 .5 -.94 -.4 -.94 -.5 -1.04Z', '#F2CB6B', 0.06);
  curve(c, 'M-.2 -1.08C-.2 -1.42 .3 -1.42 .3 -1.08 .16 -1.02 -.08 -1.02 -.2 -1.08Z', '#F2CB6B', 0.06);
  curve(c, 'M-.21 -1.12C-.06 -1.06 .16 -1.06 .31 -1.12L.3 -1.2C.16 -1.14 -.06 -1.14 -.2 -1.2Z', '#E23D4B', 0.035);
}
