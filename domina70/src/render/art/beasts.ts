import type { EmpireLook } from '../../config/empires';
import type { SpeciesId } from '../../config/species';
import { curve, gleam, line, oval, poly, rod, tone, type C } from './brush';
import { crown, golem } from './bosses';
import { cobra, gorilla, mammoth } from './feras';
import { INK } from './icons';
import { kraken, sandworm } from './monstros';
import { squint } from './pain';
import { dots, fur, scales, strands, tufts, within } from './textures';

/**
 * Os animais, sempre de lado e olhando para a direita. Domado, ganha coleira ou faixa na cor do império.
 * Cada um tem a pele do que é: pelo, casca, escama ou couro. A forma vem primeiro; a textura só confirma.
 */
export function beast(c: C, id: SpeciesId, look: EmpireLook | null, ouch = false): void {
  wince = ouch;
  if (id === 'lobo') wolf(c, look);
  else if (id === 'escorpiao') scorpion(c, look);
  else if (id === 'urso') bear(c, look);
  else if (id === 'aranha') spider(c, look);
  else if (id === 'tricera') tricera(c, look);
  else if (id === 'rex') rex(c, look);
  else if (id === 'colosso' || id === 'geleira') golem(c, id, look, ouch);
  else if (id === 'brasa') king(c, look);
  else if (id === 'kraken') kraken(c, look, ouch);
  else if (id === 'verme') sandworm(c, look, ouch);
  else if (id === 'mamute') mammoth(c, look);
  else if (id === 'gorila') gorilla(c, look);
  else if (id === 'naja') cobra(c, look);
  else dragon(c, look);
  wince = false;
}
/** Pintando a cara de dor? Todo bicho usa o mesmo `eye`, então basta avisar aqui. */
let wince = false;
/** Voando sobre a água? Altura da batida das asas: 1 é a pose de sempre; negativo, asa embaixo. */
let flap: number | null = null;
/** Pinta uma asa presa no ombro, na altura da batida. Em terra ela fica como está. */
function wing(c: C, draw: () => void): void {
  if (flap === null) return draw();
  c.save();
  c.translate(0.02, -0.82);
  c.scale(1.22, flap);
  c.translate(-0.02, 0.82);
  draw();
  c.restore();
}
/** O bicho no ar, com as patas recolhidas. */
export function flying(c: C, id: SpeciesId, look: EmpireLook | null, beat: number): void {
  flap = beat;
  beast(c, id, look);
  flap = null;
}
/** Quadros de um galope. */
export const GALLOP = 8;
/** Em que ponto do galope estão as patas do lobo. Nulo: parado. */
let gait: number | null = null;
/** Gira uma pata no quadril. `late`: quanto ela vem atrás das outras, em voltas. */
function paw(c: C, x: number, late: number, draw: () => void): void {
  if (gait === null) return draw();
  c.save();
  c.translate(x, -0.4);
  c.rotate(Math.sin((gait - late) * Math.PI * 2) * 0.72);
  c.translate(-x, 0.4);
  draw();
  c.restore();
}
/** O lobo correndo. */
export function runningWolf(c: C, look: EmpireLook | null, k: number): void {
  gait = k / GALLOP;
  wolf(c, look);
  gait = null;
}
const GOLD = '#FFC21A';
export const BONE = '#FFF3D6';

/** Olho com cor: âmbar no selvagem, da cor do bicho manso no domado. `r` é a meia largura. */
export function eye(c: C, x: number, y: number, r: number, look: EmpireLook | null, iris = look ? '#4FA8FF' : '#FFB01F'): void {
  if (wince) return squint(c, x - r * 0.2, y, r * 1.7, 1);
  oval(c, x, y, r * 1.3, r * 1.62, INK, 0);
  within(c, ring(x, y + r * 0.35, r * 1.02, r * 1.02), () => oval(c, x, y + r * 0.7, r * 1.05, r * 0.75, iris, 0));
  oval(c, x + r * 0.08, y + r * 0.12, r * 0.52, r * 0.82, INK, 0);
  gleam(c, x - r * 0.42, y - r * 0.62, r * 0.42, r * 0.5, 0, 1);
  gleam(c, x + r * 0.5, y + r * 0.62, r * 0.18, r * 0.2, 0, 0.9);
  // Selvagem franze a testa.
  if (!look) line(c, [[x - r * 2.2, y - r * 2.7], [x + r * 1.7, y - r * 1.6]], INK, r * 0.85);
}
/** Círculo em texto, para recortar. */
const ring = (x: number, y: number, rx: number, ry: number): string =>
  `M${x - rx} ${y}C${x - rx} ${y - ry * 1.33} ${x + rx} ${y - ry * 1.33} ${x + rx} ${y}C${x + rx} ${y + ry * 1.33} ${x - rx} ${y + ry * 1.33} ${x - rx} ${y}Z`;

/** Coleira que dá a volta no pescoço, da nuca à garganta. É pintada depois do corpo e antes da cabeça, que cobre a beira dela. */
export function collar(c: C, look: EmpireLook | null, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w = 0.13): void {
  if (!look) return;
  const band = [[x0, y0, cx, cy, x1, y1]] as const;
  strands(c, band, INK, w + 0.115);
  strands(c, band, look.color, w);
  strands(c, [[x0 - 0.02, y0 + 0.02, cx - 0.025, cy + 0.025, x1, y1 + 0.03]], look.light, 0.026);
}
/** A medalha, pendurada na frente da coleira: vai por último. */
export function tag(c: C, look: EmpireLook | null, x: number, y: number): void {
  if (!look) return;
  oval(c, x, y, 0.085, 0.09, GOLD, 0.045);
  gleam(c, x - 0.025, y - 0.03, 0.03, 0.022, -0.5, 0.9);
}
/** Garras ou unhas na ponta da pata. */
export function claws(c: C, xs: readonly number[], y: number, size: number, fill = BONE): void {
  for (const x of xs) curve(c, `M${x - size * 0.6} ${y - size}C${x + size * 0.5} ${y - size * 1.1} ${x + size * 1.1} ${y - size * 0.3} ${x + size * 1.1} ${y + size * 0.2}L${x - size * 0.5} ${y + size * 0.2}Z`, fill, 0.026, 0);
}

