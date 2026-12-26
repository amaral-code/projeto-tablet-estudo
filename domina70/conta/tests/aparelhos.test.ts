import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Account, maskMail } from '../../src/services/account';
import { cleanProgress, mergeProgress, progressOf, START, type Progress } from '../../src/services/progress';
import { startStack, type Stack } from '../tools/stack.mjs';

let s: Stack;
beforeAll(async () => {
  s = await startStack({ origins: 'http://localhost:5173' });
});
afterAll(() => s.stop());

/** Um celular: memória própria, progresso próprio e uma internet que pode falhar antes ou depois de o servidor gravar. */
function phone(start: Partial<Progress> = {}) {
  const box = new Map<string, string>();
  const net = { up: true, lose: () => false };
  const send = (async (url: string, init: RequestInit) => {
    if (!net.up) throw new Error('sem internet');
    const w = await s.mf.getWorker('conta');
    const r = await w.fetch(url, { method: init.method, headers: { ...(init.headers as object), origin: 'http://localhost:5173' }, body: init.body } as never);
    const text = await r.text();
    if (net.lose()) throw new Error('caiu na volta');
    return new Response(text || null, { status: r.status });
  }) as unknown as typeof fetch;
  const have = { ...progressOf(START), ...start };
  const make = () => {
    const a = new Account('https://conta.exemplo', undefined, false, { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) }, send);
    a.progress = { get: () => progressOf(have), set: (p) => void Object.assign(have, p) };
    return a;
  };
  return { net, have, box, make };
}
async function enter(a: Account, mail: string) {
  await s.db.prepare('UPDATE codes SET last = 0, sent = 1').run();
  expect(await a.askCode(mail, 'pt')).toEqual({ ok: true });
  expect(await a.enterCode(mail, s.mails[0].code)).toEqual({ ok: true });
}
const someone = () => `${randomUUID().slice(0, 8)}@exemplo.com`;

describe('conta em vários aparelhos', () => {
  it('quem já jogava sem conta leva tudo, e o segundo aparelho recebe', async () => {
    const mail = someone();
    const a = phone({ gold: 300, owned: ['novato-0', 'maga-0'], hero: 'maga', matches: 4, best: 0.4 });
    const one = a.make();
    await enter(one, mail);
    expect(one).toMatchObject({ inside: true, safe: true, asked: true });
    const b = phone({ gold: 50, matches: 1 });
    await enter(b.make(), mail);
    expect(b.have).toMatchObject({ gold: 350, matches: 5, best: 0.4, owned: ['novato-0', 'maga-0'] });
    await one.sync(true);
    expect(a.have).toMatchObject({ gold: 350, matches: 5, hero: 'maga' });
  });

  it('sem internet o jogo segue, e depois tudo se junta sem perder nem repetir', async () => {
    const mail = someone();
    const [a, b] = [phone(), phone()];
    const [one, two] = [a.make(), b.make()];
    await enter(one, mail);
    await enter(two, mail);
    a.net.up = b.net.up = false;
    a.have.gold += 120;
    b.have.gold += 80;
    b.have.owned.push('maga-0');
    expect(await one.sync(false)).toBe(false);
    expect(one).toMatchObject({ inside: true, safe: false });
    expect(await two.sync(false)).toBe(false);
    a.net.up = b.net.up = true;
    // Fechou e abriu o jogo no meio disso.
    const again = a.make();
    await again.sync(true);
    await two.sync(true);
    await again.sync(true);
    expect(a.have.gold).toBe(200);
    expect(b.have.gold).toBe(200);
    expect(a.have.owned).toEqual(['novato-0', 'maga-0']);
  });

  it('resposta perdida, app fechado e três aparelhos ao mesmo tempo: a soma do ouro fecha', async () => {
    const mail = someone();
    let seed = 7;
    const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const phones = [phone(), phone(), phone()];
    const on = phones.map((p) => p.make());
    for (const a of on) await enter(a, mail);
    for (const p of phones) p.net.lose = () => luck() < 0.35;
    let total = 0;
    for (let i = 0; i < 90; i++) {
      const k = Math.floor(luck() * 3);
      const n = luck() < 0.3 && phones[k].have.gold >= 40 ? -40 : 1 + Math.floor(luck() * 60);
      phones[k].have.gold += n;
      phones[k].have.matches++;
      total += n;
      if (luck() < 0.2) on[k] = phones[k].make();
      if (luck() < 0.7) await Promise.all(on.map((a) => (luck() < 0.6 ? a.sync(luck() < 0.5) : null)));
    }
    for (const p of phones) p.net.lose = () => false;
    for (let i = 0; i < 2; i++) for (const a of on) expect(await a.sync(true)).toBe(true);
    for (const p of phones) expect(p.have).toMatchObject({ gold: total, matches: 90 });
  });

  it('sair só com tudo guardado; o aparelho volta ao começo e entrar de novo traz de volta', async () => {
    const mail = someone();
    const a = phone({ gold: 500 });
    const one = a.make();
    await enter(one, mail);
    a.have.gold = 640;
    a.net.up = false;
    expect(await one.leave()).toBe(false);
    expect(a.have.gold).toBe(640);
    a.net.up = true;
    expect(await one.leave()).toBe(true);
    expect(a.have).toEqual(START);
    expect(one).toMatchObject({ inside: false, asked: true });
    await enter(one, mail);
    expect(a.have.gold).toBe(640);
  });

  it('entrada vencida: nada se perde, e voltar à mesma conta não soma duas vezes', async () => {
    const mail = someone();
    const a = phone({ gold: 200 });
    const one = a.make();
    await enter(one, mail);
    await s.db.prepare('DELETE FROM sessions').run();
    a.have.gold = 260;
    expect(await one.sync(false)).toBe(false);
    expect(one).toMatchObject({ inside: false, lapsed: true });
    expect(a.have.gold).toBe(260);
    await enter(a.make(), mail);
    expect(a.have.gold).toBe(260);
  });

  it('apagar a conta deixa o aparelho como está', async () => {
    const a = phone({ gold: 90 });
    const one = a.make();
    await enter(one, someone());
    expect(await one.erase()).toBe(true);
    expect(a.have.gold).toBe(90);
    expect(one.inside).toBe(false);
    expect(await s.db.prepare("SELECT count(*) AS n FROM players WHERE save LIKE '%\"gold\":90,%'").first('n')).toBe(0);
  });

  it('erros de quem digita viram recados, não travas', async () => {
    const a = phone().make();
    const mail = someone();
    expect(await a.askCode('sem-arroba', 'pt')).toMatchObject({ why: 'badMail' });
    await a.askCode(mail, 'pt');
    expect(await a.askCode(mail, 'pt')).toMatchObject({ why: 'wait' });
    const { code } = s.mails[0];
    expect(await a.enterCode(mail, code === '123456' ? '654321' : '123456')).toMatchObject({ why: 'badCode', left: 4 });
    expect(await a.enterGoogle('inventado')).toMatchObject({ why: 'google' });
    expect(a).toMatchObject({ inside: false, asked: false });
  });
});

