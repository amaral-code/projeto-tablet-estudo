import { FIELD, JUNGLE } from '../../config/biomes';
import { buffalo } from './manada';
import type { DisasterId } from '../../config/disasters';
import { EMPIRE_LOOKS } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import type { ItemId } from '../../config/items';
import { gleam, reachOf, type C } from './brush';
import { INK, paintIcon, type IconId } from './icons';
import { bush, tree } from './nature';
import { hero } from './people';
import { house, tower } from './pieces';

/**
 * As pinturas da loja: maiores e com mais luz do que os ícones do placar, porque aqui a pessoa olha de perto.
 * Mesmo contorno e mesmas cores do jogo. Consumíveis numa caixa de 100 x 100, sem fundo.
 */
const LINE = 4.4;

/** Forma com contorno e cor que passa de cima para baixo. */
function form(c: C, d: string | Path2D, top: string, low: string, box: readonly [number, number], edge = LINE): Path2D {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  const g = c.createLinearGradient(0, box[0], 0, box[1]);
  g.addColorStop(0, top);
  g.addColorStop(1, low);
  c.fillStyle = g;
  c.fill(p);
  if (edge) {
    c.lineWidth = edge;
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = INK;
    c.stroke(p);
  }
  return p;
}
const cut = (c: C, d: string, top: string, low: string, edge = LINE) => {
  const [, y0, , y1] = reachOf(d);
  return form(c, d, top, low, [y0, y1], edge);
};
function ball(x: number, y: number, rx: number, ry = rx, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
}
function stroke(c: C, d: string, color: string, w: number): void {
  c.lineWidth = w;
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = color;
  c.stroke(new Path2D(d));
}
/** Pinta só dentro da forma, e devolve o contorno por cima do que foi pintado. */
function within(c: C, p: Path2D, paint: () => void, edge = LINE): void {
  c.save();
  c.clip(p);
  paint();
  c.restore();
  if (!edge) return;
  c.lineWidth = edge;
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.stroke(p);
}
function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}
/** Estrelinha de quatro pontas. */
function twinkle(c: C, x: number, y: number, r: number, color = '#FFFFFF', edge = 0): void {
  const q = r * 0.2;
  const p = new Path2D(`M${x} ${y - r}C${x + q * 0.6} ${y - q} ${x + q} ${y - q * 0.6} ${x + r} ${y}C${x + q} ${y + q * 0.6} ${x + q * 0.6} ${y + q} ${x} ${y + r}C${x - q * 0.6} ${y + q} ${x - q} ${y + q * 0.6} ${x - r} ${y}C${x - q} ${y - q * 0.6} ${x - q * 0.6} ${y - q} ${x} ${y - r}Z`);
  form(c, p, color, color, [y - r, y + r], edge);
}
function icon(c: C, id: IconId, x: number, y: number, size: number, turn = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size / 24, size / 24);
  c.translate(-12, -12);
  paintIcon(c, id);
  c.restore();
}
function floor(c: C, rx: number, y = 91): void {
  c.fillStyle = 'rgba(42,22,54,.26)';
  c.fill(ball(50, y, rx, 5));
}

