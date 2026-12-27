import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'undici';
import type { Down } from '../../src/net/table';
import { startStack } from '../tools/stack.mjs';

const ORIGIN = 'https://jogo.exemplo';
const RULES = '0123456789';
let s: Awaited<ReturnType<typeof startStack>>;
beforeAll(async () => {
  s = await startStack({ waitMs: 2500 });
});
afterAll(() => s.stop());

function player(path: string, origin = ORIGIN) {
  const got: Down[] = [];
  const ws = new WebSocket(s.url.replace('http', 'ws') + path, { headers: { origin } });
  let closed = false;
  ws.onmessage = (e) => void got.push(JSON.parse(String(e.data)));
  ws.onclose = () => (closed = true);
  ws.onerror = () => (closed = true);
  const until = async <T>(f: () => T | undefined | false, ms = 12000): Promise<T> => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((ok) => setTimeout(ok, 20))) {
      const v = f();
      if (v) return v;
    }
    throw new Error(`não veio: ${JSON.stringify(got.slice(-3))}`);
  };
  const find = <K extends Down['k']>(k: K) => until(() => got.find((m): m is Extract<Down, { k: K }> => m.k === k));
  return { ws, got, find, until, send: (m: unknown) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), closed: () => until(() => closed) };
}
const door = (r = 'sam', v = RULES) => `/jogar?r=${r}&v=${v}&h=maga&o=1&n=4`;

describe('servidor de partidas', () => {
  it('duas pessoas da mesma região sentam juntas e recebem os mesmos comandos', async () => {
    const a = player(door());
    await a.find('sit');
    const b = player(door());
    const [ga, gb] = [await a.find('go'), await b.find('go')];
    expect(ga.seed).toBe(gb.seed);
    expect(ga.seats).toEqual(gb.seats);
    expect(ga.seats.filter(Boolean)).toHaveLength(2);
    expect(ga.key).not.toBe(gb.key);
    await b.find('t');
    a.send({ k: 'do', c: [64, 0, 1, 1, -1, -1] });
    const turn = await b.until(() => b.got.find((m) => m.k === 't' && m.c));
    expect(turn).toMatchObject({ c: [[ga.you, 64, 0, 1, 1, -1, -1]] });

    // Caiu: o outro fica sabendo que o computador assumiu; voltou com a chave: o lugar é dele de novo.
    a.ws.close();
    await b.until(() => b.got.find((m) => m.k === 't' && m.off?.includes(ga.you)));
    const again = player(`/voltar?k=${ga.key}`);
    await again.find('t');
    again.send({ k: 'need', from: 0 });
    const log = await again.find('log');
    expect(log.turns.length).toBeGreaterThan(1);
    await b.until(() => b.got.find((m) => m.k === 't' && m.on?.includes(ga.you)));

    const thief = player(`/voltar?k=${ga.key.split('.')[0]}.outra`);
    await thief.find('late');
    await thief.closed();
    again.ws.close();
    b.ws.close();
  });

  it('regiões e versões diferentes não se misturam', async () => {
    const [a, b, c] = [player(door('weur')), player(door('enam')), player(door('weur', 'abcdef0123'))];
    const gos = await Promise.all([a, b, c].map((p) => p.find('go')));
    expect(new Set(gos.map((g) => g.seed)).size).toBe(3);
    for (const g of gos) expect(g.seats.filter(Boolean)).toHaveLength(1);
    for (const p of [a, b, c]) p.ws.close();
  });

  it('a quinta pessoa vai para outra mesa', async () => {
    const all = Array.from({ length: 5 }, () => player(door('oc')));
    const gos = await Promise.all(all.map((p) => p.find('go')));
    const by = new Map<number, number>();
    for (const g of gos) by.set(g.seed, (by.get(g.seed) ?? 0) + 1);
    expect([...by.values()].sort()).toEqual([1, 4]);
    for (const p of all) p.ws.close();
  });

  it('site estranho, região inventada, recado enorme e enxurrada ficam do lado de fora', async () => {
    const get = (path: string, origin = ORIGIN) => fetch(s.url + path, { headers: { origin } }).then((r) => r.status);
    expect(await get('/ping?r=sam')).toBe(204);
    expect(await get('/ping?r=sam', 'https://outro.exemplo')).toBe(403);
    expect(await get('/ping?r=marte')).toBe(400);
    expect(await get('/jogar?r=sam')).toBe(426);
    await player(door(), 'https://outro.exemplo').closed();
    await player('/voltar?k=nada').closed();
    const big = player(door('apac'));
    await big.find('sit');
    big.send('x'.repeat(5000));
    await big.closed();
    const flood = player(door('apac'));
    await flood.find('sit');
    for (let i = 0; i < 200; i++) flood.send({ k: 'live' });
    await flood.closed();
  });

  it('freio por endereço, e sem o freio configurado ninguém entra', async () => {
    const [tight, bare] = await Promise.all([startStack({ limit: 3 }), startStack({ noLimits: true, env: { FREIO: '1' } })]);
    const hit = (u: string) => fetch(`${u}/ping?r=sam`, { headers: { origin: ORIGIN } }).then((r) => r.status);
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push(await hit(tight.url));
    expect(codes).toContain(429);
    expect(await hit(bare.url)).toBe(503);
    await Promise.all([tight.stop(), bare.stop()]);
  });
});
