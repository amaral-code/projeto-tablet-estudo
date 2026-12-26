import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { OWNER, startStack, type Stack } from '../../tools/stack.mjs';
import { PANEL, play, PORT, serveGame, shot } from './apoio';

test.describe.configure({ mode: 'serial' });
let s: Stack;
test.beforeAll(async () => {
  s = await startStack({ country: 'PT', origins: 'http://127.0.0.1:4173', assets: PANEL });
  const body = JSON.stringify({ v: 1, app: '0.2.0', platform: 'computador', events: [{ id: randomUUID(), name: 'first_open', age: 0, data: {} }] });
  const r = await fetch(`${s.collectorUrl}/e`, { method: 'POST', headers: { origin: 'http://127.0.0.1:4173' }, body });
  expect(r.status).toBe(204);
});
test.afterAll(() => s?.stop());

test('outra pessoa com o link não entra', async ({ page }) => {
  expect((await page.goto(s.team))!.status()).toBe(403);
  expect((await page.goto(`${s.team}/entrar?email=outra@exemplo.local`))!.status()).toBe(403);
  await expect(page.locator('body')).toHaveText('Acesso negado.');
  await shot(page, 'negado');
  for (const path of ['/api/home', '/manifest.webmanifest', '/icone-192.png']) expect((await page.request.get(s.team + path)).status()).toBe(403);
});

test('avisos: ligar e desligar fica salvo e vai para o histórico; o aviso aparece no aparelho', async ({ browser }) => {
  s.login(OWNER);
  const context = await browser.newContext({ permissions: ['notifications'], viewport: { width: 390, height: 844 }, baseURL: s.team });
  const page = await context.newPage();
  await page.goto('/#more');
  await expect(page.getByText('Falta criar as chaves no servidor.')).toBeVisible();
  const toggle = page.getByRole('switch', { name: 'País novo' });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(page.getByText('Desligou o aviso: país novo')).toBeVisible();
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await shot(page, 'inteiro-mais');

  // Entrega um push ao navegador do mesmo jeito que o serviço de push entregaria.
  const cdp = await context.newCDPSession(page);
  const id = new Promise<string>((ok) => cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => e.registrations[0] && ok(e.registrations[0].registrationId)));
  await cdp.send('ServiceWorker.enable');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: s.team, registrationId: await id, data: JSON.stringify({ id: 'player:x', title: 'Novo jogador', body: 'Brasil, Android' }) });
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => `${n.title}: ${n.body}`))).toEqual(['Novo jogador: Brasil, Android']);
});

test('modo exemplo é marcado em toda tela e não chama o servidor', async ({ page }) => {
  s.login(OWNER);
  await page.goto(`${s.team}/#more`);
  await page.getByRole('switch', { name: 'Modo exemplo' }).click();
  await expect(page.getByText('Nada aqui é real.')).toBeVisible();
  const calls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/') && calls.push(r.url()));
  for (const name of ['Início', 'Dinheiro', 'Jogadores', 'Bugs', 'Atualizações', 'Mais']) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByText('Nada aqui é real.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot(page, `exemplo-${name}`);
  }
  await page.getByRole('link', { name: 'Início' }).click();
  await page.waitForTimeout(4500);
  await shot(page, 'inteiro-exemplo');
  await page.setViewportSize({ width: 1280, height: 860 });
  await shot(page, 'computador');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot(page, 'inteiro-exemplo-escuro');
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: 'Ver os números reais' }).click();
  await expect(page.getByText('Novo jogador, Portugal, computador')).toBeVisible();
});

test('servidor fora do ar: o jogo joga, o painel avisa e guarda a hora dos números', async ({ browser }) => {
  s.login(OWNER);
  const panel = await browser.newPage();
  await panel.goto(s.team);
  await expect(panel.getByText('Novo jogador, Portugal, computador')).toBeVisible();
  await s.mf.dispose();
  await expect(panel.getByRole('alert')).toContainText('Sem conexão com o servidor. Os números são de', { timeout: 15_000 });
  await shot(panel, 'sem-conexao');

  const game = await browser.newPage();
  const errors: string[] = [];
  game.on('pageerror', (e) => errors.push(e.message));
  // O outro arquivo de teste pode estar com o coletor ligado: aqui ele não existe.
  await game.route(new RegExp(`:${PORT}/`), (r) => r.abort('connectionrefused'));
  const site = await serveGame();
  await game.goto(`${site.url}/?teste`);
  await game.getByRole('button', { name: 'Pode', exact: true }).click();
  await play(game);
  const tick = () => game.evaluate(() => (window as unknown as { domina: { app: { current: { match: { tick: number } } } } }).domina.app.current.match.tick);
  const t0 = await tick();
  // Sem placa de vídeo o jogo anda devagar: o que importa é que ele não para.
  await expect.poll(tick, { timeout: 15_000 }).toBeGreaterThan(t0 + 20);
  expect(errors).toEqual([]);
  const kept = await game.evaluate(() => (JSON.parse(localStorage.getItem('domina80-contagem')!) as { queue: { name: string }[] }).queue.map((e) => e.name));
  expect(kept).toEqual(expect.arrayContaining(['first_open', 'session_start', 'match_start']));
  site.close();
});
