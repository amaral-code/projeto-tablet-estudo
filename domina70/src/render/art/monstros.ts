import type { EmpireLook } from '../../config/empires';
import { curve, gleam, oval, poly, relief, tone, type C, type Pt, type Reach } from './brush';
import { INK } from './icons';
import { squint } from './pain';
import { dots, strands, within } from './textures';

/** Os dois chefes que não têm corpo de bicho comum: o Kraken, que sobe do mar, e o Verme das Dunas, que anda por baixo do chão. */
export const KRAKEN_BOX: [number, number, number, number] = [-2.5, -3.05, 2.5, 0.42];

/** Ponto e lado de uma curva de quatro pontos. */
function along(p: readonly [Pt, Pt, Pt, Pt], t: number): { x: number; y: number; nx: number; ny: number } {
  const u = 1 - t;
  const at = (i: 0 | 1) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i];
  const go = (i: 0 | 1) => 3 * u * u * (p[1][i] - p[0][i]) + 6 * u * t * (p[2][i] - p[1][i]) + 3 * t * t * (p[3][i] - p[2][i]);
  const dx = go(0);
  const dy = go(1);
  const l = Math.hypot(dx, dy) || 1;
  return { x: at(0), y: at(1), nx: -dy / l, ny: dx / l };
}

interface Skin {
  skin: string;
  dark: string;
  under: string;
  cup: string;
}
/** Um tentáculo: grosso na raiz, fino na ponta, barriga clara de um lado com as ventosas em fila. `side`: de que lado fica a barriga. */
export function tentacle(c: C, p: readonly [Pt, Pt, Pt, Pt], w: number, s: Skin, side: 1 | -1, back = false): void {
  const N = 22;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const pale: Pt[] = [];
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  const wide = (t: number) => w * (1 - t) ** 0.8 + w * 0.07;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = along(p, t);
    const r = wide(t);
    left.push([a.x + a.nx * r * side, a.y + a.ny * r * side]);
    right.unshift([a.x - a.nx * r * side, a.y - a.ny * r * side]);
    pale.unshift([a.x + a.nx * r * side * 0.22, a.y + a.ny * r * side * 0.22]);
    box[0] = Math.min(box[0], a.x - r);
    box[1] = Math.min(box[1], a.y - r);
    box[2] = Math.max(box[2], a.x + r);
    box[3] = Math.max(box[3], a.y + r);
  }
  const shape = trace([...left, ...right]);
  relief(c, shape, back ? s.dark : s.skin, 0.09, w * 0.5, box as Reach);
  c.save();
  c.clip(shape);
  c.fillStyle = back ? tone(s.under, -0.3) : s.under;
  c.fill(trace([...left, ...pale]));
  // Pintas escuras nas costas do tentáculo
  if (!back) for (const t of [0.12, 0.3, 0.46, 0.62]) {
    const a = along(p, t);
    const r = wide(t);
    dots(c, [[a.x - a.nx * r * side * 0.5, a.y - a.ny * r * side * 0.5, r * 0.26]], s.dark);
  }
  c.restore();
  const step = back ? 0.15 : 0.105;
  for (let t = 0.1; t < 0.94; t += step * (1.1 - t * 0.55)) {
    const a = along(p, t);
    const r = wide(t);
    const x = a.x + a.nx * r * side * 0.6;
    const y = a.y + a.ny * r * side * 0.6;
    oval(c, x, y, r * 0.34, r * 0.34, back ? tone(s.cup, -0.3) : s.cup, Math.min(0.034, r * 0.16));
    oval(c, x, y, r * 0.13, r * 0.13, s.dark, 0);
  }
  c.lineWidth = 0.09;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke(shape);
}
function trace(pts: readonly Pt[]): Path2D {
  const q = new Path2D();
  pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
  q.closePath();
  return q;
}

