import type { HeroId } from '../../config/heroes';
import { weaponIdOf, type WeaponId } from '../../config/weapons';
import { curve, gleam, ink, line, oval, poly, rod, type C, type Pt } from './brush';

/** As armas de herói, com a mão em (0, 0) e a ponta para cima. São maiores que as ferramentas comuns de propósito. */
export const WEAPON_BOX: [number, number, number, number] = [-0.85, -1.75, 0.95, 0.6];
const WOOD = '#A8693C';

export function weapon(c: C, hero: HeroId): void {
  DRAW[weaponIdOf(hero)](c);
}

const star = (c: C, x: number, y: number, r: number, fill: string, w = 0.045) => {
  const pts: Pt[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
    const q = k % 2 ? r * 0.36 : r;
    pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
  }
  poly(c, pts, fill, w);
};

const DRAW: Record<WeaponId, (c: C) => void> = {
  // Frigideira gigante com um ovo que não cai.
  novato(c) {
    rod(c, [[0, 0.4], [0.02, -0.42]], '#8A3B2A', 0.1);
    oval(c, 0, 0.42, 0.1, 0.08, '#FFC21A', 0.05);
    oval(c, 0.04, -0.98, 0.58, 0.6, '#4A4060', 0.075);
    oval(c, 0.04, -0.98, 0.43, 0.45, '#7C86A3', 0.04);
    curve(c, 'M-.2 -1.14C-.1 -1.32 .2 -1.28 .28 -1.1 .42 -.96 .3 -.72 .1 -.76 -.08 -.66 -.32 -.86 -.2 -1.14Z', '#FFFDF4', 0.04, 0.03);
    oval(c, 0.06, -1, 0.13, 0.13, '#FFC21A', 0.035);
    gleam(c, -0.33, -1.24, 0.05, 0.12, 0.6);
  },
  // Machado de duas luas.
  lenhadora(c) {
    rod(c, [[-0.02, 0.44], [0.02, -1.3]], WOOD, 0.095);
    curve(c, 'M.06 -1.24C.34 -1.32 .62 -1.6 .78 -1.42 .98 -1.12 .94 -.62 .68 -.38 .56 -.6 .3 -.68 .06 -.66Z', '#CFF5DD', 0.07, 0.07);
    curve(c, 'M-.02 -1.24C-.3 -1.32 -.52 -1.54 -.66 -1.38 -.82 -1.1 -.78 -.66 -.58 -.44 -.46 -.62 -.26 -.68 -.02 -.66Z', '#CFF5DD', 0.07, 0.07);
    curve(c, 'M.72 -1.3C.84 -1.06 .82 -.76 .68 -.54', null, 0.03);
    poly(c, [[-0.14, -1.3], [0.18, -1.3], [0.16, -0.6], [-0.12, -0.6]], '#2F8F4E', 0.055);
    star(c, 0.02, -0.96, 0.15, '#FFC21A', 0.035);
    rod(c, [[-0.02, 0.2], [-0.01, 0.02]], '#E8362F', 0.1);
  },
  // Espadão do trovão.
  gladiador(c) {
    poly(c, [[-0.16, -0.16], [-0.24, -0.7], [-0.15, -0.84], [-0.24, -1.3], [0.02, -1.7], [0.28, -1.3], [0.18, -0.92], [0.27, -0.78], [0.2, -0.16]], '#FFE27A', 0.075);
    poly(c, [[0.07, -1.36], [-0.09, -0.92], [0.02, -0.9], [-0.05, -0.36], [0.15, -0.94], [0.04, -0.96], [0.14, -1.34]], '#FFFFFF', 0.03);
    poly(c, [[-0.42, -0.06], [-0.34, -0.26], [0.38, -0.26], [0.46, -0.06]], '#E8362F', 0.06);
    rod(c, [[0.02, -0.04], [0.02, 0.32]], '#4A4060', 0.1);
    oval(c, 0.02, 0.4, 0.13, 0.13, '#FFC21A', 0.055);
  },
  // Arco de cristal, com a flecha pronta.
  arqueira(c) {
    line(c, [[0.02, -1.24], [-0.16, -0.12], [0.02, 0.5]], '#FFFFFF', 0.04);
    for (const [w, color] of [[0.24, null], [0.13, '#8FE3FF']] as const) {
      c.beginPath();
      c.moveTo(-0.02, -1.3);
      c.quadraticCurveTo(0.66, -0.9, 0.24, -0.36);
      c.quadraticCurveTo(0.6, 0.16, -0.02, 0.54);
      if (!color) ink(c, w);
      else {
        c.lineWidth = w;
        c.strokeStyle = color;
        c.stroke();
      }
    }
    for (const [x, y, r] of [[0.02, -1.36, -0.5], [0.02, 0.58, 0.5]] as const) poly(c, [[x - 0.13, y], [x + r * 0.2, y + r * 0.5], [x + 0.15, y], [x, y - r * 0.24]], '#DFF8FF', 0.05);
    rod(c, [[-0.16, -0.12], [0.6, -0.36]], '#F3CE92', 0.045, 0.05);
    poly(c, [[0.52, -0.46], [0.86, -0.44], [0.62, -0.2]], '#B78BFF', 0.05);
    gleam(c, 0.33, -0.92, 0.03, 0.1, -0.6);
  },
  // Cajado da aurora.
  maga(c) {
    rod(c, [[0, 0.5], [0.02, -0.96]], '#6A48B8', 0.09);
    curve(c, 'M-.3 -1.02C-.36 -1.34 -.16 -1.66 .02 -1.7M.34 -1.02C.4 -1.34 .2 -1.66 .02 -1.7', null, 0.13);
    c.lineWidth = 0.065;
    c.strokeStyle = '#FFC21A';
    c.stroke(new Path2D('M-.3 -1.02C-.36 -1.34 -.16 -1.66 .02 -1.7M.34 -1.02C.4 -1.34 .2 -1.66 .02 -1.7'));
    poly(c, [[0.02, -1.52], [0.2, -1.2], [0.02, -0.86], [-0.16, -1.2]], '#9FF5D8', 0.055);
    poly(c, [[0.02, -1.44], [0.06, -1.2], [0.02, -0.98], [-0.1, -1.2]], '#FFFFFF', 0);
    poly(c, [[-0.26, -0.78], [0.3, -0.78], [0.22, -0.96], [-0.18, -0.96]], '#FFC21A', 0.05);
    star(c, 0.52, -1.4, 0.13, '#FFF3B8', 0.03);
    star(c, -0.52, -1.12, 0.1, '#FFF3B8', 0.03);
  },
  // Clava de osso com pena e presa.
  domador(c) {
    rod(c, [[-0.02, 0.42], [0.02, -0.7]], '#F1DFB8', 0.12);
    curve(c, 'M-.16 -.56C-.3 -.94 -.52 -1.04 -.44 -1.3 -.36 -1.54 -.1 -1.52 .02 -1.34 .16 -1.56 .44 -1.52 .48 -1.26 .52 -1.02 .3 -.94 .18 -.56Z', '#FFF3D6', 0.075, 0.08);
    for (const [x, y, s] of [[-0.42, -1.0, -1], [0.44, -0.98, 1]] as const) poly(c, [[x, y - 0.1], [x + s * 0.24, y - 0.02], [x, y + 0.08]], '#E3CFA6', 0.045);
    rod(c, [[-0.13, -0.44], [0.15, -0.5]], '#FF5D8F', 0.09);
    curve(c, 'M.14 -.46C.36 -.4 .48 -.22 .5 .02 .32 -.04 .16 -.2 .14 -.46Z', '#4FB6F2', 0.045, 0.03);
    curve(c, 'M-.12 -.42C-.3 -.34 -.36 -.18 -.36 0 -.22 -.06 -.1 -.2 -.12 -.42Z', '#6FCB5A', 0.045, 0.03);
  },
  // Marreta com cabeça de meteoro.
  demolidor(c) {
    rod(c, [[-0.02, 0.46], [0.02, -1]], '#4A4060', 0.1);
    for (const [x, y] of [[-0.4, -1.5], [0.12, -1.62], [0.62, -1.42]] as const) curve(c, `M${x - 0.14} ${y + 0.24}C${x - 0.2} ${y + 0.02} ${x} ${y - 0.02} ${x} ${y - 0.16} ${x + 0.16} ${y} ${x + 0.16} ${y + 0.12} ${x + 0.14} ${y + 0.24}Z`, '#FF9A2B', 0.05, 0.03);
    poly(c, [[-0.62, -1.3], [-0.3, -1.44], [0.36, -1.42], [0.76, -1.24], [0.8, -0.86], [0.42, -0.68], [-0.3, -0.66], [-0.66, -0.88]], '#6B4A58', 0.08);
    for (const [x, y, r] of [[-0.36, -1.08, 0.1], [0.08, -0.9, 0.08], [0.46, -1.1, 0.12]] as const) oval(c, x, y, r, r * 0.9, '#FF7A2B', 0.035);
    line(c, [[-0.1, -1.3], [0.06, -1.14], [0.22, -1.26]], '#FFD84F', 0.05);
    rod(c, [[-0.02, 0.18], [-0.01, -0.02]], '#FFC21A', 0.1);
  },
  // Lança com asas de pipa.
  ventania(c) {
    rod(c, [[-0.02, 0.54], [0.02, -1]], '#DDE9F5', 0.075);
    poly(c, [[0.02, -1.72], [0.22, -1.24], [0.02, -0.98], [-0.18, -1.24]], '#FF6A7D', 0.065);
    poly(c, [[0.02, -1.6], [0.02, -1.06], [-0.1, -1.24]], '#FFB3BE', 0);
    poly(c, [[0.05, -0.98], [0.62, -1.2], [0.42, -0.86], [0.7, -0.74], [0.06, -0.74]], '#9FE4FF', 0.055);
    poly(c, [[-0.01, -0.98], [-0.56, -1.2], [-0.38, -0.86], [-0.64, -0.74], [-0.02, -0.74]], '#9FE4FF', 0.055);
    curve(c, 'M.02 -.6C.3 -.52 .1 -.34 .34 -.26 .5 -.2 .44 -.04 .6 .02', null, 0.12);
    c.lineWidth = 0.055;
    c.strokeStyle = '#FFC21A';
    c.stroke(new Path2D('M.02 -.6C.3 -.52 .1 -.34 .34 -.26 .5 -.2 .44 -.04 .6 .02'));
  },
};

