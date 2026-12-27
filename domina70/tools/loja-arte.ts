/**
 * Pinta os materiais da Google Play com os desenhos do próprio jogo. Quem abre esta página e guarda os arquivos é
 * `node tools/loja-arte.mjs`. Nada daqui entra no jogo.
 */
import { EMPIRE_LOOKS } from '../src/config/empires';
import type { C } from '../src/render/art/brush';
import { INK, SYMBOLS } from '../src/render/art/icons';
import { drawSymbol, heroPart, type HeroPart } from '../src/render/art/people';

export type IconId = 'heroi' | 'ilha' | 'numero';
export type Layer = 'tudo' | 'fundo' | 'frente' | 'mono';

const [BLUE, RED, GREEN, PURPLE, ORANGE] = EMPIRE_LOOKS;
const GOLD = '#FFC21A';
const CREAM = '#FFF3D6';

function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d')!;
  c.lineJoin = c.lineCap = 'round';
  return [el, c];
}
const fill = (c: C, d: string, color: string) => {
  c.fillStyle = color;
  c.fill(new Path2D(d));
};
const stroke = (c: C, d: string, color: string, w: number) => {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke(new Path2D(d));
};

/**
 * Fundo do ícone, num quadro de 108: a terra azul tomando a vermelha, com a divisa clara entre as duas. São caminhos
 * simples porque o Android recebe os mesmos em `ic_launcher_back.xml`, nítidos em qualquer tamanho.
 */
export const BACK: readonly (readonly [fill: string, path: string])[] = [
  ['#4C8DFF', 'M0 0H108V108H0Z'],
  ['#7DB4FF', 'M54 58L-20 20V-20H10ZM54 58L34 -20H66ZM54 58L-20 50V84Z'],
  ['#F0414F', 'M84 0H108V108H66C62 98 74 92 72 82 70 72 84 68 82 56 80 44 92 40 90 28 88 16 82 10 84 0Z'],
  ['#FF7A80', 'M84 0H100L88 40C93 34 91 22 87 14 84 9 83 5 84 0ZM108 44V66L82 62C84 54 90 46 108 44ZM74 86L108 84V104L68 100C70 94 75 92 74 86Z'],
  [CREAM, 'M81 0H87C85 10 91 16 93 28 95 41 83 45 85 56 87 69 73 73 75 82 77 93 65 99 69 108H63C59 97 71 91 69 82 67 71 81 67 79 56 77 43 89 39 87 28 85 17 79 11 81 0Z'],
];

const PARTS: readonly HeroPart[] = ['back', 'body', 'left', 'pads', 'head'];

function hero(c: C, size: number, u: number, dx: number, dy: number, halo: boolean): void {
  // O contorno claro separa o cabelo escuro do fundo quando o ícone fica do tamanho de uma unha.
  const paint = (to: C) => {
    to.save();
    to.translate(size * dx, size * dy);
    to.scale(size * u, size * u);
    for (const part of PARTS) heroPart(to, BLUE, 'novato', 0, part);
    to.restore();
  };
  if (!halo) return paint(c);
  const [body, b] = canvas(size, size);
  paint(b);
  const [ring, r] = canvas(size, size);
  const w = size * 0.024;
  for (let i = 0; i < 28; i++) r.drawImage(body, Math.cos((i / 28) * Math.PI * 2) * w, Math.sin((i / 28) * Math.PI * 2) * w);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = CREAM;
  r.fillRect(0, 0, size, size);
  c.drawImage(ring, 0, 0);
  c.drawImage(body, 0, 0);
}

function flagOn(c: C): void {
  // Quadro de 108, mastro em (54, 78).
  stroke(c, 'M50 80V20', INK, 9);
  stroke(c, 'M50 79V21', '#C98A4B', 4);
  const cloth = 'M51 20C64 11 74 29 91 19L85 35 91 51C74 60 64 43 51 52Z';
  fill(c, cloth, BLUE.color);
  stroke(c, cloth, INK, 4.4);
  drawSymbol(c, BLUE, 68, 35.5, 24, GOLD);
}