function wolf(c: C, look: EmpireLook | null): void {
  const hair = look ? '#B9C0DA' : '#A0764F';
  const dark = look ? '#868DB0' : '#6E4830';
  const back = look ? '#8E96BA' : '#7C5638';
  const pale = look ? '#FFFFFF' : '#EBD2B0';
  // Rabo cheio, com a ponta clara
  const tail = 'M-.42 -.5C-.82 -.5 -1.04 -.84 -.94 -1.14 -.76 -1.02 -.54 -.94 -.38 -.7Z';
  tufts(c, [[-0.8, -0.68, -0.14, 0.03, 0.07], [-0.62, -0.56, -0.12, 0.07, 0.07]], hair);
  curve(c, tail, hair);
  fur(c, tail, hair, { lean: 0.6 });
  curve(c, 'M-.94 -1.14C-1.03 -.93 -.93 -.78 -.78 -.68 -.8 -.76 -.74 -.78 -.76 -.86 -.7 -.88 -.74 -.94 -.7 -.99 -.8 -1.04 -.88 -1.1 -.94 -1.14Z', pale, 0.04, 0.03);
  paw(c, -0.28, 0.12, () => poly(c, [[-0.36, -0.34], [-0.2, -0.34], [-0.17, 0], [-0.37, 0]], dark, 0.06));
  paw(c, 0.28, 0.56, () => poly(c, [[0.2, -0.34], [0.36, -0.34], [0.39, 0], [0.19, 0]], dark, 0.06));
  const body = 'M-.52 -.42C-.58 -.78 -.3 -.84 0 -.8 .24 -.88 .52 -.76 .48 -.42 .42 -.18 -.44 -.18 -.52 -.42Z';
  curve(c, body, hair, 0.07, 0.08);
  // Lombo escuro, que desce em pontas
  within(c, body, () => curve(c, 'M-.7 -.9L.6 -.95 .5 -.68 .38 -.6 .32 -.66 .2 -.56 .12 -.64 0 -.54 -.08 -.63 -.2 -.54 -.28 -.62 -.4 -.52 -.46 -.6 -.6 -.5Z', back, 0));
  fur(c, body, hair);
  curve(c, 'M-.34 -.28C-.1 -.2 .2 -.2 .38 -.3 .3 -.4 .22 -.34 .16 -.38 .08 -.34 0 -.4 -.08 -.35 -.18 -.4 -.24 -.34 -.34 -.28Z', pale, 0);
  // Patas com meia clara e dedos
  for (const [x0, x1, late] of [[-0.54, -0.33, 0], [0.02, 0.215, 0.44]] as const) {
    paw(c, (x0 + x1) / 2, late, () => {
      const leg = `M${x0} -.42L${x1 - 0.02} -.42 ${x1 + 0.04} .01 ${x0 - 0.02} .01Z`;
      curve(c, leg, hair, 0.06, 0.05);
      within(c, leg, () => curve(c, `M${x0 - 0.1} -.13L${x0 + 0.05} -.17 ${x0 + 0.1} -.12 ${x0 + 0.16} -.17 ${x1 + 0.1} -.12 ${x1 + 0.1} .1 ${x0 - 0.1} .1Z`, pale, 0));
      curve(c, leg, null, 0.06);
      for (const k of [0.36, 0.66]) line(c, [[x0 + (x1 - x0) * k, -0.06], [x0 + (x1 - x0) * k, 0]], INK, 0.028);
      // Correndo, a pata gira: o quadril redondo esconde o corte de cima.
      if (gait !== null) oval(c, (x0 + x1) / 2, -0.44, 0.135, 0.13, hair, 0);
    });
  }
  // Orelha de trás, juba e cabeça
  poly(c, [[0.2, -1.04], [0.24, -1.46], [0.46, -1.14]], dark, 0.06);
  tufts(c, [[0.17, -1.02, -0.14, -0.04, 0.075], [0.13, -0.88, -0.15, 0.05, 0.075], [0.18, -0.73, -0.12, 0.12, 0.075]], hair);
  tufts(c, [[0.34, -0.6, -0.03, 0.17, 0.085], [0.48, -0.6, 0.01, 0.15, 0.075], [0.22, -0.64, -0.08, 0.14, 0.075]], pale);
  collar(c, look, 0.1, -0.8, 0.15, -0.54, 0.5, -0.56);
  const skull = 'M.12 -.86C.1 -1.16 .32 -1.24 .54 -1.2 .76 -1.16 .82 -1.02 1 -.94 1.06 -.78 .92 -.66 .72 -.64 .52 -.54 .16 -.56 .12 -.86Z';
  curve(c, skull, hair, 0.07, 0.07);
  within(c, skull, () => curve(c, 'M.06 -1.3L.86 -1.3 .8 -1.06 .66 -1.13 .52 -1.09 .42 -1.13 .34 -1.05 .22 -1.05 .2 -.94 .1 -.9Z', back, 0));
  fur(c, 'M.12 -.86C.1 -1.16 .32 -1.24 .5 -1.2L.46 -.62C.3 -.58 .14 -.62 .12 -.86Z', hair, { size: 0.075, edge: 0 });
  // Focinho claro com bochecha em pontas
  curve(c, 'M.58 -.86C.72 -.95 .88 -.97 1 -.93 1.03 -.78 .92 -.67 .72 -.65 .6 -.61 .48 -.6 .4 -.64L.47 -.69 .39 -.75 .49 -.78 .46 -.87Z', pale, 0);
  curve(c, 'M.7 -.74C.8 -.7 .9 -.72 .97 -.78', null, 0.035);
  poly(c, [[0.79, -0.725], [0.86, -0.725], [0.82, -0.655]], '#FFFFFF', 0.024, 0);
  poly(c, [[0.36, -1.12], [0.48, -1.5], [0.63, -1.14]], hair, 0.06);
  poly(c, [[0.44, -1.17], [0.49, -1.37], [0.56, -1.17]], look ? '#F0B7C4' : '#C98A6A', 0, 0);
  oval(c, 1, -0.91, 0.08, 0.068, INK, 0);
  gleam(c, 0.98, -0.94, 0.026, 0.016, 0, 0.9);
  eye(c, 0.63, -0.98, 0.055, look);
  tag(c, look, 0.36, -0.42);
}

