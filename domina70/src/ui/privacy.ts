import './privacy.css';
import { STORE_MAIL, STORE_POLICY } from '../config/store';
import { t } from '../i18n';
import { el } from './hud';

/** A Google Play pede a política de privacidade também dentro do jogo. Aqui ela é texto: abre sem internet. */
export function privacyCard(done: () => void): HTMLElement {
  const card = el('div', 'card privacy', `<h2>${t('privacy')}</h2>`);
  const lines = [t('privacyKeep'), t('privacySend'), t('privacyAsk'), t('privacyErase'), t('privacyKids')];
  if (STORE_MAIL) lines.push(t('privacyContact', { mail: STORE_MAIL }));
  if (STORE_POLICY) lines.push(t('privacyFull', { url: STORE_POLICY }));
  for (const line of lines) {
    const p = el('p', '');
    p.textContent = line;
    card.append(p);
  }
  const ok = el('button', 'cta', t('done'));
  ok.onclick = done;
  card.append(ok);
  return card;
}
