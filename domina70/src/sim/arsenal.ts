import { attackable } from './combat';
import { NEUTRAL, type Match, type Tool, type Unit } from './types';
import { nodeInReach } from './units';

/** Até onde o inimigo pede espada, e até onde vale o arco. */
const CLOSE = 2.2;
const FAR = 5.4;

/**
 * Ferramenta automática: espada de perto, machado em árvore, pedra e construção, arco de longe.
 * A pessoa e os bots usam a mesma conta. Animal calmo não puxa arma: só o que está bravo ou o `prey`.
 */
export function autoTool(m: Match, hero: Unit, prey = -1): Tool {
  let near = Infinity;
  for (const u of m.units) {
    if (!u.alive || u.owner === hero.owner || u.rider >= 0) continue;
    const wild = u.owner === NEUTRAL;
    if (wild && (u.mood === 'weak' || (u.mood === 'calm' && u.id !== prey))) continue;
    const d = (u.x - hero.x) * (u.x - hero.x) + (u.y - hero.y) * (u.y - hero.y);
    if (d < near) near = d;
  }
  if (near < CLOSE * CLOSE) return 'sword';
  for (const s of m.sites) {
    if (attackable(s, hero.owner) && (s.x - hero.x) * (s.x - hero.x) + (s.y - hero.y) * (s.y - hero.y) < 7) return 'axe';
  }
  if (nodeInReach(m, hero, m.cfg.hero.reach + 0.4) >= 0) return 'axe';
  return near < FAR * FAR ? 'bow' : 'axe';
}
