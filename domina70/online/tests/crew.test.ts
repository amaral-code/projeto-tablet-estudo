import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'undici';
import type { CrewDown, CrewUp, Hall } from '../../src/net/crew';
import { startStack } from '../tools/stack.mjs';

const ORIGIN = 'https://jogo.exemplo';
let s: Awaited<ReturnType<typeof startStack>>;
beforeAll(async () => {
  s = await startStack({ waitMs: 2500 });
});
afterAll(() => s.stop());

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
let made = 0;
const newKey = () => (++made).toString(16).padStart(64, 'a');

async function phone(key = newKey(), v = '0123456789') {
  const got: CrewDown[] = [];
  let shut = 0;
  const ws = new WebSocket(`${s.url.replace('http', 'ws')}/amigos`, { headers: { origin: ORIGIN } });
  ws.onmessage = (e) => void got.push(JSON.parse(String(e.data)));
  ws.onclose = (e) => (shut = e.code);
  await new Promise((ok) => (ws.onopen = ok));
  const send = (m: CrewUp) => ws.send(JSON.stringify(m));
  const until = async <T>(f: () => T | undefined | false | null | 0): Promise<T> => {
    for (let i = 0; i < 200; i++) {
      const r = f();
      if (r) return r;
      await wait(20);
    }
    throw new Error(`não veio: ${JSON.stringify(got.slice(-2))}`);
  };
  const hall = (f: (h: Hall) => boolean) => until(() => { const h = got.filter((m): m is Hall => m.k === 'hall').at(-1); return h && f(h) && h; });
  /** Manda e espera a recusa que vier depois. */
  const refused = async (m: CrewUp) => {
    const from = got.length;
    send(m);
    return (await until(() => got.slice(from).find((x) => x.k === 'no')) as { why: string }).why;
  };
  send({ k: 'hi', key, v, hero: 'maga', outfit: 1, busy: false });
  await until(() => got.length);
  return { ws, key, got, send, until, hall, refused, shut: () => until(() => shut) };
}
type Phone = Awaited<ReturnType<typeof phone>>;
async function named(nick: string, key?: string, v?: string) {
  const p = await phone(key, v);
  p.send({ k: 'nick', nick });
  const h = await p.hall((x) => x.me.nick === nick);
  return Object.assign(p, { id: h.me.id });
}
async function friends(a: Phone & { id: number }, b: Phone & { id: number }, nick: string) {
  a.send({ k: 'ask', nick });
  await b.hall((h) => h.asks.some((x) => x.id === a.id));
  b.send({ k: 'yes', id: a.id });
  await a.hall((h) => h.friends.some((x) => x.id === b.id));
}

