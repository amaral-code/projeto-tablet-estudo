import './goals.css';
import { HERO_IDS } from '../config/heroes';
import { nearest, type Near } from '../game/goals';
import type { Wardrobe } from '../game/wardrobe';
import { t } from '../i18n';
import { prizeName, prizeText } from '../i18n/goals';
import { iconSvg } from '../render/art/icons';
import { portraitTag } from '../render/art/atlas';
import type { SaveData } from '../services/storage';
import { el } from './hud';
import { missionText } from './missions';

/** A linha da tela de início. `what` é o texto da missão, que mora com a lista delas. */
export function nearText(near: Near, what: string): string {
  if (near.kind === 'secret') return t('goalSecret');
  if (near.kind === 'mission') return t('goalMission', { what, n: near.row.now, goal: near.row.goal });
  return near.kind === 'match' ? t('goalMatch', { who: prizeName(near.prize) }) : prizeText(near.prize);
}

/**
 * O cartão da tela de início com o que está mais perto de ganhar: a figura, a frase e a barra, para quem ainda não lê entender.
 * Tocar leva até lá (`data-near`). Vazio quando nada está perto.
 */
export function nearCard(save: SaveData, w: Wardrobe): string {
  const near = nearest(save, w);
  if (!near) return '';
  const { kind } = near;
  const part = kind === 'mission' ? near.row.now / near.row.goal : kind === 'secret' ? null : 1 - near.prize.left / near.prize.price;
  const face = kind === 'mission' ? iconSvg('goal') : kind === 'secret' ? iconSvg('crown') : portraitTag(near.prize.hero, near.prize.outfit);
  const bar = part === null ? '' : `<i class="bar" style="--to:${part.toFixed(3)}"><u></u></i>`;
  return `<button class="near-card ${kind}" data-near="${kind === 'mission' ? 'missions' : 'heroes'}"><i class="face-of">${face}</i><span><b class="near">${nearText(near, kind === 'mission' ? missionText(near.row) : '')}</b>${bar}</span></button>`;
}

const said = (w: Wardrobe) => t('collection', { n: w.heroes, all: HERO_IDS.length });
/** Quantos personagens a pessoa tem, curtinho, no letreiro da banca. */
export function collectionChip(w: Wardrobe): string {
  return `<small class="owned" aria-label="${said(w)}">${w.heroes}/${HERO_IDS.length}</small>`;
}
/** O mesmo por extenso, em cima da grade da loja, com a barra. */
export function collectionLine(w: Wardrobe): HTMLElement {
  return el('p', 'collection', `<b>${iconSvg('person')}${said(w)}</b><i style="--to:${(w.heroes / HERO_IDS.length).toFixed(3)}"><u></u></i>`);
}
