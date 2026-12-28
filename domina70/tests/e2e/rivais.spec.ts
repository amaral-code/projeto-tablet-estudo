import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.vista.done');
});
test.afterEach(async ({ page }) => {
  expect((page as any).errors).toEqual([]);
});
/** Abre as opções da tela de início. */
const options = (page: Page) => page.locator('.title .options').dispatchEvent('click');

test('o nível dos rivais está escrito no início, muda nas opções e vale na partida seguinte', async ({ page }) => {
  await expect(page.locator('.title')).toContainText('Rivais: fácil');
  await options(page);
  const pick = page.locator('.rivals-level');
  await expect(pick.locator('[data-level=auto]')).toHaveAttribute('aria-checked', 'true');
  await expect(pick.locator('small')).toContainText('alivia quando você perde');
  await pick.locator('[data-level=dificil]').dispatchEvent('click');
  await expect(pick.locator('small')).toContainText('só muda como os rivais pensam');
  await expect(page.locator('.title')).toContainText('Rivais: difícil');
  await page.reload();
  await page.waitForSelector('.vista.done');
  await expect(page.locator('.title')).toContainText('Rivais: difícil');
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toContainText('Rivais: difícil');
  expect(await page.evaluate(() => (window as any).domina.app.current.plan.difficulty)).toBe('dificil');
});

test('subiu ou desceu de nível: a apresentação avisa', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    Object.assign(app.save, { matches: 9, form: { at: 'dificil', run: 0 } });
    app.shift = 'up';
  });
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toContainText('Você venceu 2 seguidas: rivais no difícil');
});

test('cada rival mostra o seu jeito numa palavra, todos diferentes', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on .foes .way')).toHaveCount(5);
  const ways = await page.locator('.meet .foes .way').allTextContents();
  expect(new Set(ways).size).toBe(5);
  for (const w of ways) expect(w.trim()).toMatch(/^\S+$/);
});

test('balão de rival: aparece com motivo, dura pouco e o próximo só depois de 20 segundos', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.start(3);
    const s = app.current;
    for (let i = 0; i < 200 * 30; i++) s.advance(1 / 30 + 1e-9, () => {});
    s.match.empires[0].offer = null;
    const me = s.match.byId.get(s.match.empires[0].heroId);
    const foe = s.match.byId.get(s.match.empires[2].heroId);
    Object.assign(foe, { alive: true, x: me.x + 2, y: me.y + 2, px: me.x + 2, py: me.y + 2 });
  });
  // Só fala quem está na tela: espera a câmera chegar.
  await expect.poll(() => page.evaluate(() => {
    const { app } = (window as any).domina;
    if (!app.talk.now) app.talk.rest = 0;
    app.talk.hear([{ type: 'bossOver', how: 'down', empire: 2 }], app.current, 0);
    return app.talk.now?.who;
  })).toBe(2);
  await expect(page.locator('.say.on b')).toBeVisible();
  const box = (await page.locator('.say b').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect((await page.locator('.say b').textContent())!.trim().split(/\s+/).length).toBeLessThanOrEqual(3);
  expect(await page.evaluate(() => (window as any).domina.app.talk.rest)).toBeGreaterThan(15);
  await expect(page.locator('.say.on')).toHaveCount(0, { timeout: 15_000 });
});

test('apresentação com aviso de novidade cabe inteira, do celular pequeno ao grande', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForSelector('.vista.done');
  for (const [w, h] of [[320, 568], [360, 640], [390, 664], [390, 844], [430, 932], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    const out = await page.evaluate(() => {
      const { app } = (window as any).domina;
      if (!app.current) app.start(3);
      app.meet.open(app.current, 0, 'Mercador com ofertas e a roda da sorte', 'down', 'WWWWWWWWWWWW');
      clearTimeout(app.meet.timer);
      document.querySelectorAll('.meet *').forEach((e) => e.getAnimations().forEach((a) => a.finish()));
      return [...document.querySelectorAll('.meet :is(.mine li, .mine .portrait, h2, .foes li, .news, footer em)')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth; }).map((e) => `${e.className || e.tagName}`);
    });
    if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/meet-${w}x${h}.png` });
    expect(out, `${w}x${h}`).toEqual([]);
  }
});
