import './end.css';
import { FAR, type Fall } from '../game/fall';
import type { Prize } from '../game/goals';
import { leagueAt } from '../game/league';
import { t } from '../i18n';
import { prizeText } from '../i18n/goals';
import { landRank } from '../config/ranks';
import { disasterName, rankName, speciesName } from '../i18n/names';
import { feelingDoll } from '../render/art/feeling';
import { portraitTag } from '../render/art/atlas';
import { iconSvg, type IconId } from '../render/art/icons';
import { resultPoster } from '../render/art/poster';
import { TICK_RATE } from '../config/balance';
import { GAME_NAME } from '../config/game';
import { shareImage, shareWay, type ShareWay } from '../services/share';
import type { Empire, Match } from '../sim/types';
import { el } from './hud';

/** O que a tela final mostra além da partida. */
export interface EndExtra {
  /** Melhor porcentagem da vida antes desta partida. */
  old: number;
  prize: Prize | null;
  /** Ouro que entrou agora, com o das missões: é o pedaço da barra que anda. */
  gained: number;
  /** O que esta partida andou no Passe de Estilo, e o botão do baú que ela encheu. */
  stars?: string;
  chest?: HTMLElement | null;
  /** Foi entre pessoas: não há a mesma mesa para uma revanche. */
  online?: boolean;
  /** Mapa do Dia: a melhor marca de hoje e o ouro da primeira do dia. */
  day?: { gold: number; best: number; record: boolean };
  /** Ranqueada: quanto a liga mudou e quanto ficou. */
  league?: { gain: number; points: number };
}

/** Nitidez do herói: a folha de estilo escolhe o tamanho, isto é só o desenho. */
const DOLL = 46;

/** O herói, a porcentagem e o que ela significa. Recorde é notícia boa, na vitória e na derrota: nada de vermelho. */
export function scoreBox({ hero, outfit }: Empire, won: boolean, pct: number, record: boolean, old: number, last: number): HTMLElement {
  const box = el('div', 'best');
  const top = record ? t(won ? 'record' : 'bestEver') : t('bestNow');
  // O número grande é o pico da partida: quem terminou com menos precisa ver os dois.
  const under = !record ? t('bestOld', { n: old }) : !won && last < pct ? t('bestLast', { n: last }) : '';
  const text = el('div', 'score', `<small>${top}</small><strong>${pct}<span>%</span></strong>${under ? `<small class="old">${under}</small>` : ''}`);
  text.append(el('small', 'reached', t('riseBest', { name: `<b>${rankName(landRank(pct / 100))}</b>` })));
  box.append(feelingDoll(hero, outfit, won, DOLL), text);
  return box;
}

/** Como a casa caiu: com quantos veio quem a derrubou, o que mais acontecia ali e onde estava o herói. Duas frases no máximo. */
export function fallText({ band, boss, storm, down, away }: Fall): string {
  const how = band ? t('fellTroop', { n: band }) : t('fellAlone');
  const why = boss ? t('fellBoss', { boss: speciesName(boss, true) }) : storm ? t('fellStorm', { storm: disasterName(storm) }) : down ? t('fellDown') : away >= FAR ? t('fellFar', { n: away }) : '';
  return `${how} ${why}`.trim();
}

/** Quem perdeu sem a casa cair não vê o motivo no mapa: uma frase com o que mais faltou nesta partida. */
export function lossTip({ stats: s }: Empire): string {
  if (s.postsBuilt + s.postsTaken < 5) return t('tipPosts');
  if (s.recruited < 8) return t('tipTroop');
  if (s.thronesTaken === 0) return t('tipHouse');
  return '';
}

/** Os pontos da ranqueada, na cor da liga. */
export function leagueRow({ gain, points }: { gain: number; points: number }): HTMLElement {
  const { step } = leagueAt(points);
  const row = el('p', 'league', `${iconSvg('crown')}<b>${t(step.id)}</b><span>${gain >= 0 ? '+' : '−'}${Math.abs(gain)}</span><small>${t('leaguePoints', { n: points })}</small>`);
  row.style.setProperty('--c', step.color);
  return row;
}

/** O próximo personagem, com o rosto dele e a barra que enche com o ouro de agora. Tocar abre a loja nele. */
export function prizeRow(prize: Prize, gained: number, open: () => void): HTMLElement {
  const has = prize.price - prize.left;
  const part = (n: number) => Math.min(1, Math.max(0, n / prize.price)).toFixed(3);
  const row = el('button', `prize${prize.left ? '' : ' ready'}`, `<span>${portraitTag(prize.hero, prize.outfit)}</span><b>${prizeText(prize)}</b><i style="--from:${part(has - gained)};--to:${part(has)}"><u></u><small>${iconSvg('coin')}${has}/${prize.price}</small></i>`);
  row.onclick = open;
  return row;
}

/** Botão que faz a imagem no aparelho e a entrega ao sistema. Onde isso não funciona, não há botão. */
export function shareButton(m: Match, me: number, won: boolean, pct: number, done: (way: NonNullable<ShareWay>) => void): HTMLElement | null {
  const way = shareWay();
  if (!way) return null;
  const b = el('button', 'share', `${iconSvg('share')}<b>${t('share')}</b>`);
  b.setAttribute('aria-label', t('share'));
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    const e = m.empires[me];
    const sec = Math.floor(m.tick / TICK_RATE);
    const main = t(won ? 'shareWon' : 'shareLost', { n: pct });
    const notes: [IconId, string][] = [['clock', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`]];
    if (e.stats.thronesTaken) notes.push(['house', String(e.stats.thronesTaken)]);
    if (e.stats.tamed) notes.push(['wolf', String(e.stats.tamed)]);
    let ok = false;
    try {
      const art = resultPoster(m, me, won, { main, notes, dare: t('shareDare') });
      ok = await shareImage(way, art, `${GAME_NAME.full.toLowerCase()}.png`, `${main} ${GAME_NAME.full}`);
      art.width = 0;
    } catch {
      // Sem memória para a imagem: o botão diz, e a tela segue.
    }
    b.disabled = false;
    // Na tela pequena o botão é só o desenho; a falha aparece escrita em qualquer tamanho.
    b.classList.toggle('fail', !ok);
    b.querySelector('b')!.textContent = t(ok ? 'share' : 'shareFail');
    b.setAttribute('aria-label', t(ok ? 'share' : 'shareFail'));
    if (ok) done(way);
  };
  return b;
}
