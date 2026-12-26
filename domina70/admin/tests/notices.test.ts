import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PanelEnv } from '../server/env';
import { newer } from '../server/home';
import { cleanBatch, ingest } from '../server/ingest';
import { deliver, queue, routine, setSetting, SINGLE_PER_DAY } from '../server/notices';
import { hourOf, isQuiet, nextLoud } from '../server/time';
import { startStack } from '../tools/stack.mjs';

/** Hora de São Paulo. */
const sp = (text: string) => Date.parse(`${text}:00-03:00`);
const MIN = 60_000;
const base = await startStack();
let env: PanelEnv;
let calls: { url: string; body: unknown }[];
let answer: (url: string) => number;

beforeEach(async () => {
  for (const t of ['events', 'counts', 'countries', 'bugs', 'notices', 'devices', 'settings', 'pulses']) await base.db.prepare(`DELETE FROM ${t}`).run();
  env = { DB: base.db, AMBIENTE: 'teste' } as PanelEnv;
  calls = [];
  answer = () => 200;
  vi.stubGlobal('fetch', (url: string, init?: { body?: unknown }) => {
    calls.push({ url: String(url), body: init?.body });
    const status = answer(String(url));
    return status ? Promise.resolve(new Response(null, { status })) : Promise.reject(new Error('sem rede'));
  });
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await base.stop();
});

const arrive = (n: number, now: number, country = 'BR', name = 'first_open', data = {}) =>
  ingest(base.db, cleanBatch({ v: 1, app: '0.2.0', platform: 'ios', events: Array.from({ length: n }, () => ({ id: randomUUID(), name, age: 0, data })) })!, country, now);
const list = async (kind?: string) =>
  (await base.db.prepare(`SELECT id, kind, title, body, due, sent, tries, result FROM notices ${kind ? `WHERE kind = '${kind}'` : ''} ORDER BY at, id`).all<{ id: string; kind: string; title: string; body: string; due: number; sent: number | null; tries: number; result: string | null }>()).results;