function scorpion(c: C, look: EmpireLook | null): void {
  const shell = look ? '#D9A23B' : '#C2602C';
  const dark = look ? '#9C6A1C' : '#7E351B';
  const pale = look ? '#FFE08A' : '#F0A060';
  const venom = look ? '#8FE08A' : '#B8F04A';
  // Pernas com joelho e ponta escura
  for (const [x, k] of [[-0.34, -0.22], [-0.12, -0.06], [0.1, 0.08], [0.3, 0.24]] as const) {
    rod(c, [[x, -0.3], [x + k * 0.9, -0.46], [x + k * 1.5, 0]], dark, 0.075, 0.055);
    line(c, [[x + k * 0.95, -0.42], [x + k * 1.15, -0.27]], tone(dark, 0.28), 0.03);
    oval(c, x + k * 0.9, -0.45, 0.05, 0.05, shell, 0.03);
  }
  // Cauda que sobe e volta por cima, cada gomo com brilho
  const tail = [[-0.52, -0.44, 0.19], [-0.78, -0.66, 0.175], [-0.86, -0.94, 0.16], [-0.72, -1.2, 0.15], [-0.46, -1.34, 0.14]] as const;
  for (const [x, y, r] of tail) {
    oval(c, x, y, r, r, shell, 0.06);
    strands(c, [[x - r * 0.1, y + r * 0.62, x + r * 0.5, y + r * 0.5, x + r * 0.62, y - r * 0.05]], dark, 0.03);
    gleam(c, x - r * 0.36, y - r * 0.42, r * 0.3, r * 0.15, -0.6, 0.6);
  }
  // Ferrão com gota
  curve(c, 'M-.48 -1.49C-.2 -1.54 .02 -1.38 .07 -1.06 -.06 -1.17 -.2 -1.17 -.38 -1.2Z', dark, 0.06);
  strands(c, [[-0.36, -1.41, -0.14, -1.4, -0.02, -1.23]], tone(dark, 0.42), 0.035);
  curve(c, 'M.07 -1.07C.15 -.98 .15 -.9 .08 -.89 0 -.89 0 -.98 .07 -1.07Z', venom, 0.035, 0.02);
  // Corpo em placas, cada uma por cima da outra
  const body = 'M-.6 -.38C-.62 -.66 -.3 -.72 0 -.72 .34 -.74 .6 -.62 .58 -.36 .52 -.14 -.52 -.12 -.6 -.38Z';
  curve(c, body, shell, 0.07, 0.08);
  within(c, body, () => {
    for (const x of [-0.34, -0.12, 0.1]) {
      strands(c, [[x + 0.02, -0.7, x + 0.13, -0.44, x + 0.02, -0.18]], tone(shell, -0.3), 0.07);
      strands(c, [[x, -0.72, x + 0.1, -0.44, x, -0.16]], INK, 0.036);
      strands(c, [[x + 0.075, -0.62, x + 0.14, -0.5, x + 0.13, -0.4]], tone(shell, 0.45), 0.035);
    }
    dots(c, [[-0.46, -0.44, 0.022], [-0.44, -0.33, 0.018], [-0.23, -0.4, 0.022], [-0.2, -0.29, 0.018], [0.02, -0.4, 0.022], [0.0, -0.29, 0.018], [0.26, -0.48, 0.022], [0.3, -0.3, 0.018]], tone(shell, -0.34));
  });
  // Coleira logo atrás da cabeça, na curva das placas: recortada no corpo, com o contorno dele por cima.
  if (look) {
    within(c, body, () => collar(c, look, 0.1, -0.8, 0.22, -0.44, 0.1, -0.08));
    curve(c, body, null, 0.07);
  }
  // Garras com dentes por dentro
  for (const [dy, near] of [[-0.16, false], [0.02, true]] as const) {
    rod(c, [[0.46, -0.42 + dy], [0.7, -0.6 + dy], [0.84, -0.5 + dy]], dark, 0.09, 0.055);
    const claw = `M.74 ${-0.5 + dy}C.7 ${-0.8 + dy} 1 ${-0.9 + dy} 1.2 ${-0.7 + dy} 1.12 ${-0.7 + dy} 1.09 ${-0.66 + dy} 1.05 ${-0.68 + dy} 1.03 ${-0.62 + dy} .98 ${-0.61 + dy} .97 ${-0.55 + dy} 1.02 ${-0.53 + dy} 1.05 ${-0.49 + dy} 1.09 ${-0.5 + dy} 1.12 ${-0.47 + dy} 1.16 ${-0.46 + dy} 1.18 ${-0.41 + dy} .98 ${-0.27 + dy} .78 ${-0.32 + dy} .74 ${-0.5 + dy}Z`;
    curve(c, claw, near ? shell : dark, 0.06);
    if (!near) continue;
    gleam(c, 0.88, -0.7 + dy, 0.075, 0.032, -0.5, 0.55);
    dots(c, [[0.84, -0.42 + dy, 0.02], [0.92, -0.38 + dy, 0.017], [0.81, -0.52 + dy, 0.017]], tone(shell, -0.34));
  }
  gleam(c, -0.14, -0.63, 0.17, 0.032, 0.05, 0.55);
  // Boca e ferrõezinhos
  oval(c, 0.45, -0.385, 0.085, 0.055, pale, 0);
  strands(c, [[0.4, -0.36, 0.46, -0.32, 0.52, -0.37]], INK, 0.026);
  eye(c, 0.34, -0.58, 0.055, look);
  eye(c, 0.51, -0.55, 0.047, look);
  tag(c, look, 0.17, -0.2);
}

