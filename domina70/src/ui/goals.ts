import './goals.css';
import { HERO_IDS } from '../config/heroes';
import { nearest } from '../game/goals';
import type { Wardrobe } from '../game/wardrobe';
import { t } from '../i18n';
import { nearText } from '../i18n/goals';
import { iconSvg } from '../render/art/icons';
import type { SaveData } from '../services/storage';
import { el } from './hud';
import { missionText } from './missions';

/** A linha da tela de início com o que está mais perto de ganhar. Vazia quando nada está perto. */
export function nearLine(save: SaveData, w: Wardrobe): string {
  const near = nearest(save, w);
  return near ? `<b class="near">${nearText(near, near.kind === 'mission' ? missionText(near.row) : '')}</b>` : '';
}

const said = (w: Wardrobe) => t('collection', { n: w.heroes, all: HERO_IDS.length });
/** Quantos personagens a pessoa tem, curtinho, no letreiro da banca. */
export function collectionChip(w: Wardrobe): string {
  return `<small class="owned" aria-label="${said(w)}">${iconSvg('person')}${w.heroes}/${HERO_IDS.length}</small>`;
}
/** O mesmo por extenso, em cima da grade da loja, com a barra. */
export function collectionLine(w: Wardrobe): HTMLElement {
  return el('p', 'collection', `<b>${iconSvg('person')}${said(w)}</b><i style="--to:${(w.heroes / HERO_IDS.length).toFixed(3)}"><u></u></i>`);
}
