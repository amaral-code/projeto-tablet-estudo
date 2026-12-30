import type { Star } from '../../config/pass';
import { curve, gleam, oval, tone, type C } from './brush';
import { INK } from './icons';
import { strands, within } from './textures';

/** Uma cor por número de estrelas: madeira, verde, azul, roxo e ouro. */
export const CHEST_COLORS: Record<Star, readonly [body: string, trim: string, glow: string]> = {
  1: ['#B8713C', '#AEB7CF', '#FFE9B8'],
  2: ['#3FA95B', '#E9EEF7', '#C6F7B4'],
  3: ['#2F7FE0', '#E9EEF7', '#A8DCFF'],
  4: ['#8A4DF0', '#FFC21A', '#DDB8FF'],
  5: ['#FFB51A', '#E8362F', '#FFF0A0'],
};
const TAU = Math.PI * 2;

export function star(c: C, x: number, y: number, r: number, fill: string, line = 0.06, spin = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(spin);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.5 : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath();
  if (line) {
    c.lineJoin = 'round';
    c.lineWidth = line * 2;
    c.strokeStyle = INK;
    c.stroke();
  }
  c.fillStyle = fill;
  c.fill();
  c.restore();
}

function box(c: C, k: Star, open: boolean): void {
  const [body, trim] = CHEST_COLORS[k];
  const front = 'M-.86 -.76L.86 -.76 .8 .06C.8 .12 .76 .14 .7 .14L-.7 .14C-.76 .14 -.8 .12 -.8 .06Z';
  if (open) {
    curve(c, 'M-.8 -.78L.8 -.78 .7 -.94 -.7 -.94Z', '#4A2334', 0.07, 0);
    curve(c, 'M-.62 -.8C-.4 -1 .4 -1 .62 -.8Z', '#FFE27A', 0, 0);
  }
  curve(c, front, body, 0.085, 0.1);
  within(c, front, () => strands(c, [[-0.9, -0.48, 0, -0.46, 0.9, -0.48], [-0.9, -0.18, 0, -0.16, 0.9, -0.18]], tone(body, -0.3), 0.045));
  for (const s of [-1, 1]) {
    curve(c, `M${s * 0.86} -.76L${s * 0.6} -.76 ${s * 0.58} .14 ${s * 0.7} .14C${s * 0.78} .14 ${s * 0.8} .1 ${s * 0.8} .06Z`, trim, 0.06, 0.04);
    for (const y of [-0.6, -0.31, -0.02]) oval(c, s * 0.7, y, 0.035, 0.035, tone(trim, -0.4), 0);
  }
}
function lid(c: C, k: Star): void {
  const [body, trim] = CHEST_COLORS[k];
  const top = 'M-.9 -.72C-.92 -1.28 -.6 -1.5 0 -1.5 .6 -1.5 .92 -1.28 .9 -.72Z';
  curve(c, top, body, 0.085, 0.1);
  within(c, top, () => {
    strands(c, [[-0.95, -1.02, 0, -1.12, 0.95, -1.02]], tone(body, -0.3), 0.045);
    gleam(c, -0.3, -1.33, 0.22, 0.05, -0.12, 0.6);
  });
  for (const s of [-1, 1]) curve(c, `M${s * 0.9} -.72L${s * 0.62} -.72C${s * 0.62} -1.1 ${s * 0.56} -1.32 ${s * 0.42} -1.45L${s * 0.62} -1.4C${s * 0.84} -1.26 ${s * 0.91} -1.02 ${s * 0.9} -.72Z`, trim, 0.06, 0.04);
  curve(c, 'M-.93 -.82L.93 -.82 .93 -.66 -.93 -.66Z', trim, 0.06, 0.03);
  if (k >= 4) for (const x of [-0.36, 0.36]) curve(c, `M${x} -.86L${x + 0.09} -.74 ${x} -.62 ${x - 0.09} -.74Z`, k === 5 ? '#4FD6E8' : '#FF6FB1', 0.045, 0);
}
const clamp = (v: number): number => Math.max(0, Math.min(1, v));

export const CHEST_TIME = {
  drop: 0.55,
  /** Quando a primeira estrela acende, e o passo entre elas. */
  first: 0.95,
  step: 0.62,
  /** Do toque até estourar. */
  charge: 0.42,
  prize: 0.5,
} as const;
export const starAt = (i: number): number => CHEST_TIME.first + i * CHEST_TIME.step;

/**
 * Um quadro do baú. `t`: tempo desde que apareceu; `burst`: tempo desde o toque de abrir, negativo antes dele.
 * O baú cai, e a cada estrela pula, muda de cor e uma estrela sai dele para o lugar dela lá em cima. Aberto, estoura para fora.
 */
