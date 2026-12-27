/**
 * Pinta os materiais da Google Play com os desenhos do próprio jogo. Quem abre esta página e guarda os arquivos é
 * `node tools/loja-arte.mjs`. Nada daqui entra no jogo.
 */
import { EMPIRE_LOOKS } from '../src/config/empires';
import type { C } from '../src/render/art/brush';
import { INK, SYMBOLS } from '../src/render/art/icons';
import { beast } from '../src/render/art/beasts';
import { golem } from '../src/render/art/bosses';
import { brand } from '../src/render/art/brand';
import { bush, rock, tree } from '../src/render/art/nature';
import { drawSymbol, hero as wholeHero, heroPart, soldier, type HeroPart } from '../src/render/art/people';
import { flag, house, shadow } from '../src/render/art/pieces';
import { meteor } from '../src/render/art/storms';
import { weapon } from '../src/render/art/weapons';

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

/**
 * Rosto e bandeira juntos, num quadro de 108: quem é o herói e o que ele faz. O contorno claro em volta dos dois
 * separa o cabelo escuro do fundo quando o ícone fica do tamanho de uma unha.
 */
function crest(c: C, size: number, zoom: number, halo: boolean): void {
  const k = size / 108;
  const paint = (to: C) => {
    to.save();
    to.scale(k, k);
    to.translate(54, 54);
    to.scale(zoom, zoom);
    to.translate(-57, -54);
    to.save();
    to.translate(20.5, 6);
    to.scale(1.02, 1.02);
    flagOn(to, 116);
    to.restore();
    to.translate(41.5, 124);
    to.scale(49, 49);
    for (const part of PARTS) heroPart(to, BLUE, 'novato', 0, part);
    to.restore();
  };
  if (!halo) return paint(c);
  const [body, b] = canvas(size, size);
  paint(b);
  const [ring, r] = canvas(size, size);
  const w = size * 0.027 * Math.sqrt(zoom);
  for (let i = 0; i < 32; i++) r.drawImage(body, Math.cos((i / 32) * Math.PI * 2) * w, Math.sin((i / 32) * Math.PI * 2) * w);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = CREAM;
  r.fillRect(0, 0, size, size);
  c.drawImage(ring, 0, 0);
  c.drawImage(body, 0, 0);
}

