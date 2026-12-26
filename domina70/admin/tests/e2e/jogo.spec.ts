import { expect, test } from '@playwright/test';
import { OWNER, startStack } from '../../tools/stack.mjs';
import { PANEL, play, PORT, serveGame, shot } from './apoio';

test('sem o "Pode" nada sai; com ele, o primeiro acesso aparece no painel em até 10 segundos', async ({ browser }) => {
  const site = await serveGame();
  const gameUrl = site.url;
  const s = await startStack({ country: 'PT', collectorPort: PORT, origins: gameUrl, assets: PANEL });
  const events = async () => (await s.db.prepare('SELECT name FROM events').all<{ name: string }>()).results.map((r) => r.name);
  s.login(OWNER);
  const panel = await browser.newPage();
  await panel.goto(s.team);
  await expect(panel.getByText('Ninguém chegou ainda')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Atenção' })).toBeVisible();
  await expect(panel.getByRole('button', { name: /Novos/ })).toContainText('sem dados');
  await shot(panel, 'inteiro-vazio');

  const game = await browser.newPage();
  const calls: string[] = [];
  game.on('request', (r) => r.url().includes(`:${PORT}`) && calls.push(r.url()));
  await game.goto(gameUrl);
  const ask = game.getByText('Posso contar esta visita?');
  await expect(ask).toBeVisible();
  await expect(game.getByRole('button', { name: 'Jogar' })).toBeInViewport();
  await game.waitForTimeout(1500);
  await shot(game, 'pergunta');
  expect(calls).toEqual([]);
  expect(await events()).toEqual([]);

  const start = Date.now();
  await game.getByRole('button', { name: 'Pode', exact: true }).click();
  await expect(panel.getByText('Novo jogador, Portugal, computador')).toBeVisible({ timeout: 10_000 });
  const took = (Date.now() - start) / 1000;
  console.log(`primeiro acesso no painel em ${took.toFixed(1)} s`);
  expect(took).toBeLessThan(10);
  await expect(ask).toBeHidden();
  await expect(panel.getByRole('button', { name: /Novos/ })).toContainText('1');
  await expect(panel.getByRole('button', { name: /Jogando agora/ })).toContainText('1');

  // Volta no mesmo aparelho não vira pessoa nova, e a pergunta não se repete.
  await game.reload();
  await expect(game.getByRole('button', { name: 'Jogar' })).toBeVisible();
  await expect(ask).toHaveCount(0);
  await expect.poll(async () => (await events()).filter((n) => n === 'session_start').length, { timeout: 15_000 }).toBe(2);
  expect((await events()).filter((n) => n === 'first_open')).toHaveLength(1);

  // Desligar na pausa para o envio na hora.
  await play(game);
  await expect.poll(async () => (await events()).includes('match_start'), { timeout: 15_000 }).toBe(true);
  await game.keyboard.press('Escape');
  const count = game.getByRole('switch', { name: 'Contagem anônima' });
  await expect(count).toHaveAttribute('aria-checked', 'true');
  await count.click();
  await expect(count).toHaveAttribute('aria-checked', 'false');
  const before = calls.length;
  await game.getByRole('button', { name: 'Sair da partida' }).click();
  await game.getByRole('button', { name: 'Desistir da partida' }).click();
  await game.waitForTimeout(6000);
  expect(calls.length).toBe(before);
  site.close();
  await s.stop();
});
