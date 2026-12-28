import type { EmpireLook } from '../../config/empires';
import { curve, gleam, oval, poly, relief, rod, tone, type C, type Pt, type Reach } from './brush';
import { INK } from './icons';
import { squint } from './pain';
import { dots, strands, within } from './textures';

/** Os dois chefes que não têm corpo de bicho comum: o Kraken, que sobe do mar, e o Verme das Dunas, que anda por baixo do chão. */
export const KRAKEN_BOX: [number, number, number, number] = [-2.75, -3.25, 2.75, 0.42];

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

/** O Kraken: cabeça de cúpula com barbatanas e anéis acesos, o mastro do navio que ele levou e oito tentáculos. `raise`: os da frente no alto. */
export function kraken(c: C, look: EmpireLook | null, ouch = false, raise = false): void {
  const s: Skin = look
    ? { skin: '#F27F6B', dark: '#B8433F', under: '#FFE3C9', cup: '#FFF6E6' }
    : { skin: '#C92F56', dark: '#6C1640', under: '#FFB48F', cup: '#FFE9D4' };
  const glow = look ? '#4FA8FF' : '#FFC21A';
  const ring = look ? look.light : '#49E8E0';
  // Atrás: dois erguidos, um com o mastro do navio e outro com a âncora, e dois no chão
  c.save();
  c.translate(-1.98, -2.36);
  c.rotate(raise ? -0.5 : -0.28);
  rod(c, [[0.16, 0.62], [-0.08, -0.62]], '#A8632F', 0.11, 0.06);
  rod(c, [[-0.36, -0.28], [0.34, -0.42]], '#8A4C22', 0.07, 0.05);
  curve(c, 'M-.32 -.26L.32 -.39C.36 -.14 .4 .06 .44 .26L.3 .16 .2 .32 .06 .18 -.06 .36 -.16 .16C-.2 .02 -.28 -.12 -.32 -.26Z', look ? look.color : '#F3E3C0', 0.06, 0.05);
  strands(c, [[-0.2, -0.24, -0.1, 0, -0.04, 0.16], [0.14, -0.3, 0.2, -0.06, 0.24, 0.12]], look ? look.light : '#CDB184', 0.035);
  c.restore();
  tentacle(c, [[-0.8, -0.7], [-1.9, -0.7], [-2.5, -1.6], [-1.84, -2.34]], 0.29, s, -1, true);
  c.save();
  c.translate(2.0, -2.14);
  c.rotate(raise ? 0.5 : 0.22);
  c.lineWidth = 0.15;
  c.strokeStyle = INK;
  c.beginPath();
  c.arc(0, -0.5, 0.1, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 0.055;
  c.strokeStyle = '#B9C4D8';
  c.stroke();
  rod(c, [[0, -0.38], [0, 0.42]], '#8E9BB8', 0.1, 0.06);
  rod(c, [[-0.2, -0.26], [0.2, -0.26]], '#8E9BB8', 0.075, 0.055);
  curve(c, 'M-.42 .1C-.36 .5 .36 .5 .42 .1L.54 .26 .5 -.02 .28 .06 .34 .12C.24 .32 -.24 .32 -.34 .12L-.28 .06 -.5 -.02 -.54 .26Z', '#8E9BB8', 0.06, 0.04);
  c.restore();
  tentacle(c, [[0.8, -0.7], [1.8, -0.8], [2.5, -1.5], [1.94, -2.16]], 0.28, s, 1, true);
  tentacle(c, [[-0.6, -0.4], [-1.4, -0.7], [-1.9, -0.2], [-2.32, -0.66]], 0.2, s, 1, true);
  tentacle(c, [[0.6, -0.4], [1.4, -0.66], [1.9, -0.24], [2.3, -0.6]], 0.2, s, -1, true);

  // Barbatanas dos lados da cabeça, com nervuras acesas
  for (const k of [-1, 1]) {
    c.save();
    c.translate(k < 0 ? -0.9 : 0.92, -1.98);
    c.scale(k, 1);
    curve(c, 'M-.1 .34C.16 .3 .3 .2 .44 .22 .4 .04 .5 -.12 .62 -.18 .44 -.26 .4 -.42 .44 -.6 .2 -.56 -.08 -.52 -.2 -.36Z', s.dark, 0.08, 0.05);
    strands(c, [[0, -0.2, 0.2, -0.36, 0.36, -0.5], [0, -0.06, 0.26, -0.16, 0.48, -0.18], [0, 0.1, 0.2, 0.1, 0.36, 0.14]], ring, 0.045);
    c.restore();
  }

  // Cúpula: mais alta atrás, como uma lula deitando a cabeça
  const dome = 'M-.98 -.98C-1.28 -1.5 -1.18 -2.3 -.7 -2.68 -.2 -3.02 .62 -2.86 .94 -2.2 1.14 -1.7 1.06 -1.26 .9 -.94 .7 -.5 -.76 -.5 -.98 -.98Z';
  curve(c, dome, s.skin, 0.1, 0.16);
  within(c, dome, () => {
    // Alto escuro, que desce em pregas até a testa
    curve(c, 'M-1.4 -3L1.2 -3 1.1 -2.1C.9 -2.24 .78 -2.02 .62 -2.16 .48 -2.4 .3 -2.06 .06 -2.22 -.12 -2.36 -.28 -2.04 -.5 -2.16 -.7 -2.28 -.84 -1.94 -1.2 -1.9Z', s.dark, 0);
    strands(c, [[-0.62, -2.28, -0.5, -2.56, -0.2, -2.72], [0.0, -2.34, 0.08, -2.58, 0.06, -2.78], [0.5, -2.3, 0.56, -2.46, 0.46, -2.66]], tone(s.dark, 0.16), 0.05);
    dots(c, [[-1.0, -1.5, 0.08], [-0.98, -1.26, 0.055], [0.92, -1.72, 0.07], [0.96, -1.5, 0.05], [-0.8, -0.96, 0.06], [0.74, -0.94, 0.06]], s.dark);
    curve(c, 'M-.9 -.94C-.5 -.76 .5 -.76 .84 -.94L.8 -.4 -.8 -.4Z', tone(s.skin, -0.24), 0);
  });
  // Anéis que acendem no escuro do mar
  for (const [x, y, r] of [[-0.62, -2.4, 0.13], [-0.22, -2.56, 0.1], [0.28, -2.54, 0.14], [0.68, -2.3, 0.1], [-0.92, -2.04, 0.085]] as const) {
    oval(c, x, y, r * 1.28, r * 1.12, tone(s.dark, -0.4), 0);
    oval(c, x, y, r, r * 0.86, ring, 0);
    oval(c, x, y, r * 0.52, r * 0.44, s.dark, 0);
    gleam(c, x - r * 0.5, y - r * 0.46, r * 0.26, r * 0.18, -0.5, 0.95);
  }
  strands(c, [[-1.02, -1.84, -1.04, -2.24, -0.72, -2.54]], tone(s.skin, 0.55), 0.055);
  curve(c, dome, null, 0.1);
  // Cicatriz de arpão e cracas
  if (!look) {
    strands(c, [[0.62, -1.94, 0.76, -1.82, 0.86, -1.66]], tone(s.skin, 0.5), 0.05);
    for (const [x, y] of [[0.68, -1.9], [0.78, -1.78]] as const) strands(c, [[x - 0.05, y + 0.05, x, y, x + 0.06, y - 0.05]], tone(s.skin, 0.5), 0.035);
  }
  for (const [x, y, r] of [[-0.94, -1.1, 0.1], [-0.78, -0.84, 0.075], [0.86, -1.12, 0.085]] as const) {
    oval(c, x, y, r, r * 0.86, '#E8DCC8', 0.04);
    oval(c, x, y - r * 0.1, r * 0.42, r * 0.36, '#6E5A66', 0);
  }

  // Olhos: globo, íris acesa e fenda deitada, de polvo
  for (const [x, y, r] of [[-0.38, -1.5, 0.33], [0.48, -1.48, 0.3]] as const) {
    if (ouch) {
      squint(c, x, y, r * 0.8, x < 0 ? 1 : -1);
      continue;
    }
    oval(c, x, y, r * 1.14, r * 1.18, tone(s.dark, -0.2), 0.05);
    oval(c, x, y, r * 0.92, r * 0.96, '#FFF9EA', 0.035);
    oval(c, x + 0.05, y + 0.03, r * 0.7, r * 0.74, look ? tone(glow, -0.2) : '#FF8A1F', 0);
    oval(c, x + 0.05, y + 0.05, r * 0.6, r * 0.62, glow, 0);
    oval(c, x + 0.05, y + 0.16, r * 0.46, r * 0.36, tone(glow, 0.5), 0);
    curve(c, `M${x + 0.05 - r * 0.54} ${y + 0.02}C${x + 0.05 - r * 0.2} ${y - r * 0.3} ${x + 0.05 + r * 0.2} ${y - r * 0.3} ${x + 0.05 + r * 0.54} ${y + 0.02} ${x + 0.05 + r * 0.2} ${y + r * 0.36} ${x + 0.05 - r * 0.2} ${y + r * 0.36} ${x + 0.05 - r * 0.54} ${y + 0.02}Z`, INK, 0);
    gleam(c, x - r * 0.3, y - r * 0.36, r * 0.26, r * 0.22, -0.4, 0.95);
    gleam(c, x + r * 0.5, y + r * 0.44, r * 0.1, r * 0.09, 0, 0.9);
  }
  if (look) {
    strands(c, [[-0.14, -0.98, 0.08, -0.84, 0.3, -0.99]], INK, 0.07);
    curve(c, 'M-1.12 -2.1C-.6 -2.3 .5 -2.3 1 -2.04L1.06 -1.84C.5 -2.08 -.6 -2.08 -1.16 -1.88Z', look.color, 0.06, 0.04);
    dots(c, [[-0.6, -2.06, 0.05], [0, -2.1, 0.055], [0.6, -2.05, 0.05]], look.light);
  } else {
    // Pálpebra pesada e o bico escancarado
    if (!ouch) {
      curve(c, 'M-.86 -1.86C-.64 -2.1 -.1 -1.98 .06 -1.48 -.2 -1.66 -.52 -1.72 -.8 -1.6Z', tone(s.dark, 0.1), 0.065, 0.04);
      curve(c, 'M.92 -1.84C.72 -2.06 .28 -1.94 .12 -1.48 .36 -1.62 .64 -1.68 .88 -1.58Z', tone(s.dark, 0.1), 0.065, 0.04);
    }
    curve(c, 'M-.5 -1.1C-.24 -1.24 .4 -1.24 .66 -1.1 .64 -.8 .38 -.58 .08 -.56 -.22 -.58 -.48 -.8 -.5 -1.1Z', '#2E0A20', 0.07, 0);
    curve(c, 'M-.26 -.72C-.1 -.86 .26 -.86 .42 -.72 .3 -.62 .18 -.6 .08 -.6 -.02 -.6 -.16 -.62 -.26 -.72Z', '#E2466A', 0);
    for (const [x, k] of [[-0.38, 1], [-0.24, 0.7], [0.4, 0.7], [0.54, 1]] as const) poly(c, [[x - 0.07, -1.15], [x + 0.07, -1.16], [x + 0.005, -1.15 + 0.2 * k]], '#FFFFFF', 0.03, 0);
    for (const x of [-0.3, 0.46]) poly(c, [[x - 0.05, -0.74], [x + 0.06, -0.72], [x, -0.88]], '#FFFFFF', 0.028, 0);
    curve(c, 'M-.16 -1.18C0 -1.26 .16 -1.26 .32 -1.18L.09 -.92Z', '#FFD98A', 0.05, 0.03);
    curve(c, 'M-.08 -.72L.08 -.86 .24 -.72 .08 -.62Z', '#E0A24A', 0.035, 0);
  }

  // Na frente: quatro tentáculos esparramados, as pontas enroladas para cima. Dois sobem para bater.
  if (raise) {
    tentacle(c, [[-0.72, -0.72], [-1.75, -0.1], [-1.15, -1.35], [-1.78, -2.0]], 0.29, s, 1);
    tentacle(c, [[0.74, -0.72], [1.75, -0.1], [1.2, -1.35], [1.84, -1.98]], 0.28, s, -1);
  } else {
    tentacle(c, [[-0.72, -0.72], [-1.5, 0.1], [-2.1, 0.36], [-2.12, -0.34]], 0.29, s, 1);
    tentacle(c, [[0.74, -0.72], [1.5, 0.1], [2.14, 0.34], [2.1, -0.36]], 0.28, s, -1);
  }
  tentacle(c, [[-0.3, -0.62], [-0.5, 0.36], [-1.3, 0.42], [-1.18, -0.06]], 0.26, s, 1);
  tentacle(c, [[0.34, -0.62], [0.5, 0.34], [1.3, 0.42], [1.2, -0.08]], 0.25, s, -1);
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
  const hot = look ? '#8CF0E0' : '#FFB02E';
  // Do rabo ao pescoço: cada anel cobre o de baixo. Um segundo arco atrás mostra que ele é comprido.
  for (const [x, y, r] of [[-1.26, -0.1, 0.27], [-1.32, -0.4, 0.3], [-1.18, -0.7, 0.32], [-0.9, -0.84, 0.34]] as const) {
    curve(c, `M${x - 0.05} ${y - r * 0.7}L${x - 0.02} ${y - r - 0.24} ${x + 0.12} ${y - r * 0.72}Z`, dark, 0.045, 0.02);
    oval(c, x, y, r, r, tone(plate, -0.24), 0.07);
  }
  // A ponta do rabo sai da areia mais à frente, com o ferrão
  for (const [x, y, r] of [[1.16, -0.1, 0.24], [1.36, -0.3, 0.21], [1.5, -0.52, 0.17]] as const) {
    oval(c, x, y, r, r * 0.92, tone(plate, -0.14), 0.07);
    strands(c, [[x - r * 0.6, y + r * 0.3, x, y + r * 0.62, x + r * 0.6, y + r * 0.3]], hot, 0.035);
  }
  curve(c, 'M1.38 -.62C1.4 -.8 1.52 -.98 1.82 -1.04 1.74 -.92 1.74 -.74 1.64 -.56Z', '#FFF0CE', 0.065, 0.05);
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
      // Brasa que vaza entre uma placa e outra
      strands(c, [[x - r * 0.96, y + 0.1, x - r * 0.4, y + r * 0.42, x + r * 0.34, y + r * 0.4]], INK, 0.1);
      strands(c, [[x - r * 0.96, y + 0.1, x - r * 0.4, y + r * 0.42, x + r * 0.34, y + r * 0.4]], hot, 0.05);
      // Lasca e arranhão na placa
      curve(c, `M${x - r * 0.1} ${y - r * 0.6}L${x + r * 0.02} ${y - r * 0.34} ${x + r * 0.16} ${y - r * 0.6}Z`, dark, 0);
      dots(c, [[x - r * 0.5, y + 0.02, 0.05], [x - r * 0.16, y - 0.06, 0.04], [x - r * 0.72, y + 0.1, 0.035]], dark);
    });
    curve(c, ring, null, 0.08);
  }
  if (look) {
    curve(c, 'M-.82 -1.24C-.5 -1.02 .02 -1.06 .3 -1.34L.26 -1.12C-.02 -.84 -.5 -.8 -.84 -1.02Z', look.color, 0.06, 0.04);
    oval(c, 0.02, -0.98, 0.13, 0.14, '#FFC21A', 0.05);
  }
  // Cabeça: quatro pétalas de couraça em volta da garganta, com espinhos na de cima
  curve(c, 'M-.3 -1.9C-.72 -2.16 -.86 -2.5 -.8 -2.74 -.5 -2.7 -.1 -2.66 .3 -2.36Z', tone(plate, -0.2), 0.08, 0.06);
  strands(c, [[-0.68, -2.6, -0.4, -2.46, -0.08, -2.24]], hot, 0.045);
  for (const [x, y, k] of [[0.12, -2.56, 0.8], [0.42, -2.68, 1]] as const) curve(c, `M${x - 0.13} ${y + 0.08}C${x - 0.16} ${y - 0.1 * k} ${x - 0.12} ${y - 0.2 * k} ${x - 0.24} ${y - 0.3 * k} ${x + 0.02} ${y - 0.26 * k} ${x + 0.12} ${y - 0.12 * k} ${x + 0.14} ${y + 0.02}Z`, '#FFF0CE', 0.055, 0.03);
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
  // Baba e goela acesa
  oval(c, 0.67, -1.89, 0.13, 0.16, hot, 0, 0.25);
  oval(c, 0.68, -1.88, 0.07, 0.09, '#FFF6C8', 0, 0.25);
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
  const s: Skin = { skin: '#C92F56', dark: '#6C1640', under: '#FFB48F', cup: '#FFE9D4' };
  tentacle(c, [[0, 0.1], [-0.75, -1.1], [-0.35, -2.7], [0.9, -2.75]], 0.36, s, 1);
  curve(c, 'M-.62 .12C-.6 -.12 -.34 -.16 -.2 -.1 -.06 -.22 .2 -.2 .3 -.08 .46 -.12 .62 0 .6 .14 .3 .26 -.36 .26 -.62 .12Z', '#C9A06A', 0.06, 0.05);
  dots(c, [[-0.3, 0.04, 0.05], [0.1, 0.06, 0.04], [0.36, 0.03, 0.045]], '#8A6238');
}

