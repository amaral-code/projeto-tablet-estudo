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
const tick = (page: Page) => page.evaluate(() => (window as any).domina.app.current.match.tick as number);

/** Peças da tela que saem dela ou que se cobrem. */
const clash = (page: Page, list: string[]) =>
  page.evaluate((list) => {
    const boxes = list.flatMap((q) => [...document.querySelectorAll(q)].map((e) => ({ q, r: e.getBoundingClientRect() })));
    const out: string[] = [];
    for (const { q, r } of boxes) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${q} fora da tela`);
    for (const a of boxes) for (const b of boxes) if (a !== b && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) out.push(`${a.q} sobre ${b.q}`);
    return out;
  }, list);

const SIZES = [[390, 844], [320, 568], [360, 640], [844, 390], [667, 375], [820, 1180], [1280, 720]] as const;

for (const kept of [false, true]) test(`tela de início${kept ? ' com partida guardada' : ''}: tudo cabe e nada se cobre, do celular pequeno ao computador`, async ({ page }) => {
  if (kept) {
    await page.evaluate(() => {
      const { app } = (window as any).domina;
      app.start(3);
      app.keep();
      app.showTitle();
    });
    await expect(page.locator('.go-on')).toBeVisible();
  }
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(120);
    expect(await clash(page, ['.round', '.bottom p', '.play', '.fresh', '.shelf']), `${w}x${h}`).toEqual([]);
    // O herói tem lugar entre a marca e os botões.
    const room = await page.evaluate(() => {
      const a = document.querySelector('.logo')!.getBoundingClientRect();
      const b = document.querySelector('.bottom')!.getBoundingClientRect();
      return innerHeight > innerWidth ? b.top - a.bottom : b.left - a.right;
    });
    expect(room, `${w}x${h}`).toBeGreaterThan(kept ? 90 : 110);
    const small = await page.evaluate(() => [...document.querySelectorAll('.face button')].map((b) => b.getBoundingClientRect()).filter((r) => Math.min(r.width, r.height) < 44).length);
    expect(small, `${w}x${h}`).toBe(0);
  }
});

test('jogar apresenta os cinco rivais com a partida parada; o toque que fecha já anda', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on .foes li')).toHaveCount(5);
  await expect(page.locator('.meet .me')).toContainText('Você');
  await expect(page.locator('.meet')).toContainText('5 rivais do computador');
  const names = await page.locator('.meet .foes b').allTextContents();
  expect(names).toEqual(await page.evaluate(() => (window as any).domina.app.current.names.slice(1)));
  await page.waitForTimeout(300);
  expect(await tick(page)).toBe(0);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 195, 600);
  await expect(page.locator('.meet.on')).toHaveCount(0);
  await touch('touchMove', 150, 650);
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.controls.command.dx as number)).toBeLessThan(-0.3);
  await expect.poll(() => tick(page)).toBeGreaterThan(5);
  await touch('touchEnd');
});

test('sem toque nenhum a apresentação fecha sozinha e a partida começa', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  await expect(page.locator('.meet.on')).toHaveCount(0, { timeout: 8000 });
  await expect.poll(() => tick(page)).toBeGreaterThan(0);
  // O cenário da tela de início devolve a memória dele.
  expect(await page.evaluate(() => (document.querySelector('.vista .land') as HTMLCanvasElement).width)).toBe(0);
});

test('a apresentação cabe inteira em todas as telas', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  // Segura a tela aberta para medir em cada tamanho.
  await page.evaluate(() => clearTimeout((window as any).domina.app.meet.timer));
  await page.waitForTimeout(800);
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(80);
    expect(await clash(page, ['.meet li', '.meet h2', '.meet footer']), `${w}x${h}`).toEqual([]);
  }
});

test('trocar de herói na loja troca a partida preparada', async ({ page }) => {
  await page.waitForFunction(() => (window as any).domina.app.next);
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.gold = 1000;
    app.save.owned.push('maga-0');
  });
  await page.locator('.open-shop').click();
  await page.locator('[data-hero=maga]').click();
  await page.locator('.shop-act .cta').click();
  await page.locator('.shop .back').click();
  await expect(page.locator('.open-shop')).toContainText('Maga');
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet .me')).toContainText('Maga');
  expect(await page.evaluate(() => (window as any).domina.app.current.match.empires[0].hero)).toBe('maga');
});

test('consertos: dica muda de "sem preço" para "com preço" sem quebrar', async ({ page }) => {
  await page.evaluate(() => (window as any).domina.app.start(3));
  const said = await page.evaluate(() => {
    const { hud } = (window as any).domina.app;
    hud.setHint({ icon: 'tower', text: 'hintFood' });
    hud.setHint({ icon: 'tower', text: 'hintFood', have: 2, need: 8 });
    return document.querySelector('.hint b')!.textContent;
  });
  expect(said).toBe('2/8');
});

test('consertos: o fim da partida no mesmo passo do prêmio da roda ainda mostra o resultado', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.start(3);
    const m = app.current.match;
    app.wheel.open({ why: 'storm', slices: [{ prize: 'cura', from: 0, to: 1, chance: 100 }], free: true, left: 1 });
    app.listen([{ type: 'spin', empire: 0, prize: 'cura' }, { type: 'end', winner: 2, cause: 'time' }]);
    m.over = { winner: 2, cause: 'time' };
    app.stage.running = true;
  });
  await expect(page.locator('.result.on h1')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.fortune.on')).toHaveCount(0);
});

test('consertos: cartas que chegaram com o mapa aberto aparecem quando ele fecha', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.start(5);
    const m = app.current.match;
    while (!m.empires[0].offer) app.current.advance(1 / 30, () => {});
    app.current.stop();
    app.openMap();
  });
  await expect(page.locator('.bigmap.on')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('voltar', { cancelable: true })));
  await expect(page.locator('.relics.on .relic')).toHaveCount(3);
});

test('rede de proteção: partida que quebra a cada quadro é encerrada, paga e não prende ninguém', async ({ page }) => {
  await page.evaluate(() => {
    const { app, stage } = (window as any).domina;
    app.start(3);
    app.current.match.tick = 200 * 30;
    const draw = stage.drawUnits;
    let left = 5;
    stage.drawUnits = function (...a: unknown[]) {
      if (left-- > 0) throw new Error('de propósito');
      return draw.apply(this, a);
    };
  });
  await expect(page.locator('.title.on .notice')).toContainText('foi encerrada');
  await expect(page.locator('.title.on .notice')).toContainText('de ouro por ela');
  expect((page as any).errors.length).toBeGreaterThanOrEqual(5);
  (page as any).errors.length = 0;
  await page.evaluate(() => (window as any).domina.app.start(4));
  await expect.poll(() => tick(page), { timeout: 10_000 }).toBeGreaterThan(5);
});

test('rede de proteção: um quadro ruim sozinho não derruba a partida', async ({ page }) => {
  await page.evaluate(() => {
    const { app, stage } = (window as any).domina;
    app.start(3);
    const draw = stage.drawUnits;
    let n = 0;
    stage.drawUnits = function (...a: unknown[]) {
      if (++n % 4 === 0 && n < 30) throw new Error('de propósito');
      return draw.apply(this, a);
    };
  });
  await expect.poll(() => tick(page), { timeout: 10_000 }).toBeGreaterThan(40);
  await expect(page.locator('.hud.on')).toBeVisible();
  (page as any).errors.length = 0;
});

for (const [what, spoil] of [
  ['casa trocada por lixo', 'casa'],
  ['herói sumido', 'heroi'],
  ['mapa cortado', 'mapa'],
  ['texto cortado', 'texto'],
] as const) test(`partida guardada estragada (${what}) avisa e o jogo abre`, async ({ page }) => {
  await page.evaluate((spoil) => {
    const { app } = (window as any).domina;
    app.start(3);
    app.current.match.tick = 200 * 30;
    app.keep();
    app.keep = () => {};
    const text = localStorage.getItem('domina70-partida')!;
    const d = JSON.parse(text);
    if (spoil === 'casa') d.plain.sites[0] = null;
    if (spoil === 'heroi') d.plain.units = [];
    if (spoil === 'mapa') d.cells.owner = 'AAAA';
    localStorage.setItem('domina70-partida', spoil === 'texto' ? text.slice(0, 900) : JSON.stringify(d));
  }, spoil);
  await page.reload();
  await expect(page.locator('.title.on .notice')).toBeVisible();
  await expect(page.locator('.play')).toHaveText('Jogar');
  (page as any).errors.length = 0;
  await page.locator('.play').dispatchEvent('click');
  await expect.poll(() => tick(page), { timeout: 10_000 }).toBeGreaterThan(5);
});