export function drawChest(c: C, w: number, h: number, t: number, stars: Star, burst: number, calm: boolean): void {
  c.clearRect(0, 0, w, h);
  const lit = [0, 1, 2, 3, 4].filter((i) => i < stars && t >= starAt(i)).length;
  const now = Math.max(1, lit) as Star;
  const glow = CHEST_COLORS[now][2];
  const u = Math.min(w / 4.4, h / (w > h ? 5.2 : 6.4));
  const [cx, floor] = [w / 2, h * (w > h ? 0.7 : 0.74)];
  const out = burst - CHEST_TIME.charge;
  // Raios girando devagar: mais estrelas, mais raios.
  const rays = burst < 0 ? clamp((t - starAt(0)) / 0.5) * (0.12 + lit * 0.06) : Math.min(0.6, 0.12 + lit * 0.06 + clamp(out / 0.6) * 0.25);
  c.save();
  c.translate(cx, floor - u * (out > 0 ? 1.9 : 0.75));
  if (rays > 0) {
    const n = 8 + lit * 2;
    const turn = calm ? 0 : t * 0.22;
    c.globalAlpha = rays;
    c.fillStyle = glow;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, Math.max(w, h), a - (TAU / n) * 0.25, a + (TAU / n) * 0.25);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  c.restore();

  const fall = clamp(t / CHEST_TIME.drop);
  let y = -(1 - fall * fall) * 6;
  let squash = t < CHEST_TIME.drop ? 0.08 : 0.2 * Math.exp(-(t - CHEST_TIME.drop) * 9) * Math.cos((t - CHEST_TIME.drop) * 20) * -1;
  if (lit > 0 && burst < 0) {
    const q = t - starAt(lit - 1);
    if (q < 0.34) y = -Math.sin((q / 0.34) * Math.PI) * (0.22 + lit * 0.09);
    else squash = -0.16 * Math.exp(-(q - 0.34) * 10) * Math.cos((q - 0.34) * 20);
  }
  if (burst >= 0 && out < 0) squash = -0.26 * clamp(burst / CHEST_TIME.charge);

  c.save();
  c.translate(cx, floor);
  c.scale(u, u);
  // Aberto, o baú some aos poucos: fica o prêmio.
  const stay = clamp(1.7 - out * 1.7);
  c.globalAlpha = stay;
  c.fillStyle = 'rgba(42,22,54,.28)';
  c.beginPath();
  c.ellipse(0, 0.14, 1.05 * (1 + y * 0.06), 0.2 * (1 + y * 0.06), 0, 0, TAU);
  c.fill();
  c.save();
  c.translate(0, y + 0.14);
  c.scale(1 - squash * 0.7, 1 + squash);
  c.translate(0, -0.14);
  if (stay > 0) box(c, now, out > 0);
  if (out <= 0) {
    lid(c, now);
    star(c, 0, -0.66, 0.3, '#FFC21A', 0.06);
    star(c, -0.03, -0.69, 0.14, '#FFE88A', 0);
  }
  c.restore();
  c.globalAlpha = 1;

  if (out > 0) {
    // Estouro: anel que abre, tampa voando, lascas, moedas e estrelas.
    const ring = clamp(out / 0.5);
    if (ring < 1) {
      c.strokeStyle = glow;
      c.globalAlpha = 1 - ring;
      c.lineWidth = 0.34 * (1 - ring) + 0.04;
      c.beginPath();
      c.arc(0, -0.8, 0.5 + ring * 2.6, 0, TAU);
      c.stroke();
      c.globalAlpha = 1;
    }
    c.save();
    c.translate(out * 1.9, -out * 6.4 + out * out * 6.2);
    c.translate(0, -1.1);
    c.rotate(out * 5);
    c.translate(0, 1.1);
    lid(c, now);
    c.restore();
    const bits = 14 + stars * 7;
    for (let i = 0; i < bits; i++) {
      const spread = ((i * 0.618034) % 1) * 2 - 1;
      const push = 3.4 + ((i * 0.7548) % 1) * 4;
      const x = spread * out * (1.8 + stars * 0.35);
      const at = -0.8 - push * out + 4.6 * out * out;
      if (at > 1.6) continue;
      const kind = i % 3;
      if (kind === 0) star(c, x, at, 0.13 + (i % 4) * 0.03, i % 2 ? '#FFC21A' : glow, 0.035, out * 4 + i);
      else if (kind === 1) {
        oval(c, x, at, Math.max(0.02, 0.12 * Math.abs(Math.cos(out * 8 + i))), 0.12, '#FFC21A', 0.04);
      } else {
        c.save();
        c.translate(x, at);
        c.rotate(out * 6 + i);
        curve(c, 'M-.13 -.05L.13 -.06 .11 .05 -.12 .06Z', CHEST_COLORS[now][0], 0.035, 0);
        c.restore();
      }
    }
  }
  c.restore();

  // As cinco vagas, em arco, e as estrelas que sobem do baú para elas.
  const hide = out > 0 ? clamp(1 - out * 1.4) : 1;
  const r = Math.min(w / 13, u * 0.42);
  for (let i = 0; i < 5; i++) {
    const sx = cx + (i - 2) * r * 2.25;
    const sy = h * 0.19 + (i - 2) * (i - 2) * r * 0.2;
    c.globalAlpha = 0.35 * hide;
    star(c, sx, sy, r, '#2A1636', 0);
    if (i >= stars) continue;
    const q = (t - starAt(i)) / 0.36;
    if (q < 0) continue;
    const go = clamp(q);
    const e = 1 - (1 - go) * (1 - go);
    const pop = go < 1 ? 0.6 + e * 0.7 : 1 + 0.3 * Math.exp(-(q - 1) * 4);
    c.globalAlpha = hide;
    const [x, at] = [cx + (sx - cx) * e, floor - u * 0.7 + (sy - floor + u * 0.7) * e];
    star(c, x, at, r * pop, '#FFC21A', r * 0.13, (1 - e) * 5);
    star(c, x - r * 0.1, at - r * 0.1, r * 0.45 * pop, '#FFE88A', 0, (1 - e) * 5);
    if (q > 1 && q < 2.4) {
      const f = (q - 1) / 1.4;
      c.globalAlpha = hide * (1 - f);
      for (let k = 0; k < 6; k++) oval(c, sx + Math.cos((k / 6) * TAU) * r * (1.1 + f), sy + Math.sin((k / 6) * TAU) * r * (1.1 + f), r * 0.14, r * 0.14, '#FFF0A0', 0);
    }
  }
  c.globalAlpha = 1;
}
