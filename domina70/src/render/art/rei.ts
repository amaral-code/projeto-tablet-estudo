import type { EmpireLook } from '../../config/empires';
import { crown } from './bosses';
import { curve, gleam, oval, poly, rod, tone, type C } from './brush';
import { INK } from './icons';
import { squint } from './pain';
import { dots, scales, strands, tufts, within } from './textures';

/**
 * O Rei Dragão, de corpo próprio: sentado no trono que é ele mesmo, asa aberta por trás, brasa acesa na barriga e coroa.
 * `raise`: asas no alto e boca aberta com o fogo juntando. `flap`: altura da batida das asas no ar, ou nulo no chão.
 */
export const KING_BOX: [number, number, number, number] = [-2.3, -3.5, 2.05, 0.16];
const BONE = '#FFF3D6';

/** Uma asa presa em (`x`, `y`), no tamanho `k`: braço, três dedos e a pele recortada entre eles. */
function sail(c: C, x: number, y: number, k: number, turn: number, tall: number, bone: string, skin: string, hot: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(k, k * tall);
  const web = 'M.1 .1C.02 -.7 -.22 -1.36 -.7 -1.86 -.98 -1.74 -1.5 -1.5 -1.86 -1.1 -1.64 -1.12 -1.46 -1.02 -1.4 -.8 -1.46 -.62 -1.52 -.46 -1.62 -.32 -1.34 -.42 -1.12 -.36 -1 -.16 -.9 -.02 -.86 .1 -.88 .26 -.62 .06 -.26 .02 .1 .1Z';
  curve(c, web, skin, 0.09, 0.05);
  within(c, web, () => {
    // Perto do ombro a pele esquenta, e as veias correm para as pontas.
    curve(c, 'M.2 .3C.1 -.6 -.2 -1 -.62 -1.3 -.5 -.9 -.7 -.5 -.9 -.2 -.6 -.1 -.3 .1 .2 .3Z', hot, 0);
    curve(c, 'M.2 .3C.1 -.3 -.06 -.6 -.34 -.82 -.3 -.5 -.4 -.3 -.5 -.1 -.3 0 -.1 .1 .2 .3Z', tone(hot, 0.35), 0);
    strands(c, [[-0.9, -1.62, -1.0, -1.3, -1.3, -1.12], [-0.9, -0.92, -1.14, -0.86, -1.34, -0.66], [-0.66, -0.42, -0.86, -0.36, -0.96, -0.14]], tone(skin, -0.3), 0.045);
  });
  curve(c, web, null, 0.09);
  rod(c, [[-0.66, -1.78], [-0.98, -1.2], [-1.4, -0.8]], bone, 0.055, 0.045);
  rod(c, [[-0.5, -1.2], [-0.8, -0.6], [-1, -0.18]], bone, 0.05, 0.045);
  rod(c, [[0.04, 0.04], [-0.2, -0.8], [-0.68, -1.82]], bone, 0.13, 0.06);
  strands(c, [[-0.02, -0.34, -0.2, -0.92, -0.52, -1.5]], tone(bone, 0.4), 0.035);
  // Garra na dobra
  curve(c, 'M-.78 -1.78C-.8 -1.98 -.7 -2.12 -.52 -2.16 -.58 -2.02 -.56 -1.9 -.56 -1.76Z', BONE, 0.055, 0.03);
  c.restore();
}

/** Uma perna com o pé de garras. `x`: meio do pé. */
function leg(c: C, d: string, color: string, x: number, y: number, far: boolean): void {
  curve(c, d, color, 0.085, 0.07);
  if (!far) scales(c, d, color, { gap: 0.17, edge: 0.085 });
  curve(c, `M${x - 0.27} ${y}C${x - 0.3} ${y - 0.24} ${x + 0.16} ${y - 0.26} ${x + 0.28} ${y - 0.1}L${x + 0.3} ${y}Z`, color, 0.08, 0.05);
  for (const dx of [-0.1, 0.08, 0.25]) curve(c, `M${x + dx - 0.06} ${y - 0.1}C${x + dx + 0.04} ${y - 0.14} ${x + dx + 0.12} ${y - 0.06} ${x + dx + 0.13} ${y + 0.05}L${x + dx - 0.05} ${y + 0.04}Z`, far ? tone(BONE, -0.25) : BONE, 0.04, 0.02);
}

