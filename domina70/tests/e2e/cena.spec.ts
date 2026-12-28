import { expect, test, type Page } from '@playwright/test';

/* As cenas entre o botão de jogar e a partida. */
/* eslint-disable @typescript-eslint/no-explicit-any */
async function open(page: Page, save: object = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    if (!localStorage.getItem('domina70')) localStorage.setItem('domina70', JSON.stringify({ v: 3, lang: 'pt', ...s }));
  }, save);
  await page.goto('/?teste&cena');
  await expect(page.locator('.title .mode.play')).toBeVisible();
  return errors;
}
const trip = (page: Page) => page.locator('.trip.on');
const at = (page: Page): Promise<number> => page.evaluate(() => (window as any).domina.app.tripBox.trip.at);

test('a cena passa inteira, com a partida parada, e entrega para a apresentação', async ({ page }) => {
  const errors = await open(page);
  await page.locator('.title .mode.play').dispatchEvent('click');
  await expect(trip(page)).toBeVisible();
  await expect(trip(page)).toContainText('Toque para pular');
  await expect.poll(() => at(page)).toBeGreaterThan(0.5);
  expect(await page.evaluate(() => (window as any).domina.app.current.match.tick)).toBe(0);
  // Não repete a mesma imagem: a cena anda.
  const [a, b] = [await page.screenshot(), await page.waitForTimeout(500).then(() => page.screenshot())];
  expect(a.equals(b)).toBe(false);
  await expect(page.locator('.meet.on')).toBeVisible({ timeout: 60_000 });
  await expect(trip(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).domina.app.tripBox.trip.weight)).toBe(0);
  expect(errors).toEqual([]);
});

test('um toque pula, e não aperta nada do que vem depois', async ({ page }) => {
  await open(page);
  await page.locator('.title .mode.play').dispatchEvent('click');
  await expect(trip(page)).toBeVisible();
  await page.touchscreen.tap(195, 420);
  await expect(trip(page)).toHaveCount(0);
  await expect(page.locator('.meet.on')).toBeVisible();
  // Outra partida mostra outra cena.
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.meet.drop();
    app.start(undefined, undefined, true);
  });
  await expect(trip(page)).toBeVisible();
  expect(await page.evaluate(() => (window as any).domina.app.tripBox.trip.scene)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.meet.on')).toBeVisible();
  await expect(page.locator('.pausebox.on')).toHaveCount(0);
});

test('todas as cenas se desenham em pé e deitado', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await open(page);
  for (const [w, h] of [[390, 844], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    const seen = await page.evaluate(() => {
      const { app } = (window as any).domina;
      const { trip } = app.tripBox;
      app.tripBox.root.classList.add('on');
      const out: number[] = [];
      for (let n = 0; n < 4; n++) {
        trip.start(n, 0, 'maga', 1, () => {});
        cancelAnimationFrame(trip.frame);
        for (const at of [0.8, 2.4, 4, 5.5, 7.2]) {
          trip.draw(at);
          const { data } = trip.c.getImageData(0, 0, trip.canvas.width, trip.canvas.height);
          const kinds = new Set<number>();
          for (let i = 0; i < data.length; i += 4096) kinds.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
          out.push(kinds.size);
        }
        trip.stop();
      }
      app.tripBox.root.classList.remove('on');
      return out;
    });
    expect(Math.min(...seen), `${w}x${h}`).toBeGreaterThan(20);
  }
  expect(errors).toEqual([]);
});

test('desligada nas opções, vai direto para a apresentação', async ({ page }) => {
  await open(page, { trip: false });
  await page.locator('.title .mode.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  await expect(trip(page)).toHaveCount(0);
});

test('quem pediu menos movimento no aparelho não vê a cena', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.locator('.title .mode.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  await expect(trip(page)).toHaveCount(0);
});
