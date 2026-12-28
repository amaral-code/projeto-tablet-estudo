import { expect, test } from '@playwright/test';

test('o jogo pronto abre, joga, guarda e volta, sem porta de teste e sem nenhum erro', async ({ page }) => {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(e.message));
  // Inclui o que a lista de permissões da página barrar.
  page.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
  page.on('requestfailed', (r) => bad.push(`falhou: ${r.url()}`));
  const out: string[] = [];
  page.on('request', (r) => !/^(http:\/\/127\.0\.0\.1:4174\/|data:|blob:)/.test(r.url()) && out.push(r.url()));

  await page.goto('/?teste');
  await expect(page.locator('.title.on')).toBeVisible();
  expect(await page.evaluate(() => 'domina' in window)).toBe(false);

  // Primeira visita: o cartão do nome abre sozinho e já traz uma sugestão.
  await expect(page.locator('.accounts.on')).toBeVisible();
  await page.locator('.accounts .done').click();
  await expect(page.locator('.accounts.on')).toBeHidden();

  await page.locator('.play').dispatchEvent('click');
  // A cena de entrada passa primeiro: um toque pula.
  await expect(page.locator('.trip.on')).toBeVisible();
  await page.locator('.trip.on').click();
  await expect(page.locator('.meet.on')).toBeVisible();
  await page.locator('.meet').dispatchEvent('pointerdown');
  await expect(page.locator('.hud.on')).toBeVisible();

  // O relógio anda: a partida está viva.
  const clock = page.locator('.clock');
  const first = await clock.textContent();
  await expect.poll(() => clock.textContent(), { timeout: 20_000 }).not.toBe(first);

  // Fechar no meio e abrir de novo oferece continuar.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(page.locator('.go-on')).toBeVisible();

  expect(bad).toEqual([]);
  // Sem servidor configurado, nada sai do aparelho.
  expect(out).toEqual([]);
});
