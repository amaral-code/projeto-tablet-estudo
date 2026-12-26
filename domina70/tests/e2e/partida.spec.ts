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
  // Máquina lenta dá menos passos por segundo: espera pelo que o jogo andou, não pelo relógio.
  const walked = async () => {
    const b = await where();
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  };
  await expect.poll(walked, { timeout: 10_000 }).toBeGreaterThan(0.8);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const steps = async (n: number) => {
    const tick = () => page.evaluate(() => (window as any).domina.app.current.match.tick as number);
    const from = await tick();
    await expect.poll(tick, { timeout: 10_000 }).toBeGreaterThanOrEqual(from + n);
  };
  await steps(8);
  const c = await where();
  await steps(8);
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

test('a tela não treme: câmera parada com o herói parado, mesmo com tremor pedido', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await page.waitForTimeout(1500);
  const spread = await page.evaluate(async () => {
    const s = (window as any).domina.stage;
    const seen: number[] = [];
    for (let k = 0; k < 20; k++) {
      s.shake(1);
      await new Promise((ok) => requestAnimationFrame(ok));
      seen.push(s.cameras.main.scrollX);
    }
    return Math.max(...seen) - Math.min(...seen);
  });
  expect(spread).toBeLessThan(1);
});

test('loja: anúncio de demonstração veste o novato e tudo fica salvo', async ({ page }) => {
  await page.locator('.open-shop').click();
  await expect(page.locator('.shop.on .card-hero')).toHaveCount(8);
  // Sem ouro não compra.
  await page.locator('[data-hero=maga]').click();
  await expect(page.locator('.shop-act .cta')).toBeDisabled();
  // Fechar antes do fim não libera nada.
  await page.locator('.watch').click();
  await page.locator('.ad-close').click();
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('domina70') ?? '{}'));
  expect((await save()).ads).toBe(0);
  await page.locator('.watch').click();
  await expect(page.locator('.ad')).toHaveCount(0, { timeout: 9000 });
  expect(await save()).toMatchObject({ ads: 1, hero: 'novato', outfit: 1 });
  await page.reload();
  await page.waitForSelector('.title.on');
  const cast = await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.start(3);
    return d.app.current.match.empires[0];
  });
  expect(cast).toMatchObject({ hero: 'novato', outfit: 1, fast: false });
});

test('botão de poder solta o poder e entra em recarga', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await page.evaluate(() => ((window as any).domina.app.current.match.empires[0].powerAt = 0));
  await expect(page.locator('.power.ready')).toBeVisible();
  await page.locator('.power').dispatchEvent('pointerdown');
  await expect(page.locator('.power.ready')).toHaveCount(0);
  await expect(page.locator('.power b')).toHaveText(/^2\d$/);
  expect(await page.evaluate(() => (window as any).domina.app.current.match.empires[0].stats.powers)).toBe(1);
});
