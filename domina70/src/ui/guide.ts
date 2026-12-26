import type { TextId } from '../i18n';
import type { IconId } from '../render/art/icons';
import { postCost, tameCost } from '../sim/pads';
import { NEUTRAL, type Match, type ResourceKind } from '../sim/types';
import { heroOf, padOf } from '../sim/units';

export interface Hint {
  text: TextId;
  icon: IconId;
  /** Quanto já tem e quanto falta, quando é coleta. */
  have?: number;
  need?: number;
  at: { x: number; y: number } | null;
}

/**
 * O próximo passo que ensina o jogo: uma dica curta e uma seta, uma coisa por vez.
 * Olha o que a pessoa já fez, então quem descobre sozinho nunca vê a dica.
 */
export function nextHint(m: Match, empire: number, moved: boolean, touch: boolean): Hint | null {
  const e = m.empires[empire];
  const hero = heroOf(m, empire);
  if (!e.alive || !hero.alive) return null;
  const near = <T extends { x: number; y: number }>(list: T[]): T | null => {
    let best: T | null = null;
    let bestD = Infinity;
    for (const p of list) {
      const d = (p.x - hero.x) * (p.x - hero.x) + (p.y - hero.y) * (p.y - hero.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };
  const node = (kind: ResourceKind) => near(m.nodes.filter((n) => n.kind === kind && n.left > 0));

  if (!moved) return { text: touch ? 'hintMoveTouch' : 'hintMoveMouse', icon: 'hammer', at: null };

  // A escolha do lobo vem na frente de tudo: ela tem hora para acabar.
  const weak = m.units.find((u) => u.alive && u.owner === NEUTRAL && u.mood === 'weak' && u.captor === empire);
  if (weak) return { text: 'hintChoose', icon: 'wolf', at: null };

  const s = e.stats;
  const cost = postCost(m, empire);
  const wood = (text: TextId): Hint => ({ text, icon: 'wood', have: Math.min(e.wood, cost), need: cost, at: node('wood') });
  const site = (text: TextId): Hint => ({ text, icon: 'hammer', at: near(m.sites.filter((x) => x.owner === NEUTRAL)) });

  if (s.postsBuilt === 0) return e.wood < cost ? wood('hintWood') : site('hintPost');
  if (s.recruited === 0) {
    const c = m.cfg.soldier.costFood - Math.floor(e.recruit * m.cfg.soldier.costFood + 1e-6);
    if (e.food < c) return { text: 'hintFood', icon: 'food', have: e.food, need: c, at: node('food') };
    return { text: 'hintRecruit', icon: 'soldier', at: padOf(m, m.sites[e.throneSite]) };
  }
  if (s.postsBuilt < 3) return e.wood < cost ? wood('hintGrow') : site('hintGrow');
  if (s.tamed + s.hunted === 0) {
    const c = tameCost(m, empire);
    if (e.food < c) return { text: 'hintTameFood', icon: 'food', have: e.food, need: c, at: node('food') };
    const w = near(m.units.filter((u) => u.alive && u.owner === NEUTRAL));
    if (w) return { text: 'hintWolf', icon: 'wolf', at: w };
  }
  if (s.postsTaken + s.thronesTaken === 0 && e.soldiers + e.wolves >= 3) {
    return { text: 'hintAttack', icon: 'soldier', at: near(m.sites.filter((x) => x.owner !== NEUTRAL && x.owner !== empire && x.level === 1)) };
  }
  if (s.postsBuilt < 5) return e.wood < cost ? wood('hintGrow') : site('hintGrow');
  return null;
}
