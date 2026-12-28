/**
 * Confere a versão da loja e a de teste no navegador, cada uma no seu build, sem mexer na pasta `dist`.
 * Uso: node tools/loja-testar.mjs [--porta 5214] [--fotos pasta]
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const PORT = Number(arg('porta', 5214));
const SHOTS = arg('fotos', '');
const AD = /an[úu]ncio|\bads?\b|demonstra|\bdemo\b/i;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const clean = { VITE_CONTA_URL: '', VITE_COLETOR_URL: '', VITE_GOOGLE_CLIENT_ID: '', VITE_CONTA_PREVIA: '', VITE_LOJA: '', VITE_LOJA_CONTATO: '', VITE_LOJA_POLITICA: '' };
const VERSIONS = {
  // A conta de mentira é pedida de propósito nas duas: na da loja ela não pode aparecer nem assim.
  loja: { VITE_LOJA: '1', VITE_CONTA_PREVIA: '1', VITE_LOJA_CONTATO: 'contato@exemplo.com' },
  teste: { VITE_CONTA_PREVIA: '1' },
};

// Sempre toque de dedo: com o mouse, o herói andaria até o ponteiro.
const errors = [];
let step = '';
const ok = (what) => console.log(`ok  ${step}: ${what}`);

async function check(name, page, lang) {
  const store = name === 'loja';
  const text = (sel) => page.locator(sel).innerText();
  const shot = (id) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${lang}-${id}.png` });
  const noAd = async (sel) => assert.doesNotMatch(await text(sel), AD, `${name} ${sel} fala em anúncio`);
  await page.goto(`http://127.0.0.1:${PORT}/?teste`);
  await page.waitForSelector('.vista.done');

  // Conta: na de teste a tela se apresenta; na da loja ela não existe, nem o botão.
  assert.equal(await page.locator('.accounts.on').count(), store ? 0 : 1);
  if (store) {
    await page.locator('.whoami').tap();
    assert.equal(await page.locator('.accounts :is(.guest, .by-mail, .by-google, .google-box)').count(), 0);
    await page.evaluate(() => window.domina.app.accounts.back());
  }
  if (!store) await page.evaluate(() => window.domina.app.accounts.back());
  await shot('inicio');
  ok(store ? 'sem tela nem botão de conta' : 'a prévia da conta continua aparecendo');

  await page.locator('.options').tap();
  assert.equal(await page.locator('.to-privacy').count(), store ? 1 : 0);
  if (store) {
    await page.locator('.to-privacy').tap();
    assert.match(await text('.privacy'), /contato@exemplo\.com/);
    await page.waitForTimeout(500);
    await shot('privacidade');
    await page.locator('.privacy .cta').tap();
    ok('política de privacidade dentro do jogo, e volta para as opções');
  }
  await page.locator('.pausebox .cta').tap();

  for (const tab of ['heroes', 'items', 'offers']) {
    if (!(await page.locator('.shop.on').count())) await page.locator('.open-shop').tap();
    await page.locator(`.shop-tabs [data-tab=${tab}]`).tap();
    assert.equal(await page.locator('.shop-ad').count(), store ? 0 : 1);
    if (store) await noAd('.shop');
    await shot(`loja-${tab}`);
  }
  await page.locator('.shop .back').tap();
  ok(store ? 'loja sem oferta de anúncio nas três abas' : 'a loja continua com a oferta de demonstração');

  // Arma de herói: para no ponto, a carta abre, pega na hora e uma vez só.
  await page.evaluate(() => {
    const { app } = window.domina;
    app.save.matches = 9;
    app.start(3);
    const m = app.current.match;
    const h = m.byId.get(m.empires[0].heroId);
    h.maxHp = h.hp = 1e6;
    for (const id of m.empires.slice(1).map((e) => e.heroId)) Object.assign(m.byId.get(id), { x: 2, y: 2 });
    m.orbs.push({ id: 9001, kind: 'weapon', x: h.x, y: h.y, at: m.tick - 90 });
    window.domina.stage.running = true;
  });
  await page.waitForSelector('.armory.on', { timeout: 20_000 });
  await shot('arma');
  if (store) await noAd('.armory');
  else assert.match(await text('.armory'), AD);
  await page.locator('.armory .watch').tap();
  if (!store) {
    await page.waitForSelector('.ad');
    await page.waitForSelector('.ad', { state: 'detached', timeout: 20_000 });
  }
  await page.waitForFunction(() => window.domina.app.current.match.empires[0].armed, undefined, { timeout: 20_000 });
  assert.equal(await page.locator('.ad').count(), 0);
  ok(store ? 'arma de herói na hora, de graça' : 'arma de herói depois da demonstração');

  // Roda: três voltas por partida, nem uma a mais.
  for (let n = 0; n < 4; n++) {
    const open = await page.evaluate((n) => {
      const { app, stage } = window.domina;
      const m = app.current.match;
      const e = m.empires[0];
      e.spin.readyAt = 0;
      if (e.spin.used < m.cfg.wheel.perMatch) e.spin.open = true;
      stage.running = true;
      app.need = 'house';
      app.openWheel();
      return { open: app.wheel.isOpen, used: e.spin.used, n };
    }, n);
    assert.deepEqual(open, { open: n < 3, used: n, n });
    if (n === 3) break;
    if (n === 1) await shot('roda');
    if (store) await noAd('.fortune');
    else if (n > 0) assert.match(await text('.fortune'), AD);
    await page.locator('.fortune .go').tap();
    if (!store && n > 0) await page.waitForSelector('.ad', { timeout: 5000 });
    if (store) assert.equal(await page.locator('.ad').count(), 0);
    await page.waitForSelector('.fortune .disc[style]', { timeout: 20_000 });
    await page.locator('.fortune .wheel').tap();
    await page.locator('.fortune .take').tap({ timeout: 20_000 });
  }
  ok('roda da sorte: três voltas e nem uma a mais');
}

/** A tela nova da versão da loja cabe em pé pequeno, deitado e no computador: dá para ler tudo e tocar em Pronto. */
async function sizes() {
  for (const [width, height] of [[320, 568], [844, 390], [1280, 720]]) {
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 1000, locale: 'pt-BR' })).newPage();
    await page.goto(`http://127.0.0.1:${PORT}/?teste`);
    await page.waitForSelector('.vista.done');
    await page.locator('.options').tap();
    await page.locator('.to-privacy').tap();
    // O cartão entra aos poucos: a foto espera ele chegar.
    await page.waitForTimeout(500);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tela-${width}x${height}.png` });
    const box = await page.locator('.privacy').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width, `privacidade sai da tela em ${width} x ${height}`);
    await page.locator('.privacy .cta').tap();
    assert.equal(await page.locator('.privacy').count(), 0);
    await page.context().close();
  }
  ok('privacidade em 320 x 568, 844 x 390 e 1280 x 720');
}

/** Depois de aberto, o jogo da loja joga uma partida sem internet e não procura nenhum endereço de fora. */
async function offline() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pt-BR' });
  const page = await ctx.newPage();
  const asked = [];
  page.on('request', (r) => asked.push(r.url()));
  page.on('pageerror', (e) => errors.push(`sem internet: ${e.message}`));
  await page.goto(`http://127.0.0.1:${PORT}/?teste`);
  await page.waitForSelector('.vista.done');
  await ctx.setOffline(true);
  const before = asked.length;
  const tick = await page.evaluate(async () => {
    const { app } = window.domina;
    app.save.matches = 9;
    app.start(3);
    const m = app.current.match;
    for (let i = 0; i < 3000 && !m.over; i++) app.current.advance(1 / 30 + 1e-9, (ev) => window.domina.stage.react(ev));
    await new Promise((r) => setTimeout(r, 1500));
    return m.tick;
  });
  assert.ok(tick > 1000, `a partida parou no passo ${tick}`);
  const out = asked.filter((u) => !/^(data|blob):/.test(u) && !u.startsWith(`http://127.0.0.1:${PORT}/`));
  assert.deepEqual(out, [], 'pediu endereço de fora');
  assert.deepEqual(asked.slice(before).filter((u) => u.startsWith('http')), [], 'pediu arquivo depois de aberto');
  ok(`${Math.round(tick / 30)} s de partida sem internet, sem pedir nada de fora`);
  await ctx.close();
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const [name, env] of Object.entries(VERSIONS)) {
    const dir = `out/loja-teste/${name}`;
    execFileSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { env: { ...process.env, ...clean, VITE_PORTA_TESTE: '1', ...env }, stdio: 'inherit' });
    const server = spawn('node_modules/.bin/vite', ['preview', '--outDir', dir, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
    try {
      for (let i = 0; i < 50 && !(await fetch(`http://127.0.0.1:${PORT}/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200));
      for (const locale of ['pt-BR', 'en-US']) {
        step = `${name} ${locale}`;
        const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale })).newPage();
        page.on('pageerror', (e) => errors.push(`${step}: ${e.message}`));
        await check(name, page, locale.slice(0, 2));
        await page.context().close();
      }
      if (name === 'loja') {
        await sizes();
        await offline();
      }
    } finally {
      server.kill();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(errors, []);
console.log('\nAs duas versões passaram.');
