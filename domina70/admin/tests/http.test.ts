import { generateKeyPair } from 'jose';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Home } from '../shared/api';
import { OWNER, startStack, type Stack } from '../tools/stack.mjs';

let s: Stack;
const GAME = 'http://127.0.0.1:4173';
const PANEL = 'http://127.0.0.1:8790';
beforeAll(async () => {
  s = await startStack({ origins: `https://localhost, ${GAME}` });
});
afterAll(() => s.stop());

const event = (name: string, data: object = {}, extra: object = {}) => ({ id: randomUUID(), name, age: 0, data, ...extra });
const batch = (...events: object[]) => ({ v: 1, app: '0.2.0', platform: 'android', events });
interface Opts {
  country?: string;
  origin?: string;
  ip?: string;
  method?: string;
}
async function post(path: string, body: unknown, o: Opts = {}) {
  const w = await s.mf.getWorker('coletor');
  return w.fetch(`https://coletor.exemplo${path}`, {
    method: o.method ?? 'POST',
    headers: { origin: o.origin ?? GAME, 'content-type': 'text/plain', 'cf-connecting-ip': o.ip ?? `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: o.method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    cf: { country: o.country ?? 'BR' },
  } as never);
}
async function panel(path: string, token: string | null, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const w = await s.mf.getWorker('painel');
  return w.fetch(`${PANEL}${path}`, { ...init, headers: { ...init.headers, ...(token ? { 'cf-access-jwt-assertion': token } : {}) } });
}
const home = async () => (await (await panel('/api/home', await s.badge(OWNER))).json()) as Home;
const count = async (sql: string) => (await s.db.prepare(sql).first<number>('n')) ?? 0;

describe('acesso ao painel', () => {
  it('só a dona entra, com crachá válido', async () => {
    expect((await panel('/api/home', await s.badge(OWNER))).status).toBe(200);
    expect((await panel('/api/home', await s.badge(OWNER.toUpperCase()))).status).toBe(200);
  });

  it('todo o resto fica de fora, em qualquer endereço', async () => {
    const other = await generateKeyPair('RS256');
    const tokens: Record<string, string | null> = {
      'sem crachá': null,
      'outra pessoa': await s.badge('outra@exemplo.local'),
      'assinatura falsa': await s.badge(OWNER, { key: other.privateKey }),
      vencido: await s.badge(OWNER, { exp: Math.floor(Date.now() / 1000) - 60 }),
      'de outro aplicativo': await s.badge(OWNER, { aud: 'outro' }),
      'de outra equipe': await s.badge(OWNER, { iss: 'https://outra.cloudflareaccess.com' }),
      inventado: 'abc.def.ghi',
    };
    for (const [who, token] of Object.entries(tokens)) {
      for (const path of ['/', '/api/home', '/api/log', '/icone.png']) {
        const r = await panel(path, token);
        expect(r.status, `${who} em ${path}`).toBe(403);
        expect(await r.text()).toBe('Acesso negado.');
      }
    }
  });

  it('sem configuração, ninguém entra', async () => {
    const empty = await startStack({ panel: { ADMIN_EMAIL: '' } });
    const w = await empty.mf.getWorker('painel');
    expect((await w.fetch('https://p.exemplo/api/home', { headers: { 'cf-access-jwt-assertion': await empty.badge(OWNER) } })).status).toBe(403);
    await empty.stop();
  });

  it('outro site não consegue mudar nada em nome da dona', async () => {
    const token = await s.badge(OWNER);
    const body = JSON.stringify({ kind: 'player', on: false });
    const send = (headers: Record<string, string>) => panel('/api/notices', token, { method: 'POST', headers, body });
    expect((await send({ 'content-type': 'application/json', origin: 'http://localhost:666' })).status).toBe(403);
    expect((await send({ 'content-type': 'text/plain', origin: PANEL })).status).toBe(403);
    expect((await send({ 'content-type': 'application/json', origin: PANEL })).status).toBe(200);
    const log = (await (await panel('/api/log', token)).json()) as { what: string }[];
    expect(log[0].what).toBe('Desligou o aviso: novo jogador');
    await panel('/api/notices', token, { method: 'POST', headers: { 'content-type': 'application/json', origin: PANEL }, body: JSON.stringify({ kind: 'player', on: true }) });
  });
});

describe('coletor', () => {
  it('antes do primeiro evento o painel diz sem dados, não zero', async () => {
    const h = await home();
    expect([h.playing, h.newPlayers.value, h.active.value, h.bugs, h.version, h.lastEvent]).toEqual([null, null, null, null, null, null]);
    expect(h.status.level).toBe('warn');
  });

  it('primeiro acesso aparece com o país que o servidor viu', async () => {
    const r = await post('/e', batch(event('first_open'), event('session_start', { newDay: true, since: 0 })), { country: 'JP' });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe(GAME);
    expect((await post('/p', '')).status).toBe(204);
    const h = await home();
    expect(h.live[0]).toMatchObject({ kind: 'player', country: 'JP', platform: 'android' });
    expect(h.newPlayers).toEqual({ value: 1, before: null });
    expect(h.active.value).toBe(1);
    expect(h.playing).toBe(1);
    expect(h.version).toEqual({ latest: '0.2.0', share: 1 });
  });

  it('país mandado pelo jogo é ignorado', async () => {
    await post('/e', { ...batch(event('first_open', { country: 'US' })), country: 'US' }, { country: 'PT' });
    expect(await count("SELECT COUNT(*) AS n FROM events WHERE country = 'US' OR data LIKE '%US%'")).toBe(0);
  });

  it('reenvio do mesmo evento não conta duas vezes, nem ao mesmo tempo', async () => {
    const b = batch(event('match_start', { nth: 1, level: 'facil', hero: 'novato' }), event('store_open'));
    const before = await count("SELECT COALESCE(SUM(n), 0) AS n FROM counts WHERE measure IN ('match_start', 'store_open')");
    await Promise.all([post('/e', b), post('/e', b), post('/e', b)]);
    await post('/e', b);
    expect((await count("SELECT SUM(n) AS n FROM counts WHERE measure IN ('match_start', 'store_open')")) - before).toBe(2);
  });

  it('relíquia oferecida, escolhida e resultado chegam inteiras; fora do formato não entram', async () => {
    const good = [
      event('relic_offer', { first: 'corrente', second: 'pressa', third: 'terra', n: 0 }),
      event('relic_pick', { relic: 'pressa', n: 1, swapped: false, ms: 2300 }),
      event('combo_on', { combo: 'cometa' }),
      event('relic_result', { relic: 'pressa', won: true, left: false }),
    ];
    expect((await post('/e', batch(...good, event('relic_pick', { relic: 'pressa', ms: -1 }), event('relic_result', { relic: 'Nome Sobrenome' })))).status).toBe(204);
    const rows = (await s.db.prepare("SELECT name, data FROM events WHERE name LIKE 'relic_%' OR name = 'combo_on'").all<{ name: string; data: string }>()).results;
    expect(rows.map((r) => r.name).sort()).toEqual(['combo_on', 'relic_offer', 'relic_pick', 'relic_result']);
    expect(JSON.parse(rows.find((r) => r.name === 'relic_pick')!.data)).toMatchObject({ relic: 'pressa', ms: 2300 });
  });

  it('recusa o que não está no contrato', async () => {
    const total = await count('SELECT COUNT(*) AS n FROM events');
    const bad = [
      event('virou_dono'),
      event('__proto__'),
      event('match_end', { pct: 900 }),
      event('match_end', { won: 'sim' }),
      event('item_view', { item: '<script>alert(1)</script>' }),
      event('first_open', {}, { id: "1' OR 1=1" }),
      event('first_open', {}, { age: -5 }),
      event('first_open', {}, { age: 99_999_999 }),
    ];
    expect((await post('/e', batch(...bad))).status).toBe(204);
    expect(await count('SELECT COUNT(*) AS n FROM events')).toBe(total);
    for (const b of ['', 'nada', '[]', 'null', JSON.stringify({ v: 1 }), JSON.stringify({ ...batch(), app: 'x' }), JSON.stringify(batch(...Array.from({ length: 101 }, () => event('store_open'))))]) {
      expect((await post('/e', b)).status).toBe(400);
    }
    expect((await post('/e', 'x'.repeat(60_000))).status).toBe(413);
    expect((await post('/e', batch(event('first_open')), { origin: 'http://localhost:666' })).status).toBe(403);
    expect((await post('/api/home', '')).status).toBe(404);
    expect((await post('/e', '', { method: 'GET' })).status).toBe(404);
    expect(await count("SELECT n FROM counts WHERE measure = 'refused'")).toBeGreaterThan(8);
  });

  it('freia quem manda demais, sem gravar o endereço', async () => {
    const ip = '203.0.113.77';
    const codes = await Promise.all(Array.from({ length: 80 }, () => post('/e', batch(event('store_open')), { ip }).then((r) => r.status)));
    expect(codes).toContain(429);
    const { results } = await s.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%' AND name NOT LIKE '_cf%'").all<{ name: string }>();
    for (const { name } of results) expect(JSON.stringify((await s.db.prepare(`SELECT * FROM ${name}`).all()).results), name).not.toContain('203.0.113');
  });

  it('passou do teto do dia: para de gravar e avisa uma vez', async () => {
    const small = await startStack({ origins: GAME, collector: { MAX_EVENTS_DAY: '3' } });
    const w = await small.mf.getWorker('coletor');
    for (let i = 0; i < 3; i++) await w.fetch('https://c.exemplo/e', { method: 'POST', headers: { origin: GAME }, body: JSON.stringify(batch(event('store_open'), event('store_open'))) });
    expect(await small.db.prepare('SELECT COUNT(*) AS n FROM events').first('n')).toBe(2);
    expect(await small.db.prepare("SELECT COUNT(*) AS n FROM notices WHERE kind = 'limit'").first('n')).toBe(1);
    await small.stop();
  });

  it('sinal de jogando tem teto por vez, e sem freio em produção nada entra', async () => {
    const small = await startStack({ origins: GAME, collector: { MAX_PULSES: '3' } });
    const w = await small.mf.getWorker('coletor');
    for (let i = 0; i < 8; i++) await w.fetch('https://c.exemplo/p', { method: 'POST', headers: { origin: GAME } });
    await expect.poll(() => small.db.prepare('SELECT MAX(n) AS n FROM pulses').first('n')).toBe(3);
    await small.stop();
    const open = await startStack({ origins: GAME, collector: { FREIO: '1' }, noLimits: true });
    expect((await (await open.mf.getWorker('coletor')).fetch('https://c.exemplo/p', { method: 'POST', headers: { origin: GAME } })).status).toBe(503);
    await open.stop();
  });

  it('erro que impede de abrir deixa o painel vermelho e agrupa os iguais', async () => {
    const e = (line: number) => event('error', { kind: 'boot', fatal: true, message: 'TypeError: x', where: `abre (index-Ab12Cd34.js:${line}:9)` });
    await post('/e', batch(e(10), e(11)));
    await post('/e', batch(e(99)));
    const h = await home();
    expect(h.bugs).toEqual({ high: 1, medium: 0, low: 0 });
    expect(h.status).toEqual({ level: 'bad', reasons: expect.arrayContaining(['Um bug grave nas últimas 24 horas.']) });
    expect(await count('SELECT n FROM bugs')).toBe(3);
    // Chegou à fila e a porta interna já tentou entregar.
    await expect.poll(() => s.db.prepare("SELECT result FROM notices WHERE kind = 'bug'").first('result')).toBe('sem aparelho');
  });
});