function island(c: C): void {
  const g = c.createRadialGradient(54, 50, 8, 54, 54, 78);
  g.addColorStop(0, '#7ED8EC');
  g.addColorStop(1, '#1C8AB2');
  c.fillStyle = g;
  c.fillRect(0, 0, 108, 108);
  fill(c, 'M10 78C10 62 28 54 54 54S98 62 98 78 80 101 54 101 10 94 10 78Z', INK);
  fill(c, 'M13 76C13 61 30 56 54 56S95 61 95 76 78 96 54 96 13 91 13 76Z', '#F3DFA6');
  const lands: [string, string][] = [
    [RED.color, 'M18 75C19 65 28 61 40 59L43 70 36 82 27 88C21 85 18 80 18 75Z'],
    [PURPLE.color, 'M40 59C50 57.500 60 57.500 68 59L69 69 43 70Z'],
    [GREEN.color, 'M68 59C82 61 90 67 90 76 90 80 87 83 82 86L69 82 69 69Z'],
    [ORANGE.color, 'M27 88L36 82 69 82 82 86C74 91 65 92.500 54 92.500S33 91 27 88Z'],
    [BLUE.color, 'M43 69L69 68 78 75 72 86 44 88 33 81Z'],
  ];
  for (const [color, d] of lands) {
    fill(c, d, color);
    stroke(c, d, INK, 2.4);
  }
  flagOn(c);
}

function number(c: C, zoom: number): void {
  c.save();
  c.translate(54, 54);
  c.rotate(-0.05);
  c.scale(zoom, zoom);
  c.textAlign = 'center';
  c.font = '400 68px Lalezar';
  c.lineWidth = 11;
  c.strokeStyle = INK;
  c.strokeText('80', 0, 24);
  c.fillStyle = BLUE.color;
  c.fillText('80', 0, 24);
  c.translate(26, -24);
  c.rotate(0.26);
  c.scale(1.05, 1.05);
  c.translate(-12, -12);
  stroke(c, SYMBOLS.estrela, INK, 5);
  fill(c, SYMBOLS.estrela, GOLD);
  c.restore();
}

/** Ícone inteiro ou uma camada dele. As camadas do Android têm 108 de lado e só os 66 do meio aparecem sempre. */
export function icon(id: IconId, size: number, layer: Layer = 'tudo'): HTMLCanvasElement {
  const [el, c] = canvas(size, size);
  const k = size / 108;
  const back = () => {
    c.save();
    c.scale(k, k);
    for (const [color, d] of BACK) fill(c, d, color);
    c.restore();
  };
  if (id === 'heroi') {
    if (layer === 'tudo' || layer === 'fundo') back();
    if (layer === 'tudo') hero(c, size, 0.64, 0.485, 1.36, true);
    if (layer === 'frente') hero(c, size, 0.385, 0.49, 1.045, true);
    if (layer === 'mono') {
      hero(c, size, 0.385, 0.49, 1.045, false);
      // Um desenho de uma cor só: o que é escuro vira tinta e o rosto claro vira vazio.
      const px = c.getImageData(0, 0, size, size);
      const d = px.data;
      for (let i = 0; i < d.length; i += 4) {
        const light = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
        d[i + 3] *= 1 - Math.min(1, Math.max(0, (light - 0.44) / 0.05));
        d[i] = d[i + 1] = d[i + 2] = 255;
      }
      c.putImageData(px, 0, 0);
    }
    return el;
  }
  c.scale(k, k);
  if (id === 'ilha') island(c);
  else {
    const g = c.createLinearGradient(0, 0, 0, 108);
    g.addColorStop(0, '#5CC4E6');
    g.addColorStop(1, '#1C8AB2');
    c.fillStyle = g;
    c.fillRect(0, 0, 108, 108);
    number(c, 1.14);
  }
  return el;
}

