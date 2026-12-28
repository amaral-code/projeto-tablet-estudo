import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
});
test.afterEach(async ({ page }) => {
  expect((page as any).errors).toEqual([]);
});

/** Começa uma partida e corre as regras até existirem cristais e pontos de arma, sem esperar o relógio. */
async function begin(page: Page, seed = 21, sec = 80): Promise<void> {
  await page.evaluate(
    ([seed, sec]) => {
      const { app } = (window as any).domina;
      app.save.matches ||= 2;
      app.start(seed);
      const m = app.current.match;
      while (m.tick < sec * 30) {
        // Aos 60 segundos chegam as cartas: escolhe a primeira, como uma pessoa faria.
        app.current.input.pick = m.empires[0].offer ? 0 : undefined;
        app.current.advance(1 / 30, () => {});
      }
      app.current.stop();
    },
    [seed, sec],
  );
  await expect(page.locator('.hud.on')).toBeVisible();
}
/** Leva o herói até um ponto do mapa. */
const goTo = (page: Page, kind: 'power' | 'weapon', off = 0) =>
  page.evaluate(
    ([kind, off]) => {
      const m = (window as any).domina.app.current.match;
      const o = m.orbs.find((k: any) => k.kind === kind);
      const h = m.byId.get(m.empires[0].heroId);
      h.x = h.px = o.x + (off as number);
      h.y = h.py = o.y;
      h.hp = h.maxHp;
      h.raft = 0;
      return o.id as number;
    },
    [kind, off],
  );
const me = (page: Page) =>
  page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const e = m.empires[0];
    return { powers: e.powers as string[], power: e.power as string, armed: e.armed as boolean, used: e.stats.powers as number, tick: m.tick as number, cells: e.cells as number };
  });

test('cristal ensina um poder novo, o botão troca e o poder pequeno sai com um toque', async ({ page }) => {
  await begin(page);
  await expect(page.locator('.spare .tool')).toHaveCount(0);
  const before = await me(page);
  await goTo(page, 'power');
  await expect.poll(async () => (await me(page)).powers.length).toBe(before.powers.length + 1);
  const got = await me(page);
  expect(got.power).toBe(got.powers.at(-1));
  await expect(page.locator('.toast', { hasText: 'Poder novo' })).toBeVisible();
  await expect(page.locator('.spare .tool')).toHaveCount(1);
  // Alvo de dedo: 44 px ou mais.
  const box = (await page.locator('.spare .tool').boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  // Pronto: o toque já solta. O lanche serve a quem está machucado.
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    m.empires[0].powerAt = 0;
    m.units.find((u: any) => u.kind === 'hero' && u.owner === 0).hp = 50;
  });
  await page.locator('.spare .tool').dispatchEvent('pointerdown');
  await expect.poll(async () => (await me(page)).used).toBe(before.used + 1);
  expect((await me(page)).power).toBe(before.power);
  // Recarregando: só troca de lugar com o do botão grande.
  await page.locator('.spare .tool').dispatchEvent('pointerdown');
  await expect.poll(async () => (await me(page)).power).toBe(got.power);
  expect((await me(page)).used).toBe(before.used + 1);
});