/** O Kraken: cabeça de cúpula com o navio que ele levou preso em cima, dois olhos enormes e oito tentáculos. */
export function kraken(c: C, look: EmpireLook | null, ouch = false): void {
  const s: Skin = look
    ? { skin: '#F27F6B', dark: '#B8433F', under: '#FFE3C9', cup: '#FFF6E6' }
    : { skin: '#D23A5A', dark: '#7F1A44', under: '#FFB9A0', cup: '#FFE9D4' };
  const glow = look ? '#4FA8FF' : '#FFC21A';
  // Atrás: dois erguidos, prontos para bater, e dois no chão
  tentacle(c, [[-0.8, -0.7], [-1.9, -0.7], [-2.5, -1.7], [-1.72, -2.5]], 0.27, s, -1, true);
  tentacle(c, [[0.8, -0.7], [1.8, -0.8], [2.5, -1.6], [1.86, -2.3]], 0.26, s, 1, true);
  tentacle(c, [[-0.6, -0.4], [-1.4, -0.7], [-1.9, -0.2], [-2.32, -0.66]], 0.2, s, 1, true);
  tentacle(c, [[0.6, -0.4], [1.4, -0.66], [1.9, -0.24], [2.3, -0.6]], 0.2, s, -1, true);

  // Mastro quebrado com a bandeira rasgada, fincado na cabeça
  curve(c, 'M-.62 -2.3L-.98 -2.98 -.84 -3.02 -.44 -2.4Z', '#A8632F', 0.06, 0.04);
  curve(c, 'M-.94 -2.9C-1.2 -2.98 -1.4 -2.74 -1.64 -2.82L-1.5 -2.62 -1.62 -2.42C-1.36 -2.36 -1.14 -2.6 -.84 -2.6Z', look ? look.color : '#F3E3C0', 0.055, 0.035);
  if (!look) strands(c, [[-1.36, -2.62, -1.26, -2.56, -1.16, -2.66]], '#C9A878', 0.034);

  // Cúpula: mais alta atrás, como uma lula deitando a cabeça
  const dome = 'M-.96 -.98C-1.24 -1.5 -1.12 -2.24 -.62 -2.56 -.1 -2.86 .72 -2.64 .96 -2.02 1.12 -1.6 1.04 -1.24 .88 -.94 .7 -.5 -.74 -.5 -.96 -.98Z';
  curve(c, dome, s.skin, 0.1, 0.16);
  within(c, dome, () => {
    // Pregas que descem da testa e a mancha escura do alto
    curve(c, 'M-1.3 -2.9L1.2 -2.9 1 -2.2C.8 -2.34 .66 -2.2 .5 -2.32 .3 -2.46 .16 -2.26 -.04 -2.38 -.24 -2.5 -.36 -2.26 -.56 -2.34 -.78 -2.4 -.86 -2.1 -1.1 -2.06Z', s.dark, 0);
    dots(c, [[-0.78, -1.86, 0.11], [-0.92, -1.56, 0.075], [-0.62, -1.66, 0.055], [0.74, -2.0, 0.08], [0.88, -1.78, 0.055], [-0.3, -2.08, 0.07], [0.22, -2.1, 0.085], [0.44, -2.0, 0.045], [-0.84, -1.24, 0.06]], tone(s.dark, 0.12));
    strands(c, [[-0.94, -2.0, -0.66, -2.34, -0.3, -2.46], [-1.0, -1.72, -1.0, -1.86, -0.94, -1.96]], tone(s.skin, 0.5), 0.055);
    curve(c, 'M-.9 -.94C-.5 -.76 .5 -.76 .84 -.94L.8 -.4 -.8 -.4Z', tone(s.skin, -0.2), 0);
  });
  curve(c, dome, null, 0.1);
  // Cracas
  for (const [x, y, r] of [[0.62, -2.36, 0.11], [0.8, -2.22, 0.08], [-1.0, -1.9, 0.09]] as const) {
    oval(c, x, y, r, r * 0.86, '#E8DCC8', 0.04);
    oval(c, x, y - r * 0.1, r * 0.42, r * 0.36, '#6E5A66', 0);
  }

  // Olhos: globo, íris acesa e fenda deitada, de polvo
  for (const [x, y, r] of [[-0.36, -1.42, 0.3], [0.48, -1.4, 0.27]] as const) {
    if (ouch) {
      squint(c, x, y, r * 0.8, x < 0 ? 1 : -1);
      continue;
    }
    oval(c, x, y, r * 1.12, r * 1.16, s.dark, 0.05);
    oval(c, x, y, r * 0.92, r * 0.96, '#FFF9EA', 0.035);
    oval(c, x + 0.05, y + 0.03, r * 0.66, r * 0.7, glow, 0);
    oval(c, x + 0.05, y + 0.12, r * 0.5, r * 0.4, tone(glow, 0.4), 0);
    curve(c, `M${x + 0.05 - r * 0.54} ${y + 0.02}C${x + 0.05 - r * 0.2} ${y - r * 0.3} ${x + 0.05 + r * 0.2} ${y - r * 0.3} ${x + 0.05 + r * 0.54} ${y + 0.02} ${x + 0.05 + r * 0.2} ${y + r * 0.36} ${x + 0.05 - r * 0.2} ${y + r * 0.36} ${x + 0.05 - r * 0.54} ${y + 0.02}Z`, INK, 0);
    gleam(c, x - r * 0.3, y - r * 0.36, r * 0.24, r * 0.2, -0.4, 0.95);
  }
  if (look) {
    strands(c, [[-0.14, -0.94, 0.08, -0.8, 0.3, -0.95]], INK, 0.07);
    curve(c, 'M-1.08 -2C-.6 -2.2 .5 -2.2 1 -1.94L1.06 -1.72C.5 -1.96 -.6 -1.96 -1.14 -1.76Z', look.color, 0.06, 0.04);
    dots(c, [[-0.6, -1.95, 0.05], [0, -1.99, 0.055], [0.6, -1.94, 0.05]], look.light);
  } else {
    // Pálpebra pesada e o bico aberto
    if (!ouch) {
      curve(c, 'M-.78 -1.78C-.6 -1.98 -.1 -1.88 .06 -1.44 -.2 -1.58 -.5 -1.62 -.74 -1.52Z', s.dark, 0.06, 0.03);
      curve(c, 'M.88 -1.74C.7 -1.94 .28 -1.84 .12 -1.44 .36 -1.56 .62 -1.6 .84 -1.5Z', s.dark, 0.06, 0.03);
    }
    curve(c, 'M-.4 -1.02C-.2 -1.14 .36 -1.14 .56 -1.02 .52 -.8 .3 -.66 .08 -.64 -.14 -.66 -.36 -.8 -.4 -1.02Z', '#3A0F24', 0.06, 0);
    for (const [x, y] of [[-0.28, -1.04], [0.44, -1.04]] as const) poly(c, [[x - 0.06, y - 0.02], [x + 0.06, y - 0.02], [x, y + 0.13]], '#FFFFFF', 0.028, 0);
    curve(c, 'M-.16 -1.08C0 -1.14 .16 -1.14 .32 -1.08L.09 -.88Z', '#FFD98A', 0.04, 0.02);
    curve(c, 'M-.06 -.76L.08 -.86 .22 -.76 .08 -.69Z', '#E0A24A', 0.03, 0);
  }

  // Na frente: quatro tentáculos esparramados, as pontas enroladas para cima
  tentacle(c, [[-0.72, -0.72], [-1.5, 0.1], [-2.1, 0.36], [-2.12, -0.34]], 0.27, s, 1);
  tentacle(c, [[0.74, -0.72], [1.5, 0.1], [2.14, 0.34], [2.1, -0.36]], 0.26, s, -1);
  tentacle(c, [[-0.3, -0.62], [-0.5, 0.36], [-1.3, 0.42], [-1.18, -0.06]], 0.24, s, 1);
  tentacle(c, [[0.34, -0.62], [0.5, 0.34], [1.3, 0.42], [1.2, -0.08]], 0.23, s, -1);
}

