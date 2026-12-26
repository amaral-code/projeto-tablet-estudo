import { createECDH, webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { encrypt, fromB64, isPushHost, toB64, vapidHeader } from '../server/push';

describe('push', () => {
  it('cifra igual ao exemplo oficial da RFC 8291', async () => {
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
    const d = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
    const raw = fromB64(pub);
    const jwk = { kty: 'EC', crv: 'P-256', x: toB64(raw.slice(1, 33)), y: toB64(raw.slice(33, 65)) };
    const curve = { name: 'ECDH', namedCurve: 'P-256' };
    const keys = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d }, curve, true, ['deriveBits']),
    } as CryptoKeyPair;
    const out = await encrypt(
      'When I grow up, I want to be a watermelon',
      { endpoint: '', p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
      { keys, salt: fromB64('DGv6ra1nlYgDCS1FRnbzlw') },
    );
    expect(toB64(out)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('assina a identificação com a chave certa, para o endereço certo', async () => {
    const e = createECDH('prime256v1');
    e.generateKeys();
    const v = { publicKey: e.getPublicKey('base64url'), privateKey: e.getPrivateKey('base64url').padStart(43, 'A'), subject: 'mailto:painel@example.com' };
    const head = await vapidHeader('https://fcm.googleapis.com/fcm/send/x', v, 1_800_000_000_000);
    const [, t] = /^vapid t=([^,]+), k=/.exec(head)!;
    const [h, p, s] = t.split('.');
    expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toEqual({ aud: 'https://fcm.googleapis.com', exp: 1_800_000_000 + 43_200, sub: v.subject });
    const key = await webcrypto.subtle.importKey('raw', e.getPublicKey(), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    expect(await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64(s), new TextEncoder().encode(`${h}.${p}`))).toBe(true);
  });

  it('só aceita endereço de serviço de push conhecido', () => {
    expect(isPushHost('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushHost('https://web.push.apple.com/abc')).toBe(true);
    for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.invasor.com/x', 'https://127.0.0.1/x', 'texto']) expect(isPushHost(bad)).toBe(false);
  });
});