export function dragonKing(c: C, look: EmpireLook | null, ouch = false, raise = false, flap: number | null = null): void {
  const skin = look ? '#6C46B8' : '#54308E';
  const dark = look ? '#43287E' : '#33195E';
  const web = look ? '#E8543F' : '#C93430';
  const hot = '#FF8A2B';
  const plate = look ? '#FFD98A' : '#FFB04A';
  const tuck = flap === null ? 0 : -0.3;
  const tall = flap ?? (raise ? 1.08 : 1);
  const turn = raise ? 0.34 : 0;

  // Cauda grossa que dá a volta e termina em chama
  const tail = 'M-.5 -.36C-1.02 -.02 -1.86 0 -2.02 -.6 -2.1 -.92 -1.98 -1.14 -1.82 -1.28 -1.78 -1.02 -1.64 -.7 -1.32 -.74 -1 -.78 -.86 -1.02 -.56 -1.08Z';
  for (const [x, y, k] of [[-1.88, -0.94, 0.7], [-1.62, -0.7, 0.9], [-1.24, -0.72, 1], [-0.92, -0.92, 1]] as const) curve(c, `M${x - 0.12 * k} ${y + 0.1}L${x - 0.05} ${y - 0.24 * k} ${x + 0.15 * k} ${y + 0.04}Z`, plate, 0.055, 0.03);
  curve(c, tail, skin, 0.09, 0.09);
  scales(c, tail, skin, { gap: 0.19, edge: 0.09 });
  curve(c, 'M-1.96 -1.12C-2.28 -1.34 -2.2 -1.7 -1.98 -1.9 -2 -1.74 -1.94 -1.66 -1.86 -1.72 -1.9 -1.92 -1.8 -2.08 -1.62 -2.18 -1.68 -1.94 -1.44 -1.74 -1.46 -1.42 -1.5 -1.1 -1.78 -1.0 -1.96 -1.12Z', '#FF6A1F', 0.075, 0.03);
  curve(c, 'M-1.9 -1.16C-2.06 -1.3 -1.98 -1.54 -1.86 -1.62 -1.82 -1.5 -1.68 -1.48 -1.64 -1.34 -1.64 -1.14 -1.8 -1.08 -1.9 -1.16Z', '#FFC21A', 0);
  oval(c, -1.82, -1.22, 0.06, 0.1, '#FFF6C8', 0);

  sail(c, 0.3, -1.3, 0.94, turn + 0.36, tall, dark, tone(web, -0.42), tone(hot, -0.42));

  // Pernas do lado de lá
  leg(c, `M.5 -.78L.92 -.8 1.0 ${-0.06 + tuck} .66 ${-0.04 + tuck}Z`, dark, 0.86, tuck, true);
  leg(c, `M-.42 -.6L.0 -.6 .06 ${-0.06 + tuck} -.26 ${-0.04 + tuck}Z`, dark, -0.08, tuck, true);

  // Espinhos do lombo
  for (const [x, y, k] of [[-0.66, -1.06, 0.8], [-0.42, -1.26, 1], [-0.12, -1.44, 1.1]] as const) curve(c, `M${x - 0.15 * k} ${y + 0.14}C${x - 0.2 * k} ${y - 0.1 * k} ${x - 0.24 * k} ${y - 0.2 * k} ${x - 0.32 * k} ${y - 0.3 * k} ${x - 0.05} ${y - 0.3 * k} ${x + 0.12 * k} ${y - 0.12 * k} ${x + 0.17 * k} ${y + 0.08}Z`, plate, 0.06, 0.04);

  // Corpo e pescoço numa forma só, de peito estufado
  const body = 'M-.98 -.56C-1.04 -1.02 -.66 -1.34 -.2 -1.44 .14 -1.52 .26 -1.72 .3 -2.02 .34 -2.2 .86 -2.26 1.02 -2.02 1.1 -1.78 1.1 -1.5 1.12 -1.24 1.14 -.8 .9 -.42 .46 -.32 0 -.2 -.92 -.18 -.98 -.56Z';
  curve(c, body, skin, 0.09, 0.11);
  scales(c, body, skin, { gap: 0.2, edge: 0 });
  // Barriga em placas, com brasa acesa nas frestas
  const front = 'M.74 -2.0C.7 -1.6 .56 -1.36 .44 -1.1 .3 -.8 .14 -.56 -.04 -.26 .5 -.2 1 -.36 1.16 -.86 1.24 -1.3 1.14 -1.7 1.08 -2.06Z';
  within(c, body, () => {
    curve(c, front, plate, 0);
    strands(c, [[0.7, -1.76, 0.9, -1.66, 1.2, -1.74], [0.62, -1.48, 0.86, -1.34, 1.2, -1.44], [0.48, -1.18, 0.78, -1.0, 1.2, -1.12], [0.34, -0.86, 0.66, -0.66, 1.16, -0.78], [0.18, -0.56, 0.5, -0.38, 1, -0.46]], '#C8461F', 0.085);
    strands(c, [[0.72, -1.75, 0.9, -1.67, 1.2, -1.74], [0.64, -1.47, 0.86, -1.35, 1.2, -1.44], [0.5, -1.17, 0.78, -1.01, 1.2, -1.12], [0.36, -0.85, 0.66, -0.67, 1.16, -0.78], [0.2, -0.55, 0.5, -0.39, 1, -0.46]], raise ? '#FFF3A0' : '#FF8A2B', 0.036);
    strands(c, [[0.72, -2.0, 0.6, -1.4, -0.04, -0.28]], tone(skin, -0.34), 0.07);
  });
  curve(c, body, null, 0.09);
  gleam(c, -0.5, -1.12, 0.17, 0.045, -0.42, 0.5);

  // Coxa e pernas do lado de cá
  const thigh = `M-.94 -.34C-1.04 -.86 -.6 -1.02 -.32 -.86 -.06 -.7 -.12 -.36 -.26 -.22L-.3 ${-0.06 + tuck} -.68 ${-0.05 + tuck}C-.84 -.12 -.9 -.2 -.94 -.34Z`;
  leg(c, thigh, skin, -0.44, 0.02 + tuck, false);
  leg(c, `M.14 -1.0C.26 -1.2 .6 -1.14 .66 -.9 .7 -.62 .66 -.34 .72 ${-0.08 + tuck}L.32 ${-0.06 + tuck}C.3 -.4 .06 -.7 .14 -1Z`, skin, 0.52, 0.03 + tuck, false);

  // Peitoral de ouro no bravo, coleira no manso
  if (look) {
    strands(c, [[0.2, -1.62, 0.6, -1.32, 1.1, -1.6]], INK, 0.3);
    strands(c, [[0.2, -1.62, 0.6, -1.32, 1.1, -1.6]], look.color, 0.17);
    strands(c, [[0.24, -1.65, 0.62, -1.38, 1.08, -1.64]], look.light, 0.035);
    oval(c, 0.72, -1.34, 0.13, 0.14, '#FFC21A', 0.06);
    gleam(c, 0.68, -1.39, 0.045, 0.03, -0.5, 0.9);
  } else {
    curve(c, 'M.22 -1.68C.5 -1.46 .86 -1.44 1.1 -1.62L1.12 -1.4C1 -1.28 .94 -1.3 .84 -1.2L.72 -.98 .56 -1.22C.4 -1.28 .28 -1.38 .16 -1.5Z', '#FFC21A', 0.075, 0.05);
    strands(c, [[0.26, -1.6, 0.6, -1.38, 1.08, -1.54]], '#FFF0B0', 0.035);
    dots(c, [[0.36, -1.46, 0.035], [1.0, -1.46, 0.035]], '#B4701A');
    oval(c, 0.72, -1.29, 0.1, 0.115, '#F2384B', 0.045);
    gleam(c, 0.69, -1.33, 0.032, 0.03, 0, 0.95);
  }

  sail(c, 0.1, -1.24, 1.02, turn, tall, skin, web, hot);

  head(c, look, skin, dark, plate, ouch, raise);
}

