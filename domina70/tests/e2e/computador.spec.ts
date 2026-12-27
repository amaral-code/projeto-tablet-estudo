import { expect, test, type Page } from '@playwright/test';

/* eslint-disable @typescript-eslint/no-explicit-any */
test.use({ viewport: { width: 1350, height: 940 }, hasTouch: false, isMobile: false });

const at = (page: Page) => page.evaluate(() => {
  const m = (window as any).domina.app.current.match;
  const h = m.byId.get(m.empires[0].heroId);
  return { x: h.x, y: h.y, tick: m.tick, power: m.empires[0].power, used: m.empires[0].stats.powers };
});
/** Abre, aperta jogar, escolhe como andar e passa pela apresentação. */
async function enter(page: Page, way: 'keys' | 'mouse') {
  await page.goto('/?teste');
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.steer')).toBeVisible();
  await page.locator(`.steer .${way}`).click();
  await expect(page.locator('.meet.on')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.meet.on')).toHaveCount(0);
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    for (const u of m.units) if (u.owner !== 0) u.alive = false;
  });
}
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

test('teclado: o mouse não anda, WASD anda, e cada poder tem a sua tecla', async ({ page }) => {
  await enter(page, 'keys');
  const a = await at(page);
  await page.mouse.move(1200, 200);
  await page.waitForTimeout(700);
  expect(far(a, await at(page))).toBeLessThan(0.05);
  // Atalho do computador não é passo.
  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(500);
  for (const k of ['KeyS', 'Shift', 'Control']) await page.keyboard.up(k);
  expect(far(a, await at(page))).toBeLessThan(0.05);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await at(page)).x).toBeGreaterThan(a.x + 0.8);
  await page.keyboard.up('KeyD');
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    Object.assign(m.empires[0], { powers: ['lanche', 'turma'], power: 'lanche', powerAt: m.tick });
  });
  await expect(page.locator('.spare .tool small')).toHaveText('2');
  await page.keyboard.press('Digit2');
  await expect.poll(async () => (await at(page)).used).toBe(1);
  expect((await at(page)).power).toBe('turma');
  await expect(page.locator('.power small')).toHaveText('2');
  // Escolheu uma vez: não pergunta de novo, e troca nas opções.
  await page.reload();
  await page.locator('.options').click();
  await expect(page.locator('.steer-pick [aria-checked=true]')).toHaveText('Teclado');
});

test('o herói anda com as pernas e para em pé', async ({ page }) => {
  await enter(page, 'keys');
  const frame = () => page.evaluate(() => {
    const { app } = (window as any).domina;
    const m = app.current.match;
    return app.stage.units.get(m.empires[0].heroId).body.frame.name as string;
  });
  await expect.poll(frame).toBe('hero0');
  await page.keyboard.down('KeyD');
  const seen = new Set<string>();
  await expect.poll(async () => seen.add(await frame()).size, { intervals: [60] }).toBeGreaterThan(4);
  expect([...seen].filter((k) => k.startsWith('walk0-')).length).toBeGreaterThan(3);
  await page.keyboard.up('KeyD');
  await expect.poll(frame).toBe('hero0');
  // A legenda da tecla não pode aparecer por cima do mapa inteiro.
  await page.evaluate(() => (window as any).domina.app.openMap());
  await expect(page.locator('.bigmap.on')).toBeVisible();
  const over = await page.evaluate(() => {
    const r = document.querySelector('.dash small')!.getBoundingClientRect();
    return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.bigmap');
  });
  expect(over).toBe(true);
});

test('mouse: WASD não anda, o herói segue o ponteiro e para quando ele está num botão', async ({ page }) => {
  await enter(page, 'mouse');
  await page.locator('.dash').hover();
  await page.waitForTimeout(500);
  const a = await at(page);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyA');
  expect(far(a, await at(page))).toBeLessThan(0.05);
  await page.mouse.move(1000, 470);
  await expect.poll(async () => (await at(page)).x).toBeGreaterThan(a.x + 0.8);
});

test('a placa de vídeo cai: a partida para, a imagem volta, e se não voltar um toque abre de novo', async ({ page }) => {
  await enter(page, 'keys');
  const lose = () => page.evaluate(() => {
    const c = document.querySelector('#stage canvas') as HTMLCanvasElement;
    const w = window as any;
    w.gpu ??= (c.getContext('webgl2') ?? c.getContext('webgl'))!.getExtension('WEBGL_lose_context');
    w.gpu.loseContext();
  });
  await lose();
  await expect(page.locator('#carga')).toContainText('A imagem caiu');
  await page.waitForTimeout(300);
  const { tick } = await at(page);
  await page.waitForTimeout(500);
  expect((await at(page)).tick).toBe(tick);
  await page.evaluate(() => (window as any).gpu.restoreContext());
  await expect(page.locator('#carga')).toBeHidden();
  await page.locator('.resume').click();
  await expect.poll(async () => (await at(page)).tick).toBeGreaterThan(tick);
  await lose();
  await expect(page.locator('#carga')).toContainText('Sua partida está guardada', { timeout: 9000 });
  await page.locator('#carga').click();
  await expect(page.locator('.go-on')).toBeVisible({ timeout: 20_000 });
});
