import { expect, test, type Page } from '@playwright/test';

/** Lê o império da pessoa na partida aberta. */
const mine = (page: Page) =>
  page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const e = m.empires[0];
    return { tick: m.tick as number, relics: e.relics.slice() as string[], coin: e.coin as number, cards: (e.offer?.cards.slice() ?? null) as string[] | null };
  });

/** Começa uma partida e acelera até as primeiras cartas. */
async function untilCards(page: Page, url = '/?teste', coin = 0): Promise<void> {
  await page.goto(url);
  await page.waitForSelector('.title.on');
  await page.evaluate((coin) => {
    const d = (window as any).domina;
    d.app.save.matches ||= 2;
    d.app.start(5);
    d.app.current.match.empires[0].coin = coin;
    d.stage.speed = 12;
  }, coin);
  // Volta à velocidade normal no mesmo quadro em que as cartas abrem: sem pausa, os 8 segundos já estão correndo.
  await page.waitForFunction(
    () => {
      if (!document.querySelector('.relics.on')) return false;
      (window as any).domina.stage.speed = 1;
      return true;
    },
    undefined,
    { timeout: 60_000 },
  );
  await page.waitForTimeout(600);
}

test('aos 60 segundos a partida para, um toque escolhe e o jogo segue', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await untilCards(page);
  const a = await mine(page);
  expect(a.tick).toBeGreaterThanOrEqual(60 * 30);
  expect(a.tick).toBeLessThan(62 * 30);
  await page.waitForTimeout(500);
  expect((await mine(page)).tick).toBe(a.tick);
  await expect(page.locator('.relic')).toHaveCount(3);
  // Pouca moeda: a troca aparece, mas apagada.
  await expect(page.locator('.relic-swap')).toBeDisabled();
  await page.locator('.relic').nth(1).tap();
  await expect(page.locator('.relics')).not.toHaveClass(/on/);
  await expect.poll(async () => (await mine(page)).relics).toEqual([a.cards![1]]);
  await expect.poll(async () => (await mine(page)).tick).toBeGreaterThan(a.tick);
  await expect(page.locator('.my-relics span')).toHaveCount(1);
  // O dedo volta a mandar no herói.
  expect(await page.evaluate(() => (window as any).domina.app.controls.enabled)).toBe(true);
  expect(errors).toEqual([]);
});

test('trocar as três custa 60 moedas e só vale uma vez', async ({ page }) => {
  await untilCards(page, '/?teste', 100);
  const a = await mine(page);
  await page.locator('.relic-swap').tap();
  await expect.poll(async () => (await mine(page)).cards?.some((c) => a.cards!.includes(c))).toBe(false);
  expect((await mine(page)).coin).toBeGreaterThanOrEqual(a.coin - 60);
  expect((await mine(page)).coin).toBeLessThan(a.coin - 50);
  await expect(page.locator('.relic-swap')).toHaveCount(0);
  await expect(page.locator('.relic')).toHaveCount(3);
  await page.waitForTimeout(500);
  await page.locator('.relic').first().tap();
  await expect.poll(async () => (await mine(page)).relics.length).toBe(1);
});

test('jogo morto com as cartas na mesa: elas voltam iguais e a escolha vale', async ({ page, context }) => {
  await untilCards(page);
  const a = await mine(page);
  // Celular que mata o jogo não avisa: nada roda na saída.
  await page.evaluate(() => ((window as any).domina.app.keep = () => {}));
  await page.close();
  const again = await context.newPage();
  await again.goto('/?teste');
  await again.locator('.go-on').dispatchEvent('click');
  await expect(again.locator('.relics.on')).toBeVisible();
  expect(await mine(again)).toEqual(a);
  await again.waitForTimeout(600);
  await again.locator('.relic').nth(2).tap();
  await expect.poll(async () => (await mine(again)).relics).toEqual([a.cards![2]]);
  await expect.poll(async () => (await mine(again)).tick).toBeGreaterThan(a.tick);
});

test('sem pausa: a partida corre e, em 8 segundos, a escolha sai sozinha', async ({ page }) => {
  await untilCards(page, '/?teste&escolha=8');
  const a = await mine(page);
  await page.waitForTimeout(500);
  expect((await mine(page)).tick).toBeGreaterThan(a.tick);
  await expect(page.locator('.relics.hurry')).toBeVisible();
  await page.evaluate(() => ((window as any).domina.stage.speed = 6));
  await expect.poll(async () => (await mine(page)).relics.length, { timeout: 30_000 }).toBe(1);
  await expect(page.locator('.relics')).not.toHaveClass(/on/);
});

for (const [name, w, h] of [
  ['em pé', 390, 844],
  ['em pé, celular pequeno', 360, 640],
  ['deitado', 844, 390],
  ['deitado, celular pequeno', 667, 375],
  ['computador', 1280, 720],
] as const) {
  test(`as três cartas cabem inteiras na tela: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await untilCards(page);
    // Pior caso: relíquias já escolhidas embaixo e a frase mais comprida.
    await page.evaluate(() => {
      const d = (window as any).domina;
      const e = d.app.current.match.empires[0];
      e.relics = ['rastro', 'espinhos', 'enxame', 'alcateia'];
      e.offer.cards = ['corrente', 'chance', 'terra'];
      d.app.relics.open(e, false);
    });
    await page.waitForTimeout(700);
    const boxes = await page.evaluate(() =>
      ['.relics h2', '.relic:nth-child(1)', '.relic:nth-child(2)', '.relic:nth-child(3)', '.relic-swap', '.relic-mine'].map((q) => {
        const b = document.querySelector(q)!.getBoundingClientRect();
        return { q, l: b.left, t: b.top, r: b.right, b: b.bottom };
      }),
    );
    for (const a of boxes) {
      expect(a.l, a.q).toBeGreaterThanOrEqual(0);
      expect(a.t, a.q).toBeGreaterThanOrEqual(0);
      expect(a.r, a.q).toBeLessThanOrEqual(w);
      expect(a.b, a.q).toBeLessThanOrEqual(h);
      for (const o of boxes) if (a !== o) expect(a.l < o.r - 1 && o.l < a.r - 1 && a.t < o.b - 1 && o.t < a.b - 1, `${a.q} sobre ${o.q}`).toBe(false);
    }
    // Nenhum texto escapa da sua carta.
    expect(await page.locator('.relic').evaluateAll((l) => l.every((b) => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1))).toBe(true);
    await page.screenshot({ path: test.info().outputPath('cartas.png') });
  });
}