function bear(c: C, look: EmpireLook | null): void {
  const hair = look ? '#FFFFFF' : '#EAF1F8';
  const dark = '#B9C9DC';
  const ink = '#C3D2E4';
  oval(c, -0.76, -0.62, 0.13, 0.12, hair, 0.06);
  poly(c, [[-0.42, -0.36], [-0.18, -0.36], [-0.16, 0], [-0.44, 0]], dark, 0.06);
  poly(c, [[0.24, -0.36], [0.46, -0.36], [0.48, 0], [0.22, 0]], dark, 0.06);
  // Barriga peluda em pontas
  tufts(c, [[-0.3, -0.24, -0.08, 0.12, 0.08], [-0.12, -0.22, -0.06, 0.13, 0.08]], hair);
  const body = 'M-.76 -.5C-.82 -1 -.4 -1.12 0 -1.06 .36 -1.14 .66 -.9 .62 -.5 .54 -.14 -.68 -.12 -.76 -.5Z';
  curve(c, body, hair, 0.075, 0.1);
  shag(c, [[-0.62, -0.78], [-0.42, -0.9], [-0.2, -0.86], [-0.52, -0.6], [-0.28, -0.68], [-0.04, -0.72], [-0.12, -0.5], [0.08, -0.9], [-0.36, -0.46]], ink);
  // Patas grandes, com almofada e garra
  for (const [x0, x1] of [[-0.7, -0.4], [-0.01, 0.27]] as const) {
    curve(c, `M${x0} -.44L${x1 - 0.02} -.44 ${x1 + 0.02} -.12C${x1 + 0.08} -.08 ${x1 + 0.08} .02 ${x1 + 0.01} .02L${x0 - 0.02} .02Z`, hair, 0.06, 0.06);
    claws(c, [x0 + 0.1, x0 + 0.2, x0 + 0.3], 0, 0.045, '#5A6A86');
    shag(c, [[x0 + 0.1, -0.24], [x0 + 0.2, -0.33]], ink);
  }
  oval(c, 0.32, -1.32, 0.12, 0.12, hair, 0.06);
  oval(c, 0.32, -1.31, 0.055, 0.055, '#F0B7B0', 0);
  tufts(c, [[0.18, -0.9, -0.13, 0.06, 0.08], [0.24, -0.74, -0.11, 0.12, 0.08], [0.4, -0.65, -0.05, 0.13, 0.08]], hair);
  collar(c, look, 0.12, -0.88, 0.18, -0.56, 0.56, -0.6, 0.14);
  const skull = 'M.16 -.94C.12 -1.28 .4 -1.4 .64 -1.34 .88 -1.28 .92 -1.12 1.08 -1.02 1.14 -.82 .98 -.7 .76 -.68 .54 -.56 .2 -.62 .16 -.94Z';
  curve(c, skull, hair, 0.07, 0.07);
  shag(c, [[0.28, -1.1], [0.3, -0.92], [0.42, -0.8], [0.44, -1.2]], ink);
  oval(c, 0.6, -1.4, 0.12, 0.12, hair, 0.06);
  oval(c, 0.6, -1.39, 0.055, 0.055, '#F0B7B0', 0);
  curve(c, 'M.72 -.98C.86 -1.07 1 -1.07 1.09 -1 1.12 -.82 .98 -.71 .78 -.7 .67 -.78 .65 -.9 .72 -.98Z', look ? '#EAF1F8' : '#FFFFFF', 0);
  dots(c, [[0.82, -0.86, 0.014], [0.87, -0.9, 0.014], [0.89, -0.84, 0.014]], '#9FB0C8');
  oval(c, 1.05, -1, 0.095, 0.072, INK, 0);
  gleam(c, 1.02, -1.03, 0.032, 0.018, 0, 0.9);
  curve(c, 'M.8 -.8C.9 -.75 1 -.77 1.06 -.87', null, 0.037);
  if (!look) poly(c, [[0.88, -0.785], [0.95, -0.795], [0.915, -0.715]], '#FFFFFF', 0.024, 0);
  oval(c, 0.55, -0.92, 0.07, 0.045, 'rgba(255,150,150,.4)', 0);
  eye(c, 0.67, -1.1, 0.055, look);
  tag(c, look, 0.42, -0.44);
}
/** Pelo branco: poucos tufos de três riscos, em azul claro. */
function shag(c: C, at: readonly (readonly [number, number])[], color: string): void {
  for (const [x, y] of at)
    strands(c, [[x, y, x - 0.03, y + 0.05, x - 0.02, y + 0.09], [x + 0.055, y + 0.012, x + 0.03, y + 0.06, x + 0.04, y + 0.1], [x + 0.11, y, x + 0.09, y + 0.04, x + 0.1, y + 0.075]], color, 0.028);
}

function spider(c: C, look: EmpireLook | null): void {
  const body = look ? '#7A55C8' : '#4A3A5E';
  const dark = look ? '#4A2F8C' : '#2F2340';
  const band = look ? '#C7A8FF' : '#8D76B0';
  const spot = look ? '#FFD95A' : '#FF3B30';
  // Perna de dois gomos: anel claro no joelho, pelinhos e ponta fina
  const leg = (x: number, y: number, dx: number, h: number, foot: number, color: string, w: number) => {
    const [kx, ky] = [x + dx * 0.55, -h];
    const [fx, fy] = [x + dx * 1.15, foot];
    rod(c, [[x, y], [kx, ky]], color, w * 1.25, 0.055);
    rod(c, [[kx, ky], [fx, fy]], color, w * 0.95, 0.055);
    const at = (k: number): [number, number] => [kx + (fx - kx) * k, ky + (fy - ky) * k];
    line(c, [at(0.24), at(0.36)], band, w * 0.95);
    line(c, [at(0.62), at(0.72)], band, w * 0.95);
    oval(c, kx, ky, w * 0.85, w * 0.85, color, 0.04);
    const side = dx > 0 ? 1 : -1;
    for (const k of [0.12, 0.5]) {
      const [px, py] = at(k);
      line(c, [[px + side * w * 0.6, py], [px + side * (w * 0.6 + 0.07), py - 0.05]], INK, 0.028);
    }
  };
  for (const [x, dx, h] of [[-0.12, -0.72, 0.98], [0.02, -0.36, 1.06], [0.16, 0.34, 1.06], [0.28, 0.66, 0.96]] as const) leg(x, -0.46, dx, h, -0.1, dark, 0.06);
  // Barrigão peludo, com listras e a marca de perigo em cima, onde as pernas não tapam
  tufts(c, [[-0.8, -0.72, -0.12, -0.05, 0.05], [-0.74, -0.86, -0.1, -0.09, 0.05], [-0.62, -0.97, -0.07, -0.12, 0.05], [-0.46, -1.03, -0.03, -0.13, 0.05], [-0.28, -1.02, 0.03, -0.12, 0.05], [-0.83, -0.56, -0.12, 0.01, 0.05]], body, 0.05);
  oval(c, -0.36, -0.62, 0.5, 0.42, body, 0.07);
  const belly = 'M-.86 -.62C-.86 -1.18 .14 -1.18 .14 -.62 .14 -.06 -.86 -.06 -.86 -.62Z';
  within(c, belly, () => {
    for (const x of [-0.78, -0.62]) strands(c, [[x, -0.98, x - 0.09, -0.62, x, -0.26]], tone(body, 0.24), 0.045);
  });
  fur(c, belly, body, { gap: 0.2, size: 0.075, strong: 0.9, edge: 0 });
  poly(c, [[-0.52, -0.96], [-0.2, -0.96], [-0.31, -0.76], [-0.18, -0.54], [-0.54, -0.54], [-0.41, -0.76]], spot, 0.05);
  line(c, [[-0.45, -0.91], [-0.32, -0.91]], tone(spot, 0.6), 0.035);
  for (const [x, dx, h] of [[-0.06, -0.62, 0.72], [0.06, -0.2, 0.8], [0.22, 0.3, 0.8], [0.32, 0.62, 0.7]] as const) leg(x, -0.36, dx, h, 0, body, 0.072);
  collar(c, look, 0.08, -0.82, -0.17, -0.52, 0.1, -0.25);
  oval(c, 0.32, -0.54, 0.34, 0.29, body, 0.07);
  fur(c, 'M0 -.54C0 -.9 .3 -.86 .3 -.7L.24 -.3C.1 -.3 0 -.4 0 -.54Z', body, { gap: 0.15, size: 0.06, edge: 0 });
  // Presas com gota de veneno
  for (const x of [0.41, 0.55]) curve(c, `M${x - 0.055} -.37L${x + 0.055} -.37C${x + 0.05} -.28 ${x + 0.03} -.22 ${x - 0.01} -.17 ${x - 0.03} -.23 ${x - 0.05} -.3 ${x - 0.055} -.37Z`, '#FFFFFF', 0.035, 0.02);
  curve(c, 'M.545 -.18C.58 -.12 .58 -.08 .54 -.08 .5 -.08 .51 -.12 .545 -.18Z', look ? '#9BE05A' : '#B8F04A', 0.024, 0);
  // Olhos: dois grandes com cor e quatro miúdos em volta
  if (wince) {
    squint(c, 0.32, -0.6, 0.1, 1, '#FFFFFF');
    squint(c, 0.56, -0.58, 0.09, -1, '#FFFFFF');
  } else for (const [x, y, r] of [[0.33, -0.6, 0.108], [0.55, -0.58, 0.095]] as const) {
    oval(c, x, y, r, r * 1.12, '#FFFFFF', 0.035);
    oval(c, x + 0.022, y + 0.012, r * 0.62, r * 0.76, look ? '#7A55C8' : '#E8362F', 0);
    oval(c, x + 0.03, y + 0.016, r * 0.36, r * 0.5, INK, 0);
    gleam(c, x - 0.012, y - 0.04, r * 0.24, r * 0.24, 0, 1);
  }
  for (const [x, y, r] of [[0.2, -0.72, 0.036], [0.31, -0.79, 0.042], [0.45, -0.79, 0.042], [0.57, -0.74, 0.036]] as const) {
    oval(c, x, y, r, r, spot, 0);
    gleam(c, x - r * 0.3, y - r * 0.35, r * 0.32, r * 0.32, 0, 0.95);
  }
  if (!look) line(c, [[0.2, -0.735], [0.41, -0.665]], INK, 0.04);
  gleam(c, -0.62, -0.88, 0.11, 0.05, -0.6, 0.5);
  tag(c, look, 0.13, -0.2);
}