function flagOn(c: C, foot = 80): void {
  // Quadro de 108, mastro em x = 50, do pé pedido até o alto.
  stroke(c, `M50 ${foot}V20`, INK, 9);
  stroke(c, `M50 ${foot - 1}V21`, '#C98A4B', 4);
  const cloth = 'M51 20C64 11 74 29 91 19L85 35 91 51C74 60 64 43 51 52Z';
  fill(c, cloth, BLUE.color);
  stroke(c, cloth, INK, 4.4);
  drawSymbol(c, BLUE, 69.5, 35.5, 27, GOLD);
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
    if (layer === 'tudo') crest(c, size, 0.93, true);
    if (layer === 'frente') crest(c, size, 0.61, true);
    if (layer === 'mono') {
      crest(c, size, 0.61, false);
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

/**
 * Cena larga com o nome: serve de imagem de destaque na loja (1024 x 500) e de imagem de link na internet (1200 x 630).
 * Só o nome aparece escrito, então vale para qualquer idioma.
 */
export function banner(w: number, h: number): HTMLCanvasElement {
  const [el, c] = canvas(w, h);
  const s = h / 500;
  const W = w / s;
  c.scale(s, s);
  // A terra azul avança sobre a vermelha.
  c.fillStyle = '#9ED06C';
  c.fillRect(0, 0, W, 500);
  const edge = `M${W * 0.72} -10C${W * 0.62} 70 ${W * 0.72} 130 ${W * 0.63} 210S${W * 0.7} 330 ${W * 0.61} 400 ${W * 0.64} 470 ${W * 0.6} 510`;
  const marks = (color: string, look: (typeof EMPIRE_LOOKS)[number], clip: string) => {
    c.save();
    c.clip(new Path2D(clip));
    c.globalAlpha = 0.8;
    c.fillStyle = color;
    c.fillRect(0, 0, W, 500);
    c.globalAlpha = 0.5;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 18; x++) drawSymbol(c, look, x * 78 + (y % 2) * 39, y * 82 + 20, 34, look.color);
    c.restore();
  };
  marks('#6E9BFF', BLUE, `${edge}H-10V-10Z`);
  marks('#FF9C97', RED, `${edge}H${W + 10}V-10Z`);
  stroke(c, edge, RED.dark, 22);
  stroke(c, edge, BLUE.color, 15);
  stroke(c, edge, CREAM, 6);
  const at = (x: number, y: number, k: number, paint: () => void, dark = 0.5) => {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    if (dark) {
      c.save();
      c.scale(dark, dark);
      shadow(c);
      c.restore();
    }
    paint();
    c.restore();
  };
  at(W * 0.05, 150, 88, () => tree(c, 0, 0));
  at(W * 0.95, 130, 92, () => tree(c, 0, 1));
  at(W * 0.55, 120, 70, () => tree(c, 0, 0));
  at(W * 0.035, 330, 74, () => bush(c, 0, 0));
  at(W * 0.97, 440, 84, () => rock(c, 0, 0));
  at(W * 0.92, 300, 74, () => house(c, RED, 2), 0);
  at(W * 0.76, 452, 118, () => golem(c, 'colosso', null), 1.2);
  for (const [x, y, k] of [[0.79, 62, 78], [0.69, 96, 46]] as const) at(W * x, y, k, () => meteor(c), 0);
  at(W * 0.155, 420, 118, () => beast(c, 'dragao', BLUE), 0.9);
  for (const [x, y] of [[0.335, 396], [0.545, 396], [0.5, 372]] as const) at(W * x, y, 72, () => soldier(c, BLUE), 0.4);
  at(W * 0.3, 452, 100, () => flag(c, BLUE, 0, 0, 2.62, 1), 0.2);
  at(W * 0.435, 478, 126, () => wholeHero(c, BLUE, 'novato', 0), 0.55);
  brand(c, W * 0.33, 14, 92);
  return el;
}

/** Sorteio com semente: o mesmo desenho sempre. */
function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Foto de perfil das redes. Elas cortam em círculo: tudo que importa fica dentro dele. */
export function profile(): HTMLCanvasElement {
  const S = 1080;
  const [out, c] = canvas(S, S);
  const X = 540;
  const Y = 455;
  const rnd = dice(7);
  const glow = (to: C, x: number, y: number, r: number, stops: [number, string][]) => {
    const g = to.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color] of stops) g.addColorStop(at, color);
    to.fillStyle = g;
    to.fillRect(0, 0, S, S);
  };
  // Noite roxa em volta: é ela que faz a explosão brilhar.
  glow(c, X, Y, 800, [[0, '#FF9A2E'], [0.42, '#C2307E'], [0.7, '#4B1F8F'], [1, '#1B1150']]);
  c.save();
  c.translate(X, Y);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.07;
    const w = 0.06 + rnd() * 0.07;
    const g = c.createRadialGradient(0, 0, 200, 0, 0, 800);
    g.addColorStop(0, 'rgba(255,214,110,.6)');
    g.addColorStop(1, 'rgba(255,120,120,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a - w) * 900, Math.sin(a - w) * 900);
    c.lineTo(Math.cos(a + w) * 900, Math.sin(a + w) * 900);
    c.fill();
  }
  // A explosão: línguas de fogo desiguais, da cor escura para a clara.
  const blast = (r: number, inner: number, n: number, color: string, line: number, turn: number) => {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + turn;
      const d = i % 2 ? inner * (0.94 + rnd() * 0.12) : r * (0.84 + rnd() * 0.2);
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
    if (line) {
      c.strokeStyle = INK;
      c.lineWidth = line;
      c.stroke();
    }
    c.fillStyle = color;
    c.fill();
  };
  blast(660, 500, 15, '#F0414F', 26, 0.1);
  blast(590, 450, 15, '#FF8A1F', 0, 0.2);
  blast(525, 395, 14, '#FFC21A', 0, 0.05);
  blast(430, 320, 13, '#FFF1A8', 0, 0.16);
  c.restore();

  /** Pinta numa folha à parte, e depois põe luz e sombra só em cima do desenho. */
  const lit = (paint: (to: C) => void, light: (to: C, body: HTMLCanvasElement) => void) => {
    const [body, b] = canvas(S, S);
    paint(b);
    const [copy, k] = canvas(S, S);
    k.drawImage(body, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    light(b, copy);
    return body;
  };
  /** Luz que vem de trás: um fio claro na borda virada para (dx, dy). */
  const rim = (to: C, body: HTMLCanvasElement, dx: number, dy: number, color: string) => {
    const [edge, e] = canvas(S, S);
    e.drawImage(body, 0, 0);
    e.globalCompositeOperation = 'destination-out';
    e.drawImage(body, dx, dy);
    e.globalCompositeOperation = 'source-in';
    e.fillStyle = color;
    e.fillRect(0, 0, S, S);
    to.drawImage(edge, 0, 0);
  };
  const put = (to: C, x: number, y: number, k: number, turn: number, paint: () => void, flip = 1) => {
    to.save();
    to.translate(x, y);
    to.rotate(turn);
    to.scale(k * flip, k);
    paint();
    to.restore();
  };

  // A casa do rival indo pelos ares: é o que o nome promete.
  const boom = lit(
    (b) => put(b, 205, 430, 122, -0.38, () => house(b, RED, 3)),
    (b, body) => {
      const g = b.createLinearGradient(60, 0, 420, 0);
      g.addColorStop(0, 'rgba(58,20,104,.12)');
      g.addColorStop(1, 'rgba(255,190,90,.12)');
      b.fillStyle = g;
      b.fillRect(0, 0, S, S);
      rim(b, body, -8, 5, 'rgba(255,241,168,.85)');
    },
  );
  c.drawImage(boom, 0, 0);

  // Pedaços de terra e faíscas voando para fora.
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 385 + rnd() * 105;
    const k = 15 + rnd() * 26;
    // O canto da casa fica limpo.
    if (Math.cos(a) < -0.2 && Math.sin(a) < 0.12) continue;
    c.save();
    c.translate(X + Math.cos(a) * d, Y + 60 + Math.sin(a) * d);
    c.rotate(rnd() * 6);
    const d1 = `M${-k} ${-k * 0.5}L${k * 0.2} ${-k}L${k} ${-k * 0.2}L${k * 0.6} ${k * 0.8}L${-k * 0.5} ${k * 0.7}Z`;
    stroke(c, d1, INK, 13);
    fill(c, d1, i % 3 ? '#8A5A3A' : RED.color);
    fill(c, `M${-k} ${-k * 0.5}L${k * 0.2} ${-k}L${k} ${-k * 0.2}L${k * 0.1} ${-k * 0.1}Z`, i % 3 ? '#7ACB4B' : RED.light);
    c.restore();
  }

  const k = 415;
  const foot = 925;
  const me = lit(
    (b) => {
      put(b, X + 0.43 * k - 22, foot - 0.5 * k, k * 0.74, 0.52, () => weapon(b, 'novato'));
      put(b, X - 22, foot, k, 0, () => wholeHero(b, BLUE, 'novato', 0, 'tool', 'alegre'));
    },
    (b, body) => {
      const low = b.createLinearGradient(0, foot - 0.95 * k, 0, foot);
      low.addColorStop(0, 'rgba(64,20,110,0)');
      low.addColorStop(1, 'rgba(64,20,110,.3)');
      b.fillStyle = low;
      b.fillRect(0, 0, S, S);
      b.globalCompositeOperation = 'overlay';
      glow(b, X - 90, foot - 1.35 * k, 1.1 * k, [[0, 'rgba(255,244,214,.34)'], [0.6, 'rgba(255,214,150,.14)'], [1, 'rgba(120,40,140,.12)']]);
      // Modo de mistura mexe também no vazio: recorta de volta.
      b.globalCompositeOperation = 'destination-in';
      b.drawImage(body, 0, 0);
      b.globalCompositeOperation = 'source-atop';
    },
  );
  // Contorno claro: separa o herói do fundo quando a foto fica do tamanho de uma unha.
  const [ring, r] = canvas(S, S);
  for (let i = 0; i < 40; i++) r.drawImage(me, Math.cos((i / 40) * Math.PI * 2) * 13, Math.sin((i / 40) * Math.PI * 2) * 13);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = CREAM;
  r.fillRect(0, 0, S, S);
  c.save();
  c.shadowColor = 'rgba(40,8,70,.75)';
  c.shadowBlur = 46;
  c.shadowOffsetY = 16;
  c.drawImage(ring, 0, 0);
  c.restore();
  c.drawImage(me, 0, 0);

  // Faíscas na frente de tudo dão profundidade.
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 390 + rnd() * 130;
    const x = X + Math.cos(a) * d;
    const y = Y + 80 + Math.sin(a) * d;
    const q = 4 + rnd() * 7;
    c.save();
    c.shadowColor = '#FF8A1F';
    c.shadowBlur = 18;
    c.fillStyle = i % 2 ? '#FFF1A8' : '#FFC21A';
    c.beginPath();
    c.arc(x, y, q, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // Borda escura puxa o olho para o meio.
  glow(c, X, 540, 560, [[0, 'rgba(20,6,50,0)'], [0.8, 'rgba(20,6,50,0)'], [1, 'rgba(20,6,50,.18)']]);
  c.save();
  c.shadowColor = 'rgba(20,4,44,.8)';
  c.shadowBlur = 34;
  c.shadowOffsetY = 12;
  const [tag, t] = canvas(S, S);
  brand(t, X, 607, 196);
  c.drawImage(tag, 0, 0);
  c.restore();
  return out;
}