describe('saguão: apelido, amigos e grupo', () => {
  it('apelido não repete, nem com acento, maiúscula ou número no lugar de letra, e só troca uma vez', async () => {
    const a = await named('Bia');
    const b = await phone();
    expect(b.got[0]).toEqual({ k: 'new' });
    for (const nick of ['Bia', 'BÍA', 'b1a', 'B.i.a', 'b i 4']) expect(await b.refused({ k: 'nick', nick }), nick).toBe('taken');
    expect(await b.refused({ k: 'nick', nick: 'p0rra' })).toBe('bad');
    b.send({ k: 'nick', nick: 'Bia2' });
    await b.hall((h) => h.me.nick === 'Bia2' && !h.me.changed);
    a.send({ k: 'nick', nick: 'Beatriz' });
    await a.hall((h) => h.me.nick === 'Beatriz' && h.me.changed);
    expect(await a.refused({ k: 'nick', nick: 'Trissa' })).toBe('once');
    // O nome antigo ficou livre, e a chave do aparelho traz o mesmo apelido de volta.
    const c = await named('Bia');
    a.ws.close();
    const again = await phone(a.key);
    expect((await again.hall(() => true)).me).toMatchObject({ nick: 'Beatriz', changed: true });
    for (const p of [again, b, c]) p.ws.close();
  });

  it('dois pedindo o mesmo apelido no mesmo instante: só um leva', async () => {
    const all = await Promise.all(Array.from({ length: 5 }, () => phone()));
    for (const p of all) p.send({ k: 'nick', nick: 'Cometa' });
    await Promise.all(all.map((p) => p.until(() => p.got.length > 1)));
    expect(all.filter((p) => p.got.some((m) => m.k === 'hall'))).toHaveLength(1);
    for (const p of all) p.ws.close();
  });

  it('pedir, aceitar, ver quem chegou, chamar para o grupo e ir todos para a mesma mesa', async () => {
    const [a, b, c] = [await named('Leo'), await named('Nina'), await named('Tom')];
    expect(await a.refused({ k: 'ask', nick: 'Ninguem' })).toBe('noone');
    expect(await a.refused({ k: 'ask', nick: 'leo' })).toBe('self');
    // Sem amizade não há convite.
    expect(await a.refused({ k: 'call', id: b.id })).toBe('noone');
    await friends(a, b, 'nina');
    await friends(a, c, 'Tom');
    expect((await a.hall((h) => h.friends.length === 2)).friends.map((f) => [f.nick, f.on, f.hero])).toEqual([['Nina', 1, 'maga'], ['Tom', 1, 'maga']]);
    a.send({ k: 'call', id: b.id });
    await b.hall((h) => h.calls[0]?.nick === 'Leo');
    b.send({ k: 'join', id: a.id });
    a.send({ k: 'call', id: c.id });
    await c.hall((h) => h.calls.length === 1);
    c.send({ k: 'join', id: a.id });
    for (const p of [a, b, c]) expect((await p.hall((h) => h.party.length === 3)).party.map((x) => x.nick)).toEqual(['Leo', 'Nina', 'Tom']);
    // Entrar sem convite não dá.
    const spy = await named('Intruso');
    expect(await spy.refused({ k: 'join', id: a.id })).toBe('noone');
    expect(await b.refused({ k: 'play', mode: 'duplas', region: 'sam' })).toBe('lead');
    b.send({ k: 'busy', on: true });
    await a.hall((h) => h.party[1].on === 2);
    expect(await a.refused({ k: 'play', mode: 'duplas', region: 'sam' })).toBe('busy');
    b.send({ k: 'busy', on: false });
    await a.hall((h) => h.party[1].on === 1);
    a.send({ k: 'play', mode: 'duplas', region: 'sam' });
    const gos = await Promise.all([a, b, c].map((p) => p.until(() => p.got.find((m): m is Extract<CrewDown, { k: 'go' }> => m.k === 'go'))));
    expect(gos[0]).toMatchObject({ mode: 'duplas', region: 'sam' });
    expect(gos[0].code).toMatch(/^[A-Z]{4}$/);
    expect(new Set(gos.map((g) => g.code)).size).toBe(1);
    // Quem mandava saiu: o próximo assume; sobrando um, acaba o grupo.
    a.send({ k: 'leave' });
    await b.hall((h) => h.party.length === 2 && h.party[0].nick === 'Nina');
    c.ws.close();
    await b.hall((h) => h.party[1].on === 0);
    b.send({ k: 'leave' });
    await b.hall((h) => h.party.length === 0);
    for (const p of [a, b, spy]) p.ws.close();
  });

  it('versões diferentes são avisadas em vez de ficarem procurando', async () => {
    const [a, b] = [await named('Novo'), await named('Velho', undefined, 'abcdef0123')];
    await friends(a, b, 'Velho');
    a.send({ k: 'call', id: b.id });
    await b.hall((h) => h.calls.length === 1);
    b.send({ k: 'join', id: a.id });
    await a.hall((h) => h.party.length === 2);
    expect(await a.refused({ k: 'play', mode: 'rapida', region: 'sam' })).toBe('version');
    a.ws.close();
    b.ws.close();
  });

  it('bloquear some com a pessoa e ela não consegue pedir de novo; apagar leva tudo embora', async () => {
    const [a, b] = [await named('Calma'), await named('Chato')];
    await friends(a, b, 'Chato');
    a.send({ k: 'block', id: b.id });
    await a.hall((h) => h.friends.length === 0);
    await b.hall((h) => h.friends.length === 0);
    expect(await b.refused({ k: 'ask', nick: 'Calma' })).toBe('noone');
    // Desfazer do lado de quem foi bloqueado não tira o bloqueio.
    b.send({ k: 'drop', id: a.id });
    expect(await b.refused({ k: 'ask', nick: 'Calma' })).toBe('noone');
    a.send({ k: 'erase' });
    expect(await a.shut()).toBe(4002);
    expect((await phone(a.key)).got[0]).toEqual({ k: 'new' });
    const heir = await named('Calma');
    expect((await heir.hall(() => true)).friends).toEqual([]);
    for (const p of [b, heir]) p.ws.close();
  });

  it('a segunda aba toma o lugar da primeira; recado torto, enorme ou em enxurrada derruba', async () => {
    const a = await named('Abas');
    const b = await phone(a.key);
    expect(await a.shut()).toBe(4001);
    await b.hall((h) => h.me.nick === 'Abas');
    b.ws.send('{');
    expect(await b.shut()).toBe(1007);
    const big = await phone();
    big.ws.send('x'.repeat(400));
    expect(await big.shut()).toBe(1008);
    const flood = await named('Pressa');
    for (let i = 0; i < 80; i++) flood.send({ k: 'busy', on: i % 2 === 0 });
    expect(await flood.shut()).toBe(1008);
    const mute = new WebSocket(`${s.url.replace('http', 'ws')}/amigos`, { headers: { origin: 'https://outro.exemplo' } });
    await new Promise((ok) => (mute.onerror = ok));
  });
});
