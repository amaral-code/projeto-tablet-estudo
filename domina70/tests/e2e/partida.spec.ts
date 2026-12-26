import { expect, test, type Page } from '@playwright/test';

/** Joga com toques de verdade. O bot de teste só sugere a direção; quem anda é o dedo. */
async function playUntilEnd(page: Page, limitSec: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 195, 640);
  const t0 = Date.now();
  while (Date.now() - t0 < limitSec * 1000) {
    const s = await page.evaluate(() => {
      const d = (window as any).domina;
      if (d.app.state !== 'playing') return null;
      return d.pilot.command(d.app.current.match) as { dx: number; dy: number; tool: string };
    });
    if (!s) return;
    await page.evaluate((i) => ((window as any).domina.app.controls.command.tool = i), s.tool);
    await touch('touchMove', 195 + s.dx * 56, 640 + s.dy * 56);
    await page.waitForTimeout(40);
  }
  throw new Error('a partida não terminou no limite do teste');
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  test.info().annotations.push({ type: 'erros', description: '' });
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
});
test.afterEach(async ({ page }) => {
  expect((page as any).errors).toEqual([]);
});

test('um toque começa a partida e o dedo move o herói', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.hud.on')).toBeVisible();
  const where = () =>
    page.evaluate(() => {
      const m = (window as any).domina.app.current.match;
      const h = m.byId.get(m.empires[0].heroId);
      return [h.x, h.y];
    });
  const a = await where();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 600 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 650 }] });
  await page.waitForTimeout(900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const b = await where();
  expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeGreaterThan(0.8);
  await page.waitForTimeout(200);
  const c = await where();
  await page.waitForTimeout(300);
  const d = await where();
  // O herói freia aos poucos: "parado" é menos de um milésimo de quadrado.
  expect(Math.hypot(d[0] - c[0], d[1] - c[1])).toBeLessThan(0.001);
});

test('partida acelerada chega à tela final e joga de novo', async ({ page }) => {
  await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.start(3);
    d.stage.speed = 30;
    d.pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
  });
  await playUntilEnd(page, 90);
  await expect(page.locator('.result.on h1')).toBeVisible();
  await expect(page.locator('.result .replay')).toBeVisible();
  await expect(page.locator('.result .tag em')).toHaveCount(5);
  await page.screenshot({ path: test.info().outputPath('final.png') });
  await page.evaluate(() => ((window as any).domina.stage.speed = 1));
  await page.locator('.result .cta').click();
  await expect(page.locator('.hud.on')).toBeVisible();
  await expect(page.locator('.clock')).toHaveText(/^(20:00|19:5\d)$/);
});

test('pausar para o relógio e continuar volta', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await page.locator('.pause').click();
  await expect(page.locator('.pausebox.on')).toBeVisible();
  const tick = () => page.evaluate(() => (window as any).domina.app.current.match.tick);
  const a = await tick();
  await page.waitForTimeout(500);
  expect(await tick()).toBe(a);
  await page.locator('.resume').click();
  await page.waitForTimeout(500);
  expect(await tick()).toBeGreaterThan(a);
});

test('troca de idioma na tela inicial', async ({ page }) => {
  await expect(page.locator('.play')).toHaveText('Jogar');
  await page.locator('.lang').click();
  await expect(page.locator('.play')).toHaveText('Play');
});