const WARES: Record<ItemId, (c: C) => void> = {
  // Frasco redondo de vidro, com o líquido balançando, bolhas e um coração de luz.
  pocao(c) {
    floor(c, 27);
    cut(c, 'M41 20 59 20 59 44 41 44Z', '#F4FCFF', '#B9DDF2');
    const glass = form(c, ball(50, 63, 29, 27), '#EEFAFF', '#A9D3EE', [36, 90], 0);
    within(c, glass, () => {
      form(c, 'M16 55C28 49 38 60 50 55 62 50 72 58 84 53L84 94 16 94Z', '#FF6B7F', '#C3123F', [52, 90], 0);
      stroke(c, 'M16 55C28 49 38 60 50 55 62 50 72 58 84 53', '#FFC1CB', 3.4);
      form(c, 'M70 40C84 56 78 80 58 92L86 94 86 40Z', 'rgba(90,0,50,.0)', 'rgba(90,0,50,.42)', [40, 92], 0);
      for (const [x, y, r] of [[31, 70, 2.6], [36, 80, 1.8], [69, 66, 2.2], [66, 79, 3]] as const) form(c, ball(x, y, r), 'rgba(255,255,255,.75)', 'rgba(255,255,255,.3)', [y - r, y + r], 0);
      glow(c, 50, 70, 19, '#FFD9DF', 0.75);
    });
    cut(c, 'M50 84C39 76 36.500 71 38 66 39.500 61.500 46.500 61 50 66.500 53.500 61 60.500 61.500 62 66 63.500 71 61 76 50 84Z', '#FFFFFF', '#FFDCE2', 3);
    stroke(c, 'M28.500 58C30 51 34 46.500 39.500 44.500', '#FFFFFF', 4.6);
    form(c, ball(27.6, 65.5, 2.2), '#FFFFFF', '#FFFFFF', [60, 70], 0);
    cut(c, 'M37 37 63 37 63 44.500 37 44.500Z', '#FFE07A', '#E09A10', 3.6);
    cut(c, 'M39 9C44 6.500 56 6.500 61 9L58.500 24 41.500 24Z', '#D59A60', '#8A4E28');
    stroke(c, 'M46 13 45.500 19M53 12.500 53 17', 'rgba(74,36,20,.55)', 2);
  },
  // Garrafa facetada com um raio na frente e chama saindo dos ombros. Nada que lembre bebida de adulto.
  tonico(c) {
    floor(c, 25);
    cut(c, 'M22 62C10 48 20 38 19 24 27 30 30 34 31 40 32 26 40 18 38 6 50 14 53 24 53 32 58 26 59 20 58 13 68 22 70 32 69 40 73 37 75 33 76 28 86 42 88 52 78 64Z', '#FFD84F', '#FF5A1F', 3.6);
    const body = cut(c, 'M42 35 58 35 72 48 76 84C70 91 30 91 24 84L28 48Z', '#FFB13B', '#E8400F', 0);
    within(c, body, () => {
      form(c, 'M42 35 28 48 24 88 40 88 43 50Z', 'rgba(255,240,190,.75)', 'rgba(255,220,120,.12)', [35, 88], 0);
      form(c, 'M60 50 72 48 78 90 58 90Z', 'rgba(120,10,30,.08)', 'rgba(120,10,30,.42)', [48, 88], 0);
    });
    cut(c, 'M55 42 34.500 66 47 66 42 85 66.500 58.500 53.500 58.500 60 42Z', '#FFFBE0', '#FFD02E', 3.6);
    cut(c, 'M40.500 22 59.500 22 59.500 36 40.500 36Z', '#FFF3D0', '#E7A24A');
    cut(c, 'M37 10.500 63 10.500 61.500 24 38.500 24Z', '#FF7A6A', '#B51E33');
    stroke(c, 'M44 13.500 44 20.500M50 13.500 50 20.500M56 13.500 56 20.500', 'rgba(90,10,30,.5)', 2.2);
    stroke(c, 'M32.500 55 30.500 73', '#FFFFFF', 4);
    twinkle(c, 82, 20, 7, '#FFF3B0');
  },
  // Bolha de sabão com um escudo dentro.
  bolha(c) {
    floor(c, 26, 93);
    glow(c, 50, 49, 48, '#8FE3FF', 0.9);
    cut(c, 'M50 21C58 27 66 29.500 74 30 75 51 68 66 50 76 32 66 25 51 26 30 34 29.500 42 27 50 21Z', '#FFE07A', '#D98A12', 4);
    const field = cut(c, 'M50 30C56 34 61.500 36 67 36.500 67 51 62 61 50 68 38 61 33 51 33 36.500 38.500 36 44 34 50 30Z', '#7FB2FF', '#1F4FD0', 0);
    within(c, field, () => form(c, 'M50 28 70 34 68 60 50 70Z', 'rgba(16,30,110,.12)', 'rgba(16,30,110,.45)', [28, 70], 0), 3);
    cut(c, 'M50 39 53 45.600 60 46.300 54.800 51 56.300 58 50 54.400 43.700 58 45.200 51 40 46.300 47 45.600Z', '#FFFFFF', '#FFE9A6', 0);
    const g = c.createRadialGradient(40, 36, 6, 50, 49, 41);
    g.addColorStop(0, 'rgba(255,255,255,.34)');
    g.addColorStop(0.62, 'rgba(150,225,255,.10)');
    g.addColorStop(0.88, 'rgba(90,185,255,.52)');
    g.addColorStop(1, 'rgba(230,170,255,.85)');
    const skin = ball(50, 49, 41);
    c.fillStyle = g;
    c.fill(skin);
    c.lineWidth = 4;
    c.strokeStyle = INK;
    c.stroke(skin);
    stroke(c, 'M16.500 43C19 29 28 19 41 15.500', '#FFFFFF', 5.4);
    form(c, ball(16.8, 53, 2.8), '#FFFFFF', '#FFFFFF', [50, 56], 0);
    stroke(c, 'M83.500 57C80 70 72 79 60 83', 'rgba(255,200,250,.95)', 4);
    for (const [x, y, r] of [[89, 15, 6.4], [9, 82, 5], [94, 84, 3.6]] as const) {
      form(c, ball(x, y, r), '#E8FAFF', '#7CCBF5', [y - r, y + r], 3);
      gleam(c, x - r * 0.35, y - r * 0.4, r * 0.32, r * 0.22);
    }
  },
  // Cesta de palha trançada, transbordando do que se colhe no mapa.
  cesta(c) {
    floor(c, 36, 92);
    stroke(c, 'M19 52C19 2 81 2 81 52', INK, 13);
    stroke(c, 'M19 52C19 2 81 2 81 52', '#C2813F', 6);
    stroke(c, 'M20.500 44C24 10 60 4 74 26', '#E9B56E', 2);
    icon(c, 'wood', 70, 40, 40, 0.5);
    icon(c, 'stone', 29, 42, 34, -0.2);
    icon(c, 'food', 50, 35, 37);
    icon(c, 'food', 41, 49, 25, -0.3);
    const wall = cut(c, 'M12 52 88 52 79 90C70 94 30 94 21 90Z', '#E9B56E', '#A8642C', 0);
    within(c, wall, () => {
      for (let row = 0; row < 4; row++) {
        for (let i = -1; i < 8; i++) {
          const x = 6 + i * 13 + (row % 2) * 6.5;
          const y = 56 + row * 10;
          const p = new Path2D();
          p.roundRect(x, y, 12, 8.2, 3.6);
          form(c, p, row % 2 ? '#DDA35A' : '#F3C988', row % 2 ? '#A8642C' : '#C98744', [y, y + 8], 1.7);
        }
      }
      form(c, 'M66 50 92 50 84 96 58 96Z', 'rgba(70,25,20,.05)', 'rgba(70,25,20,.36)', [50, 94], 0);
    });
    const rim = new Path2D();
    rim.roundRect(8, 47, 84, 12, 6);
    form(c, rim, '#F9D79B', '#B9742F', [47, 59]);
    stroke(c, 'M20 50.500 26 55.500M34 50.500 40 55.500M48 50.500 54 55.500M62 50.500 68 55.500M76 50.500 82 55.500', 'rgba(110,56,20,.6)', 2);
  },
  // Corneta dourada com a bandeira do império e o som saindo.
  corneta(c) {
    floor(c, 30, 93);
    stroke(c, 'M85 11 92 5M90.500 27 98 26M85 72 91.500 78', INK, 7);
    stroke(c, 'M85 11 92 5M90.500 27 98 26M85 72 91.500 78', '#FFD84F', 3.2);
    const cloth = cut(c, 'M26 50 57 47 57 86 49 79 41 90 34 80 26 86Z', '#5F8DFF', '#1F3FB8', 0);
    within(c, cloth, () => form(c, 'M44 44 60 44 60 92 47 92Z', 'rgba(10,20,90,.15)', 'rgba(10,20,90,.45)', [46, 90], 0), 4);
    cut(c, 'M41.500 55 43.900 60.300 49.600 60.900 45.400 64.700 46.600 70.300 41.500 67.400 36.400 70.300 37.600 64.700 33.400 60.900 39.100 60.300Z', '#FFFFFF', '#FFE9A6', 0);
    const horn = cut(c, 'M10 45C30 44 52 41 62 32 70 25 74 18 77 11L83 71C76 62 68 57 60 55 46 52 28 52.500 10 53Z', '#FFF0A0', '#E08A08', 0);
    within(c, horn, () => {
      form(c, 'M8 50C34 50 56 48 82 66L84 76 8 58Z', 'rgba(150,60,0,.25)', 'rgba(150,60,0,.6)', [48, 72], 0);
      stroke(c, 'M14 46.800C34 46 54 43 65 33', '#FFFFFF', 2.8);
    });
    form(c, ball(80, 41, 8.500, 31, -0.1), '#FFE98A', '#D98208', [10, 72]);
    form(c, ball(80.6, 41, 4.400, 23.500, -0.1), '#7A3A10', '#3A1420', [18, 64], 2.6);
    cut(c, 'M3 42C6.500 40.500 11 41 13 43L13 55C11 57 6.500 57.500 3 56Z', '#FFF3C0', '#D98208', 3.6);
    for (const x of [27, 55]) stroke(c, `M${x} ${x > 40 ? 39.5 : 44.5} ${x} 53`, INK, 6.4);
    for (const x of [27, 55]) stroke(c, `M${x} ${x > 40 ? 40 : 45} ${x} 52.5`, '#FF6B5E', 2.8);
  },
  // Osso encantado, com um fio de magia dando a volta.
  isca(c) {
    floor(c, 27, 92);
    glow(c, 50, 50, 48, '#C79BFF', 1);
    stroke(c, 'M12 62C4 40 46 22 76 30', INK, 9.500);
    stroke(c, 'M12 62C4 40 46 22 76 30', '#A875FF', 5);
    c.save();
    c.translate(50, 52);
    c.rotate(-0.72);
    const bone = 'M-24 -7.500C-26 -16 -38 -18 -41 -10 -49 -10 -50 1 -42 2.500 -44 11 -32 15 -27 7.500L24 7.500C27 16 39 15 40 7 48 6 49 -5 41 -7 41 -15 29 -17 24 -7.500Z';
    const p = form(c, bone, '#FFFDF2', '#E3C79A', [-16, 14], 0);
    within(c, p, () => form(c, 'M-46 3 46 1 46 18 -46 18Z', 'rgba(150,90,80,.12)', 'rgba(150,90,80,.45)', [0, 15], 0));
    stroke(c, 'M-20 -3.500 14 -3.500', '#FFFFFF', 3.2);
    form(c, ball(-37, -7, 3.4, 2.4, -0.4), '#FFFFFF', '#FFFFFF', [-10, -4], 0);
    c.restore();
    stroke(c, 'M76 30C100 40 78 74 44 78 34 79 26 77 21 73', INK, 9.500);
    stroke(c, 'M76 30C100 40 78 74 44 78 34 79 26 77 21 73', '#C79BFF', 5);
    stroke(c, 'M84 40C88 52 70 70 46 73.500', '#F3E6FF', 1.8);
    cut(c, 'M22 8 26.200 17.600 36.600 18.700 28.800 25.600 31 35.800 22 30.500 13 35.800 15.200 25.600 7.400 18.700 17.800 17.600Z', '#FFF3A6', '#FFB31F', 3.8);
    cut(c, 'M84 84C77 79 75.500 76 76.500 73 77.500 70 82 70 84 73.500 86 70 90.500 70 91.500 73 92.500 76 91 79 84 84Z', '#FF9DB4', '#F0406C', 3.2);
    twinkle(c, 88, 14, 7.500);
    twinkle(c, 60, 12, 4.500, '#F3E6FF');
    twinkle(c, 9, 82, 5, '#F3E6FF');
  },
};