const SAND = '#EBC27A';
const SAND_DARK = '#B97F3F';

/** Monte de areia revirada de onde o verme sai. */
function heap(c: C, wide: number): void {
  curve(c, `M${-wide} .06C${-wide * 0.8} -.26 ${-wide * 0.5} -.34 ${-wide * 0.3} -.3 ${-wide * 0.1} -.44 ${wide * 0.2} -.42 ${wide * 0.36} -.28 ${wide * 0.6} -.34 ${wide * 0.86} -.2 ${wide} .06 ${wide * 0.5} .16 ${-wide * 0.5} .16 ${-wide} .06Z`, SAND, 0.075, 0.07);
  strands(c, [[-wide * 0.72, -0.06, -wide * 0.5, -0.16, -wide * 0.28, -0.1], [wide * 0.1, -0.04, wide * 0.34, -0.14, wide * 0.6, -0.04]], SAND_DARK, 0.045);
  dots(c, [[-wide * 0.5, 0.02, 0.045], [-wide * 0.1, -0.14, 0.05], [wide * 0.5, 0.02, 0.05], [wide * 0.74, -0.06, 0.035]], SAND_DARK);
  for (const [x, y, r] of [[-wide * 0.86, 0.0, 0.1], [wide * 0.9, 0.02, 0.085]] as const) oval(c, x, y, r, r * 0.8, '#C98F52', 0.05);
}

