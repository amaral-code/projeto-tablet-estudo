import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
  await page.evaluate(() => {
    (window as any).domina.app.save.matches = 9;
  });
});
test.afterEach(async ({ page }) => {
  expect((page as any).errors).toEqual([]);
});

/** Fecha a apresentação dos rivais sem esperar por ela. */
const enter = (page: Page) => page.evaluate(() => (window as any).domina.app.meet.close?.());

test('Eventos: o Mapa do Dia paga a primeira do dia, guarda a marca e a segunda não paga de novo', async ({ page }) => {
  for (const paid of [true, false]) {
    // A segunda vai pelo botão de jogar de novo: continua sendo o mapa de hoje.
    if (paid) {
      await page.locator('.mode.extra').click();
      await page.locator('.event.day').click();
    } else await page.locator('.result .cta').first().click();
    await expect(page.locator('.meet.on')).toBeVisible();
    await expect(page.locator('.meet .twist')).not.toBeEmpty();
    const had = await page.evaluate(() => {
      const { app } = (window as any).domina;
      const s = app.session;
      const { gold } = app.save;
      const m = s.match;
      m.empires[0].bestShare = 0.55;
      m.tick = m.cfg.match.durationSec * 30;
      s.advance(1 / 20, (e: unknown[]) => app.listen(e));
      return gold as number;
    });
    await expect.poll(() => page.evaluate(() => (window as any).domina.app.save.day.plays as number), { timeout: 20_000 }).toBe(paid ? 1 : 2);
    await expect(page.locator('.result')).toContainText(paid ? '30' : '55%');
    expect(await page.evaluate(() => (window as any).domina.app.save.day.best as number)).toBe(55);
    if (paid) expect(await page.evaluate(() => (window as any).domina.app.save.gold as number)).toBeGreaterThanOrEqual(had + 30);
  }
});

test('Noite dos Chefes: quatro impérios, armados desde o começo, e o primeiro chefe logo chega', async ({ page }) => {
  await page.locator('.mode.extra').click();
  await page.locator('.event.night').click();
  await expect(page.locator('.meet .foes li')).toHaveCount(3);
  const m = await page.evaluate(() => {
    const { app } = (window as any).domina;
    const s = app.session;
    let t = 0;
    while (!s.match.boss && t++ < 60) s.advance(1, () => {});
    return { mode: s.plan.mode, boss: !!s.match.boss, sec: s.match.tick / 30 };
  });
  expect(m.mode).toBe('noite');
  expect(m.boss).toBe(true);
  expect(m.sec).toBeLessThan(45);
});

test('álbum: figura nova cola na hora, e o filhote da página cheia pode ser trocado', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.album = ['lobo', 'escorpiao', 'urso', 'aranha', 'mamute', 'gorila', 'naja'];
    app.save.pal = 'lobo';
    app.showTitle();
  });
  await expect(page.locator('.to-album .stuck')).toHaveText('7/20');
  await page.locator('.to-album').click();
  await expect(page.locator('.pal')).toHaveCount(2);
  await page.locator('.pal[data-pal="mamute"]').click();
  await expect(page.locator('.pal.on')).toHaveAttribute('data-pal', 'mamute');
  expect(await page.evaluate(() => JSON.parse(localStorage.domina70).pal)).toBe('mamute');
});

test('fantasma: quem cai passeia com o mesmo comando, e a chama devolve a vida ali mesmo', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.start(3);
    const m = app.session.match;
    const h = m.byId.get(m.empires[0].heroId);
    h.safeUntil = 0;
    h.hp = 0.01;
    m.fires.push({ empire: 1, x: h.x, y: h.y, until: m.tick + 90 });
  });
  await enter(page);
  await expect(page.locator('.fallen.ghost.on')).toBeVisible({ timeout: 10_000 });
  // Nada tampa o mapa sozinho.
  await expect(page.locator('.fortune.on')).toHaveCount(0);
  const at = await page.evaluate(() => {
    const m = (window as any).domina.app.session.match;
    const h = m.byId.get(m.empires[0].heroId);
    const f = m.fallen.find((k: any) => k.empire === 0);
    h.x = h.px = f.x;
    h.y = h.py = f.y;
    return [f.x, f.y];
  });
  await expect.poll(() => page.evaluate(() => {
    const m = (window as any).domina.app.session.match;
    return m.byId.get(m.empires[0].heroId).alive as boolean;
  }), { timeout: 6000 }).toBe(true);
  const [x, y] = await page.evaluate(() => {
    const m = (window as any).domina.app.session.match;
    const h = m.byId.get(m.empires[0].heroId);
    return [h.x, h.y];
  });
  expect(Math.hypot(x - at[0], y - at[1])).toBeLessThan(3);
  await expect(page.locator('.fallen.ghost.on')).toHaveCount(0);
});

test('dragão: montado e correndo levanta voo, e o botão vira pousar', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.start(undefined, { seed: 5, mapSeed: 2376, castSeed: 5, difficulty: 'normal', me: app.wardrobe.loadout, empires: 4, mode: 'rapida', nth: 9, twist: 'dragao', day: 1 });
    const m = app.session.match;
    const h = m.byId.get(m.empires[0].heroId);
    const d = m.units.find((u: any) => u.owner === 0 && u.species === 'dragao');
    d.x = d.px = h.x;
    d.y = d.py = h.y;
    app.session.input = { dx: 0, dy: 0, dash: true };
    app.session.advance(0.1, () => {});
    for (let i = 0; i < 20; i++) {
      app.session.input = { dx: 1, dy: 0 };
      app.session.advance(1 / 15, () => {});
    }
  });
  await enter(page);
  const air = await page.evaluate(() => {
    const m = (window as any).domina.app.session.match;
    const h = m.byId.get(m.empires[0].heroId);
    return { air: h.air, mount: h.mount };
  });
  expect(air.mount).toBeGreaterThanOrEqual(0);
  expect(air.air).toBeGreaterThan(0);
  await expect(page.locator('.dash.air')).toBeVisible({ timeout: 6000 });
});
