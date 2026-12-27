import type { MissionId } from '../config/missions';
import type { MissionRow } from '../game/missions';
import { t, type TextId } from '../i18n';
import { iconSvg } from '../render/art/icons';
import { el } from './hud';

/** O que a missão pede, com o número da volta dela. Antes da barra, o texto de uma coisa só; depois, o de várias. */
export function missionText({ id, goal }: { id: MissionId; goal: number }): string {
  const [one, many = one] = t(`mission${id[0].toUpperCase()}${id.slice(1)}` as TextId, { n: goal }).split('|');
  return goal === 1 ? one : many;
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
