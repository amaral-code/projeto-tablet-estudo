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

/** Peças que estão na tela agora. */
const shown = (page: Page) =>
  page.evaluate(() => ((window as any).domina.stage.children.list as any[]).filter((o) => o.visible && o.active && o.frame).map((o) => o.frame.name as string));

test('na água o herói senta, rema com as mãos e larga a arma; em terra volta a ferramenta', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    const m = app.current.match;
    const { w, h } = m.map;
    const { float } = m.paths;
    const hero = m.byId.get(m.empires[0].heroId);
    // Mar aberto: nada de terra em volta.
    for (let c = w * 4; c < w * (h - 4); c++) {
      const x = c % w;
      if (x < 4 || x > w - 5 || ![-3, 0, 3].every((dy) => [-3, 0, 3].every((dx) => float[c + dx + dy * w] === 1))) continue;
      hero.x = hero.px = x + 0.5;
      hero.y = hero.py = Math.floor(c / w) + 0.5;
      hero.raft = 2;
      break;
    }
  });
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(['row0', 'haloRow', 'raft']));
  const wet = await shown(page);
  expect(wet).not.toContain('hero0');
  expect(wet.some((f) => /^(tool-|arm-)/.test(f))).toBe(false);
  // Andando, os quadros da remada se revezam, e o contorno acompanha o mesmo quadro.
  await page.keyboard.down('d');
  const pulls = new Set<string>();
  await expect.poll(async () => {
    const now = await shown(page);
    const pull = now.find((f) => /^row0-\d$/.test(f));
    if (pull) {
      pulls.add(pull);
      expect(now).toContain(pull.replace('row0', 'haloRow'));
    }
    return pulls.size;
  }).toBeGreaterThan(3);
  // Trocou de lado sem soltar a primeira tecla: vale a última, sem parar no meio.
  await page.keyboard.down('a');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.input.dx)).toBe(-1);
  await page.keyboard.up('a');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.input.dx)).toBe(1);
  await page.keyboard.up('d');
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const hero = m.byId.get(m.empires[0].heroId);
    const s = m.sites[m.empires[0].throneSite];
    hero.x = hero.px = s.x;
    hero.y = hero.py = s.y + 5;
  });
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(['hero0', 'tool-axe', 'bed0']));
  expect((await shown(page)).some((f) => f.startsWith('row0'))).toBe(false);
});

test('parar em cima da cama dorme, avisa o que faz e cura; andar levanta', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    const m = app.current.match;
    const hero = m.byId.get(m.empires[0].heroId);
    const s = m.sites[m.empires[0].throneSite];
    m.storm.at = 1e9;
    hero.x = hero.px = s.x + m.cfg.bed.x + 0.3;
    hero.y = hero.py = s.y + m.cfg.bed.y;
    hero.hp = 20;
  });
  await expect.poll(() => shown(page)).toContain('nap0');
  await expect(page.locator('.toasts')).toContainText('Dormindo');
  const hp = () => page.evaluate(() => { const m = (window as any).domina.app.current.match; return m.byId.get(m.empires[0].heroId).hp as number; });
  await expect.poll(hp).toBeGreaterThan(45);
  await page.keyboard.down('d');
  await expect.poll(() => shown(page)).not.toContain('nap0');
  await page.keyboard.up('d');
});

test('tubarão: barbatana e aviso na beirada do mar, pulo no barco, e a pessoa volta para a base', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    const m = app.current.match;
    const hero = m.byId.get(m.empires[0].heroId);
    m.storm.at = 1e9;
    hero.x = hero.px = 6.5;
    hero.y = hero.py = 8.5;
    hero.raft = 2;
  });
  await expect(page.locator('.toasts')).toContainText('Tubarão!');
  await expect.poll(async () => (await shown(page)).some((f) => f.startsWith('fin-'))).toBe(true);
  await expect.poll(async () => (await shown(page)).some((f) => f.startsWith('shark-')), { intervals: [50] }).toBe(true);
  await expect(page.locator('.toasts')).toContainText('O tubarão comeu você');
  await expect(page.locator('.hint.on')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => {
      const m = (window as any).domina.app.current.match;
      const h = m.byId.get(m.empires[0].heroId);
      const s = m.sites[m.empires[0].throneSite];
      return h.alive && Math.hypot(h.x - s.x, h.y - s.y) < 8;
    }), { timeout: 15000 })
    .toBe(true);
});
