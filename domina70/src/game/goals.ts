import { FEAT_WINS, HERO_IDS, type HeroId } from '../config/heroes';
import { MISSIONS } from '../config/missions';
import { MODES } from '../config/modes';
import { SHOP } from '../config/shop';
import type { SaveData } from '../services/storage';
import { missionRows, type MissionRow } from './missions';
import type { Wardrobe } from './wardrobe';

/** O que o ouro está perto de pagar: um personagem ou, quando não falta nenhum, uma roupa (`outfit` maior que zero). */
export interface Prize {
  hero: HeroId;
  outfit: number;
  price: number;
  /** Quanto ouro falta. Zero: já dá para levar. */
  left: number;
}

export function nextPrize(w: Wardrobe): Prize | null {
  const hero = w.nextHero ?? [w.loadout.hero, ...HERO_IDS].find((id) => w.has(id) && w.nextLook(id) > 0);
  if (!hero) return null;
  const outfit = w.has(hero) ? w.nextLook(hero) : 0;
  const price = w.price(hero, outfit);
  return { hero, outfit, price, left: Math.max(0, price - w.gold) };
}

export type Near = { kind: 'ready' | 'match' | 'gold'; prize: Prize } | { kind: 'mission'; row: MissionRow } | { kind: 'secret' };

/** O mínimo que qualquer partida terminada paga, até a pior partida rápida. */
const SURE = Math.floor(SHOP.goldBase * Math.min(...Object.values(MODES).map((mode) => mode.cfg.match.pay)));
/** Abaixo da metade do caminho não há "quase": a tela não promete nada. */
const CLOSE = 0.5;

/**
 * O que está mais perto de ganhar, para a tela de início. Só diz o que é certo: "falta 1 partida" aparece quando o ouro que
 * toda partida terminada paga, somado ao da missão que ela fecha, já basta. Sem nada perto, nulo.
 */
export function nearest(save: SaveData, w: Wardrobe): Near | null {
  if (save.matches === 0) return null;
  const rows = missionRows(save);
  const list: { part: number; near: Near }[] = [];
  const prize = nextPrize(w);
  if (prize) {
    const sure = SURE + rows.reduce((a, r) => a + (MISSIONS[r.id].count === 'matches' && r.goal - r.now === 1 ? r.gold : 0), 0);
    const kind = prize.left === 0 ? 'ready' : prize.left <= sure ? 'match' : 'gold';
    list.push({ part: kind === 'gold' ? 1 - prize.left / prize.price : 1, near: { kind, prize } });
  }
  for (const row of rows) list.push({ part: row.now / row.goal, near: { kind: 'mission', row } });
  if (!w.has('robo') && w.winsLeft === 1) list.push({ part: 1 - 1 / FEAT_WINS, near: { kind: 'secret' } });
  // Empate fica com o primeiro da lista: personagem, missão, secreto.
  const best = list.reduce<(typeof list)[number] | null>((a, b) => (a && a.part >= b.part ? a : b), null);
  return best && best.part >= CLOSE ? best.near : null;
}
