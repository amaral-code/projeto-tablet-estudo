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

const tick = (page: Page) => page.evaluate(() => (window as any).domina.app.current.match.tick as number);
const wheel = (page: Page) => page.evaluate(() => ({ ...(window as any).domina.app.current.match.empires[0].spin }) as { open: boolean; used: number });

/** Corre as regras até o primeiro desastre avisar, com o herói no meio da região dele. */
async function warned(page: Page, seed: number): Promise<string> {
  return page.evaluate((seed) => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(seed);
    const m = app.current.match;
    const last: any[] = [];
    while (!m.disaster) app.current.advance(1 / 30, (ev: any[]) => last.splice(0, last.length, ...ev));
    const h = m.byId.get(m.empires[0].heroId);
    h.x = h.px = m.disaster.x;
    h.y = h.py = m.disaster.y;
    app.listen(last);
    return m.disaster.kind as string;
  }, seed);
}

test('o desastre avisa com nome, contagem e seta para fugir, e aparece no mapinha e no mapa inteiro', async ({ page }) => {
  const kind = await warned(page, 21);
  const names: Record<string, string> = { tsunami: 'Tsunami', meteoros: 'Chuva de meteoros', tornado: 'Tornado', nevasca: 'Nevasca', manada: 'Estouro da manada' };
  await expect(page.locator('.herald.storm b')).toHaveText(`${names[kind]}!`);
  await expect(page.locator('.storm-tag.on')).toBeVisible();
  // O frio só vira pressa quando machuca; os outros mandam correr na hora, com o tempo de verdade.
  if (kind !== 'nevasca') {
    await expect(page.locator('.hint.danger.on')).toBeVisible();
    const read = async () => parseInt((await page.locator('.hint.danger b').textContent())!, 10);
    const first = await read();
    expect(first).toBeGreaterThan(5);
    await expect.poll(read).toBeLessThan(first);
    expect(await page.evaluate(() => (window as any).domina.stage.guide !== null)).toBe(true);
  }
  await page.locator('.to-map').tap();
  await expect(page.locator('.bigmap.on ul')).toContainText(names[kind]);
  // Aberto o mapa, o desastre também para.
  const a = await tick(page);
  await page.waitForTimeout(500);
  expect(await tick(page)).toBe(a);
});

test('a partida guardada no meio do desastre volta com ele no mesmo ponto', async ({ page }) => {
  const kind = await warned(page, 34);
  await page.evaluate(() => (window as any).domina.app.pause());
  await page.evaluate(() => (window as any).domina.app.keep());
  const left = await page.evaluate(() => { const m = (window as any).domina.app.current.match; return m.disaster.until - m.tick; });
  await page.reload();
  await page.waitForSelector('.title.on');
  await page.locator('.go-on').dispatchEvent('click');
  await expect(page.locator('.hud.on')).toBeVisible();
  const now = await page.evaluate(() => { const m = (window as any).domina.app.current.match; return { kind: m.disaster?.kind, left: m.disaster ? m.disaster.until - m.tick : 0 }; });
  expect(now.kind).toBe(kind);
  expect(Math.abs(now.left - left)).toBeLessThan(90);
});