/** Rei Dragão: o mesmo bicho, maior, de escama escura e coroa. */
function king(c: C, look: EmpireLook | null): void {
  c.save();
  c.scale(1.42, 1.42);
  // Segunda asa aberta por trás e chifres de rei, curvos: em sombra já não é o dragão comum esticado.
  wing(c, () => {
    curve(c, 'M-.02 -.8C-.02 -1.3 -.3 -1.78 -.86 -1.92 -.74 -1.72 -.82 -1.56 -1.02 -1.44 -.8 -1.44 -.7 -1.32 -.74 -1.16 -.56 -1.2 -.44 -1.08 -.42 -.92Z', '#2C1650', 0.06);
    strands(c, [[-0.8, -1.86, -0.44, -1.48, -0.12, -0.9], [-0.96, -1.44, -0.62, -1.3, -0.2, -0.9]], '#6A45A8', 0.036);
  });
  curve(c, 'M.34 -1.16C.2 -1.4 -.02 -1.44 -.1 -1.7 .16 -1.66 .42 -1.5 .5 -1.24Z', BONE, 0.055, 0.04);
  dragon(c, look, ['#4B2A78', '#2C1650', '#FF9A3C', '#E8432E']);
  // Solto é bravo: sobrancelha baixa por cima do olho. Domado, olha manso.
  if (!look) poly(c, [[0.46, -1.21], [0.78, -1.06], [0.76, -0.99], [0.45, -1.1]], '#2C1650', 0.04, 0.02);
  crown(c, look);
  c.restore();
}

