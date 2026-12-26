import { t, type TextId } from '../i18n';
import type { SaveData } from '../services/storage';
import { el } from './hud';

type Switch = 'music' | 'sound' | 'vibrate' | 'auto' | 'jolt' | 'shake';
const ROWS: [Switch, TextId][] = [
  ['music', 'optMusic'],
  ['sound', 'optSound'],
  ['vibrate', 'optVibrate'],
  ['auto', 'optAuto'],
  ['jolt', 'optJolt'],
  ['shake', 'effects'],
];

/** Lista de chaves liga e desliga. A mesma serve à pausa e à tela inicial. */
export function settingsList(save: SaveData, onChange: (id: Switch) => void, count: { get: () => boolean; set: (on: boolean) => void } | null): HTMLElement {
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
    row(id, text, () => save[id], () => {
      save[id] = !save[id];
      onChange(id);
    });
  }
  if (count) row('count', 'count', count.get, () => count.set(!count.get()));
  return box;
}
