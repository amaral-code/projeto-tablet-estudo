import type { Env } from './env';

const TEXTS = {
  pt: {
    subject: (code: string) => `${code} é o seu código do Terraboom`,
    lead: 'Digite este código no jogo:',
    note: 'Ele vale por 10 minutos. Ninguém do jogo vai pedir esse código a você. Se não foi você que pediu, é só ignorar.',
  },
  en: {
    subject: (code: string) => `${code} is your Terraboom code`,
    lead: 'Type this code in the game:',
    note: 'It works for 10 minutes. Nobody from the game will ever ask you for it. If this was not you, just ignore it.',
  },
  es: {
    subject: (code: string) => `${code} es tu código de Terraboom`,
    lead: 'Escribe este código en el juego:',
    note: 'Vale por 10 minutos. Nadie del juego te va a pedir este código. Si no lo pediste tú, ignóralo.',
  },
};

/** Manda o código pela Resend. O e-mail passa por aqui e não fica guardado. */
export async function sendCode(env: Env, to: string, code: string, lang: 'pt' | 'en' | 'es'): Promise<boolean> {
  const t = TEXTS[lang];
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.MAIL_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [to],
        subject: t.subject(code),
        text: `${t.lead}\n\n${code}\n\n${t.note}`,
        html: `<div style="font-family:Arial,sans-serif;color:#2a1636;max-width:420px;margin:0 auto;padding:24px;background:#fff8e7;border-radius:16px"><p style="font-size:17px;margin:0 0 14px">${t.lead}</p><p style="font-size:38px;font-weight:bold;letter-spacing:8px;margin:0 0 14px">${code}</p><p style="font-size:14px;line-height:1.5;margin:0">${t.note}</p></div>`,
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
