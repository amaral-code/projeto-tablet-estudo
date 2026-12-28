import { generateKeyPair } from 'jose';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { START, type Progress } from '../../src/services/progress';
import { startStack, type Stack } from '../tools/stack.mjs';

let s: Stack;
const GAME = 'https://localhost';
beforeAll(async () => {
  s = await startStack({ origins: `${GAME}, http://127.0.0.1:4173` });
});
afterAll(() => s.stop());

async function call(route: string, body?: unknown, token?: string, headers: Record<string, string> = {}, where = s) {
  const [method, path] = route.split(' ');
  const w = await where.mf.getWorker('conta');
  const r = await w.fetch(`https://conta.exemplo${path}`, {
    method,
    headers: { origin: GAME, 'cf-connecting-ip': '10.0.0.1', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  } as never);
  const text = await r.text();
  return { status: r.status, headers: r.headers, data: (text ? JSON.parse(text) : null) as any };
}
let n = 0;
const someone = () => `pessoa${++n}@exemplo.com`;
/** Faz o tempo passar para aquele e-mail: o servidor usa o relógio de verdade. */
const age = (ms: number) => s.db.prepare('UPDATE codes SET last = last - ?1, since = since - ?1, expires = expires - ?1').bind(ms).run();
async function enter(mail = someone()) {
  await call('POST /codigo', { mail });
  return (await call('POST /entrar', { mail, code: s.mails[0].code })).data as { token: string; player: string; rev: number; save: Progress | null };
}
const rich: Progress = { ...START, gold: 900, owned: ['novato-0', 'maga-0', 'maga-2'], hero: 'maga', outfit: 2, matches: 9, wins: 3, best: 0.61 };
const put = (token: string, rev: number, save: unknown, op: string = randomUUID()) => call('PUT /progresso', { rev, op, save }, token);

describe('código por e-mail', () => {
  it('chega, entra uma vez só e leva sempre à mesma conta', async () => {
    const mail = someone();
    expect((await call('POST /codigo', { mail, lang: 'pt' })).status).toBe(204);
    expect(s.mails[0]).toMatchObject({ to: mail, subject: expect.stringContaining('é o seu código') });
    const { code } = s.mails[0];
    const first = await call('POST /entrar', { mail: ` ${mail.toUpperCase()} `, code });
    expect(first).toMatchObject({ status: 200, data: { rev: 0, save: null, token: expect.stringMatching(/^[0-9a-f]{64}$/) } });
    expect((await call('POST /entrar', { mail, code })).status, 'usado').toBe(410);
    await age(61_000);
    await call('POST /codigo', { mail, lang: 'en' });
    expect(s.mails[0].subject).toContain('is your Terraboom code');
    const again = await call('POST /entrar', { mail, code: s.mails[0].code });
    expect(again.data.player).toBe(first.data.player);
    expect(again.data.token).not.toBe(first.data.token);
  });

  it('cinco erros queimam o código, mesmo com o certo depois ou tudo ao mesmo tempo', async () => {
    const mail = someone();
    await call('POST /codigo', { mail });
    const { code } = s.mails[0];
    const wrong = code === '000000' ? '111111' : '000000';
    const all = await Promise.all(Array.from({ length: 9 }, () => call('POST /entrar', { mail, code: wrong })));
    expect(all.filter((r) => r.status === 401).map((r) => r.data.left).sort()).toEqual([0, 1, 2, 3, 4]);
    expect(all.filter((r) => r.status === 410)).toHaveLength(4);
    expect((await call('POST /entrar', { mail, code })).status).toBe(410);
  });

  it('o mesmo código certo, mandado duas vezes juntas, entra uma', async () => {
    const mail = someone();
    await call('POST /codigo', { mail });
    const all = await Promise.all([1, 2, 3].map(() => call('POST /entrar', { mail, code: s.mails[0].code })));
    expect(all.map((r) => r.status).sort()).toEqual([200, 410, 410]);
  });

  it('vence em 10 minutos e não serve para outro e-mail', async () => {
    const [a, b] = [someone(), someone()];
    await call('POST /codigo', { mail: a });
    const { code } = s.mails[0];
    expect((await call('POST /entrar', { mail: b, code })).status).toBe(410);
    await age(10 * 60_000 + 1);
    expect((await call('POST /entrar', { mail: a, code })).status).toBe(410);
  });

  it('um por minuto e cinco por hora, para ninguém lotar a caixa dos outros', async () => {
    const mail = someone();
    expect((await call('POST /codigo', { mail })).status).toBe(204);
    const early = await call('POST /codigo', { mail });
    expect(early.status).toBe(429);
    expect(early.data.wait).toBeGreaterThan(50);
    for (let i = 0; i < 4; i++) {
      await age(61_000);
      expect((await call('POST /codigo', { mail })).status).toBe(204);
    }
    await age(61_000);
    const sixth = await call('POST /codigo', { mail });
    expect(sixth.status).toBe(429);
    expect(sixth.data.wait).toBeGreaterThan(3000);
    await age(3_600_000);
    expect((await call('POST /codigo', { mail })).status).toBe(204);
  });

  it('correio fora do ar: avisa, e dá para tentar de novo na hora', async () => {
    const mail = someone();
    s.post.down = true;
    expect((await call('POST /codigo', { mail })).status).toBe(502);
    s.post.down = false;
    expect((await call('POST /codigo', { mail })).status).toBe(204);
  });

  it('recusa o que não é e-mail nem código', async () => {
    for (const mail of ['', 'a', 'a@b', 'a b@c.com', 'a@c.com,b@c.com', 'a@c.com\nbcc: x@y.com', '<a@c.com>', 'a@-c.com', `${'a'.repeat(70)}@c.com`, 5, null, ['a@c.com']]) expect((await call('POST /codigo', { mail })).status, String(mail)).toBe(400);
    for (const code of ['', '12345', '1234567', 'abcdef', 123456, null]) expect((await call('POST /entrar', { mail: 'a@c.com', code })).status, String(code)).toBe(400);
    expect((await call('POST /codigo', 'isto não é json')).status).toBe(400);
    expect((await call('POST /codigo', `"${'x'.repeat(30_000)}"`)).status).toBe(413);
  });
});

describe('Google', () => {
  it('entra, volta à mesma conta e junta com a do mesmo e-mail do Gmail', async () => {
    const mail = `alguem${randomUUID().slice(0, 6)}@gmail.com`;
    const byMail = await enter(mail);
    const g = await call('POST /google', { credential: await s.badge({ sub: 'g-1', email: mail }) });
    expect(g.status).toBe(200);
    expect(g.data.player).toBe(byMail.player);
    // Trocou o e-mail no Google: continua sendo a mesma pessoa.
    expect((await call('POST /google', { credential: await s.badge({ sub: 'g-1', email: 'novo@gmail.com' }) })).data.player).toBe(byMail.player);
  });

  it('não junta e-mail de fora do Google nem e-mail não confirmado', async () => {
    const mail = someone();
    const mine = await enter(mail);
    for (const [sub, extra] of [['g-2', {}], ['g-3', { email_verified: false }]] as const) {
      const g = await call('POST /google', { credential: await s.badge({ sub, email: mail, ...extra }) });
      expect(g.status).toBe(200);
      expect(g.data.player).not.toBe(mine.player);
    }
  });

  it('crachá errado fica de fora', async () => {
    const other = await generateKeyPair('RS256');
    const who = { sub: 'g-9', email: 'x@gmail.com' };
    const bad = {
      'assinatura falsa': await s.badge(who, { key: other.privateKey }),
      'de outro aplicativo': await s.badge(who, { aud: 'outro.apps.googleusercontent.com' }),
      'de outro emissor': await s.badge(who, { iss: 'https://contas.exemplo' }),
      vencido: await s.badge(who, { exp: Math.floor(Date.now() / 1000) - 60 }),
      'sem número': await s.badge({ email: 'x@gmail.com' }),
      inventado: 'abc.def.ghi',
    };
    for (const [what, credential] of Object.entries(bad)) expect((await call('POST /google', { credential })).status, what).toBe(401);
  });
});

describe('progresso', () => {
  it('guarda e devolve em outro aparelho', async () => {
    const mail = someone();
    const a = await enter(mail);
    expect((await put(a.token, 0, rich)).data).toEqual({ rev: 1 });
    await age(61_000);
    const b = await enter(mail);
    expect(b).toMatchObject({ rev: 1, save: rich });
    expect((await call('GET /progresso', undefined, a.token)).data).toEqual({ rev: 1, save: rich });
  });

  it('gravar por cima do que não viu é recusado, e o mesmo pedido repetido é reconhecido', async () => {
    const a = await enter();
    const op = randomUUID();
    expect((await put(a.token, 0, rich, op)).status).toBe(200);
    expect((await put(a.token, 0, rich, op)).data).toEqual({ rev: 1, save: rich, done: true });
    expect((await put(a.token, 0, START)).data).toEqual({ rev: 1, save: rich, done: false });
    const all = await Promise.all([1, 2, 3, 4].map((gold) => put(a.token, 1, { ...rich, gold })));
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
  });

  it('recusa progresso fora do formato', async () => {
    const a = await enter();
    for (const bad of [null, {}, { ...rich, gold: -1 }, { ...rich, gold: 1.5 }, { ...rich, gold: 1e12 }, { ...rich, best: 2 }, { ...rich, owned: ['<b>'] }, { ...rich, owned: Array(401).fill('maga-0') }, { ...rich, hero: '../x' }]) {
      expect((await put(a.token, 0, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    await put(a.token, 0, { ...rich, nome: 'Fulana', email: 'a@b.com' });
    expect((await call('GET /progresso', undefined, a.token)).data.save).toEqual(rich);
  });
});

describe('quem pode', () => {
  it('sem entrada válida, nada', async () => {
    for (const route of ['GET /progresso', 'PUT /progresso', 'DELETE /sessao', 'DELETE /conta']) {
      for (const token of [undefined, 'a'.repeat(64), 'curto']) expect((await call(route, route.startsWith('PUT') ? {} : undefined, token)).status, route).toBe(401);
    }
  });

  it('sair fecha só aquele aparelho; apagar leva tudo embora', async () => {
    const mail = someone();
    const a = await enter(mail);
    await put(a.token, 0, rich);
    await age(61_000);
    const b = await enter(mail);
    expect((await call('DELETE /sessao', undefined, b.token)).status).toBe(204);
    expect((await call('GET /progresso', undefined, b.token)).status).toBe(401);
    expect((await call('GET /progresso', undefined, a.token)).status).toBe(200);
    expect((await call('DELETE /conta', undefined, a.token)).status).toBe(204);
    expect((await call('GET /progresso', undefined, a.token)).status).toBe(401);
    for (const table of ['players WHERE id', 'logins WHERE player', 'sessions WHERE player']) expect(await s.db.prepare(`SELECT count(*) AS n FROM ${table} = ?`).bind(a.player).first('n'), table).toBe(0);
    const c = await enter(mail);
    expect(c.player).not.toBe(a.player);
    expect(c.save).toBeNull();
  });

  it('só o jogo conversa com ele', async () => {
    expect((await call('POST /codigo', { mail: someone() }, undefined, { origin: 'http://localhost:9999' })).status).toBe(403);
    const pre = await call('OPTIONS /progresso');
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe(GAME);
    expect((await call('GET /nada', undefined, (await enter()).token)).status).toBe(404);
  });

  it('o banco não guarda e-mail, código, entrada nem IP que dê para ler', async () => {
    const mail = 'segredo.da.pessoa@gmail.com';
    const a = await enter(mail);
    await call('POST /google', { credential: await s.badge({ sub: 'numero-do-google-77', email: mail, name: 'Fulana de Tal' }) });
    let all = '';
    for (const t of ['players', 'logins', 'sessions', 'codes', 'mails']) all += JSON.stringify((await s.db.prepare(`SELECT * FROM ${t}`).all()).results);
    for (const secret of [mail, 'segredo', 'numero-do-google-77', 'Fulana', a.token, '10.0.0.1']) expect(all, secret).not.toContain(secret);
  });
});

describe('proteções', () => {
  it('sem chave secreta, ninguém entra', async () => {
    const empty = await startStack({ origins: GAME, env: { HASH_KEY: '' } });
    expect((await call('POST /codigo', { mail: someone() }, undefined, {}, empty)).status).toBe(503);
    await empty.stop();
  });

  it('excesso de pedidos do mesmo lugar e teto de e-mails do dia', async () => {
    const tight = await startStack({ origins: GAME, limit: 4, env: { MAX_MAILS_DAY: '3' } });
    const all = [];
    for (let i = 0; i < 6; i++) all.push((await call('POST /codigo', { mail: someone() }, undefined, {}, tight)).status);
    expect(all).toEqual([204, 204, 502, 502, 429, 429]);
    expect(tight.mails).toHaveLength(2);
    await tight.stop();
  });

  it('endereços inventados não gastam a parte de quem já tem conta', async () => {
    const small = await startStack({ origins: GAME, env: { MAX_MAILS_DAY: '6' } });
    const mail = someone();
    expect((await call('POST /codigo', { mail }, undefined, {}, small)).status).toBe(204);
    expect((await call('POST /entrar', { mail, code: small.mails[0].code }, undefined, {}, small)).status).toBe(200);
    const all = [];
    for (let i = 0; i < 6; i++) all.push((await call('POST /codigo', { mail: someone() }, undefined, {}, small)).status);
    expect(all).toEqual([204, 204, 204, 502, 502, 502]);
    await small.db.prepare('UPDATE codes SET last = 0').run();
    expect((await call('POST /codigo', { mail }, undefined, {}, small)).status).toBe(204);
    await small.stop();
  });

  it('em produção, sem os freios ligados ninguém entra', async () => {
    const open = await startStack({ origins: GAME, env: { FREIO: '1' }, noLimits: true });
    expect((await call('POST /codigo', { mail: someone() }, undefined, {}, open)).status).toBe(503);
    await open.stop();
  });

  it('pedir código tem freio próprio, e não trava quem já está digitando o seu', async () => {
    const tight = await startStack({ origins: GAME, limitMail: 3 });
    const all = [];
    for (let i = 0; i < 5; i++) all.push((await call('POST /codigo', { mail: someone() }, undefined, {}, tight)).status);
    expect(all).toEqual([204, 204, 204, 429, 429]);
    expect((await call('POST /entrar', { mail: tight.mails[0].to, code: tight.mails[0].code }, undefined, {}, tight)).status).toBe(200);
    // Outra pessoa, de outro lugar, continua conseguindo.
    expect((await call('POST /codigo', { mail: someone() }, undefined, { 'cf-connecting-ip': '10.0.0.2' }, tight)).status).toBe(204);
    await tight.stop();
  });

  it('dez aparelhos por conta: o seguinte tira o mais antigo', async () => {
    const mail = someone();
    const first = await enter(mail);
    const tokens = [];
    for (let i = 0; i < 10; i++) {
      await age(3_700_000);
      tokens.push((await enter(mail)).token);
    }
    expect((await call('GET /progresso', undefined, first.token)).status).toBe(401);
    for (const t of tokens) expect((await call('GET /progresso', undefined, t)).status).toBe(200);
  });

  it('a faxina do dia joga fora só o que venceu', async () => {
    const mail = someone();
    const a = await enter(mail);
    await s.db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind('velha', a.player, 5).run();
    await age(48 * 3_600_000);
    await (await s.mf.getWorker('conta')).scheduled({ cron: '17 6 * * *' });
    expect(await s.db.prepare('SELECT count(*) AS n FROM codes').first('n')).toBe(0);
    expect(await s.db.prepare("SELECT count(*) AS n FROM sessions WHERE token = 'velha'").first('n')).toBe(0);
    expect((await call('GET /progresso', undefined, a.token)).status).toBe(200);
  });
});

describe('conta de quem é dono do jogo', () => {
  it('só a conta do e-mail cadastrado em segredo vem liberada; as outras, não', async () => {
    const boss = someone();
    const own = await startStack({ origins: GAME, env: { DONOS: ` ${boss.toUpperCase()} , lixo` } });
    const join = async (mail: string) => {
      await call('POST /codigo', { mail }, undefined, {}, own);
      return (await call('POST /entrar', { mail, code: own.mails[0].code }, undefined, {}, own)).data;
    };
    const [a, b] = [await join(boss), await join(someone())];
    expect(a.owner).toBe(true);
    expect(b).not.toHaveProperty('owner');
    expect((await call('GET /progresso', undefined, a.token, {}, own)).data.owner).toBe(true);
    expect((await call('GET /progresso', undefined, b.token, {}, own)).data).not.toHaveProperty('owner');
    // Pedir não adianta: quem diz é o servidor.
    await call('PUT /progresso', { rev: 0, op: randomUUID(), save: rich, owner: true }, b.token, {}, own);
    expect((await call('GET /progresso', undefined, b.token, {}, own)).data).not.toHaveProperty('owner');
    await own.stop();
  });
});
