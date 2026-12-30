import { expect, test, type Page } from '@playwright/test';

/* O voo de dragão antes da partida: escolher onde cair. */
/* eslint-disable @typescript-eslint/no-explicit-any */
async function fly(page: Page, save: object = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => localStorage.setItem('domina70', JSON.stringify({ v: 3, lang: 'pt', matches: 9, name: 'Leo', ...s })), save);
  await page.goto('/?teste&cena');
  await page.locator('.title .mode.play').dispatchEvent('click');
  // Na primeira da vida ainda passa uma das cenas de sempre.
  await page.locator('.meet.on, .trip.on').first().waitFor();
  await page.evaluate(() => (window as any).domina.app.tripBox.end());
  await expect(page.locator('.meet.on')).toBeVisible();
  await page.evaluate(() => (window as any).domina.app.meet.close());
  return errors;
}
const homes = (page: Page): Promise<number[]> => page.evaluate(() => (window as any).domina.app.current.match.empires.map((e: any) => e.throneSite));

test('escolhe um lugar, cai lá, o dragão vai embora, a casa sobe e a partida começa', async ({ page }) => {
  const errors = await fly(page);
  await expect(page.locator('.arrival.on .spot')).toHaveCount(6);
  const mine = (await homes(page))[0];
  const other = page.locator(`.arrival .spot:not([data-spot="${mine}"])`).first();
  const spot = Number(await other.getAttribute('data-spot'));
  await other.click({ force: true });
  await page.locator('.arrival .cta').click();
  await expect(page.locator('.spot.taken.me')).toContainText('Leo');
  await expect(page.locator('.trip.on')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => (window as any).domina.app.current.match.tick)).toBe(0);
  await page.touchscreen.tap(195, 420);
  await expect(page.locator('.trip.on')).toHaveCount(0);
  expect((await homes(page))[0]).toBe(spot);
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.tick)).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('Pular cai no lugar do sorteio; o botão voltar também', async ({ page }) => {
  await fly(page);
  await expect(page.locator('.arrival.on')).toBeVisible();
  const before = await homes(page);
  await page.locator('.arrival .skip').click();
  await expect(page.locator('.arrival.on')).toHaveCount(0);
  expect(await homes(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(page.locator('.trip.on')).toHaveCount(0);
  await expect(page.locator('.pausebox.on')).toHaveCount(0);
});

test('só com o teclado dá para escolher; e quem não escolhe não fica preso', async ({ page }) => {
  await fly(page);
  await page.waitForFunction(() => (window as any).domina.app.arrival.clock > 0.5);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.spot.on')).toHaveCount(1);
  await page.evaluate(() => ((window as any).domina.app.arrival.clock = 14));
  await expect(page.locator('.trip.on')).toBeVisible({ timeout: 20_000 });
});

test('na primeira partida da vida entra direto, e os lugares cabem no dedo em todas as telas', async ({ page }) => {
  await fly(page, { matches: 0 });
  await expect(page.locator('.arrival.on')).toHaveCount(0);
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => {
      const { app } = (window as any).domina;
      app.arrival.open(app.current, 0, 'Leo');
    });
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll('.arrival .spot, .arrival .skip')].filter((b) => {
        const r = b.getBoundingClientRect();
        return Math.min(r.width, r.height) < 44 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight;
      }).length,
    );
    expect(bad, `${w}x${h}`).toBe(0);
  }
});