const cache = new Map<ItemId, string>();
/** Consumível pintado, para a loja, a banca do início e a mochila. */
export function wareTag(id: ItemId): string {
  let src = cache.get(id);
  if (!src) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 216;
    const c = canvas.getContext('2d')!;
    c.scale(2, 2);
    c.translate(4, 4);
    WARES[id](c);
    src = canvas.toDataURL();
    cache.set(id, src);
  }
  return `<img class="ico ware" src="${src}" alt="" draggable="false">`;
}

// ------------------------------------------------------------ quadros dos pacotes

/** Quadro de tamanho fixo: a folha de estilo só o encolhe por inteiro, e por isso ele nunca sai cortado. */
function picture(w: number, h: number, paint: (c: C) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'picture';
  canvas.width = w * 2.5;
  canvas.height = h * 2.5;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  c.scale(2.5, 2.5);
  c.lineJoin = c.lineCap = 'round';
  paint(c);
  return canvas;
}
function put(c: C, x: number, y: number, u: number, draw: (c: C) => void, flip = false): void {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -u : u, u);
  draw(c);
  c.restore();
}

/** Todos juntos na frente do castelo: metade atrás, metade na frente, sempre dentro do quadro. */
export function heroesPicture(ids: readonly HeroId[]): HTMLCanvasElement {
  const w = 400;
  const h = 236;
  return picture(w, h, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#5B2FB8');
    sky.addColorStop(0.5, '#E0588C');
    sky.addColorStop(1, '#FFC560');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, 142);
    c.fillStyle = 'rgba(255,244,196,.24)';
    // Raios de sol: ângulos por tabela de volta inteira, desenhados uma vez.
    for (let i = 0; i < 18; i++) {
      c.rotate(Math.PI / 9);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-26, -330);
      c.lineTo(26, -330);
      c.fill();
    }
    c.restore();
    glow(c, w / 2, 130, 190, '#FFF3B8', 0.95);
    // Montes e matas ao longe.
    form(c, 'M-10 150C30 112 74 118 104 140 128 112 160 122 200 146 236 118 276 116 300 140 334 110 376 116 412 146L412 240 -10 240Z', '#8A4FC4', '#5C3AA6', [110, 190], 3);
    const mine = EMPIRE_LOOKS[0];
    put(c, 88, 164, 34, (d) => tower(d, mine));
    put(c, 312, 164, 34, (d) => tower(d, mine), true);
    put(c, w / 2, 172, 62, (d) => house(d, mine, 5));
    form(c, 'M-10 164C80 142 320 142 410 164L410 246 -10 246Z', '#A6DE6E', '#3F9A45', [148, 236], 3);
    for (const [x, y, s, flip] of [[18, 172, 34, false], [384, 172, 34, true]] as const) put(c, x, y, s, (d) => tree(d, JUNGLE, 1), flip);
    // Tapete até a frente.
    form(c, 'M172 156 228 156 300 246 100 246Z', '#FF6B5E', '#B51E33', [156, 236], 2.6);
    stroke(c, 'M178 158 112 246M222 158 288 246', '#FFD84F', 3);
    for (const [x, y] of [[12, 226], [392, 228]] as const) put(c, x, y, 26, (d) => bush(d, FIELD, 0));

    const front = ids.length <= 3 ? ids : ids.slice(0, Math.floor(ids.length / 2));
    const back = ids.length <= 3 ? [] : ids.slice(front.length);
    const line = (row: readonly HeroId[], y: number, u: number, gap: number) =>
      row.forEach((id, i) => {
        // Quem está no meio fica um passo à frente.
        const off = i - (row.length - 1) / 2;
        const x = w / 2 + off * gap;
        const at = y - Math.abs(off) * 4;
        c.fillStyle = 'rgba(27,16,52,.34)';
        c.fill(ball(x, at, u * 0.5, u * 0.13));
        put(c, x, at, u, (d) => hero(d, mine, id, 0));
      });
    line(back, 184, 49, 88);
    line(front, 226, 58, front.length > 2 ? 92 : 110);

    const colors = ['#FFD84F', '#FFFFFF', '#5FD3DC', '#FF9DB4'];
    for (let i = 0; i < 34; i++) {
      const x = ((i * 0.618) % 1) * w;
      const y = 8 + ((i * 0.381) % 1) * 76;
      c.save();
      c.translate(x, y);
      c.rotate(i * 1.7);
      c.fillStyle = colors[i % 4];
      if (i % 3) c.fillRect(-2.6, -1.4, 5.2, 2.8);
      else twinkle(c, 0, 0, 5.4, colors[i % 4]);
      c.restore();
    }
  });
}