function head(c: C, look: EmpireLook | null, skin: string, dark: string, plate: string, ouch: boolean, raise: boolean): void {
  // Chifres de rei: um atrás, um na frente, com anéis
  curve(c, 'M.72 -2.44C.5 -2.66 .3 -2.7 .1 -2.92 -.02 -3.06 -.06 -3.2 -.02 -3.34 .1 -3.06 .4 -2.98 .64 -2.84 .84 -2.74 .92 -2.6 .96 -2.5Z', tone(BONE, -0.22), 0.07, 0.04);
  // Barbatana da nuca
  tufts(c, [[0.36, -2.2, -0.3, -0.06, 0.1], [0.34, -2.02, -0.28, 0.06, 0.09]], plate, 0.055);
  // Boca aberta: o queixo desce inteiro, a garganta escura aparece e o fogo junta nela
  const jaw = raise ? 'M.56 -2C.62 -1.62 .84 -1.36 1.2 -1.26 1.44 -1.2 1.7 -1.28 1.7 -1.42 1.68 -1.54 1.5 -1.52 1.36 -1.56 1.18 -1.62 1.08 -1.78 1.06 -2.04Z' : 'M.66 -1.98C.82 -1.74 1.16 -1.66 1.58 -1.7 1.7 -1.74 1.7 -1.86 1.58 -1.9L1.1 -2.06Z';
  if (raise) {
    curve(c, 'M.8 -2.1C.82 -1.7 1.1 -1.44 1.54 -1.42 1.66 -1.6 1.72 -1.84 1.72 -2.04Z', '#5A0F1E', 0.05, 0);
    oval(c, 1.38, -1.76, 0.25, 0.21, '#FF6A1F', 0);
    oval(c, 1.4, -1.76, 0.165, 0.145, '#FFC21A', 0);
    oval(c, 1.41, -1.76, 0.08, 0.07, '#FFFBE0', 0);
  }
  curve(c, jaw, plate, 0.08, 0.05);
  for (const [x, y] of raise ? ([[1.3, -1.6], [1.55, -1.5]] as const) : ([[1.18, -1.88], [1.4, -1.86]] as const)) poly(c, [[x - 0.05, y + 0.04], [x + 0.06, y + 0.05], [x + 0.03, y - 0.12]], '#FFFFFF', 0.03, 0);
  const skull = 'M.3 -2.1C.26 -2.44 .52 -2.64 .84 -2.6 1.06 -2.58 1.16 -2.42 1.34 -2.38 1.62 -2.4 1.88 -2.3 1.88 -2.1 1.86 -1.96 1.72 -1.94 1.54 -1.96 1.3 -1.98 1.16 -1.9 .98 -1.86 .66 -1.76 .34 -1.84 .3 -2.1Z';
  curve(c, skull, skin, 0.09, 0.09);
  scales(c, 'M.3 -2.1C.26 -2.44 .5 -2.62 .74 -2.6L.64 -1.8C.4 -1.86 .32 -1.96 .3 -2.1Z', skin, { gap: 0.17, edge: 0 });
  // Placas do focinho, narina com fumaça quente e dentes de cima
  strands(c, [[1.24, -2.32, 1.34, -2.24, 1.32, -2.12], [1.46, -2.34, 1.54, -2.26, 1.52, -2.14]], dark, 0.045);
  oval(c, 1.72, -2.22, 0.06, 0.045, INK, 0);
  oval(c, 1.715, -2.215, 0.03, 0.022, '#FF8A2B', 0);
  for (const [x, k] of [[1.08, 0.8], [1.3, 1], [1.5, 0.9], [1.7, 1.3]] as const) poly(c, [[x - 0.06, -1.98], [x + 0.06, -1.985], [x + 0.01, -1.98 + 0.15 * k]], '#FFFFFF', 0.03, 0);
  // Espinhos da bochecha
  if (!look) tufts(c, [[0.6, -1.9, -0.2, 0.16, 0.08], [0.78, -1.84, -0.12, 0.2, 0.075]], plate, 0.05);
  // Olho aceso debaixo de uma testa pesada
  if (ouch) squint(c, 1.0, -2.26, 0.14, 1);
  else {
    oval(c, 1.0, -2.24, 0.15, 0.135, INK, 0);
    oval(c, 1.01, -2.23, 0.115, 0.1, look ? '#9BE05A' : '#FFD23A', 0);
    oval(c, 1.01, -2.2, 0.08, 0.055, look ? '#E2FFB0' : '#FFF3A0', 0);
    oval(c, 1.035, -2.23, 0.034, 0.092, INK, 0);
    gleam(c, 0.965, -2.275, 0.036, 0.03, 0, 1);
  }
  if (look) strands(c, [[0.84, -2.44, 1.0, -2.5, 1.16, -2.4]], dark, 0.07);
  else curve(c, 'M.74 -2.5C.94 -2.5 1.12 -2.38 1.24 -2.22L1.18 -2.16C1.02 -2.3 .86 -2.36 .72 -2.36Z', dark, 0.055, 0.03);
  curve(c, 'M.6 -2.4C.34 -2.56 .06 -2.52 -.16 -2.7 -.3 -2.8 -.36 -2.94 -.34 -3.08 -.18 -2.86 .14 -2.84 .42 -2.78 .66 -2.72 .82 -2.62 .86 -2.5Z', BONE, 0.08, 0.05);
  strands(c, [[0.4, -2.77, 0.34, -2.64, 0.3, -2.54], [0.18, -2.82, 0.12, -2.72, 0.1, -2.61], [-0.03, -2.86, -0.07, -2.78, -0.06, -2.68]], tone(BONE, -0.34), 0.035);
  c.save();
  c.translate(0.36, -0.98);
  c.scale(1.18, 1.18);
  crown(c, look);
  c.restore();
}
