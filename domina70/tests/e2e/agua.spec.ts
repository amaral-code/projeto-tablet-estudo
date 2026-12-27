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

test('na água o herói senta e troca a arma pelo remo; em terra volta a ferramenta', async ({ page }) => {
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
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(['row0', 'haloRow', 'oar', 'raft']));
  const wet = await shown(page);
  expect(wet).not.toContain('hero0');
  expect(wet.some((f) => /^(tool-|arm-)/.test(f))).toBe(false);
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const hero = m.byId.get(m.empires[0].heroId);
    const s = m.sites[m.empires[0].throneSite];
    hero.x = hero.px = s.x;
    hero.y = hero.py = s.y + 5;
  });
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(['hero0', 'tool-axe', 'bed0']));
  expect(await shown(page)).not.toContain('oar');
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
