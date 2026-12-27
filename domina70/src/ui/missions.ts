import type { MissionId } from '../config/missions';
import type { MissionRow } from '../game/missions';
import { t, type TextId } from '../i18n';
import { many } from '../i18n/goals';
import { iconSvg } from '../render/art/icons';
import { el } from './hud';

/** O que a missão pede, com o número da volta dela. */
export function missionText({ id, goal }: { id: MissionId; goal: number }): string {
  return many(`mission${id[0].toUpperCase()}${id.slice(1)}` as TextId, goal);
}

/** Lista de missões com a barra de cada uma. No resultado, a barra anda do que havia antes até o que a partida somou. */
export function missionList(rows: readonly MissionRow[]): HTMLElement {
  const list = el('ul', 'missions');
  for (const r of rows) {
    const part = (n: number) => (n / r.goal).toFixed(3);
    const li = el('li', r.done ? 'full' : '', `<b>${r.done ? `<em>${t('missionDone')}</em> ` : ''}${missionText(r)}</b><span>${iconSvg('coin')}${r.done ? '+' : ''}${r.gold}</span><i style="--from:${part(r.from)};--to:${part(r.now)}"><u></u><small>${r.now}/${r.goal}</small></i>`);
    list.append(li);
  }
  return list;
}