const addDevice = (id: string, endpoint: string) =>
  base.db.prepare('INSERT INTO devices VALUES (?,?,?,?,?,?)').bind(id, endpoint, 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', 'Celular', 0).run();
const vapid = { VAPID_PUBLIC: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', VAPID_PRIVATE: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' };

describe('relógio de São Paulo', () => {
  it('silêncio das 23h às 8h', () => {
    expect(hourOf(sp('2026-12-26T09:15'))).toBe(9);
    expect([isQuiet(sp('2026-12-26T22:59')), isQuiet(sp('2026-12-26T23:00')), isQuiet(sp('2026-12-27T07:59')), isQuiet(sp('2026-12-27T08:00'))]).toEqual([false, true, true, false]);
    expect(nextLoud(sp('2026-12-26T23:20'))).toBe(sp('2026-12-27T08:00'));
    expect(nextLoud(sp('2026-12-26T12:20'))).toBe(sp('2026-12-26T12:20'));
  });
  it('compara versões por número', () => {
    expect(newer('0.10.0', '0.9.9')).toBe(true);
    expect(newer('1.0.0', '1.0.0')).toBe(false);
  });
});

describe('avisos', () => {
  it('novo jogador diz país e aparelho; país novo avisa uma vez', async () => {
    await arrive(1, sp('2026-12-26T10:00'), 'JP');
    await arrive(1, sp('2026-12-26T10:01'), 'JP');
    expect((await list('player')).map((n) => `${n.title}: ${n.body}`)).toEqual(['Novo jogador: Japão, iPhone', 'Novo jogador: Japão, iPhone']);
    expect((await list('country')).map((n) => n.title)).toEqual(['País novo: Japão']);
  });

  it(`um por um até ${SINGLE_PER_DAY} no dia; o resto vira resumo da hora`, async () => {
    await routine(env, sp('2026-12-26T10:00'));
    for (let i = 0; i < 5; i++) await arrive(7, sp(`2026-12-26T10:1${i}`));
    expect(await list('player')).toHaveLength(20);
    await routine(env, sp('2026-12-26T10:30'));
    expect(await list('player')).toHaveLength(20);
    await routine(env, sp('2026-12-26T11:00'));
    expect((await list('player')).at(-1)).toMatchObject({ title: 'Mais 15 jogadores novos', body: 'Chegaram na última hora.' });
    await routine(env, sp('2026-12-26T12:00'));
    expect(await list('player')).toHaveLength(21);
  });

  it('de madrugada só bug grave toca; o resto espera as 8h', async () => {
    await routine(env, sp('2026-12-26T22:30'));
    const night = sp('2026-12-27T02:00');
    await arrive(3, night, 'AR');
    await arrive(1, night, 'AR', 'error', { kind: 'boot', fatal: true, message: 'TypeError: x', where: 'a' });
    await deliver(env, night);
    expect((await list()).filter((n) => n.sent).map((n) => n.kind)).toEqual(['bug']);
    await routine(env, sp('2026-12-27T07:55'));
    expect((await list()).filter((n) => n.sent)).toHaveLength(1);
    await routine(env, sp('2026-12-27T08:00'));
    const sent = (await list()).filter((n) => n.sent);
    expect(sent.map((n) => n.title).sort()).toEqual(['Bug grave: o jogo não abriu', 'Mais 3 jogadores novos', 'País novo: Argentina']);
    expect(sent.find((n) => n.title.startsWith('Mais'))!.body).toBe('Chegaram durante a noite.');
  });

  it('marco sai uma vez, no maior alcançado', async () => {
    await arrive(9, sp('2026-12-26T10:00'));
    expect(await list('mark')).toHaveLength(0);
    await arrive(60, sp('2026-12-26T10:01'));
    await arrive(10, sp('2026-12-26T10:02'));
    expect((await list('mark')).map((n) => n.title)).toEqual(['50 jogadores']);
  });

  it('erros inventados não enchem o celular', async () => {
    for (let i = 0; i < 12; i++) await arrive(1, sp('2026-12-26T10:00') + i, 'BR', 'error', { kind: 'boot', fatal: true, message: `Erro ${'abcdefghijkl'[i]}`, where: '' });
    expect((await list('bug')).map((n) => n.title).filter((t) => t === 'Vários bugs graves')).toHaveLength(1);
    expect(await list('bug')).toHaveLength(6);
  });

  it('resumo diário às 9h, com os números de ontem, uma vez', async () => {
    await arrive(2, sp('2026-12-25T15:00'));
    await arrive(4, sp('2026-12-25T15:00'), 'BR', 'session_start', { newDay: true, since: 0 });
    await arrive(1, sp('2026-12-25T15:00'), 'BR', 'match_start', { nth: 1 });
    await routine(env, sp('2026-12-26T08:55'));
    expect(await list('daily')).toHaveLength(0);
    await routine(env, sp('2026-12-26T09:00'));
    await routine(env, sp('2026-12-26T09:05'));
    expect((await list('daily')).map((n) => n.body)).toEqual(['2 jogadores novos, 4 ativos, 1 partida, 0 erros.']);
  });

  it('aviso desligado não entra na fila', async () => {
    await setSetting(base.db, 'prefs', { country: false });
    await arrive(1, sp('2026-12-26T10:00'), 'JP');
    expect((await list()).map((n) => n.kind)).toEqual(['player']);
  });

  it('jogo fora do ar: avisa na segunda falha e quando volta', async () => {
    env.GAME_URL = 'https://jogo.exemplo/';
    answer = () => 503;
    const t = sp('2026-12-27T03:00');
    await routine(env, t);
    expect(await list('outage')).toHaveLength(0);
    await routine(env, t + 5 * MIN);
    await routine(env, t + 10 * MIN);
    answer = () => 200;
    await routine(env, t + 15 * MIN);
    expect((await list('outage')).map((n) => n.title)).toEqual(['O jogo está fora do ar', 'O jogo voltou']);
    expect((await list('outage')).every((n) => n.sent)).toBe(true);
  });
});

describe('entrega', () => {
  const now = sp('2026-12-26T10:00');
  const put = () => queue(base.db, { id: 'mark:10', kind: 'mark', title: 'a', body: 'b' }, now);

  it('manda para o aparelho, uma vez, mesmo com duas rotinas juntas', async () => {
    Object.assign(env, vapid);
    await addDevice('1', 'https://fcm.googleapis.com/fcm/send/1');
    await put();
    await Promise.all([deliver(env, now), deliver(env, now)]);
    expect(calls.map((c) => c.url)).toEqual(['https://fcm.googleapis.com/fcm/send/1']);
    expect((await list())[0].result).toBe('push em 1');
  });

  it('aparelho que não existe mais sai da lista e o Telegram assume', async () => {
    Object.assign(env, vapid, { TELEGRAM_TOKEN: 'x', TELEGRAM_CHAT: '1' });
    await addDevice('1', 'https://fcm.googleapis.com/fcm/send/1');
    answer = (u) => (u.includes('telegram') ? 200 : 410);
    await put();
    await deliver(env, now);
    expect((await list())[0].result).toBe('Telegram');
    expect(await base.db.prepare('SELECT COUNT(*) AS n FROM devices').first('n')).toBe(0);
  });

  it('falhou: tenta 3 vezes, de 5 em 5 minutos, e desiste avisando no painel', async () => {
    Object.assign(env, vapid);
    await addDevice('1', 'https://fcm.googleapis.com/fcm/send/1');
    answer = () => 0;
    await put();
    for (let i = 0; i < 6; i++) await deliver(env, now + i * 5 * MIN);
    expect(calls).toHaveLength(3);
    expect((await list())[0]).toMatchObject({ result: 'falhou', tries: 3 });
  });

  it('apaga eventos com mais de 90 dias e mantém as somas', async () => {
    await arrive(2, sp('2026-09-01T10:00'));
    await arrive(1, sp('2026-12-20T10:00'));
    await routine(env, now);
    expect(await base.db.prepare('SELECT COUNT(*) AS n FROM events').first('n')).toBe(1);
    expect(await base.db.prepare("SELECT SUM(n) AS n FROM counts WHERE measure = 'first_open'").first('n')).toBe(3);
  });
});