/** Cristal de poder: gema flutuando, igual para todos os heróis. */
export function orb(c: C): void {
  poly(c, [[0, -1.3], [0.42, -0.86], [0.26, -0.18], [-0.26, -0.18], [-0.42, -0.86]], '#8A5CF0', 0.075);
  poly(c, [[-0.02, -1.22], [0.12, -0.82], [0, -0.24], [-0.22, -0.24], [-0.35, -0.83]], '#B78BFF', 0);
  poly(c, [[-0.03, -1.2], [-0.13, -0.84], [-0.33, -0.86]], '#EBDCFF', 0);
  line(c, [[-0.38, -0.84], [-0.13, -0.8], [0.13, -0.8], [0.38, -0.84]], '#4A2C9A', 0.03);
  line(c, [[-0.13, -0.8], [0, -0.24], [0.13, -0.8], [0, -1.22], [-0.13, -0.8]], '#4A2C9A', 0.03);
  star(c, 0.36, -1.2, 0.17, '#FFF3B8', 0.035);
}
/** Anel no chão embaixo do cristal. */
export function orbRing(c: C): void {
  c.fillStyle = 'rgba(138,92,240,.28)';
  c.beginPath();
  c.ellipse(0, 0, 0.7, 0.4, 0, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 0.06;
  c.strokeStyle = '#EBDCFF';
  c.stroke();
}
/** Pedra com degrau onde a arma espera. */
export function pedestal(c: C): void {
  oval(c, 0, 0.12, 0.98, 0.5, '#A99CC4', 0.07);
  oval(c, 0, -0.06, 0.8, 0.4, '#D8CEEA', 0.065);
  oval(c, 0, -0.08, 0.56, 0.26, '#FFE27A', 0.045);
}