function dragon(c: C, look: EmpireLook | null, skin?: readonly [string, string, string, string]): void {
  const [scale, dark, belly, sail] = skin ?? (look ? ['#E8543F', '#A82F2A', '#FFD98A', '#FFB05A'] : ['#8A2F3E', '#571B2C', '#E8A65A', '#D9743F']);
  // Cauda com chama de três cores
  const tail = 'M-.4 -.52C-.7 -.5 -.94 -.66 -.98 -1 -.84 -.86 -.62 -.86 -.34 -.8Z';
  curve(c, tail, scale);
  scales(c, tail, scale, { gap: 0.14 });
  curve(c, 'M-.98 -.94C-1.2 -1.08 -1.13 -1.3 -1.03 -1.38 -1.03 -1.3 -.98 -1.28 -.96 -1.34 -.98 -1.44 -.92 -1.52 -.86 -1.56 -.88 -1.4 -.74 -1.28 -.76 -1.1 -.8 -.92 -.9 -.9 -.98 -.94Z', '#FF7A1F', 0.055);
  curve(c, 'M-.95 -.98C-1.07 -1.08 -1.02 -1.22 -.95 -1.28 -.92 -1.2 -.84 -1.18 -.84 -1.08 -.85 -.98 -.9 -.96 -.95 -.98Z', '#FFC21A', 0);
  oval(c, -0.93, -1.04, 0.04, 0.065, '#FFF6C8', 0);
  // Asa de trás
  wing(c, () => {
    curve(c, 'M-.06 -.8C-.2 -1.2 -.5 -1.4 -.7 -1.44 -.58 -1.26 -.62 -1.14 -.72 -1.04 -.56 -1.04 -.48 -.94 -.46 -.82Z', dark, 0.06);
    strands(c, [[-0.66, -1.4, -0.36, -1.14, -0.14, -0.84], [-0.68, -1.04, -0.44, -1.0, -0.2, -0.84]], tone(dark, 0.26), 0.032);
  });
  // No ar as patas ficam recolhidas.
  const tuck = flap === null ? 1 : 0.62;
  poly(c, [[-0.34, -0.34], [-0.16, -0.34], [-0.12, 0.34 * (tuck - 1)], [-0.36, 0.34 * (tuck - 1)]], dark, 0.06);
  poly(c, [[0.2, -0.34], [0.36, -0.34], [0.42, 0.34 * (tuck - 1)], [0.19, 0.34 * (tuck - 1)]], dark, 0.06);
  // Espinhos do lombo
  for (const [x, y, k] of [[-0.62, -0.84, 0.75], [-0.44, -0.86, 0.9], [-0.25, -0.89, 1], [0.2, -0.93, 0.8]] as const)
    curve(c, `M${x - 0.09 * k} ${y + 0.07}C${x - 0.08 * k} ${y - 0.06 * k} ${x - 0.05 * k} ${y - 0.16 * k} ${x - 0.1 * k} ${y - 0.22 * k} ${x + 0.03 * k} ${y - 0.17 * k} ${x + 0.09 * k} ${y - 0.05 * k} ${x + 0.1 * k} ${y + 0.07}Z`, belly, 0.045, 0.03);
  const body = 'M-.54 -.46C-.6 -.86 -.26 -.94 .04 -.88 .34 -.94 .54 -.76 .5 -.44 .42 -.16 -.46 -.16 -.54 -.46Z';
  curve(c, body, scale, 0.07, 0.08);
  scales(c, body, scale);
  // Barriga em placas
  const plates = 'M-.3 -.24C-.08 -.16 .26 -.16 .44 -.3 .48 -.44 .3 -.44 .1 -.41 -.1 -.4 -.24 -.36 -.3 -.24Z';
  curve(c, plates, belly, 0);
  within(c, plates, () => {
    for (const x of [-0.18, -0.04, 0.1, 0.24, 0.36]) strands(c, [[x, -0.46, x + 0.05, -0.3, x - 0.01, -0.14]], tone(belly, -0.3), 0.026);
  });
  for (const [x0, x1] of [[-0.54, -0.31], [0.01, 0.225]] as const) {
    const low = 0.42 * (tuck - 1);
    const leg = `M${x0} -.42L${x1 - 0.01} -.42 ${x1 + 0.03} ${0.01 + low} ${x0} ${0.01 + low}Z`;
    curve(c, leg, scale, 0.06, 0.05);
    scales(c, leg, scale, { gap: 0.13, edge: 0.06 });
    claws(c, [x0 + 0.06, x0 + 0.15, x0 + 0.24], low, 0.045);
  }
  // Asa da frente: braço grosso, três nervuras e beira recortada
  wing(c, () => {
    curve(c, 'M.06 -.78C.02 -1.18 -.2 -1.52 -.44 -1.62 -.36 -1.4 -.38 -1.26 -.54 -1.13 -.4 -1.13 -.32 -1.06 -.32 -.96 -.22 -1 -.14 -.95 -.12 -.87 -.06 -.89 0 -.85 .06 -.78Z', sail, 0.06);
    strands(c, [[-0.36, -1.34, -0.16, -1.08, 0.0, -0.86], [-0.46, -1.13, -0.24, -1.05, -0.02, -0.84], [-0.29, -0.97, -0.16, -0.95, -0.02, -0.84]], tone(sail, -0.38), 0.032);
    rod(c, [[-0.4, -1.55], [-0.12, -1.24], [0.05, -0.82]], scale, 0.055, 0.045);
    gleam(c, -0.2, -1.2, 0.03, 0.09, -0.6, 0.35);
  });
  // Cabeça, chifres com anéis e focinho
  poly(c, [[0.28, -1.18], [0.12, -1.52], [0.44, -1.3]], BONE, 0.055);
  collar(c, look, 0.12, -0.84, 0.17, -0.56, 0.47, -0.58);
  const skull = 'M.16 -.9C.14 -1.22 .36 -1.32 .58 -1.26 .8 -1.22 .84 -1.08 1.02 -1.02 1.1 -.84 .96 -.7 .74 -.68 .52 -.58 .2 -.6 .16 -.9Z';
  curve(c, skull, scale, 0.07, 0.07);
  scales(c, 'M.16 -.9C.14 -1.22 .36 -1.32 .5 -1.26L.46 -.62C.3 -.58 .2 -.64 .16 -.9Z', scale, { gap: 0.14, edge: 0 });
  poly(c, [[0.46, -1.24], [0.42, -1.58], [0.64, -1.26]], BONE, 0.055);
  strands(c, [[0.45, -1.36, 0.51, -1.33, 0.57, -1.35], [0.44, -1.46, 0.47, -1.44, 0.5, -1.45], [0.2, -1.37, 0.27, -1.35, 0.33, -1.38]], tone(BONE, -0.3), 0.024);
  // Papo claro e bochecha com espinho
  curve(c, 'M.5 -.72C.62 -.8 .84 -.76 .98 -.78 .92 -.68 .8 -.66 .72 -.66 .62 -.62 .52 -.62 .44 -.64Z', belly, 0);
  // Só o selvagem tem espinho na bochecha: no manso ele cobriria a coleira.
  if (!look) tufts(c, [[0.3, -0.76, -0.13, 0.07, 0.055], [0.3, -0.9, -0.15, -0.01, 0.055]], belly, 0.04);
  curve(c, 'M.6 -.8C.76 -.71 .92 -.73 1.05 -.85', null, 0.042);
  poly(c, [[0.83, -0.765], [0.92, -0.78], [0.885, -0.65]], '#FFFFFF', 0.03, 0);
  poly(c, [[0.7, -0.76], [0.76, -0.755], [0.73, -0.69]], '#FFFFFF', 0.024, 0);
  oval(c, 0.98, -0.98, 0.04, 0.032, INK, 0);
  eye(c, 0.63, -1.05, 0.06, look, look ? '#9BE05A' : '#FFD23A');
  tag(c, look, 0.36, -0.47);
}