/** O que sobra no chão do golpe especial, por um instante: lâmina de pedra, espinho de gelo ou labareda. */
export function stake(c: C, kind: 'pedra' | 'gelo' | 'fogo'): void {
  if (kind === 'fogo') {
    curve(c, 'M-.62 .02C-.82 -.42 -.5 -.7 -.52 -1.12 -.34 -1 -.26 -.86 -.24 -.7 -.12 -1.1 -.16 -1.5 .02 -1.92 .1 -1.5 .34 -1.3 .32 -.86 .44 -.94 .48 -1.06 .48 -1.2 .72 -.84 .84 -.4 .6 .02 .3 .16 -.32 .16 -.62 .02Z', '#FF5A1F', 0.085, 0.03);
    curve(c, 'M-.4 .02C-.5 -.3 -.3 -.5 -.28 -.72 -.12 -.6 -.1 -.5 -.06 -.42 0 -.8 -.02 -1 .06 -1.3 .2 -.96 .26 -.7 .24 -.46 .34 -.5 .38 -.6 .4 -.68 .5 -.4 .52 -.16 .38 .02 .2 .1 -.2 .1 -.4 .02Z', '#FFC21A', 0);
    curve(c, 'M-.18 .02C-.24 -.22 -.06 -.4 .04 -.62 .14 -.4 .26 -.2 .18 .02 .1 .07 -.1 .07 -.18 .02Z', '#FFF6C8', 0);
    return;
  }
  const ice = kind === 'gelo';
  const [side, light, shine] = ice ? ['#5FB2E8', '#A9E4FB', '#F4FDFF'] : ['#77707F', '#B4AEB8', '#DDD8DC'];
  for (const [x, w, h, lean] of [[-0.42, 0.2, 0.86, -0.26], [0.42, 0.2, 0.98, 0.26], [0, 0.29, 1.6, 0.04], [-0.24, 0.15, 0.5, -0.2], [0.26, 0.15, 0.56, 0.16]] as const) {
    poly(c, [[x - w, 0.06], [x + lean - w * 0.36, -h * 0.72], [x + lean, -h], [x + lean + w * 0.42, -h * 0.66], [x + w, 0.06]], side, 0.075, 0);
    poly(c, [[x - w * 0.8, 0.02], [x + lean - w * 0.26, -h * 0.7], [x + lean, -h * 0.93], [x + lean * 0.5 + w * 0.1, 0.02]], light, 0, 0);
    poly(c, [[x - w * 0.62, -0.04], [x + lean - w * 0.18, -h * 0.68], [x + lean - w * 0.02, -h * 0.84], [x - w * 0.24, -0.04]], shine, 0, 0);
  }
  curve(c, 'M-.78 .1C-.74 -.1 -.52 -.12 -.4 -.04 -.2 -.18 .14 -.16 .26 -.04 .46 -.14 .72 -.08 .78 .1 .4 .22 -.42 .22 -.78 .1Z', ice ? '#F6FDFF' : '#8A6A4A', 0.06, 0.04);
}
