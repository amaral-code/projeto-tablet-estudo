import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.vista.done');
});
test.afterEach(async ({ page }) => expect((page as any).errors).toEqual([]));

/** Um dedo de verdade: passa por todo o caminho do navegador, inclusive quem cancela o arrasto. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  return {
    send,
    async drag(x: number, y0: number, y1: number) {
      await send('touchStart', x, y0);
      for (let i = 1; i <= 10; i++) await send('touchMove', x, y0 + ((y1 - y0) * i) / 10);
      await send('touchEnd');
    },
  };
}
const play = (page: Page, seed = 3) =>
  page.evaluate((seed) => {
    const { app } = (window as any).domina;
    app.save.matches = 9;
    app.start(seed);
    app.moved = true;
  }, seed);

test('a loja rola com o dedo até o último botão', async ({ page }) => {
  await page.locator('.open-shop').dispatchEvent('click');
  await expect(page.locator('.shop.on')).toBeVisible();
  const f = await finger(page);
  for (let i = 0; i < 5; i++) await f.drag(195, 700, 200);
  await expect.poll(() => page.locator('.shop').evaluate((e) => Math.ceil(e.scrollTop + e.clientHeight) >= e.scrollHeight - 2)).toBe(true);
});

test('pausa em celular pequeno: sair está sempre à vista e as opções rolam até a última', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await play(page);
  await page.evaluate(() => (window as any).domina.app.pause());
  await expect(page.locator('.pausebox.on .quit')).toBeInViewport({ ratio: 1 });
  const last = page.locator('.pausebox.on .relic-notes li').last();
  await expect(last).not.toBeInViewport({ ratio: 1 });
  const f = await finger(page);
  for (let i = 0; i < 3; i++) await f.drag(160, 480, 120);
  await expect(last).toBeInViewport({ ratio: 1 });
});

test('na partida o arrasto continua sendo do jogo, e o polegar segue valendo depois que o mapa fecha', async ({ page }) => {
  await play(page);
  const f = await finger(page);
  const at = await page.evaluate(() => { const r = document.querySelector('.stick')!.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  const dy = () => page.evaluate(() => (window as any).domina.app.controls.command.dy as number);
  await f.send('touchStart', at.x, at.y);
  await f.send('touchMove', at.x, at.y - 40);
  await expect.poll(dy).toBeLessThan(-0.3);
  await page.evaluate(() => (window as any).domina.app.openMap());
  expect(await dy()).toBe(0);
  await f.send('touchMove', at.x, at.y + 40);
  expect(await dy()).toBe(0);
  await page.evaluate(() => (window as any).domina.app.bigMap.close());
  await expect.poll(dy).toBeGreaterThan(0.3);
  await f.send('touchEnd');
  await expect.poll(dy).toBe(0);
});

test('o toque que fecha a apresentação não aperta o botão que estava por baixo', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  const at = await page.evaluate(() => { const r = document.querySelector('.hud .pause')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('.meet.on')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.tick)).toBeGreaterThan(5);
  await expect(page.locator('.pausebox.on')).toHaveCount(0);
  // O toque seguinte é de verdade.
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('.pausebox.on')).toBeVisible();
});

test('quem sai no meio de um painel volta na pausa, e não com a partida andando', async ({ page }) => {
  await play(page);
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.openMap();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    app.bigMap.close();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });
  await expect(page.locator('.pausebox.on .resume')).toBeVisible();
  const tick = () => page.evaluate(() => (window as any).domina.app.current.match.tick as number);
  const a = await tick();
  await page.waitForTimeout(400);
  expect(await tick()).toBe(a);
});

test('um aviso por vez: o grave passa na frente, e com a partida parada ninguém some', async ({ page }) => {
  await play(page);
  const say = (text: string, kind: string) => page.evaluate(([text, kind]) => (window as any).domina.app.hud.toast(text, kind), [text, kind]);
  const seen = page.locator('.hud .toast');
  await page.evaluate(() => { const { app } = (window as any).domina; app.hud.clearToasts(); app.stage.running = false; app.controls.enabled = false; });
  await say('novidade', 'info');
  await say('outra novidade', 'info');
  await say('casa em perigo', 'bad');
  await expect(seen).toHaveText(['novidade']);
  await page.waitForTimeout(2500);
  await expect(seen).toHaveText(['novidade']);
  await page.evaluate(() => { const { hud } = (window as any).domina.app; hud.flow(true, 1.31); });
  await expect(seen).toHaveText(['casa em perigo']);
});
