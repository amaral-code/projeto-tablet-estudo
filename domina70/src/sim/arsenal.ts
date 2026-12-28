import { allied } from './team';
import { isBoss } from '../config/species';
import { attackable } from './combat';
import { NEUTRAL, type Match, type Tool, type Unit } from './types';
import { nodeInReach } from './units';

/** Inimigo ao alcance do golpe, inimigo chegando, e até onde vale o arco. */
const TOUCH = 1.5;
const CLOSE = 2.4;
/** Folga para largar a espada: sem ela, um inimigo no limite faria a mão trocar sem parar. */
const HOLD = 0.5;
const FAR = 5.4;

/**
 * Ferramenta automática: espada de perto, machado em árvore, pedra e construção, arco de longe.
 * A pessoa e os bots usam a mesma conta. Animal calmo só puxa a espada quando não há árvore nem inimigo na conta.
 */
export function autoTool(m: Match, hero: Unit): Tool {
  let near = Infinity;
  let calm = Infinity;
  for (const u of m.units) {
    if (!u.alive || allied(m, u.owner, hero.owner) || u.rider >= 0) continue;
    if (u.owner === NEUTRAL && u.mood === 'weak') continue;
    let d = (u.x - hero.x) * (u.x - hero.x) + (u.y - hero.y) * (u.y - hero.y);
    if (isBoss(u)) {
      const edge = Math.max(0, Math.sqrt(d) - u.radius);
      d = edge * edge;
    }
    if (u.owner === NEUTRAL && u.mood === 'calm') calm = Math.min(calm, d);
    else if (d < near) near = d;
  }
  const hold = hero.tool === 'sword' ? HOLD : 0;
  if (near < (TOUCH + hold) * (TOUCH + hold)) return 'sword';
  for (const s of m.sites) {
    if (attackable(m, s, hero.owner) && (s.x - hero.x) * (s.x - hero.x) + (s.y - hero.y) * (s.y - hero.y) < 7) return 'axe';
  }
  if (hero.mount < 0 && nodeInReach(m, hero, m.cfg.hero.reach + 0.4) >= 0) return 'axe';
  if (near < (CLOSE + hold) * (CLOSE + hold)) return 'sword';
  if (near < FAR * FAR) return 'bow';
  return calm < CLOSE * CLOSE ? 'sword' : 'axe';
}
