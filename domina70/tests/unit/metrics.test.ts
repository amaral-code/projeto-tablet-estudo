import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Metrics } from '../../src/services/metrics';
import { dayOf, MAX_BATCH, scrub, type WireBatch } from '../../src/services/events';

const KEY = 'domina80-contagem';
let data: Record<string, string>;
let sent: WireBatch[];
let pulses: number;
let status: number | 'fora';
let clock: number;
const store = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
const make = (url: string | undefined = 'https://coletor.exemplo') => new Metrics(url, store, () => clock);
const names = () => sent.flatMap((b) => b.events.map((e) => e.name));
const settle = () => vi.advanceTimersByTimeAsync(6000);

beforeEach(() => {
  vi.useFakeTimers();
  data = {};
  sent = [];
  pulses = 0;
  status = 204;
  clock = Date.parse('2026-12-26T15:00:00Z');
  vi.stubGlobal('__APP_VERSION__', '9.9.9');
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 15)', maxTouchPoints: 5 });
  vi.stubGlobal('fetch', (url: string, init: { body?: string }) => {
    if (status === 'fora') return Promise.reject(new TypeError('sem internet'));
    if (url.endsWith('/p')) pulses++;
    else sent.push(JSON.parse(init.body!) as WireBatch);
    return Promise.resolve({ ok: status < 300, status });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('contagem anônima do jogo', () => {
  it('sem endereço do coletor não pergunta nem envia', async () => {
    const m = make('');
    expect(m.available).toBe(false);
    m.allow(true);
    m.send('store_open');
    await settle();
    expect(sent).toHaveLength(0);
  });

  it('nada sai antes do pode, e o não apaga o que havia', async () => {
    const m = make();
    m.send('store_open');
    await settle();
    expect(sent).toHaveLength(0);
    expect(pulses).toBe(0);
    m.allow(false);
    m.send('store_open');
    await settle();
    expect(sent).toHaveLength(0);
    expect(JSON.parse(data[KEY])).toEqual({ ok: false, first: null, last: null, queue: [] });
  });

  it('a primeira visita sai na hora, uma vez só, e a volta conta os dias', async () => {
    make().allow(true);
    await vi.advanceTimersByTimeAsync(5);
    expect(names()).toContain('first_open');
    await settle();
    clock += 3 * 86_400_000;
    sent = [];
    make().allow(true);
    await settle();
    expect(names()).toEqual(['session_start']);
    expect(sent[0].events[0].data).toEqual({ newDay: true, since: 3 });
    sent = [];
    make().allow(true);
    await settle();
    expect(sent[0].events[0].data).toEqual({ newDay: false, since: 3 });
  });

  it('o envio não leva identificador nem país', async () => {
    make().allow(true);
    await settle();
    expect(Object.keys(sent[0]).sort()).toEqual(['app', 'events', 'platform', 'v']);
    expect(sent[0].platform).toBe('android');
    for (const e of sent[0].events) expect(Object.keys(e).sort()).toEqual(['age', 'data', 'id', 'name']);
  });

  it('sem internet guarda os 100 mais novos e reenvia com o mesmo número', async () => {
    status = 'fora';
    const m = make();
    m.allow(true);
    for (let i = 0; i < 130; i++) m.send('item_view', { item: `item-${i}` });
    const queue = (JSON.parse(data[KEY]) as { queue: { id: string; data: { item: string } }[] }).queue;
    expect(queue).toHaveLength(MAX_BATCH);
    expect(queue.at(-1)!.data.item).toBe('item-129');
    await vi.advanceTimersByTimeAsync(20_000);
    status = 204;
    clock += 600_000;
    await vi.advanceTimersByTimeAsync(600_000);
    const got = sent.flatMap((b) => b.events);
    expect(got.map((e) => e.id)).toEqual(queue.map((e) => e.id));
    expect(got[0].age).toBeGreaterThanOrEqual(600);
    expect((JSON.parse(data[KEY]) as { queue: unknown[] }).queue).toHaveLength(0);
  });

  it('recusado pelo servidor não fica tentando para sempre', async () => {
    status = 400;
    make().allow(true);
    await settle();
    expect((JSON.parse(data[KEY]) as { queue: unknown[] }).queue).toHaveLength(0);
  });

  it('erro sai sem e-mail, endereço nem número longo, no máximo 5 por visita', async () => {
    const m = make();
    m.allow(true);
    for (let i = 0; i < 9; i++) m.error('error', new Error('falha de ana@exemplo.com em https://x.com/a?tel=11999998888'));
    await settle();
    const errors = sent.flatMap((b) => b.events).filter((e) => e.name === 'error');
    expect(errors).toHaveLength(5);
    expect(JSON.stringify(errors)).not.toMatch(/ana@|x\.com|99999/);
    expect(scrub('at a (https://site.com/assets/index-Ab1.js:1:25)', 80)).toBe('at a (index-Ab1.js:1:25)');
  });

  it('o dia vira à meia-noite de São Paulo', () => {
    expect(dayOf(Date.parse('2026-12-27T02:59:00Z'))).toBe('2026-12-26');
    expect(dayOf(Date.parse('2026-12-27T03:00:00Z'))).toBe('2026-12-27');
  });
});
