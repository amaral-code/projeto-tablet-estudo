import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as any).errors = errors;
});
test.afterEach(async ({ page }) => {
  expect((page as any).errors).toEqual([]);
});

/** Abre o jogo com este progresso guardado. */
async function open(page: Page, save: object): Promise<void> {
  await page.addInitScript((raw) => localStorage.setItem('domina70', raw), JSON.stringify({ v: 3, ...save }));
  await page.goto('/?teste');
  await page.waitForSelector('.vista.done');
}
/** Uma partida que já terminou, com duas missões cumpridas. `how`: como acabou para a pessoa. */
const end = (page: Page, how: { won: boolean; fall?: object }) =>
  page.evaluate((how) => {
    const { app } = (window as any).domina;
    app.start(3);
    const e = app.current.match.empires[0];
    Object.assign(e.stats, { postsBuilt: 14, tamed: 9 });
    Object.assign(e, { bestShare: how.won ? 0.83 : 0.35, place: 4 });
    app.close({ won: how.won, cause: how.fall ? 'throne' : how.won ? 'share' : 'time', by: how.won ? 0 : 2, fall: how.fall });
    app.finish();
  }, how);

const REGULAR = { matches: 7, gold: 5, wins: 1, best: 0.2, owned: ['novato-0', 'maga-0'], hero: 'maga' };
const FALL = { band: 12, storm: 'tsunami', boss: null, down: false, away: 22 };

test('tela de fim: tudo dentro do cartão e nada se cobre, do celular pequeno ao computador', async ({ page }) => {
  await open(page, REGULAR);
  await end(page, { won: false, fall: FALL });
  await expect(page.locator('.result h1 small')).toHaveText(/12.*tsunami/i);
  for (const [w, h] of [[320, 568], [390, 844], [667, 375], [844, 390], [820, 1180], [1280, 720], [600, 560], [784, 627], [900, 700], [1024, 768], [1061, 640], [1366, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(120);
    const bad = await page.evaluate(() => {
      const card = document.querySelector('.result .card')!.getBoundingClientRect();
      const parts = ['h1', '.feel', '.score', '.share', '.replay', '.rank', '.stats', '.earned', '.prize', '.missions', '.links'].map((q) => ({ q, r: document.querySelector(`.result ${q}`)!.getBoundingClientRect() })).filter(({ r }) => r.width > 0);
      const out = parts.filter(({ r }) => r.left < card.left || r.right > card.right || r.top < card.top || r.bottom > card.bottom).map(({ q }) => `${q} fora do cartão`);
      for (const a of parts) for (const b of parts) if (a !== b && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) out.push(`${a.q} sobre ${b.q}`);
      // Texto que não cabe na própria peça.
      for (const e of document.querySelectorAll<HTMLElement>('.result :is(.share, .score strong, .prize b, .prize i, .cta)')) if (e.scrollWidth > e.clientWidth + 1) out.push(`${e.className || e.tagName} transborda`);
      if (document.querySelector('.result .score')!.getBoundingClientRect().width < 84) out.push('texto da pontuação espremido');
      const again = document.querySelector('.result .cta')!.getBoundingClientRect();
      if (again.top < 0 || again.bottom > innerHeight) out.push('jogar de novo fora da tela');
      return out;
    });
    expect(bad, `${w}x${h}`).toEqual([]);
  }
});

test('perder por outro motivo que não a casa diz o que faltou, e o número do fim aparece junto do recorde', async ({ page }) => {
  await open(page, REGULAR);
  await end(page, { won: false });
  await expect(page.locator('.result h1 small')).toHaveText(/bando/);
  await expect(page.locator('.result .score .old')).toHaveText(/Terminou com \d+%/);
});

test('na derrota o recorde é notícia boa, e o próximo personagem abre a loja nele', async ({ page }) => {
  await open(page, REGULAR);
  await end(page, { won: false });
  await expect(page.locator('.result .score')).toHaveText(/Seu melhor até hoje.*35%/i);
  const [score, you] = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--you)';
    return [document.querySelector('.score strong')!, probe].map((e) => getComputedStyle(e).color);
  });
  expect(score).toBe(you);
  await expect(page.locator('.result .feel.low')).toBeVisible();
  // O rosto é desenhado, não um quadro vazio.
  await expect.poll(() => page.evaluate(() => (document.querySelector('.prize canvas, .prize img') as any)?.width ?? 0)).toBeGreaterThan(0);
  await page.locator('.result .prize').click();
  await expect(page.locator('.shop.on')).toBeVisible();
  const prize = await page.evaluate(() => (window as any).domina.app.wardrobe.nextHero as string);
  await expect(page.locator(`.shop [data-hero=${prize}]`)).toHaveClass(/ on\b/);
  await expect(page.locator('.collection')).toContainText('2 de 17 personagens');
});