const PANEL = { w: 97, h: 128 };
const STORMS: Record<DisasterId, (c: C) => void> = {
  // A onda enorme dobrando sobre uma casinha na praia.
  tsunami(c) {
    backdrop(c, '#0F6E9C', '#A8ECEB');
    form(c, 'M-4 104C30 98 70 100 101 106L101 132 -4 132Z', '#FFE9AE', '#E2B877', [98, 128], 2.4);
    put(c, 78, 113, 15, (d) => house(d, EMPIRE_LOOKS[3], 1));
    const wave = cut(c, 'M-6 134 -6 56C2 22 32 4 60 12 84 19 88 44 71 52 66 54 61 51 62 46 64 38 54 33 45 40 31 51 35 86 62 100 74 106 88 108 101 108L101 134Z', '#35C4DE', '#0B4C96', 0);
    within(c, wave, () => {
      stroke(c, 'M2 116C-2 66 14 28 46 23M14 122C6 82 18 44 44 32M30 128C18 100 18 70 30 52', 'rgba(190,245,255,.75)', 3);
      stroke(c, 'M46 122C62 116 82 118 100 122M40 112C52 110 62 112 72 116', 'rgba(255,255,255,.55)', 2.4);
    }, 3.4);
    for (const [x, y, r] of [[13, 32, 5.5], [24, 20, 7], [38, 12, 7.5], [53, 9, 8], [68, 15, 8], [78, 27, 7.5], [79, 41, 7], [70, 51, 6], [62, 46, 4]] as const) form(c, ball(x, y, r), '#FFFFFF', '#D3F3FB', [y - r, y + r], 2.6);
    for (const [x, y, r] of [[25, 21, 5.6], [39, 13, 6], [54, 10, 6.4], [68, 16, 6.4], [77, 28, 6], [77, 40, 5.4]] as const) form(c, ball(x, y, r), '#FFFFFF', '#EEFBFF', [y - r, y + r], 0);
    for (const [x, y, r] of [[89, 56, 2.6], [83, 65, 2], [91, 72, 1.6], [70, 64, 2.2]] as const) form(c, ball(x, y, r), '#FFFFFF', '#BFEFFB', [y - r, y + r], 1.4);
  },
  // Bola de fogo rasgando o céu, com outras menores e o chão aceso.
  meteoros(c) {
    backdrop(c, '#2B1457', '#FF7A3C');
    for (const [x, y] of [[12, 14], [30, 8], [22, 34], [8, 52], [46, 20]] as const) twinkle(c, x, y, 3, '#FFE9C0');
    form(c, 'M-4 104 16 82 28 92 44 74 62 96 78 84 101 104 101 132 -4 132Z', '#6A3A78', '#2B1642', [74, 128], 2.4);
    glow(c, 34, 110, 40, '#FFB347', 0.95);
    form(c, ball(34, 113, 26, 6), '#FFB347', '#7A1F2C', [106, 120], 2.6);
    const ember = (x: number, y: number, r: number) => {
      put(c, x, y, r, (d) => {
        d.rotate(0.12);
        form(d, 'M-.95 .1C-.7 -.8 .3 -1.8 2.7 -3.3 2 -2.200 2.2 -1.900 2.900 -1.900 1.9 -1.100 1.7 -.8 2 -.4 1.4 .1 1 .5 .3 .95Z', '#FFE27A', '#FF4A1F', [-3, 0.9], 2.4 / r);
        form(d, 'M-.5 -.1C-.3 -.7 .5 -1.3 1.6 -2 1.1 -1.200 1.2 -1 1.4 -.9 1 -.5 .8 -.1 .2 .5Z', '#FFFBE0', '#FFC93C', [-2, 0.5], 0);
        const rock = form(d, 'M-.98 -.05C-.9 -.6 -.4 -.98 .15 -.92 .7 -.85 1 -.4 .92 .15 .85 .7 .35 1 -.2 .95 -.75 .9 -1.05 .5 -.98 -.05Z', '#A8788A', '#4A2A48', [-1, 1], 0);
        within(d, rock, () => form(d, 'M-1.1 .3C-.3 .8 .6 .5 1.1 -.2L1.1 1.1 -1.1 1.1Z', 'rgba(255,110,40,.35)', 'rgba(255,110,40,.9)', [0, 1], 0), 2.8 / r);
        for (const [cx, cy, cr] of [[-0.35, -0.25, 0.24], [0.35, 0.15, 0.17], [-0.15, 0.45, 0.14]] as const) form(d, ball(cx, cy, cr), '#3A1E3C', '#6E4660', [cy - cr, cy + cr], 0);
      });
    };
    ember(76, 58, 6);
    ember(14, 66, 4.5);
    ember(38, 74, 17);
  },
  // Funil em anéis, com poeira embaixo e coisas voando em volta.
  tornado(c) {
    backdrop(c, '#4B5E78', '#D9E3B8');
    for (const [x, y, rx] of [[14, 10, 26], [52, 4, 34], [88, 12, 26]] as const) form(c, ball(x, y, rx, 13), '#7C8BA3', '#4F5C78', [y - 13, y + 13], 0);
    form(c, 'M-4 108C30 100 70 100 101 108L101 132 -4 132Z', '#A6C75E', '#5F8F3C', [100, 128], 2.4);
    put(c, 85, 112, 21, (d) => tree(d, FIELD, 0));
    const rings = [[50, 17, 41, 9], [54, 29, 34, 8], [49, 41, 28, 7], [53, 53, 22.5, 6.2], [48, 65, 18, 5.4], [51, 76, 13.5, 4.6], [47, 87, 10, 3.8], [49, 97, 7, 3.2]] as const;
    c.fillStyle = INK;
    for (const [x, y, rx, ry] of rings) c.fill(ball(x, y, rx + 2.8, ry + 5.2));
    rings.forEach(([x, y, rx, ry], i) => {
      form(c, ball(x, y, rx, ry + 2.6), i % 2 ? '#F1F5FA' : '#CBD6E6', i % 2 ? '#8D9DB8' : '#76879F', [y - ry, y + ry + 3], 0);
      form(c, ball(x + rx * 0.12, y + 1.4, rx * 0.72, ry * 0.5), 'rgba(60,72,104,.5)', 'rgba(60,72,104,.18)', [y - ry, y + ry], 0);
      stroke(c, `M${x - rx * 0.82} ${y - ry * 0.1}C${x - rx * 0.5} ${y + ry * 0.9} ${x + rx * 0.1} ${y + ry * 1.1} ${x + rx * 0.5} ${y + ry * 0.85}`, 'rgba(255,255,255,.9)', 1.8);
    });
    for (const [x, y, r] of [[30, 109, 7], [42, 112, 8], [56, 112, 8], [68, 109, 6.500]] as const) form(c, ball(x, y, r, r * 0.8), '#FFF3D6', '#CDB488', [y - r, y + r], 2.4);
    const plank = (x: number, y: number, turn: number, long: number) => {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      const p = new Path2D();
      p.roundRect(-long / 2, -2.6, long, 5.2, 1.4);
      form(c, p, '#E0A25E', '#8A4E28', [-3, 3], 2);
      c.restore();
    };
    plank(12, 62, 0.7, 17);
    plank(84, 70, -0.5, 15);
    plank(19, 88, -0.4, 11);
    icon(c, 'wood', 86, 46, 15, 0.6);
  },
  // Pinheiros cobertos, serra de gelo e a neve deitada pelo vento.
  nevasca(c) {
    backdrop(c, '#1E3A8A', '#BFE6FF');
    form(c, 'M-4 92 18 48 30 64 52 30 74 68 84 56 101 84 101 120 -4 120Z', '#8FBBEB', '#4C78C4', [30, 110], 2.6);
    for (const d of ['M52 30 38 51.500 45 48 51 54 58 47 65.500 53Z', 'M18 48 10 64 16.500 60 21 65 27 60Z', 'M84 56 77.500 64.500 83 62 87 67 93 71Z']) cut(c, d, '#FFFFFF', '#DDF1FF', 1.6);
    form(c, 'M-4 100C24 88 66 90 101 100L101 132 -4 132Z', '#FFFFFF', '#A9D3F2', [90, 128], 2.6);
    const pine = (x: number, y: number, s: number) =>
      put(c, x, y, s, (d) => {
        form(d, 'M-.12 -.1 .12 -.1 .12 .2 -.12 .2Z', '#A35F30', '#6B3A22', [-0.1, 0.2], 2 / s);
        for (const [dy, rx] of [[0, 0.72], [-0.44, 0.58], [-0.86, 0.42]] as const) {
          form(d, `M0 ${dy - 0.72} ${rx} ${dy}C${rx * 0.4} ${dy + 0.12} ${-rx * 0.4} ${dy + 0.12} ${-rx} ${dy}Z`, '#4FA58A', '#1F5F66', [dy - 0.7, dy], 2.2 / s);
          form(d, `M0 ${dy - 0.72} ${rx * 0.62} ${dy - 0.26}C${rx * 0.4} ${dy - 0.12} ${rx * 0.2} ${dy - 0.36} 0 ${dy - 0.2} ${-rx * 0.2} ${dy - 0.36} ${-rx * 0.4} ${dy - 0.12} ${-rx * 0.62} ${dy - 0.26}Z`, '#FFFFFF', '#DDF1FF', [dy - 0.7, dy - 0.2], 0);
        }
      });
    pine(80, 108, 22);
    pine(17, 114, 27);
    stroke(c, 'M4 22C24 14 40 24 60 15M34 78C54 69 72 80 96 69M46 98C62 92 74 99 92 94', 'rgba(255,255,255,.85)', 2.6);
    // Floco grande: três hastes cruzadas com farpas.
    c.save();
    c.translate(55, 62);
    for (const [color, wide] of [[INK, 8.4], ['#FFFFFF', 3.8]] as const) {
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        stroke(c, 'M0 0 0 -25M-7 -20 0 -14 7 -20M-5 -11.500 0 -7 5 -11.500', color, wide);
      }
    }
    c.restore();
    for (let i = 0; i < 24; i++) form(c, ball(((i * 0.618) % 1) * 97, ((i * 0.381) % 1) * 122, 1.2 + (i % 3) * 0.7), '#FFFFFF', '#FFFFFF', [0, 128], 0);
  },
  // Búfalos saindo da poeira no fim da tarde, direto para quem olha.
  manada(c) {
    backdrop(c, '#E8632F', '#FFE3A0');
    form(c, ball(50, 40, 20), '#FFF6D0', '#FFC94A', [20, 60], 0);
    form(c, 'M-4 74C14 56 30 66 46 58 66 50 84 62 101 54L101 132 -4 132Z', '#A9553A', '#6E2F33', [54, 90], 2.4);
    form(c, 'M-4 92C30 84 70 86 101 92L101 132 -4 132Z', '#E9B96B', '#B4743C', [88, 128], 2.4);
    for (const [x, y, r] of [[8, 84, 12], [30, 78, 14], [56, 76, 15], [82, 80, 14]] as const) form(c, ball(x, y, r, r * 0.8), '#FFE9C4', '#D9A968', [y - r, y + r], 2);
    put(c, 72, 90, 17, (d) => buffalo(d, 0));
    put(c, 24, 96, 19, (d) => buffalo(d, 1));
    put(c, 55, 116, 31, (d) => buffalo(d, 1));
    for (const [x, y, r] of [[4, 120, 9], [18, 124, 7], [90, 122, 8], [74, 126, 6]] as const) form(c, ball(x, y, r, r * 0.8), '#FFF3D6', '#D9B27C', [y - r, y + r], 2.2);
  },
};
function backdrop(c: C, top: string, low: string): void {
  form(c, 'M-4 -4 101 -4 101 132 -4 132Z', top, low, [0, 104], 0);
}

/** Os desastres do passe, um quadrinho para cada. */
export function stormsPicture(ids: readonly DisasterId[]): HTMLCanvasElement {
  const gap = 4;
  const w = ids.length * (PANEL.w + gap) - gap;
  return picture(w, PANEL.h, (c) => {
    c.fillStyle = INK;
    c.fillRect(0, 0, w, PANEL.h);
    ids.forEach((id, i) => {
      c.save();
      c.translate(i * (PANEL.w + gap), 0);
      c.beginPath();
      c.rect(0, 0, PANEL.w, PANEL.h);
      c.clip();
      STORMS[id](c);
      c.restore();
    });
  });
}