/** Ícone pronto para Android 7, que não conhece camadas: já recortado. */
export function legacy(size: number, round: boolean): HTMLCanvasElement {
  const [el, c] = canvas(size, size);
  c.beginPath();
  c.roundRect(0, 0, size, size, size * (round ? 0.5 : 0.22));
  c.clip();
  c.imageSmoothingQuality = 'high';
  c.drawImage(icon('heroi', size * 4), 0, 0, size, size);
  return el;
}

/** Como o celular mostra: redondo, quadrado arredondado, ícone de uma cor só (claro e escuro) e a tela de abertura. */
export function phone(): HTMLCanvasElement {
  const [el, c] = canvas(1120, 420);
  c.fillStyle = '#C9D6E8';
  c.fillRect(0, 0, 1120, 420);
  // O aparelho mostra os 72 pontos do meio dos 108.
  const crop = (x: number, y: number, s: number, r: number, paint: () => void) => {
    c.save();
    c.beginPath();
    c.roundRect(x, y, s, s, r);
    c.clip();
    c.translate(x - s * 0.25, y - s * 0.25);
    c.scale((s * 1.5) / 432, (s * 1.5) / 432);
    paint();
    c.restore();
  };
  const layers = () => {
    c.drawImage(icon('heroi', 432, 'fundo'), 0, 0);
    c.drawImage(icon('heroi', 432, 'frente'), 0, 0);
  };
  const themed = (bg: string, ink: string) => () => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 432, 432);
    const m = icon('heroi', 432, 'mono');
    const k = m.getContext('2d')!;
    k.globalCompositeOperation = 'source-in';
    k.fillStyle = ink;
    k.fillRect(0, 0, 432, 432);
    c.drawImage(m, 0, 0);
  };
  crop(20, 20, 180, 90, layers);
  crop(220, 20, 180, 50, layers);
  crop(420, 20, 180, 90, themed('#D3E3FD', '#0B3B8C'));
  crop(620, 20, 180, 90, themed('#28323F', '#C8DBF7'));
  crop(20, 230, 60, 30, layers);
  crop(220, 230, 60, 16, layers);
  crop(420, 230, 60, 30, themed('#D3E3FD', '#0B3B8C'));
  crop(620, 230, 60, 30, themed('#28323F', '#C8DBF7'));
  c.fillStyle = '#1C8AB2';
  c.fillRect(860, 0, 200, 420);
  crop(894, 144, 132, 66, () => c.drawImage(icon('heroi', 432, 'frente'), 0, 0));
  return el;
}

/** As três opções lado a lado, do tamanho grande ao de 24 pontos, em fundo claro e escuro, já com o canto da loja. */
export function compare(): HTMLCanvasElement {
  const sizes = [192, 96, 64, 48, 36, 24];
  const [el, c] = canvas(1180, 700);
  const draw = (y: number, bg: string) => {
    c.fillStyle = bg;
    c.fillRect(0, y, 1180, 350);
    let x = 20;
    for (const id of ['heroi', 'ilha', 'numero'] as const) {
      const big = icon(id, 512);
      let at = y + 20;
      let side = x;
      for (const s of sizes) {
        c.save();
        c.beginPath();
        c.roundRect(side, at, s, s, s * 0.3);
        c.clip();
        c.imageSmoothingQuality = 'high';
        c.drawImage(big, side, at, s, s);
        c.restore();
        if (s === 192) side += 206;
        else {
          at += s + 12;
        }
      }
      x += 385;
    }
  };
  draw(0, '#FFFFFF');
  draw(350, '#1F1F1F');
  return el;
}

Object.assign(window, { arte: { icon, legacy, phone, compare, BACK } });
await document.fonts.load('72px Lalezar', '0123456789');
document.title = 'pronto';