test('na vitória o herói comemora e "novo recorde" aparece', async ({ page }) => {
  await open(page, REGULAR);
  await end(page, { won: true });
  await expect(page.locator('.result .feel.glad')).toBeVisible();
  await expect(page.locator('.result .score small').first()).toBeVisible();
  await expect(page.locator('.result .score')).toHaveText(/novo recorde.*83%/i);
});

test('compartilhar: a imagem é feita aqui e vai para o sistema, sem apelido de ninguém e sem pedido à rede', async ({ page }) => {
  await page.addInitScript(() => {
    (navigator as any).canShare = () => true;
    (navigator as any).share = async (d: any) => {
      const at = await createImageBitmap(d.files[0]);
      (window as any).sent = { text: d.text, type: d.files[0].type, w: at.width, h: at.height, keys: Object.keys(d) };
    };
  });
  await open(page, REGULAR);
  await end(page, { won: false });
  const asked: string[] = [];
  page.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()); });
  await page.locator('.result .share').click();
  await expect.poll(() => page.evaluate(() => (window as any).sent)).toBeTruthy();
  const { sent, names } = await page.evaluate(() => ({ sent: (window as any).sent, names: (window as any).domina.app.names as string[] }));
  expect(sent).toMatchObject({ type: 'image/png', w: 1080, h: 1350, keys: ['files', 'text'] });
  expect(sent.text).toContain('35%');
  for (const name of names) expect(sent.text).not.toContain(name);
  expect(asked).toEqual([]);
});

test('sem o compartilhar do sistema a imagem é baixada', async ({ page }) => {
  await page.addInitScript(() => { (navigator as any).canShare = undefined; });
  await open(page, REGULAR);
  await end(page, { won: true });
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.result .share').click()]);
  expect(file.suggestedFilename()).toMatch(/^[a-z0-9]+\.png$/);
  const png = readFileSync((await file.path())!);
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
});

test.describe('dentro de um aplicativo Android', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36' });
  test('sem o compartilhar do sistema não há botão morto', async ({ page }) => {
    await page.addInitScript(() => { (navigator as any).canShare = undefined; });
    await open(page, REGULAR);
    await end(page, { won: true });
    await expect(page.locator('.result .cta')).toBeVisible();
    await expect(page.locator('.result .share')).toHaveCount(0);
  });
});

test('ao voltar: o que está mais perto de ganhar, só depois da primeira partida e só quando é verdade', async ({ page, context }) => {
  await open(page, { matches: 0, gold: 35 });
  await expect(page.locator('.bottom .near, .shelf .owned')).toHaveCount(0);
  await page.locator('.open-shop').click();
  await expect(page.locator('.shop.on')).toBeVisible();
  await expect(page.locator('.collection')).toHaveCount(0);

  const next = await context.newPage();
  await open(next, { matches: 7, gold: 35, owned: ['novato-0', 'maga-0'] });
  await expect(next.locator('.bottom .near')).toHaveText('Falta 1 partida para o Padeiro');
  await expect(next.locator('.shelf .owned')).toHaveText('2/17');
  await next.close();

  const far = await context.newPage();
  await open(far, { matches: 7, gold: 0, missions: { next: 9, open: [{ id: 'torre', n: 0 }, { id: 'raro', n: 0 }, { id: 'poder', n: 0 }] } });
  await expect(far.locator('.bottom .near')).toHaveCount(0);
  await expect(far.locator('.bottom p')).toContainText('80%');
  await far.close();
});