/** O Verme das Dunas de pé: corpo em anéis de couraça, espinhos nas costas e uma boca de três pétalas. */
export function sandworm(c: C, look: EmpireLook | null, ouch = false): void {
  const plate = look ? '#5FA8B8' : '#B4683A';
  const dark = look ? '#2F6A86' : '#6B3324';
  const flesh = look ? '#FFE0B0' : '#F2B97A';
  // Do rabo ao pescoço: cada anel cobre o de baixo. Um segundo arco atrás mostra que ele é comprido.
  for (const [x, y, r] of [[-1.26, -0.1, 0.27], [-1.32, -0.4, 0.3], [-1.18, -0.7, 0.32], [-0.9, -0.84, 0.34]] as const) {
    curve(c, `M${x - 0.05} ${y - r * 0.7}L${x - 0.02} ${y - r - 0.24} ${x + 0.12} ${y - r * 0.72}Z`, dark, 0.045, 0.02);
    oval(c, x, y, r, r, tone(plate, -0.24), 0.07);
  }
  const rings: readonly (readonly [number, number, number])[] = [[-0.28, -0.2, 0.62], [-0.36, -0.52, 0.62], [-0.4, -0.86, 0.61], [-0.36, -1.2, 0.6], [-0.22, -1.52, 0.59], [0.02, -1.8, 0.57]];
  for (const [x, y, r] of rings) {
    // Espinho de osso nas costas
    curve(c, `M${x - r * 0.86} ${y - 0.12}C${x - r * 1.2} ${y - 0.2} ${x - r * 1.5} ${y - 0.36} ${x - r * 1.62} ${y - 0.56} ${x - r * 1.2} ${y - 0.5} ${x - r * 0.9} ${y - 0.44} ${x - r * 0.6} ${y - 0.38}Z`, '#FFF0CE', 0.055, 0.035);
    const ring = `M${x - r} ${y}C${x - r} ${y - r * 0.78} ${x + r} ${y - r * 0.78} ${x + r} ${y}C${x + r} ${y + r * 0.6} ${x - r} ${y + r * 0.6} ${x - r} ${y}Z`;
    curve(c, ring, plate, 0.08, 0.09);
    within(c, ring, () => {
      // Barriga mole do lado da frente e a beira gasta da placa
      curve(c, `M${x + r * 0.32} ${y - r}C${x + r * 0.16} ${y - 0.1} ${x + r * 0.2} ${y + 0.2} ${x + r * 0.4} ${y + r}L${x + r * 1.2} ${y + r} ${x + r * 1.2} ${y - r}Z`, flesh, 0);
      strands(c, [[x + r * 0.34, y - 0.02, x + r * 0.7, y + 0.08, x + r, y - 0.02]], tone(flesh, -0.32), 0.04);
      strands(c, [[x - r * 0.86, y - 0.06, x - r * 0.4, y - r * 0.5, x + r * 0.16, y - r * 0.44]], tone(plate, 0.42), 0.05);
      dots(c, [[x - r * 0.5, y + 0.02, 0.05], [x - r * 0.16, y - 0.06, 0.04], [x - r * 0.72, y + 0.1, 0.035]], dark);
    });
    curve(c, ring, null, 0.08);
  }
  if (look) {
    curve(c, 'M-.82 -1.24C-.5 -1.02 .02 -1.06 .3 -1.34L.26 -1.12C-.02 -.84 -.5 -.8 -.84 -1.02Z', look.color, 0.06, 0.04);
    oval(c, 0.02, -0.98, 0.13, 0.14, '#FFC21A', 0.05);
  }
  // Cabeça: três pétalas de couraça em volta da garganta
  curve(c, 'M-.36 -2.02C-.24 -2.5 .3 -2.82 .98 -2.74 .72 -2.6 .64 -2.4 .62 -2.16L.1 -1.72Z', plate, 0.085, 0.09);
  curve(c, 'M-.1 -1.44C.24 -1.1 .8 -.98 1.28 -1.2 1 -1.28 .86 -1.44 .8 -1.66L.2 -1.9Z', plate, 0.085, 0.08);
  oval(c, 0.52, -1.92, 0.5, 0.56, dark, 0.08, 0.25);
  oval(c, 0.58, -1.92, 0.4, 0.45, look ? '#C8506A' : '#8E1F2F', 0.04, 0.25);
  oval(c, 0.66, -1.9, 0.2, 0.24, '#3A0A18', 0, 0.25);
  // Coroa de dentes, todos para dentro
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.2;
    const px = 0.56 + Math.cos(a) * 0.43;
    const py = -1.92 + Math.sin(a) * 0.48;
    const tx = 0.6 + Math.cos(a) * 0.2;
    const ty = -1.92 + Math.sin(a) * 0.23;
    const nx = -Math.sin(a) * 0.075;
    const ny = Math.cos(a) * 0.075;
    poly(c, [[px + nx, py + ny], [tx, ty], [px - nx, py - ny]], '#FFFFFF', 0.035, 0.015);
  }
  // Mandíbulas laterais e brilho da placa
  curve(c, 'M.92 -2.36C1.2 -2.3 1.46 -2.1 1.5 -1.86 1.3 -1.98 1.12 -2.02 .96 -2.04Z', '#FFF0CE', 0.055, 0.04);
  curve(c, 'M.92 -1.52C1.2 -1.5 1.42 -1.6 1.56 -1.76 1.5 -1.44 1.24 -1.26 .96 -1.3Z', '#FFF0CE', 0.055, 0.04);
  strands(c, [[-0.2, -2.12, 0.04, -2.5, 0.5, -2.62]], tone(plate, 0.45), 0.055);
  dots(c, [[0.12, -2.36, 0.05], [0.3, -2.5, 0.04], [0.5, -1.22, 0.045]], dark);
  // Olhinhos acesos em fila
  if (ouch) {
    squint(c, -0.1, -2.02, 0.12, 1);
    squint(c, 0.1, -2.26, 0.1, 1);
  } else for (const [x, y, r] of [[-0.12, -2.0, 0.12], [0.04, -2.24, 0.1], [-0.02, -1.72, 0.08]] as const) {
    oval(c, x, y, r, r, INK, 0);
    oval(c, x, y, r * 0.74, r * 0.74, look ? '#9BE05A' : '#FFD23A', 0);
    oval(c, x + r * 0.18, y, r * 0.24, r * 0.48, INK, 0);
    gleam(c, x - r * 0.3, y - r * 0.32, r * 0.24, r * 0.22, 0, 1);
  }
  heap(c, 1.55);
}