test('arma: a partida para, "agora não" não insiste, fechar o anúncio não dá nada e ver até o fim dá a arma', async ({ page }) => {
  await begin(page);
  await goTo(page, 'weapon');
  await expect(page.locator('.armory.on .arm-card')).toBeVisible();
  // Tempo, terra e rivais parados.
  const a = await me(page);
  await page.waitForTimeout(700);
  expect(await me(page)).toEqual(a);
  const [yes, no] = await Promise.all(['.watch', '.no'].map((c) => page.locator(`.armory ${c}`).boundingBox()));
  expect(no!.width).toBeGreaterThanOrEqual(yes!.width - 1);
  expect(no!.height).toBeGreaterThanOrEqual(44);
  // Toque de dedo: com o mouse, o herói andaria até o ponteiro.
  await page.locator('.armory .no').tap();
  await expect(page.locator('.armory.on')).toHaveCount(0);
  await expect.poll(async () => (await me(page)).tick).toBeGreaterThan(a.tick + 45);
  await expect(page.locator('.armory.on')).toHaveCount(0);
  expect((await me(page)).armed).toBe(false);
  // Saiu de perto e voltou: a carta abre de novo.
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const t = m.sites[m.empires[0].throneSite];
    const h = m.byId.get(m.empires[0].heroId);
    h.x = h.px = t.x;
    h.y = h.py = t.y + 2;
  });
  await page.waitForTimeout(400);
  await goTo(page, 'weapon');
  await page.locator('.armory.on .watch').tap();
  await expect(page.locator('.ad')).toContainText('Anúncio de demonstração');
  await page.locator('.ad-close').tap();
  await expect(page.locator('.armory.on')).toHaveCount(0);
  expect((await me(page)).armed).toBe(false);
  await page.evaluate(() => ((window as any).domina.app.armNo = null));
  await goTo(page, 'weapon');
  await page.locator('.armory.on .watch').tap();
  const during = await me(page);
  await expect(page.locator('.ad')).toHaveCount(0, { timeout: 12_000 });
  // O anúncio inteiro passou sem um passo de jogo.
  await expect.poll(async () => (await me(page)).armed).toBe(true);
  expect((await me(page)).tick - during.tick).toBeLessThan(60);
  await expect(page.locator('.toast', { hasText: 'Arma nova' })).toBeVisible();
  // Uma por partida: os pontos somem.
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.orbs.filter((o: any) => o.kind === 'weapon').length)).toBe(0);
});

test('tocar no mapinha abre o mapa inteiro com a partida parada; voltar fecha', async ({ page }) => {
  await begin(page);
  const hit = (await page.locator('.to-map').boundingBox())!;
  expect(Math.min(hit.width, hit.height)).toBeGreaterThanOrEqual(44);
  await page.touchscreen.tap(hit.x + hit.width / 2, hit.y + hit.height / 2);
  await expect(page.locator('.bigmap.on')).toBeVisible();
  const a = await me(page);
  await page.waitForTimeout(500);
  expect((await me(page)).tick).toBe(a.tick);
  await expect(page.locator('.bigmap ol li')).toHaveCount(6);
  await expect(page.locator('.bigmap .home')).toHaveCount(6);
  await expect(page.locator('.bigmap ol li.me')).toContainText('Você');
  for (const [w, h] of [[390, 844], [360, 640], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    const fit = await page.evaluate(() => {
      const s = document.querySelector('.sheet')!.getBoundingClientRect();
      const a = document.querySelector('.bigmap aside')!.getBoundingClientRect();
      const inside = (r: DOMRect) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      return { sheet: inside(s), aside: inside(a), wide: s.width, ratio: s.width / s.height };
    });
    expect(fit).toMatchObject({ sheet: true, aside: true });
    expect(fit.wide).toBeGreaterThan(200);
    expect(fit.ratio).toBeCloseTo(98 / 127, 1);
  }
  // O botão voltar do Android fecha o mapa e a partida anda de novo.
  await page.evaluate(() => window.dispatchEvent(new Event('voltar', { cancelable: true })));
  await expect(page.locator('.bigmap.on')).toHaveCount(0);
  await expect.poll(async () => (await me(page)).tick).toBeGreaterThan(a.tick);
});

test('loja mostra os cinco poderes de cada herói e explica o que foi tocado', async ({ page }) => {
  await page.locator('.to-heroes').dispatchEvent('click');
  await expect(page.locator('.kit button')).toHaveCount(5);
  await expect(page.locator('.about .power b')).toHaveText('Lanche');
  await page.locator('.kit button').nth(1).click();
  await expect(page.locator('.about .power b')).toHaveText('Panelaço');
  const size = (await page.locator('.kit button').first().boundingBox())!;
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
});

test('a carta da arma cabe inteira em celular pequeno, com o "agora não" sempre à vista', async ({ page }) => {
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [568, 320], [640, 360], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const hero of ['lenhadora', 'gladiador', 'maga']) {
      await page.evaluate((id) => {
        const { app } = (window as any).domina;
        if (app.state !== 'playing') app.start(3);
        app.freeze();
        app.armory.open(id);
      }, hero);
      // Espera a carta parar de crescer.
      await page.evaluate(() => Promise.all(document.querySelector('.arm-card')!.getAnimations().map((a) => a.finished)));
      const out = await page.evaluate(() =>
        [...document.querySelectorAll('.arm-card, .arm-card button, .arm-card > p')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5;
        }).length,
      );
      expect(out, `${hero} em ${w}x${h}`).toBe(0);
    }
  }
});
