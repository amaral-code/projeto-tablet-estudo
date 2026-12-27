import { LEVELS } from '../config/bots';
import { QUALITY_IDS } from '../config/quality';
import { t, type TextId } from '../i18n';
import type { SaveData } from '../services/storage';
import { levelName } from '../i18n/names';
import { el } from './hud';
import './rivals.css';

type Switch = 'music' | 'sound' | 'vibrate' | 'auto' | 'jolt' | 'shake';
const LOOKS = { auto: 'qAuto', low: 'qLow', mid: 'qMid', high: 'qHigh' } as const;
const ROWS: [Switch, TextId][] = [
  ['music', 'optMusic'],
  ['sound', 'optSound'],
  ['vibrate', 'optVibrate'],
  ['auto', 'optAuto'],
  ['jolt', 'optJolt'],
  ['shake', 'effects'],
];

/** Lista de chaves liga e desliga. A mesma serve à pausa e à tela inicial. */
export function settingsList(save: SaveData, onChange: (id: Switch | 'quality' | 'rivals') => void, count: { get: () => boolean; set: (on: boolean) => void } | null): HTMLElement {
  const box = el('div', 'switches');
  const row = (id: string, text: TextId, get: () => boolean, flip: () => void) => {
    const b = el('button', `switch ${id}`, `<span>${t(text)}</span><i></i>`);
    b.setAttribute('role', 'switch');
    const show = () => b.setAttribute('aria-checked', String(get()));
    b.onclick = () => {
      flip();
      show();
    };
    show();
    box.append(b);
  };
  for (const [id, text] of ROWS) {
    // iPhone e computador não vibram: chave que não faz nada confunde.
    if (id === 'vibrate' && typeof navigator.vibrate !== 'function') continue;
    row(id, text, () => save[id], () => {
      save[id] = !save[id];
      onChange(id);
    });
  }
  box.append(levelPick(save, () => onChange('rivals')));
  const pick = el('div', 'quality', `<span>${t('optQuality')}</span>`);
  pick.setAttribute('role', 'radiogroup');
  pick.setAttribute('aria-label', t('optQuality'));
  for (const id of ['auto', ...QUALITY_IDS] as const) {
    const b = el('button', '', t(LOOKS[id]));
    b.dataset.q = id;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(save.quality === id));
    b.onclick = () => {
      save.quality = id;
      for (const o of pick.querySelectorAll('button')) o.setAttribute('aria-checked', String(o === b));
      onChange('quality');
    };
    pick.append(b);
  }
  box.append(pick);
  if (count) row('count', 'count', count.get, () => count.set(!count.get()));
  return box;
}

/** Nível dos rivais: a pessoa escolhe, ou deixa no automático e lê como ele funciona. */
function levelPick(save: SaveData, onPick: () => void): HTMLElement {
  const pick = el('div', 'quality rivals-level', `<span>${t('levelPick')}</span>`);
  pick.setAttribute('role', 'radiogroup');
  pick.setAttribute('aria-label', t('levelPick'));
  const info = el('small', '');
  const show = () => {
    info.textContent = t(save.rivals === 'auto' ? 'levelInfoAuto' : 'levelInfo');
    for (const b of pick.querySelectorAll('button')) b.setAttribute('aria-checked', String(b.dataset.level === save.rivals));
  };
  for (const id of ['auto', ...LEVELS] as const) {
    const b = el('button', '', id === 'auto' ? t('levelAuto') : levelName(id));
    b.dataset.level = id;
    b.setAttribute('role', 'radio');
    b.onclick = () => {
      save.rivals = id;
      show();
      onPick();
    };
    pick.append(b);
  }
  pick.append(info);
  show();
  return pick;
}