/** O verme por baixo do chão: só o monte que corre e os espinhos de fora. */
export function burrow(c: C): void {
  for (const [x, k] of [[-0.72, 0.7], [-0.3, 0.95], [0.16, 1.1], [0.6, 0.85]] as const)
    curve(c, `M${x - 0.2 * k} -.1C${x - 0.2 * k} ${-0.44 * k} ${x - 0.3 * k} ${-0.66 * k} ${x - 0.42 * k} ${-0.86 * k} ${x - 0.1 * k} ${-0.8 * k} ${x + 0.16 * k} ${-0.52 * k} ${x + 0.24 * k} -.1Z`, '#FFF0CE', 0.06, 0.045);
  heap(c, 1.45);
  curve(c, 'M.9 -.1C1 -.36 1.3 -.4 1.46 -.2 1.36 -.12 1.2 -.02 .9 -.1Z', SAND, 0.055, 0.04);
}

/** Um tentáculo só, erguido e pronto para cair: aparece onde o Kraken marcou. */
export function slammer(c: C): void {
  const s: Skin = { skin: '#D23A5A', dark: '#7F1A44', under: '#FFB9A0', cup: '#FFE9D4' };
  tentacle(c, [[0, 0.1], [-0.75, -1.1], [-0.35, -2.7], [0.9, -2.75]], 0.36, s, 1);
  curve(c, 'M-.62 .12C-.6 -.12 -.34 -.16 -.2 -.1 -.06 -.22 .2 -.2 .3 -.08 .46 -.12 .62 0 .6 .14 .3 .26 -.36 .26 -.62 .12Z', '#C9A06A', 0.06, 0.05);
  dots(c, [[-0.3, 0.04, 0.05], [0.1, 0.06, 0.04], [0.36, 0.03, 0.045]], '#8A6238');
}