/** Uma captura da loja: a frase no alto, no fundo de um dos impérios, e embaixo a tela de verdade do jogo, inteira. */
export async function poster(shot: string, phrase: string, tint: number): Promise<HTMLCanvasElement> {
  const [el, c] = canvas(1080, 1920);
  const look = EMPIRE_LOOKS[tint];
  c.fillStyle = look.color;
  c.fillRect(0, 0, 1080, 1920);
  c.globalAlpha = 0.28;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) drawSymbol(c, look, x * 160 + (y % 2) * 80 - 20, y * 126 + 40, 66, look.light);
  c.globalAlpha = 1;
  const img = new Image();
  img.src = shot;
  await img.decode();
  const [x, y, w] = [56, 316, 968];
  const h = Math.round((w * img.height) / img.width);
  c.fillStyle = INK;
  c.beginPath();
  c.roundRect(x - 14, y - 14, w + 28, h + 28, 58);
  c.fill();
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, 44);
  c.clip();
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, x, y, w, h);
  c.restore();
  // A frase quebra em até duas linhas parecidas e encolhe até caber.
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const words = phrase.split(' ');
  let size = 124;
  let lines: string[] = [];
  for (; size > 60; size -= 4) {
    c.font = `400 ${size}px Lalezar`;
    if (c.measureText(phrase).width < 960) {
      lines = [phrase];
      break;
    }
    if (size > 104) continue;
    const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    const wide = (pair: string[]) => Math.max(...pair.map((t) => c.measureText(t).width));
    lines = cuts.sort((a, b) => wide(a) - wide(b))[0];
    if (wide(lines) < 960) break;
  }
  c.lineWidth = size * 0.2;
  c.strokeStyle = INK;
  c.fillStyle = '#FFFFFF';
  const gap = size * 1.02;
  const top = 158 - ((lines.length - 1) * gap) / 2 + size * 0.06;
  lines.forEach((t, i) => c.strokeText(t, 540, top + i * gap));
  lines.forEach((t, i) => c.fillText(t, 540, top + i * gap));
  return el;
}

Object.assign(window, { arte: { banner, poster, icon, legacy, profile, phone, compare, BACK } });
await document.fonts.load('72px Lalezar', '0123456789Terraboom');
document.title = 'pronto';
