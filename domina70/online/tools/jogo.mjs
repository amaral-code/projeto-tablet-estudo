// O jogo de verdade no navegador, duas pessoas por vez: pelo servidor (cai e volta) e pela mesa do link de teste.
// Precisa do servidor (npm run local), do jogo ligado a ele e de outro sem servidor com VITE_CONTA_PREVIA=1.
// Uso: node tools/jogo.mjs http://127.0.0.1:5330 http://127.0.0.1:5331 [pasta das fotos]
// Só o servidor publicado: jogo montado com VITE_ONLINE_URL e servido em http://localhost:5173, e `-` no lugar do segundo endereço.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [url, linkUrl, dir] = process.argv.slice(2).map((x) => (x === '-' ? '' : x));
// Servidor na internet: passa pelo mesmo caminho de rede do computador.
const proxy = process.env.HTTPS_PROXY;
const b = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } } : {});
const errors = [];
const state = () => {
  const s = window.domina.app.current;
  return { seat: s.seat, tick: s.match.tick, alone: s.alone, person: s.person, seed: s.plan.seed, room: s.link.known * 3 - s.match.tick };
};
// A sala do link, imitada entre duas abas, com um recado perdido a cada quinze.
const fakeRoom = () => {
  const me = Math.random().toString(36);
  const chan = new BroadcastChannel('sala');
  let n = 0;
  window.recados = () => n;
  const room = {
    emit: async (topic, data) => {
      if (JSON.stringify(data).length > 4096) throw new Error('grande demais');
      if (++n % 15) chan.postMessage({ topic, data, me });
    },
    on: (topic, fn) => {
      const f = (e) => e.data.topic === topic && fn({ peer: e.data.me, sameTab: false, data: e.data.data });
      chan.addEventListener('message', f);
      return () => chan.removeEventListener('message', f);
    },
  };
  window.claude = { use: async () => room };
};
async function open(ctx, base = url) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`${base}/?teste`, { timeout: 60000 });
  await p.waitForFunction(() => window.domina && document.querySelector('.title.on .net'), null, { timeout: 60000 });
  return p;
}
async function enter(p, region) {
  await p.locator('.net').dispatchEvent('click');
  // Sem nome guardado, o cartão do nome vem antes: volta com a sugestão.
  if (await p.locator('.accounts.on').count()) await p.keyboard.press('Escape');
  const keys = p.locator('.steer .keys');
  if (await keys.count()) await keys.dispatchEvent('click');
  await p.locator(`.netbox [data-r=${region}]`).dispatchEvent('click');
  await p.locator('.netbox .go').dispatchEvent('click');
}
const going = (p, tick) => p.waitForFunction((t) => window.domina.app.state === 'playing' && window.domina.app.current.match.tick > t, tick, { timeout: 45000 });
/** A mesma conta no mesmo passo: lê as impressões que cada aparelho mandou para comparar. */
const spy = (p) => p.evaluate(() => {
  const { link } = window.domina.app.current;
  window.contas = {};
  const old = link.check.bind(link);
  link.check = (n, h) => ((window.contas[n] = h), old(n, h));
});
const agree = async (pages) => {
  const all = await Promise.all(pages.map((p) => p.evaluate(() => window.contas)));
  const both = Object.keys(all[0]).filter((n) => n in all[1]);
  assert.ok(both.length > 0, 'nenhuma conta para comparar');
  for (const n of both) assert.equal(all[0][n], all[1][n], `rodada ${n}`);
  return both.length;
};

async function byServer() {
  const [c1, c2] = await Promise.all([b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), b.newContext({ viewport: { width: 1280, height: 720 } })]);
  const [a, d] = await Promise.all([open(c1), open(c2)]);
  await Promise.all([enter(a, 'weur'), enter(d, 'weur')]);
  await Promise.all([going(a, 5), going(d, 5)]);
  await Promise.all([spy(a), spy(d)]);
  const [x, y] = await Promise.all([a.evaluate(state), d.evaluate(state)]);
  assert.equal(x.seed, y.seed);
  assert.notEqual(x.seat, y.seat);
  await d.keyboard.down('KeyA');
  await a.waitForTimeout(5000);
  await d.keyboard.up('KeyA');
  // O computador fica sem rede: a ligação cai, o lugar passa ao computador, e na volta ele alcança a partida.
  await d.evaluate(() => window.domina.app.current.link.wire.ws.close());
  await d.waitForTimeout(300);
  await a.waitForTimeout(6000);
  const z = await d.evaluate(state);
  assert.equal(z.alone, false);
  assert.ok(z.room < 60, `ficou para trás: ${z.room}`);
  assert.deepEqual((await a.evaluate(state)).person, z.person);
  const n = await agree([a, d]);
  if (dir) await a.screenshot({ path: `${dir}/servidor.png` });
  // Quem sai pelo menu deixa o outro jogando.
  await d.keyboard.press('Escape');
  await d.locator('.pausebox .give-up').click();
  await d.waitForFunction(() => window.domina.app.state === 'title');
  await a.waitForFunction(() => window.domina.app.current.person.filter(Boolean).length === 1, null, { timeout: 5000 });
  console.log(`servidor: ok, ${n} contas iguais`);
}
async function byLink() {
  const c = await b.newContext({ viewport: { width: 700, height: 700 } });
  await c.addInitScript(fakeRoom);
  const [a, d] = await Promise.all([open(c, linkUrl), open(c, linkUrl)]);
  await Promise.all([enter(a, 'sam'), enter(d, 'sam')]);
  await Promise.all([going(a, 5), going(d, 5)]);
  await Promise.all([spy(a), spy(d)]);
  assert.equal((await a.evaluate(state)).seed, (await d.evaluate(state)).seed);
  const before = await a.evaluate(() => window.recados());
  await a.waitForTimeout(12000);
  const rate = ((await a.evaluate(() => window.recados())) - before) / 12;
  const n = await agree([a, d]);
  console.log(`mesa do link: ok, ${n} contas iguais, ${rate.toFixed(1)} recados por segundo`);
}
try {
  await Promise.all([byServer(), linkUrl ? byLink() : null]);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
