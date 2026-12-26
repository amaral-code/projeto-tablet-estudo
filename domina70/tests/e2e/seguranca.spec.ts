import { expect, test } from '@playwright/test';

/** O jogo pronto roda inteiro dentro da própria lista do que pode carregar, e o que vem de fora não roda. */
test('a página só carrega o que é dela, e código injetado não roda', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { broken: string[] };
    w.broken = [];
    document.addEventListener('securitypolicyviolation', (e) => w.broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto('/?teste');
  await page.waitForFunction(() => 'domina' in window);
  await page.evaluate(() => {
    const { app } = (window as unknown as { domina: { app: { start(seed: number): void } } }).domina;
    app.start(7);
  });
  await page.waitForTimeout(2500);
  const broken = () => page.evaluate(() => (window as unknown as { broken: string[] }).broken);
  expect(await broken(), 'o jogo normal não esbarra na lista').toEqual([]);

  const ran = await page.evaluate(async () => {
    const s = document.createElement('script');
    s.textContent = 'window.invadiu = true';
    document.body.append(s);
    const img = document.createElement('div');
    img.innerHTML = '<img src="x" onerror="window.invadiu = true">';
    document.body.append(img);
    const out = await fetch('https://exemplo.invalid/roubo').then(() => 'saiu', () => 'barrado');
    await new Promise((ok) => setTimeout(ok, 300));
    return { inside: 'invadiu' in window, out };
  });
  expect(ran).toEqual({ inside: false, out: 'barrado' });
  expect((await broken()).some((b) => b.startsWith('connect-src https://exemplo.invalid')), 'o envio para fora parou na lista').toBe(true);
});
