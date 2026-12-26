import type { Match, Site, Wall } from './types';

/** De que é feita uma construção. O som, as lascas e a rachadura seguem isto. */
export type Material = 'wood' | 'stone' | 'tower' | 'wall';

/** Barraco e posto são de palha e madeira; a casa vira pedra a partir do nível 2. */
export function siteMaterial(m: Match, s: Site): Material {
  if (!s.throne) return s.level === 2 ? 'tower' : 'wood';
  return s.owner >= 0 && m.empires[s.owner].house >= 2 ? 'stone' : 'wood';
}
/** A primeira muralha é paliçada. */
export function wallMaterial(m: Match, w: Wall): Material {
  return m.empires[w.empire].wall >= 2 ? 'wall' : 'wood';
}

/** 0 inteira; 1, 2 e 3 conforme a vida passa de três quartos, metade e um quarto. */
export function wear(hp: number, maxHp: number): 0 | 1 | 2 | 3 {
  const k = hp / maxHp;
  return k > 0.75 ? 0 : k > 0.5 ? 1 : k > 0.25 ? 2 : 3;
}