/** Três chifres e gola: o bicho de carga da ilha pré-histórica. */
function tricera(c: C, look: EmpireLook | null): void {
  const hide = look ? '#6FB7C9' : '#6E9A6A';
  const dark = look ? '#3F8199' : '#476E4C';
  const belly = look ? '#D8F1EE' : '#CFE0A6';
  const frill = look ? '#FFB347' : '#D9784A';
  const inner = look ? '#FFD98A' : '#F0A872';
  const tail = 'M-.5 -.62C-.82 -.7 -1.08 -.52 -1.22 -.26 -1 -.36 -.78 -.32 -.5 -.32Z';
  curve(c, tail, hide);
  strands(c, [[-0.98, -0.52, -0.94, -0.44, -0.96, -0.36], [-0.82, -0.58, -0.76, -0.46, -0.79, -0.35]], tone(hide, -0.3), 0.034);
  poly(c, [[-0.42, -0.36], [-0.16, -0.36], [-0.14, 0], [-0.44, 0]], dark, 0.06);
  poly(c, [[0.14, -0.36], [0.38, -0.36], [0.4, 0], [0.12, 0]], dark, 0.06);
  const body = 'M-.72 -.46C-.78 -.92 -.4 -1.06 -.04 -1 .34 -1.02 .56 -.8 .5 -.46 .42 -.12 -.64 -.1 -.72 -.46Z';
  curve(c, body, hide, 0.075, 0.1);
  // Couro: manchas largas no lombo e pedrinhas soltas
  within(c, body, () => {
    for (const [x, y, k] of [[-0.52, -0.84, 1], [-0.24, -0.86, 1.15], [0.04, -0.84, 1]] as const)
      curve(c, `M${x - 0.12 * k} ${y - 0.2}C${x - 0.14 * k} ${y + 0.05} ${x - 0.04 * k} ${y + 0.17 * k} ${x} ${y + 0.17 * k} ${x + 0.06 * k} ${y + 0.17 * k} ${x + 0.13 * k} ${y + 0.05} ${x + 0.1 * k} ${y - 0.2}Z`, dark, 0);
  });
  dots(c, [[-0.58, -0.56, 0.028], [-0.5, -0.48, 0.02], [-0.38, -0.6, 0.024], [-0.3, -0.5, 0.03], [-0.16, -0.56, 0.02], [-0.08, -0.62, 0.028], [-0.02, -0.5, 0.022], [0.12, -0.6, 0.024], [0.06, -0.72, 0.018]], tone(hide, -0.24));
  dots(c, [[-0.62, -0.66, 0.02], [-0.42, -0.52, 0.018], [-0.22, -0.64, 0.02], [0.02, -0.6, 0.018]], tone(hide, 0.34));
  curve(c, 'M-.5 -.24C-.3 -.13 .12 -.13 .36 -.28 .2 -.36 -.34 -.36 -.5 -.24Z', belly, 0);
  // Placas nas costas
  for (const [x, y] of [[-0.5, -0.94], [-0.26, -1.02], [-0.02, -1.02]] as const) {
    curve(c, `M${x - 0.11} ${y + 0.06}C${x - 0.07} ${y - 0.15} ${x + 0.05} ${y - 0.16} ${x + 0.11} ${y + 0.06}Z`, frill, 0.045, 0.03);
    line(c, [[x - 0.02, y - 0.05], [x - 0.01, y + 0.03]], tone(frill, -0.34), 0.026);
  }
  for (const [x0, x1] of [[-0.66, -0.36], [-0.06, 0.21]] as const) {
    curve(c, `M${x0} -.42L${x1 - 0.01} -.42 ${x1 + 0.02} .02 ${x0 - 0.01} .02Z`, hide, 0.06, 0.055);
    strands(c, [[x0 + 0.04, -0.2, x0 + 0.13, -0.16, x1 - 0.02, -0.2]], tone(hide, -0.28), 0.028);
    for (const k of [0.17, 0.5, 0.83]) curve(c, `M${x0 + (x1 - x0) * k - 0.042} .02C${x0 + (x1 - x0) * k - 0.042} -.07 ${x0 + (x1 - x0) * k + 0.042} -.07 ${x0 + (x1 - x0) * k + 0.042} .02Z`, BONE, 0.026, 0);
  }
  // Gola em leque, com pontas de osso e pintas
  for (const [x, y, dx, dy] of [[0.09, -0.92, -0.1, 0.0], [0.13, -1.2, -0.1, -0.05], [0.32, -1.42, -0.05, -0.1], [0.56, -1.45, 0.03, -0.11]] as const) tufts(c, [[x, y, dx, dy, 0.06]], BONE, 0.045);
  curve(c, 'M.2 -.5C.02 -.62 0 -.84 .08 -.94 .02 -1.12 .12 -1.26 .24 -1.28 .28 -1.46 .46 -1.5 .54 -1.42 .68 -1.46 .8 -1.34 .78 -1.2 .84 -.9 .6 -.5 .2 -.5Z', frill, 0.07, 0.08);
  curve(c, 'M.26 -.66C.14 -.8 .18 -1.06 .34 -1.18 .46 -1.28 .62 -1.24 .66 -1.12Z', inner, 0);
  strands(c, [[0.4, -0.8, 0.26, -0.82, 0.17, -0.86], [0.42, -0.9, 0.28, -1.02, 0.18, -1.1], [0.5, -0.98, 0.42, -1.16, 0.37, -1.3]], tone(frill, -0.24), 0.034);
  dots(c, [[0.13, -0.8, 0.036], [0.15, -1.03, 0.036], [0.27, -1.22, 0.036], [0.48, -1.36, 0.036]], tone(frill, -0.36));
  collar(c, look, 0.3, -0.66, 0.36, -0.35, 0.64, -0.38);
  // Cabeça com bico
  curve(c, 'M.36 -.62C.3 -.96 .5 -1.14 .74 -1.08 .94 -1.02 1.02 -.88 1.1 -.76 1.2 -.62 1.12 -.44 .98 -.42 .74 -.34 .42 -.36 .36 -.62Z', hide, 0.07, 0.07);
  dots(c, [[0.48, -0.66, 0.028], [0.55, -0.56, 0.022], [0.46, -0.54, 0.018], [0.62, -0.5, 0.02]], tone(hide, -0.24));
  curve(c, 'M.98 -.8C1.14 -.76 1.24 -.6 1.16 -.42 1.08 -.36 1.02 -.4 .96 -.44 1 -.56 1 -.68 .98 -.8Z', BONE, 0.055, 0.04);
  curve(c, 'M.7 -.46C.8 -.42 .9 -.44 .98 -.5', null, 0.037);
  // Chifres com anéis na base
  curve(c, 'M.5 -1.02C.56 -1.3 .74 -1.46 .96 -1.52 .88 -1.36 .82 -1.2 .72 -1.02Z', BONE, 0.055, 0.04);
  curve(c, 'M.72 -.98C.82 -1.18 1 -1.3 1.2 -1.3 1.1 -1.18 1.02 -1.04 .9 -.92Z', BONE, 0.055, 0.04);
  curve(c, 'M.96 -.82C1 -.94 1.08 -1 1.18 -1 1.16 -.9 1.12 -.82 1.08 -.76Z', BONE, 0.05, 0.03);
  strands(c, [[0.56, -1.14, 0.66, -1.1, 0.75, -1.13], [0.61, -1.24, 0.7, -1.2, 0.79, -1.22], [0.79, -1.07, 0.88, -1.02, 0.95, -1.04], [0.87, -1.16, 0.95, -1.11, 1.02, -1.12]], tone(BONE, -0.3), 0.025);
  oval(c, 1.02, -0.68, 0.034, 0.03, INK, 0);
  eye(c, 0.75, -0.8, 0.055, look);
  tag(c, look, 0.42, -0.24);
}

