import './pass.css';
import { CHESTS, ODDS, PASS, SPANS, STARS, SURE } from '../config/pass';
import { PIECES, type Piece } from '../config/wear';
import { missionRows } from '../game/missions';
import { chestsOf, levelAt, partAt, spanRows, sureStars, whenOf, type PassGain, type SpanRow } from '../game/pass';
import type { Wardrobe } from '../game/wardrobe';
import { t } from '../i18n';
import { pieceName, pt, spanName, spanUntil } from '../i18n/pass';
import { pieceTag, portraitTag } from '../render/art/atlas';
import { iconSvg } from '../render/art/icons';
import type { SaveData } from '../services/storage';
import { el } from './hud';
import { missionList, missionText } from './missions';

export type PassTab = 'gifts' | 'quests';

/** Quantas das missões de hoje ainda faltam: a bolinha da tela de início. */
export const questsLeft = (save: SaveData): number => spanRows(save, 'day', whenOf(new Date())).filter((r) => !r.done).length;

function starList(rows: readonly SpanRow[]): HTMLElement {
  const list = el('ul', 'missions stars');
  for (const r of rows) {
    const part = (n: number) => (n / r.goal).toFixed(3);
    list.append(el('li', r.done ? 'full' : '', `<b>${missionText(r)}</b><span>${iconSvg('star')}${r.stars}</span><i style="--from:${part(r.from)};--to:${part(r.now)}"><u></u><small>${r.now}/${r.goal}</small></i>`));
  }
  return list;
}

/** O próximo baú que tem um mínimo garantido, contado a partir do que falta abrir. */
function sureText(opened: number): string {
  const each = Math.min(...SURE.map(([n]) => n));
  const n = (Math.floor(opened / each) + 1) * each;
  const s = sureStars(n);
  return pt(s === 5 ? 'sureTop' : 'sure', { n, s });
}
const bar = (stars: number, from = 0): string => `<i class="star-bar" style="--from:${from.toFixed(2)};--to:${(partAt(stars) / PASS.level).toFixed(2)}"><u></u><small>${iconSvg('star')}${partAt(stars)}/${PASS.level}</small></i>`;

/** O passe: em cima quem a pessoa é, quanto falta para o próximo baú e os que esperam; embaixo as peças por estrelas, ou as missões. */
export function passCard(save: SaveData, w: Wardrobe, tab: PassTab, change: () => void, close: () => void, unbox: () => void): HTMLElement {
  const card = el('div', 'card pass', '');
  let trying: { piece: Piece; stars: number } | null = null;
  const paint = () => {
    const kept = (tab === 'gifts' && card.querySelector('.track')?.scrollTop) || 0;
    const { stars, opened } = save.pass;
    const wait = chestsOf(save);
    const say = trying ? `<b>${pieceName(trying.piece)}</b>${pt('opens', { n: trying.stars })}` : pt('tap');
    card.innerHTML = `<h2>${pt('title')}</h2>
      <div class="pass-top"><span class="fitting">${portraitTag(w.loadout.hero, trying ? w.wearing(trying.piece) : w.look(save.outfit))}</span><div>
        <strong>${pt('next')}</strong>${bar(stars)}
        <p class="trying">${say}</p><small class="have">${pt('count', { n: PIECES.filter((p) => w.hasPiece(p)).length, all: PIECES.length })}</small></div></div>
      ${wait ? `<button class="unbox">${iconSvg('chest')}<b>${pt('open')}</b><em>${wait}</em></button>` : `<p class="sure">${iconSvg('chest')}<b>${sureText(opened)}</b></p>`}
      <nav class="pass-tabs"><button data-pass="gifts" class="${tab === 'gifts' ? 'on' : ''}" aria-pressed="${tab === 'gifts'}">${iconSvg('chest')}${pt('gifts')}</button><button data-pass="quests" class="${tab === 'quests' ? 'on' : ''}" aria-pressed="${tab === 'quests'}">${iconSvg('goal')}${t('missions')}</button></nav>`;
    const open = card.querySelector<HTMLButtonElement>('.unbox');
    if (open) open.onclick = unbox;
    const body = el('div', tab === 'gifts' ? 'track' : 'quests');
    if (tab === 'gifts') {
      for (const n of STARS) {
        body.append(el('h3', `s${n}`, `<span class="rate">${iconSvg('star').repeat(n)}</span><small>${pt('odds', { n: ODDS[n] })}</small>`));
        for (const piece of CHESTS[n]) {
          const mine = w.hasPiece(piece);
          const on = save.worn[piece.slot] === piece.id;
          const tried = trying?.piece === piece;
          const b = el('button', `gift s${n}${mine ? ' got' : ''}${on ? ' on' : ''}${tried ? ' trying' : ''}`, pieceTag(piece));
          b.dataset.piece = piece.id;
          b.setAttribute('aria-label', `${pieceName(piece)}${on ? `, ${pt('worn')}` : ''}`);
          b.onclick = () => {
            trying = mine || tried ? null : { piece, stars: n };
            if (mine) {
              w.dress(piece.slot, on ? null : (piece.id as never));
              change();
            }
            paint();
          };
          body.append(b);
        }
      }
    } else {
      const when = whenOf(new Date());
      for (const span of SPANS) body.append(el('h3', '', `${spanName(span)}<small>${spanUntil(span)}</small>`), starList(spanRows(save, span, when)));
      body.append(el('h3', '', `${pt('always')}<small>${t('missionsInfo')}</small>`), missionList(missionRows(save)));
    }
    const ok = el('button', 'cta', t('done'));
    ok.onclick = close;
    card.append(body, el('p', 'fine', pt('free')), ok);
    for (const b of card.querySelectorAll<HTMLButtonElement>('.pass-tabs button')) {
      b.onclick = () => {
        tab = b.dataset.pass as PassTab;
        trying = null;
        paint();
      };
    }
    body.scrollTop = kept;
    card.dispatchEvent(new Event('paint'));
  };
  paint();
  return card;
}

/** No resultado: as estrelas desta partida e, se há baú fechado, o botão que abre ali mesmo. */
export function passRow(gain: PassGain, save: SaveData, unbox: () => void): HTMLElement {
  const box = el('section', 'pass-row');
  const paint = (first: boolean) => {
    const wait = chestsOf(save);
    const fresh = levelAt(gain.to) > levelAt(gain.from);
    box.classList.toggle('up', wait > 0);
    box.innerHTML = `<header>${iconSvg('star')}<b>${wait ? pt('up') : pt('next')}</b><em>+${gain.to - gain.from}</em></header>${bar(gain.to, first && !fresh ? partAt(gain.from) / PASS.level : 0)}
      ${gain.done.map((d) => `<p>${iconSvg('goal')}${missionText(d.row)}<b>+${d.row.stars}</b></p>`).join('')}`;
    if (!wait) return;
    const open = el('button', 'unbox', `${iconSvg('chest')}<b>${pt('open')}</b><em>${wait}</em>`);
    open.onclick = unbox;
    box.append(open);
  };
  paint(true);
  box.addEventListener('repaint', () => paint(false));
  return box;
}
