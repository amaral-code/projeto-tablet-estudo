import { EMPIRE_LOOKS } from '../../config/empires';
import { GAME_NAME } from '../../config/game';
import type { Match } from '../../sim/types';
import { Miniature } from '../miniature';
import { feelingPose } from './feeling';
import { INK, paintIcon, SYMBOLS, type IconId } from './icons';
import type { C } from './brush';

/** Retrato de celular em 4 por 5: aparece inteiro em conversa e em rede social. */
const W = 1080;
const H = 1350;
const PAPER = '#FFF8E7';
const GOLD = '#FFC21A';

export interface PosterText {
  /** Frase grande, com a porcentagem dentro. */
  main: string;
  /** Linha menor: tempo de partida e o que houve de bom. */
  notes: readonly (readonly [IconId, string])[];
  /** Convite no rodapé. */
  dare: string;
}

/** A imagem do resultado: marca do jogo, o mapa como ficou, o herói da pessoa e a frase. Sem nome de ninguém. */
export function resultPoster(m: Match, me: number, won: boolean, text: PosterText): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  backdrop(c, won);
  logo(c, W / 2, 176);
  map(c, m, me);
  // O herói na frente do mapa, com um chão para pisar.
  c.save();
  c.translate(795, 1035);
  c.fillStyle = 'rgba(42,22,54,.35)';
  c.beginPath();
  c.ellipse(0, 6, 190, 34, 0, 0, Math.PI * 2);
  c.fill();
  c.scale(won ? 262 : 250, won ? 262 : 250);
  feelingPose(c, m.empires[me].hero, m.empires[me].outfit, won);
  c.restore();
  plate(c, text);
  return canvas;
}

/** Raios saindo do meio, como na tela de início. */
function backdrop(c: C, won: boolean): void {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, won ? '#FFD65A' : '#5CC6EE');
  sky.addColorStop(1, won ? '#FF9A3D' : '#1C8AB2');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.16)';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    c.beginPath();
    c.moveTo(W / 2, 640);
    c.lineTo(W / 2 + Math.cos(a) * 1500, 640 + Math.sin(a) * 1500);
    c.lineTo(W / 2 + Math.cos(a + 0.22) * 1500, 640 + Math.sin(a + 0.22) * 1500);
    c.fill();
  }
}

function big(c: C, text: string, x: number, y: number, size: number, fill: string, line: number): void {
  c.font = `400 ${size}px Lalezar, 'Arial Black', sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  if (line) {
    c.lineJoin = 'round';
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.strokeText(text, x, y);
  }
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

function logo(c: C, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.035);
  c.font = "400 150px Lalezar, 'Arial Black', sans-serif";
  const word = c.measureText(GAME_NAME.word).width;
  const number = c.measureText(GAME_NAME.number).width;
  const left = -(word + 34 + number) / 2;
  for (const [text, at, fill] of [[GAME_NAME.word, left + word / 2, PAPER], [GAME_NAME.number, left + word + 34 + number / 2, '#5B8CFF']] as const) {
    c.save();
    c.translate(0, 9);
    big(c, text, at, 0, 150, INK, 34);
    c.restore();
    big(c, text, at, 0, 150, fill, 30);
  }
  c.translate(left + word + 34 + number + 14, -92);
  c.rotate(0.2);
  c.scale(2.7, 2.7);
  c.translate(-12, -12);
  const star = new Path2D(SYMBOLS.estrela);
  c.lineWidth = 5;
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.stroke(star);
  c.fillStyle = GOLD;
  c.fill(star);
  c.restore();
}

/** O mapa no último instante, com a marca de cada casa que ficou de pé. */
function map(c: C, m: Match, me: number): void {
  const small = document.createElement('canvas');
  const mini = new Miniature(small, m.map, 8, EMPIRE_LOOKS);
  mini.paint(m.owner);
  for (const e of m.empires) {
    const s = m.sites[e.throneSite];
    if (m.owner[s.cy * m.map.w + s.cx] === e.id) mini.mark(e.id, s.x, s.y, e.id === me ? 6.4 : 4.6);
  }
  const high = 800;
  const wide = Math.min(620, (high * small.width) / small.height);
  const tall = (wide * small.height) / small.width;
  const x = 70;
  const y = 250 + (high - tall) / 2;
  c.save();
  c.translate(x + wide / 2, y + tall / 2);
  c.rotate(-0.025);
  c.translate(-wide / 2, -tall / 2);
  c.fillStyle = INK;
  round(c, -14, -8, wide + 28, tall + 36, 46);
  c.fill();
  round(c, 0, 0, wide, tall, 34);
  c.clip();
  c.drawImage(small, 0, 0, wide, tall);
  c.restore();
  small.width = 0;
}

function plate(c: C, { main, notes, dare }: PosterText): void {
  c.fillStyle = INK;
  round(c, 50, 1058, W - 100, 240, 54);
  c.fill();
  c.fillStyle = PAPER;
  round(c, 62, 1066, W - 124, 218, 44);
  c.fill();
  let size = 92;
  c.font = `400 ${size}px Lalezar, 'Arial Black', sans-serif`;
  size = Math.min(size, (size * (W - 200)) / c.measureText(main).width);
  big(c, main, W / 2, 1160, size, INK, 0);
  // Ícone e texto lado a lado, tudo no meio; o convite fecha a linha.
  const font = 50;
  c.font = `400 ${font}px Lalezar, 'Arial Black', sans-serif`;
  const parts = [...notes.map(([icon, text]) => ({ icon, text, w: c.measureText(text).width + 66 })), { icon: null, text: dare, w: c.measureText(dare).width + 48 }];
  let x = (W - parts.reduce((a, p) => a + p.w, 0) - 42 * (parts.length - 1)) / 2;
  for (const { icon, text, w } of parts) {
    if (icon) {
      c.save();
      c.translate(x, 1193);
      c.scale(2.3, 2.3);
      paintIcon(c, icon);
      c.restore();
      big(c, text, x + 66 + (w - 66) / 2, 1238, font, INK, 0);
    } else {
      c.fillStyle = GOLD;
      round(c, x, 1184, w, 74, 26);
      c.fill();
      big(c, text, x + w / 2, 1238, font, INK, 0);
    }
    x += w + 42;
  }
}

function round(c: C, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