test('roda: o herói cai, a volta de graça se apresenta, mostra as chances e entrega o que a regra sorteou', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(5);
    const m = app.current.match;
    // Passa das cartas dos 60 segundos: aqui interessa só a roda.
    while (m.tick < 62 * 30) {
      app.current.input.pick = m.empires[0].offer ? 0 : undefined;
      app.current.advance(1 / 30, () => {});
    }
    app.current.stop();
    const h = m.byId.get(m.empires[0].heroId);
    h.safeUntil = 0;
    h.hp = 0.01;
    // Um golpe qualquer termina de derrubar.
    m.fires.push({ empire: 1, x: h.x, y: h.y, until: m.tick + 90 });
  });
  // Quem cai vira fantasma e vê o mapa: a roda só abre quando a pessoa toca nela.
  await expect(page.locator('.fallen.ghost.on')).toBeVisible({ timeout: 8000 });
  await page.locator('.to-wheel').click();
  await expect(page.locator('.fortune.on .spin-card')).toBeVisible();
  await expect(page.locator('.spin-card')).toContainText('Você caiu!');
  // Parou tudo: escolher com calma não custa nada.
  const a = await tick(page);
  await page.waitForTimeout(500);
  expect(await tick(page)).toBe(a);
  // As oito chances estão à vista antes do botão, somam 100 e batem com o tamanho das fatias.
  const odds = await page.locator('.odds b').allTextContents();
  expect(odds.length).toBe(8);
  expect(odds.reduce((s, v) => s + parseFloat(v), 0)).toBeCloseTo(100, 5);
  await expect(page.locator('.spin-card .go')).toContainText('Girar de graça');
  await page.locator('.spin-card .go').tap();
  await expect(page.locator('.spin-card.won .take')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.ad')).toHaveCount(0);
  // Terminou no prêmio que a regra deu, com o ponteiro dentro da fatia dele.
  const said = await page.locator('.spin-say h2').textContent();
  const under = await page.evaluate(() => {
    const pin = document.querySelector('.wheel .pin')!.getBoundingClientRect();
    const paths = [...document.querySelectorAll('.disc path')];
    const angle = Number(/rotate\(([\d.-]+)deg/.exec((document.querySelector('.disc') as HTMLElement).style.transform)![1]);
    return { angle: ((-angle % 360) + 360) % 360, n: paths.length, pin: pin.width };
  });
  const slices = await page.evaluate(() => {
    const c = (window as any).domina.app.current.match.cfg.wheel.chance as Record<string, number>;
    const total = Object.values(c).reduce((x, y) => x + y, 0);
    return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v / total]));
  });
  const order = ['tropa', 'moedas', 'escudo', 'carga', 'gigante', 'cura', 'poder', 'postos'];
  const names: Record<string, string> = { tropa: 'Reforço', moedas: 'Moedas', escudo: 'Escudo', carga: 'Carga', gigante: 'T-Rex!', cura: 'Cura total', poder: 'Poder novo', postos: 'Postos grátis' };
  let sum = 0;
  const at = order.find((k) => (sum += slices[k] * 360) > under.angle)!;
  expect(names[at]).toBe(said);
  await page.locator('.take').tap();
  await expect(page.locator('.fortune.on')).toHaveCount(0);
  // Caído, a volta levanta na hora, sem esperar os segundos de sempre.
  await expect.poll(() => page.evaluate(() => { const m = (window as any).domina.app.current.match; return m.byId.get(m.empires[0].heroId).alive; })).toBe(true);
  expect(await wheel(page)).toMatchObject({ open: false, used: 1 });
});

test('roda com anúncio: nunca abre sozinha, "agora não" e fechar o anúncio não gastam a volta', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(5);
    const m = app.current.match;
    m.empires[0].spin.used = 1;
    m.empires[0].spin.open = true;
    app.listen([{ type: 'spinOpen', empire: 0, why: 'storm' }]);
  });
  await expect(page.locator('.to-wheel')).toBeVisible();
  const box = (await page.locator('.to-wheel').boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(2000);
  await expect(page.locator('.fortune.on')).toHaveCount(0);
  await page.locator('.to-wheel').tap();
  const [yes, no] = await Promise.all(['.go', '.no'].map((c) => page.locator(`.spin-card ${c}`).boundingBox()));
  expect(no!.width).toBeGreaterThanOrEqual(yes!.width - 1);
  expect(no!.height).toBeGreaterThanOrEqual(yes!.height - 5);
  await page.locator('.spin-card .no').tap();
  await expect(page.locator('.fortune.on')).toHaveCount(0);
  expect(await wheel(page)).toMatchObject({ open: true, used: 1 });
  await page.locator('.to-wheel').tap();
  await expect(page.locator('.spin-card .go')).toContainText('Ver anúncio e girar');
  await page.locator('.spin-card .go').tap();
  await expect(page.locator('.ad')).toContainText('Anúncio de demonstração');
  await page.locator('.ad-close').tap();
  await expect(page.locator('.ad')).toHaveCount(0);
  expect(await wheel(page)).toMatchObject({ open: true, used: 1 });
  await page.locator('.spin-card .go').tap();
  await expect(page.locator('.spin-card.won .take')).toBeVisible({ timeout: 25_000 });
  expect(await wheel(page)).toMatchObject({ open: false, used: 2 });
});

test('a roda cabe inteira em celular pequeno, com o "agora não" sempre à vista', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    const e = app.current.match.empires[0];
    e.spin.used = 1;
    e.spin.open = true;
    app.need = 'storm';
    app.openWheel();
  });
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [568, 320], [640, 360], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => Promise.all(document.querySelector('.spin-card')!.getAnimations().map((a) => a.finished)));
    const out = await page.evaluate(() =>
      [...document.querySelectorAll('.spin-card .wheel, .spin-card button, .spin-card .odds li, .spin-card small')].flatMap((e) => {
        const r = e.getBoundingClientRect();
        return r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 ? [`${e.className || e.tagName} ${Math.round(r.top)}-${Math.round(r.bottom)}`] : [];
      }),
    );
    expect(out, `${w}x${h}`).toEqual([]);
    const touch = (await page.locator('.spin-card .no').boundingBox())!;
    expect(touch.height).toBeGreaterThanOrEqual(44);
  }
});
