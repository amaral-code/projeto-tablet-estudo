import { poly, type C } from './brush';

/** Estrela do golpe, de história em quadrinhos: pontas desiguais, contorno grosso e miolo claro. */
export function bam(c: C): void {
  const star = (r: number, inner: number): [number, number][] =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const d = i % 2 ? inner : r * (i % 4 ? 0.8 : 1);
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
  poly(c, star(0.56, 0.3), '#FFC21A', 0.055, 0);
  poly(c, star(0.38, 0.21), '#FFFFFF', 0, 0);
}

/**
 * Rastro da arma: uma lua fina que acompanha a ponta. O cabo fica no (0, 0) e a arma aponta para cima, como nas ferramentas;
 * a lua vem de trás, para girar junto com a mesma conta.
 */
export function swoosh(c: C): void {
  const from = -Math.PI / 2 - 1.9;
  const to = -Math.PI / 2 + 0.06;
  const fade = c.createLinearGradient(-1.1, 0.3, 0.05, -1.15);
  fade.addColorStop(0, 'rgba(255,255,255,0)');
  fade.addColorStop(0.55, 'rgba(255,250,232,.7)');
  fade.addColorStop(1, 'rgba(255,255,255,1)');
  c.beginPath();
  c.arc(0, 0, 1.2, from, to);
  // A borda de dentro abre no meio e fecha nas duas pontas.
  c.bezierCurveTo(-0.34, -0.96, -0.86, -0.6, Math.cos(from) * 1.2, Math.sin(from) * 1.2);
  c.closePath();
  c.fillStyle = fade;
  c.fill();
}