/** O dono da ilha: cabeça enorme e braço curtinho. Só nasce gigante. */
function rex(c: C, look: EmpireLook | null): void {
  const hide = look ? '#8E6BD6' : '#B5533C';
  const dark = look ? '#5B3FA0' : '#7A2F2A';
  const belly = look ? '#F0DDFB' : '#F2C48A';
  const stripe = look ? '#5B3FA0' : '#6E2A28';
  // Rabo comprido, que equilibra a cabeça
  const tail = 'M-.1 -.9C-.5 -1 -.92 -.98 -1.28 -1.22 -1.1 -.84 -.66 -.52 -.2 -.44Z';
  curve(c, tail, hide, 0.07, 0.08);
  scales(c, tail, hide, { gap: 0.13 });
  for (const [x, y] of [[-0.94, -0.98], [-0.72, -0.93], [-0.48, -0.89]] as const) curve(c, `M${x - 0.07} ${y - 0.05}L${x + 0.09} ${y}C${x + 0.1} ${y + 0.1} ${x + 0.07} ${y + 0.18} ${x + 0.03} ${y + 0.23} ${x} ${y + 0.12} ${x - 0.03} ${y + 0.04} ${x - 0.07} ${y - 0.05}Z`, stripe, 0);
  // Serrilha nas costas
  for (const [x, y, k] of [[-0.98, -1.08, 0.7], [-0.76, -1.01, 0.8], [-0.54, -0.98, 0.9], [-0.32, -0.95, 1], [-0.12, -1.0, 1.1], [0.07, -1.1, 1.1]] as const)
    tufts(c, [[x, y + 0.03, -0.05 * k, -0.12 * k, 0.05 * k]], belly, 0.038);
  // Perna de trás
  curve(c, 'M.02 -.6C.22 -.62 .34 -.44 .28 -.28L.24 -.1 .44 -.08 .46 .01 .06 .01 .08 -.26C.02 -.34 -.02 -.5 .02 -.6Z', dark, 0.06);
  claws(c, [0.36, 0.44], 0.01, 0.045);
  // Corpo inclinado
  const body = 'M-.34 -.56C-.4 -.86 -.12 -1.04 .1 -1.1 .3 -1.2 .5 -1.16 .56 -.96 .6 -.7 .44 -.46 .16 -.36 -.08 -.28 -.3 -.34 -.34 -.56Z';
  curve(c, body, hide, 0.075, 0.09);
  scales(c, body, hide);
  const chest = 'M.5 -.98C.56 -.72 .42 -.5 .16 -.4 .06 -.36 -.02 -.36 -.06 -.4 .14 -.52 .28 -.7 .32 -.94Z';
  curve(c, chest, belly, 0);
  within(c, chest, () => {
    for (const [x, y] of [[0.3, -0.86], [0.27, -0.75], [0.2, -0.64], [0.11, -0.54], [0, -0.46]] as const) strands(c, [[x - 0.04, y, x + 0.14, y + 0.06, x + 0.34, y + 0.05]], tone(belly, -0.26), 0.026);
  });
  for (const [x, y] of [[-0.19, -0.9], [0.01, -0.99]] as const) curve(c, `M${x - 0.08} ${y - 0.09}L${x + 0.1} ${y - 0.14}C${x + 0.11} ${y - 0.02} ${x + 0.09} ${y + 0.1} ${x + 0.05} ${y + 0.19} ${x + 0.01} ${y + 0.08} ${x - 0.03} ${y} ${x - 0.08} ${y - 0.09}Z`, stripe, 0);
  // Perna da frente, com coxa marcada e garras
  const leg = 'M-.36 -.62C-.14 -.72 .06 -.56 .02 -.36L-.06 -.12 .16 -.1 .2 .02 -.26 .02 -.24 -.22C-.34 -.3 -.42 -.48 -.36 -.62Z';
  curve(c, leg, hide, 0.065, 0.06);
  scales(c, 'M-.36 -.62C-.14 -.72 .06 -.56 .02 -.36L-.04 -.2 -.24 -.22C-.34 -.3 -.42 -.48 -.36 -.62Z', hide, { gap: 0.13, edge: 0 });
  strands(c, [[-0.24, -0.56, -0.12, -0.6, -0.06, -0.48]], tone(hide, 0.4), 0.04);
  claws(c, [0.0, 0.09, 0.18], 0.01, 0.055);
  collar(c, look, 0.14, -1.14, 0.24, -0.86, 0.62, -0.88);
  // Bracinho com dedos
  rod(c, [[0.46, -0.8], [0.6, -0.68], [0.7, -0.74]], hide, 0.08, 0.05);
  claws(c, [0.72, 0.68], -0.73, 0.035);
  // Boca aberta: por dentro, língua, de baixo e de cima
  curve(c, 'M.34 -1.12C.4 -.88 .74 -.8 1.06 -.9L1.16 -1.1Z', '#7A1626', 0.06, 0);
  curve(c, 'M.5 -1C.66 -1.08 .86 -1.04 1 -.98 .94 -.9 .7 -.86 .56 -.92Z', '#FF7F92', 0);
  curve(c, 'M.3 -1.2C.34 -.92 .62 -.78 1.06 -.86 1.12 -.94 1.08 -1 1 -1 .8 -.96 .62 -1 .5 -1.16Z', hide, 0.065, 0.05);
  curve(c, 'M.44 -.94C.58 -.84 .82 -.82 1.04 -.88 .86 -.84 .62 -.86 .44 -.94Z', belly, 0.03, 0);
  const skull = 'M.2 -1.14C.12 -1.46 .36 -1.68 .66 -1.66 .82 -1.68 .9 -1.58 1.06 -1.54 1.26 -1.5 1.32 -1.36 1.28 -1.22 1.24 -1.12 1.1 -1.1 .98 -1.1 .78 -1.1 .64 -1.1 .52 -1.06 .36 -1 .24 -1.02 .2 -1.14Z';
  curve(c, skull, hide, 0.07, 0.08);
  scales(c, 'M.2 -1.14C.12 -1.46 .36 -1.68 .56 -1.66L.5 -1.08C.36 -1 .24 -1.02 .2 -1.14Z', hide, { gap: 0.13, edge: 0 });
  for (const x of [0.62, 0.74, 0.86, 0.98, 1.1, 1.21]) poly(c, [[x - 0.05, -1.125], [x + 0.05, -1.125], [x, -1.0]], '#FFFFFF', 0.028, 0);
  for (const x of [0.7, 0.82, 0.94, 1.04]) poly(c, [[x - 0.04, -0.965], [x + 0.04, -0.975], [x, -1.055]], '#FFFFFF', 0.024, 0);
  curve(c, 'M.3 -1.56L.44 -1.64C.48 -1.56 .48 -1.44 .44 -1.36 .4 -1.44 .36 -1.5 .3 -1.56Z', stripe, 0);
  curve(c, 'M.24 -1.38L.33 -1.46C.38 -1.38 .38 -1.3 .34 -1.22 .32 -1.28 .28 -1.34 .24 -1.38Z', stripe, 0);
  oval(c, 1.18, -1.37, 0.04, 0.034, INK, 0);
  strands(c, [[1.08, -1.24, 1.18, -1.21, 1.24, -1.26], [0.94, -1.22, 1.0, -1.2, 1.04, -1.22]], tone(hide, -0.3), 0.026);
  curve(c, 'M.58 -1.53C.7 -1.65 .86 -1.62 .92 -1.52', null, 0.065);
  eye(c, 0.75, -1.4, 0.062, look, look ? '#9BE05A' : '#FFD23A');
  tag(c, look, 0.52, -0.77);
}
