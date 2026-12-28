import { curve, gleam, oval, tone, type C } from './brush';
import { INK } from './icons';
import { fur, strands, tufts, within } from './textures';

/** O que os desafios trazem: o búfalo do estouro da manada e o baú do tesouro guardado. */

const HAIR = '#7A4A2E';
const DARK = '#4A2A1E';
const HORN = '#FFF0CE';

/** Búfalo correndo para a direita. `step` 0: patas recolhidas; 1: patas esticadas. */
export function buffalo(c: C, step: number): void {
  const far = step ? ([[-0.5, -0.4, -0.98, -0.06], [0.34, -0.42, 0.86, -0.12]] as const) : ([[-0.46, -0.4, -0.2, -0.04], [0.3, -0.42, 0.04, -0.02]] as const);
  const near = step ? ([[-0.62, -0.42, -1.12, -0.12], [0.2, -0.42, 0.7, -0.04]] as const) : ([[-0.6, -0.4, -0.38, 0.03], [0.16, -0.42, -0.1, 0.04]] as const);
  const leg = ([x0, y0, x1, y1]: readonly [number, number, number, number], color: string) => {
    const kx = (x0 + x1) / 2 + (step ? 0.02 : 0.16);
    const ky = (y0 + y1) / 2 - 0.02;
    strands(c, [[x0, y0, kx, ky, x1, y1]], INK, 0.27);
    strands(c, [[x0, y0, kx, ky, x1, y1]], color, 0.15);
    // Casco
    curve(c, `M${x1 - 0.1} ${y1 - 0.07}L${x1 + 0.1} ${y1 - 0.09} ${x1 + 0.13} ${y1 + 0.05} ${x1 - 0.1} ${y1 + 0.06}Z`, '#2F1D26', 0.045, 0);
  };
  for (const l of far) leg(l, DARK);
  // Rabo no vento
  strands(c, [[-0.84, -0.86, -1.08, -1.04, -1.28, -0.98]], INK, 0.12);
  strands(c, [[-0.84, -0.86, -1.08, -1.04, -1.28, -0.98]], HAIR, 0.055);
  tufts(c, [[-1.26, -0.98, -0.2, 0, 0.07]], DARK, 0.045);
  const body = 'M-.9 -.62C-.98 -.96 -.74 -1.1 -.4 -1.1 -.14 -1.12 .02 -1.34 .34 -1.34 .66 -1.32 .78 -1 .72 -.68 .66 -.36 .34 -.26 0 -.3 -.3 -.24 -.82 -.22 -.9 -.62Z';
  curve(c, body, '#A96D3F', 0.08, 0.1);
  within(c, body, () => {
    curve(c, 'M-1 -.5C-.6 -.28 -.1 -.44 .1 -.42L.1 -.1 -1 -.1Z', tone('#A96D3F', -0.24), 0);
    strands(c, [[-0.62, -1, -0.66, -0.8, -0.6, -0.62], [-0.4, -1.02, -0.44, -0.84, -0.4, -0.66]], tone('#A96D3F', -0.2), 0.04);
  });
  // Corcova peluda
  const hump = 'M-.16 -1.12C.02 -1.38 .3 -1.44 .54 -1.32 .82 -1.16 .84 -.84 .78 -.6 .72 -.34 .5 -.2 .32 -.16 .3 -.24 .24 -.26 .18 -.26 .16 -.34 .1 -.38 .02 -.4 .04 -.52 -.02 -.6 -.08 -.66 -.02 -.78 -.1 -.86 -.16 -.92 -.1 -1 -.14 -1.06 -.16 -1.12Z';
  curve(c, hump, HAIR, 0.075, 0.09);
  fur(c, hump, HAIR, { gap: 0.17, size: 0.12, strong: 0.8 });
  for (const l of near) leg(l, HAIR);
  // Chifre de trás, cabeça baixa e barba
  curve(c, 'M.62 -1.12C.6 -1.36 .74 -1.46 .86 -1.42 .8 -1.34 .8 -1.24 .84 -1.12Z', tone(HORN, -0.2), 0.055, 0.02);
  const head = 'M.5 -1.02C.56 -1.24 .9 -1.24 1.04 -1.04 1.16 -.88 1.32 -.7 1.3 -.52 1.26 -.36 1.02 -.34 .9 -.42 .84 -.28 .78 -.2 .7 -.12 .68 -.24 .6 -.34 .58 -.46 .46 -.62 .44 -.84 .5 -1.02Z';
  curve(c, head, DARK, 0.075, 0.06);
  within(c, head, () => curve(c, 'M1.02 -.78C1.2 -.8 1.4 -.66 1.36 -.44L1 -.3C.9 -.44 .92 -.7 1.02 -.78Z', '#B98A73', 0));
  tufts(c, [[0.62, -1.12, 0.1, -0.14, 0.08], [0.78, -1.16, 0.06, -0.14, 0.08], [0.92, -1.1, 0.04, -0.12, 0.07]], HAIR, 0.045);
  oval(c, 1.2, -0.58, 0.045, 0.035, INK, 0);
  curve(c, 'M1.24 -.42C1.18 -.47 1.08 -.46 1.02 -.4', null, 0.04, 0);
  // Chifre da frente
  curve(c, 'M.46 -.98C.28 -1.14 .3 -1.42 .5 -1.5 .46 -1.36 .52 -1.2 .68 -1.12Z', HORN, 0.06, 0.03);
  // Olho bravo
  oval(c, 0.92, -0.86, 0.07, 0.065, '#FFFFFF', 0.04);
  oval(c, 0.945, -0.85, 0.032, 0.04, INK, 0);
  curve(c, 'M.8 -.98L1.02 -.9', null, 0.06, 0);
  // Fumaça do nariz
  if (step) for (const [x, y, r] of [[1.46, -0.5, 0.09], [1.6, -0.58, 0.06]] as const) oval(c, x, y, r, r * 0.8, '#FFFFFF', 0.035);
}

