/** Web Push sem biblioteca: criptografia da RFC 8291 (aes128gcm) e identificação da RFC 8292 (VAPID). */
export interface Subscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface Vapid {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const utf8 = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;

export function toB64(b: ArrayBuffer | Bytes): string {
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64(s: string): Bytes {
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}
function join(...parts: Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
async function hkdf(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** `fixed` só existe para conferir com o exemplo oficial da norma. */
export async function encrypt(text: string, sub: Subscription, fixed?: { keys: CryptoKeyPair; salt: Bytes }): Promise<Bytes> {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const theirs = fromB64(sub.p256dh);
  const mine = fixed?.keys ?? ((await crypto.subtle.generateKey(curve, true, ['deriveBits'])) as CryptoKeyPair);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const myPublic = new Uint8Array((await crypto.subtle.exportKey('raw', mine.publicKey)) as ArrayBuffer);
  const their = await crypto.subtle.importKey('raw', theirs, curve, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: their }, mine.privateKey, 256));
  const ikm = await hkdf(shared, fromB64(sub.auth), join(utf8.encode('WebPush: info\0'), theirs, myPublic), 32);
  const cek = await hkdf(ikm, salt, utf8.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(ikm, salt, utf8.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(utf8.encode(text), new Uint8Array([2]))));
  const size = new Uint8Array([0, 0, 16, 0]);
  return join(salt, size, new Uint8Array([myPublic.length]), myPublic, sealed);
}

export async function vapidHeader(endpoint: string, v: Vapid, now: number): Promise<string> {
  const pub = fromB64(v.publicKey);
  const jwk = { kty: 'EC', crv: 'P-256', x: toB64(pub.slice(1, 33)), y: toB64(pub.slice(33, 65)), d: v.privateKey };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = (o: object) => toB64(utf8.encode(JSON.stringify(o)));
  const text = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject })}`;
  const sign = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8.encode(text));
  return `vapid t=${text}.${toB64(sign)}, k=${v.publicKey}`;
}

/** Só os serviços de push dos navegadores. Impede que o servidor seja usado para chamar outro endereço. */
export function isPushHost(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && /^(fcm\.googleapis\.com|[\w.-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}

export async function sendPush(sub: Subscription, payload: object, v: Vapid, now: number, urgent: boolean): Promise<number> {
  const body = await encrypt(JSON.stringify(payload), sub);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    body,
    headers: {
      authorization: await vapidHeader(sub.endpoint, v, now),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: '86400',
      urgency: urgent ? 'high' : 'normal',
    },
  });
  await r.body?.cancel();
  return r.status;
}
