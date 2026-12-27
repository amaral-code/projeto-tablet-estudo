import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.vista.done');
});
test.afterEach(async ({ page }) => expect((page as any).errors).toEqual([]));

/** Uma partida guardada aos 7 minutos, com o bastante feito para fechar missão. */
const keepOne = (page: Page) =>
  page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches = 5;
    app.start(3);
    app.moved = true;
    const m = app.current.match;
    m.tick = 7 * 60 * 30;
    m.empires[0].stats.postsBuilt = 60;
    app.keep();
    app.showTitle();
    return { gold: app.save.gold, open: app.save.missions.open.length };
  });
const savedTick = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('domina70-partida')!)?.plain.tick ?? null);

test('com partida guardada, "Rápida" e "Nova partida" perguntam antes', async ({ page }) => {
  await keepOne(page);
  const tick = await savedTick(page);
  for (const button of ['button.quick', 'button.fresh']) {
    await page.locator(button).dispatchEvent('click');
    await expect(page.getByText('Você tem uma partida guardada')).toBeVisible();
    await expect(page.getByText('Ela está em 7:00')).toBeVisible();
    await page.getByRole('button', { name: 'Voltar' }).dispatchEvent('click');
    await expect(page.locator('.go-on')).toBeVisible();
    expect(await savedTick(page)).toBe(tick);
  }
  await page.locator('button.quick').dispatchEvent('click');
  await page.getByRole('button', { name: 'Continuar a guardada' }).dispatchEvent('click');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.tick)).toBeGreaterThanOrEqual(tick);
});

test('trocar a guardada por outra paga o ouro e conta as missões', async ({ page }) => {
  const before = await keepOne(page);
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.missions = { next: 3, open: [{ id: 'postos', n: 0 }] };
  });
  await page.locator('button.fresh').dispatchEvent('click');
  await page.getByRole('button', { name: 'Começar outra' }).dispatchEvent('click');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.tick)).toBeLessThan(200);
  const after = await page.evaluate(() => {
    const { save } = (window as any).domina.app;
    return { gold: save.gold, ids: save.missions.open.map((o: any) => o.id) };
  });
  expect(after.gold).toBeGreaterThan(before.gold);
  expect(after.ids).not.toContain('postos');
});

test('com o menu já pronto, "Começar outra" é outra mesmo, e o ouro da antiga entra uma vez só', async ({ page }) => {
  await keepOne(page);
  // O menu prepara a guardada por baixo, para continuar num toque: era ela que voltava no lugar da nova.
  await page.waitForFunction(() => (window as any).domina.app.next);
  await page.locator('button.fresh').dispatchEvent('click');
  await page.getByRole('button', { name: 'Começar outra' }).dispatchEvent('click');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.state)).toBe('playing');
  const now = () => page.evaluate(() => { const { app } = (window as any).domina; return { tick: app.current.match.tick as number, seed: app.current.plan.seed as number, gold: app.save.gold as number }; });
  const a = await now();
  expect(a.tick).toBeLessThan(200);
  expect(a.seed).not.toBe(3);
  await page.evaluate(() => { const { app } = (window as any).domina; app.keep(); app.showTitle(); });
  await page.waitForFunction(() => (window as any).domina.app.next);
  await page.evaluate(() => (window as any).domina.app.launch('normal', true));
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.state)).toBe('playing');
  // A segunda mal começou: não paga de novo os 7 minutos da primeira.
  expect((await now()).gold - a.gold).toBeLessThanOrEqual(1);
});

test('sem espaço no aparelho, a partida espera na memória e a pessoa fica sabendo', async ({ page }) => {
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'domina70-partida') throw new DOMException('cheio', 'QuotaExceededError');
      real.call(this, k, v);
    };
    const { app } = (window as any).domina;
    app.save.matches = 5;
    app.start(3);
    app.current.match.tick = 4000;
  });
  await page.evaluate(() => (window as any).domina.app.askLeave());
  await page.evaluate(() => (document.querySelector('.leave .keep') as HTMLElement).click());
  await expect(page.locator('.notice')).toContainText('Não coube neste aparelho');
  await page.locator('.go-on').dispatchEvent('click');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.tick)).toBeGreaterThanOrEqual(4000);
});

test('registro cortado volta a cópia da última vez, e o estragado fica guardado', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('domina70', JSON.stringify({ v: 3, gold: 5000, matches: 40, owned: ['novato-0', 'maga-0'] })));
  await page.goto('/?teste&copia');
  await page.waitForSelector('.vista.done');
  await page.evaluate(() => {
    // O jogo salva ao sair: aqui o corte tem de vir por último.
    const text = localStorage.getItem('domina70')!.slice(0, 40);
    addEventListener('pagehide', () => localStorage.setItem('domina70', text));
  });
  await page.goto('/?teste&cortado');
  await page.waitForSelector('.vista.done');
  expect(await page.evaluate(() => (window as any).domina.app.save)).toMatchObject({ gold: 5000, matches: 40 });
  await expect(page.locator('.notice')).toContainText('voltei a cópia');
  expect(await page.evaluate(() => localStorage.getItem('domina70-ruim')?.length)).toBe(40);
});

test('duas abas: a compra de uma aparece na outra', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto('/?teste');
  await other.waitForSelector('.vista.done');
  await other.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.gold = 777;
    app.storage.save(app.save);
  });
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.save.gold)).toBe(777);
});