/** Baú grande. Fechado: corrente e cadeado. Livre: a corrente caiu e a tampa abre um palmo, com brilho saindo. */
export function hoardChest(c: C, free: boolean): void {
  const wood = '#B8713C';
  const plank = '#8A4E28';
  const gold = '#FFC21A';
  // Moedas em volta
  for (const [x, y, r] of [[-0.98, 0.02, 0.13], [-0.84, 0.13, 0.12], [0.94, 0.08, 0.14], [1.08, -0.02, 0.1], [0.7, 0.18, 0.11]] as const) {
    oval(c, x, y, r, r * 0.72, gold, 0.05);
    oval(c, x, y - 0.01, r * 0.5, r * 0.34, tone(gold, 0.35), 0);
  }
  const front = 'M-.82 -.74L.82 -.74 .78 .1 -.78 .1Z';
  curve(c, front, wood, 0.085, 0.1);
  within(c, front, () => strands(c, [[-0.9, -0.46, 0, -0.45, 0.9, -0.46], [-0.9, -0.18, 0, -0.17, 0.9, -0.18]], plank, 0.05));
  if (free) {
    // Tampa levantada, ouro transbordando
    curve(c, 'M-.8 -.98C-.8 -1.6 -.5 -1.78 0 -1.78 .5 -1.78 .8 -1.6 .8 -.98Z', plank, 0.085, 0.06);
    curve(c, 'M-.66 -.98C-.66 -1.42 -.42 -1.6 0 -1.6 .42 -1.6 .66 -1.42 .66 -.98Z', '#4A2334', 0.05, 0);
    curve(c, 'M-.74 -.74C-.7 -.94 -.52 -1.06 -.34 -1.04 -.24 -1.2 .1 -1.24 .22 -1.1 .4 -1.16 .68 -1 .74 -.74Z', gold, 0.07, 0.05);
    for (const [x, y] of [[-0.42, -0.9], [-0.1, -1.02], [0.24, -0.94], [0.5, -0.86]] as const) oval(c, x, y, 0.13, 0.1, tone(gold, 0.25), 0.045);
    curve(c, 'M.02 -1.16L.18 -1.02 .02 -.82 -.14 -1.02Z', '#4FD6E8', 0.05, 0);
    gleam(c, -0.4, -0.93, 0.05, 0.03);
  } else {
    const lid = 'M-.86 -.7C-.86 -1.24 -.56 -1.44 0 -1.44 .56 -1.44 .86 -1.24 .86 -.7Z';
    curve(c, lid, wood, 0.085, 0.1);
    within(c, lid, () => strands(c, [[-0.9, -1, 0, -1.08, 0.9, -1]], plank, 0.05));
  }
  // Cantoneiras e cintas de ferro
  for (const x of [-0.6, 0.6]) {
    curve(c, `M${x - 0.1} -.72L${x + 0.1} -.72 ${x + 0.1} .1 ${x - 0.1} .1Z`, '#6E7796', 0.055, 0.02);
    for (const y of [-0.58, -0.3, -0.03]) oval(c, x, y, 0.03, 0.03, '#D5DBEA', 0);
    if (!free) curve(c, `M${x - 0.1} -.72C${x - 0.1} -1.1 ${x * 0.86 - 0.08} -1.28 ${x * 0.8 - 0.06} -1.36L${x * 0.8 + 0.12} -1.4C${x * 0.86 + 0.12} -1.28 ${x + 0.1} -1.1 ${x + 0.1} -.72Z`, '#6E7796', 0.055, 0.02);
  }
  curve(c, 'M-.88 -.78L.88 -.78 .88 -.64 -.88 -.64Z', gold, 0.06, 0.03);
  if (free) {
    // A corrente no chão
    for (const [x, y] of [[-0.3, 0.17], [-0.12, 0.2], [0.06, 0.17], [0.24, 0.2]] as const) oval(c, x, y, 0.09, 0.055, '#AEB7CF', 0.04);
    return;
  }
  // Corrente cruzada e cadeado
  for (const [x0, y0, x1, y1] of [[-0.8, -1.14, 0.74, -0.02], [0.8, -1.14, -0.74, -0.02]] as const) {
    for (let i = 0; i <= 9; i++) oval(c, x0 + ((x1 - x0) * i) / 9, y0 + ((y1 - y0) * i) / 9, 0.085, 0.06, i % 2 ? '#D5DBEA' : '#97A1BD', 0.04);
  }
  strands(c, [[-0.15, -0.68, 0, -1.16, 0.15, -0.68]], INK, 0.17);
  strands(c, [[-0.15, -0.68, 0, -1.16, 0.15, -0.68]], '#D5DBEA', 0.07);
  curve(c, 'M-.26 -.74L.26 -.74 .23 -.3 -.23 -.3Z', '#E23D4B', 0.07, 0.05);
  oval(c, 0, -0.55, 0.06, 0.06, INK, 0);
  curve(c, 'M-.03 -.55L.03 -.55 .05 -.39 -.05 -.39Z', INK, 0);
}