describe('sem servidor', () => {
  it('fica desligada, não chama ninguém e aguenta memória estragada', async () => {
    let calls = 0;
    const count = (async () => (calls++, new Response())) as unknown as typeof fetch;
    const off = new Account(undefined, undefined, false, { getItem: () => '{estragado', setItem: () => {} }, count);
    off.progress = { get: () => progressOf(START), set: () => {} };
    off.start();
    off.touched();
    expect(off).toMatchObject({ mode: 'off', inside: false, lapsed: false });
    expect(new Account(undefined, undefined, true, null, count).mode).toBe('preview');
    expect(calls).toBe(0);
  });

  it('o e-mail guardado no aparelho é tapado', () => {
    expect(maskMail('Fulana@Exemplo.com')).toBe('fu•••@exemplo.com');
    expect(maskMail('ab@x.com')).toBe('a•••@x.com');
  });

  it('o inventário de consumíveis vai junto: compra num, gasta no outro, e a conta fecha', async () => {
    const mail = someone();
    const [a, b] = [phone({ items: { pocao: 3 } }), phone()];
    const [one, two] = [a.make(), b.make()];
    await enter(one, mail);
    await enter(two, mail);
    expect(b.have.items).toEqual({ pocao: 3 });
    a.net.up = b.net.up = false;
    a.have.items = { pocao: 1, isca: 2 };
    b.have.items = { pocao: 2 };
    a.net.up = b.net.up = true;
    await one.sync(true);
    await two.sync(true);
    await one.sync(true);
    // Dois gastos num aparelho e um no outro: das três poções não sobra nenhuma.
    expect(a.have.items).toEqual({ isca: 2 });
    expect(b.have.items).toEqual({ isca: 2 });
  });

  it('conta de antes dos consumíveis abre com o inventário vazio, e lixo não entra', () => {
    const old = JSON.parse(JSON.stringify({ ...progressOf(START), gold: 7 })) as Record<string, unknown>;
    delete old.items;
    expect(cleanProgress(old)).toMatchObject({ gold: 7, items: {} });
    expect(cleanProgress({ ...old, items: { pocao: 2, isca: -1, bolha: 1.5, '<b>': 4, cesta: 1e99, __proto__: 3 } })!.items).toEqual({ pocao: 2 });
  });

  it('gastar nos dois aparelhos nunca deixa ouro negativo', () => {
    const base = { ...progressOf(START), gold: 100 };
    expect(mergeProgress(base, { ...base, gold: 0 }, { ...base, gold: 20 }).gold).toBe(0);
  });
});
