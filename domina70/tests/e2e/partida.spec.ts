import { expect, test, type Page } from '@playwright/test';

/** Onde está o analógico preso: o elemento tem tamanho zero, e a posição dele é o centro. */
const stickAt = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector('.stick')!.getBoundingClientRect();
    return { x: r.x, y: r.y };
  });

/** Toca em Jogar e fecha a apresentação dos rivais: o primeiro toque é só dela, nunca do botão que está por baixo. */
async function enter(page: Page): Promise<void> {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  await page.mouse.click(195, 420);
  await expect(page.locator('.meet.on')).toHaveCount(0);
}

/** Joga com toques de verdade. O bot de teste só sugere a direção; quem anda é o dedo. */
async function playUntilEnd(page: Page, limitSec: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const at = await stickAt(page);
  await touch('touchStart', at.x, at.y);
  const t0 = Date.now();
  while (Date.now() - t0 < limitSec * 1000) {
    const s = await page.evaluate(() => {
      const d = (window as any).domina;
      if (d.app.state !== 'playing') return null;
      if (document.querySelector('.relics.on')) return 'cards' as const;
      if (document.querySelector('.fortune.on')) return 'wheel' as const;
      return d.pilot.command(d.app.current.match) as { dx: number; dy: number; tool: string };
    });
    if (!s) return;
    if (s === 'wheel') {
      // A volta de graça se apresentou: gira, pega o prêmio e volta a andar.
      await touch('touchEnd');
      await page.locator('.fortune .go').dispatchEvent('click');
      await page.locator('.fortune .take').dispatchEvent('click', undefined, { timeout: 15_000 });
      await touch('touchStart', at.x, at.y);
      continue;
    }
    if (s === 'cards') {
      // As cartas saem no meio da jogada: solta o direcional, escolhe uma e volta a andar.
      await touch('touchEnd');
      await page.waitForTimeout(450);
      await page.locator('.relic').first().dispatchEvent('click');
      await touch('touchStart', at.x, at.y);
      continue;
    }
    await page.evaluate((i) => ((window as any).domina.app.controls.command.tool = i), s.tool);
    await touch('touchMove', at.x + s.dx * 56, at.y + s.dy * 56);
    await page.waitForTimeout(40);
  }
  throw new Error('a partida não terminou no limite do teste');
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  test.info().annotations.push({ type: 'erros', description: '' });
  (page as any).errors = errors;
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
});
test.afterEach(async ({ page }) => {
  expect((page as any).errors).toEqual([]);
});

test('um toque começa a partida, e só o analógico preso move o herói', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.hud.on')).toBeVisible();
  const where = () =>
    page.evaluate(() => {
      const m = (window as any).domina.app.current.match;
      const h = m.byId.get(m.empires[0].heroId);
      return [h.x, h.y];
    });
  const a = await where();
  const cdp = await page.context().newCDPSession(page);
  await expect(page.locator('.stick.on')).toHaveCount(1);
  const at = await stickAt(page);
  const push = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const command = () => page.evaluate(() => Math.hypot((window as any).domina.app.controls.command.dx, (window as any).domina.app.controls.command.dy));
  // No meio da tela o dedo não anda, e o analógico não sai do lugar.
  await push('touchStart', 230, 420);
  await push('touchMove', 160, 470);
  expect(await command()).toBe(0);
  await push('touchEnd');
  expect(await stickAt(page)).toEqual(at);
  // Nele anda, mesmo com o dedo passando da borda, e ele continua parado.
  await push('touchStart', at.x + 10, at.y);
  await push('touchMove', at.x - 90, at.y + 40);
  expect(await command()).toBeGreaterThan(0.95);
  expect(await stickAt(page)).toEqual(at);
  // Máquina lenta dá menos passos por segundo: espera pelo que o jogo andou, não pelo relógio.
  const walked = async () => {
    const b = await where();
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  };
  await expect.poll(walked, { timeout: 10_000 }).toBeGreaterThan(0.8);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const steps = async (n: number) => {
    const tick = () => page.evaluate(() => (window as any).domina.app.current.match.tick as number);
    const from = await tick();
    await expect.poll(tick, { timeout: 10_000 }).toBeGreaterThanOrEqual(from + n);
  };
  await steps(8);
  const c = await where();
  await steps(8);
  const d = await where();
  // O herói freia aos poucos: "parado" é menos de um milésimo de quadrado.
  expect(Math.hypot(d[0] - c[0], d[1] - c[1])).toBeLessThan(0.001);
});

test('partida acelerada chega à tela final e joga de novo', async ({ page }) => {
  await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.save.matches ||= 2;
    d.app.start(3);
    d.stage.speed = 30;
    d.pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
  });
  await playUntilEnd(page, 90);
  await expect(page.locator('.result.on h1')).toBeVisible();
  await expect(page.locator('.result .replay')).toBeVisible();
  // Cinco rivais, cinco apelidos diferentes, e a pessoa é "Você".
  const names = (await page.locator('.result .tag').allTextContents()).map((n) => n.trim());
  expect(names).toHaveLength(6);
  expect(new Set(names).size).toBe(6);
  expect(names).toContain('Você');
  await page.screenshot({ path: test.info().outputPath('final.png') });
  await page.evaluate(() => ((window as any).domina.stage.speed = 1));
  await page.locator('.result .cta').click();
  await expect(page.locator('.hud.on')).toBeVisible();
  await expect(page.locator('.clock')).toHaveText(/^(10:00|9:5\d)$/);
});

test('pausar para o relógio e continuar volta', async ({ page }) => {
  await enter(page);
  await page.locator('.pause').click();
  await expect(page.locator('.pausebox.on')).toBeVisible();
  const tick = () => page.evaluate(() => (window as any).domina.app.current.match.tick);
  const a = await tick();
  await page.waitForTimeout(500);
  expect(await tick()).toBe(a);
  await expect(page.locator('.so-far')).toHaveText(/1º lugar|\dº lugar/);
  await page.locator('.resume').click();
  // 3, 2, 1: a partida ainda espera. Pausar no meio volta para a pausa, e um toque começa na hora.
  await expect(page.locator('.count.on')).toHaveText('3');
  expect(await tick()).toBe(a);
  await page.keyboard.press('Escape');
  await expect(page.locator('.pausebox.on')).toBeVisible();
  await page.waitForTimeout(2200);
  expect(await tick()).toBe(a);
  await page.locator('.resume').click();
  await expect.poll(tick, { timeout: 6000 }).toBeGreaterThan(a);
  await expect(page.locator('.count.on')).toHaveCount(0);
  await page.locator('.pause').click();
  await page.locator('.resume').click();
  await page.locator('.count.on').click();
  await expect(page.locator('.count.on')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).domina.app.stage.running)).toBe(true);
});

test('troca de idioma na tela inicial', async ({ page }) => {
  await expect(page.locator('.play b')).toHaveText('10 min');
  await page.locator('.flip').click();
  await page.locator('.langs [lang=en]').click();
  await expect(page.locator('.quick small')).toHaveText('quick');
});

test('a tela não treme: câmera parada com o herói parado, mesmo com tremor pedido', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await page.waitForTimeout(1500);
  const spread = await page.evaluate(async () => {
    const s = (window as any).domina.stage;
    const seen: number[] = [];
    for (let k = 0; k < 20; k++) {
      s.shake(1);
      await new Promise((ok) => requestAnimationFrame(ok));
      seen.push(s.cameras.main.scrollX);
    }
    return Math.max(...seen) - Math.min(...seen);
  });
  expect(spread).toBeLessThan(1);
});

test('loja: anúncio de demonstração veste o novato e tudo fica salvo', async ({ page }) => {
  await page.locator('.to-heroes').click();
  await expect(page.locator('.shop.on .card-hero')).toHaveCount(17);
  // Sem ouro não compra.
  await page.locator('.shop [data-hero=maga]').click();
  await expect(page.locator('.shop-act .cta')).toBeDisabled();
  // Fechar antes do fim não libera nada.
  await page.locator('.watch').click();
  await page.locator('.ad-close').click();
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('domina70') ?? '{}'));
  expect((await save()).ads).toBe(0);
  await page.locator('.watch').click();
  await expect(page.locator('.ad')).toHaveCount(0, { timeout: 9000 });
  expect(await save()).toMatchObject({ ads: 1, hero: 'novato', outfit: 1 });
  await page.reload();
  await page.waitForSelector('.title.on');
  const cast = await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.save.matches ||= 2;
    d.app.start(3);
    return d.app.current.match.empires[0];
  });
  expect(cast).toMatchObject({ hero: 'novato', outfit: 1, fast: false });
});

test('botão de poder solta o poder e entra em recarga', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => ((window as any).domina.app.current.match.empires[0].powerAt = 0));
  await expect(page.locator('.power.ready')).toBeVisible();
  // Inteiro, o lanche não é gasto: machuca o herói antes.
  await page.evaluate(() => ((window as any).domina.app.current.match.units.find((u: any) => u.kind === 'hero' && u.owner === 0).hp = 50));
  await page.locator('.power').dispatchEvent('pointerdown');
  await expect(page.locator('.power.ready')).toHaveCount(0);
  await expect(page.locator('.power b')).toHaveText(/^2\d$/);
  expect(await page.evaluate(() => (window as any).domina.app.current.match.empires[0].stats.powers)).toBe(1);
});

const tickOf = (page: Page) => page.evaluate(() => (window as any).domina.app.current.match.tick as number);
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('domina70-partida'));

test('fechar o jogo à força no meio da partida e continuar de onde parou', async ({ page, context }) => {
  await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.save.matches ||= 2;
    d.app.start(6);
    // Dá o primeiro salvamento antes dos 60 segundos, quando as cartas parariam o jogo.
    d.stage.speed = 2;
  });
  // Só o salvamento automático, de 15 em 15 segundos, tem chance de agir.
  await expect.poll(() => saved(page), { timeout: 40_000 }).not.toBeNull();
  const at = await page.evaluate(() => {
    const d = (window as any).domina;
    // Celular que mata o jogo não avisa: nada roda na saída.
    d.app.keep = () => {};
    return JSON.parse(localStorage.getItem('domina70-partida')!).plain.tick as number;
  });
  expect(at).toBeGreaterThan(300);
  await page.close();
  const again = await context.newPage();
  await again.goto('/?teste');
  await expect(again.locator('.go-on b')).toHaveText('Continuar partida');
  await again.locator('.go-on').dispatchEvent('click');
  await expect(again.locator('.hud.on')).toBeVisible();
  const now = await tickOf(again);
  expect(now).toBeGreaterThanOrEqual(at);
  expect(now).toBeLessThan(at + 120);
  await expect.poll(() => tickOf(again)).toBeGreaterThan(now);
});

test('sair pede confirmação, diz o que se perde e paga o que já foi jogado', async ({ page }) => {
  await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.save.matches ||= 2;
    d.app.start(3);
    d.app.current.match.tick = 300 * 30;
  });
  await page.locator('.pause').click();
  await page.locator('.quit').click();
  await expect(page.locator('.leave')).toContainText('60 de ouro da vitória');
  // Guardar deixa a partida esperando.
  await page.locator('.keep').click();
  await expect(page.locator('.go-on')).toBeVisible();
  expect(await saved(page)).not.toBeNull();
  await page.locator('.go-on').dispatchEvent('click');
  await page.locator('.pause').click();
  await page.locator('.quit').click();
  await page.locator('.give-up').click();
  await expect(page.locator('.play b')).toHaveText('10 min');
  expect(await saved(page)).toBeNull();
  const gold = await page.evaluate(() => JSON.parse(localStorage.getItem('domina70')!).gold);
  expect(gold).toBeGreaterThan(5);
  expect(gold).toBeLessThan(40);
});

test('fechar bem na hora em que a partida acaba não perde o ouro', async ({ page }) => {
  await page.evaluate(() => {
    const d = (window as any).domina;
    d.app.start(3);
    d.app.close({ won: true, cause: 'share', by: 0 });
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('domina70')!));
  expect(s).toMatchObject({ matches: 1, wins: 1 });
  expect(s.gold).toBeGreaterThanOrEqual(75);
  await expect(page.locator('.result.on')).toBeVisible();
});

test('dois botões por padrão; o modo manual traz de volta as três ferramentas', async ({ page }) => {
  await enter(page);
  await expect(page.locator('.arsenal .tool:visible')).toHaveCount(2);
  await page.locator('.dash').dispatchEvent('pointerdown');
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.empires[0].stats.dashes)).toBe(1);
  await page.locator('.pause').click();
  await page.locator('.switch.auto').click();
  await page.locator('.resume').click();
  await expect(page.locator('.arsenal .tool:visible')).toHaveCount(5);
});

for (const [name, w, h] of [
  ['em pé', 390, 844],
  ['deitado', 844, 390],
  ['computador', 1280, 720],
] as const) {
  test(`nada do placar se sobrepõe: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.play').dispatchEvent('click');
    await page.setViewportSize({ width: w, height: h });
    await expect
      .poll(() => page.locator('#stage canvas').evaluate((c) => [Math.round(c.getBoundingClientRect().width), Math.round(c.getBoundingClientRect().height)]))
      .toEqual([w, h]);
    // A imagem interna acompanha a proporção da tela: sem esticar.
    const ratio = await page.locator('#stage canvas').evaluate((c) => (c as HTMLCanvasElement).width / (c as HTMLCanvasElement).height);
    expect(ratio).toBeCloseTo(w / h, 1);
    const boxes = await page.evaluate(() =>
      ['.pause', '.minimap', '.power', '.dash', '.left', '.pct'].map((q) => {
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
  });
}

test('trocar de idioma e voltar da loja não refaz a partida preparada; a loja aberta no resultado volta ao início', async ({ page }) => {
  // A próxima partida é montada atrás do menu: sem ela ainda não há o que comparar.
  await page.waitForFunction(() => (window as any).domina.app.next);
  const world = () => page.evaluate(() => ((window as any).same ??= (window as any).domina.app.next) === (window as any).domina.app.next);
  expect(await world()).toBe(true);
  await page.locator('.flip').click();
  await page.locator('.langs [lang=en]').click();
  await expect(page.locator('.title .quick small')).toHaveText('quick');
  await page.locator('.to-heroes').click();
  await page.locator('.shop .back').click();
  await expect(page.locator('.title.on')).toBeVisible();
  expect(await world()).toBe(true);
  await page.evaluate(() => {
    const a = (window as any).domina.app;
    a.save.matches ||= 2;
    a.start(3);
    a.close({ won: false, cause: 'throne', by: 1 });
    a.finish();
    a.result.onShop();
  });
  await page.locator('.shop .back').click();
  await expect(page.locator('.title.on')).toBeVisible();
  await expect(page.locator('.hud.on')).toHaveCount(0);
  expect(await world()).toBe(false);
});

test('botão voltar do Android fecha o que está aberto, pausa a partida e só sai pela tela inicial', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
  const back = () => page.evaluate(() => !window.dispatchEvent(new Event('voltar', { cancelable: true })));
  expect(await back()).toBe(false);
  await page.locator('.to-heroes').click();
  expect(await back()).toBe(true);
  await expect(page.locator('.shop')).not.toHaveClass(/on/);
  await page.locator('.play').dispatchEvent('click');
  await page.waitForFunction(() => (window as any).domina.app.state === 'playing');
  expect(await back()).toBe(true);
  await expect(page.locator('.pausebox')).toHaveClass(/on/);
  expect(await back()).toBe(true);
  await expect(page.locator('.pausebox')).not.toHaveClass(/on/);
});

test('qualidade escolhida vale na hora, fica guardada e partida parada desenha a metade dos quadros', async ({ browser }) => {
  // Em tela de nitidez dobrada, como a de quase todo celular: na comum a baixa não tem o que cortar.
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'pt-BR' })).newPage();
  await page.goto('/?teste');
  await page.waitForFunction(() => (window as any).domina.app.next);
  const width = () => page.evaluate(() => (window as any).domina.stage.game.canvas.width as number);
  await page.locator('.options').click();
  await page.locator('[data-q=high]').click();
  expect(await width()).toBe(780);
  await page.locator('[data-q=low]').click();
  expect(await width()).toBe(468);
  // A tela de início é um desenho parado: o motor do jogo não gasta nada com ela.
  const cap = () => page.evaluate(() => (window as any).domina.engine.cap());
  expect(await cap()).toBe(0);
  await page.reload();
  await page.waitForFunction(() => (window as any).domina.app.next);
  expect(await width()).toBe(468);
  await page.evaluate(() => (window as any).domina.app.start(3));
  expect(await cap()).toBe(60);
  // Partida parada: a metade dos quadros basta.
  await page.locator('.pause').click();
  expect(await cap()).toBe(30);
});

test('aparelho lento não vira câmera lenta: o relógio da partida acompanha o de verdade desde o primeiro segundo', async ({ page }) => {
  const rate = await page.evaluate(async () => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    // Cada quadro leva uns 45 ms, como num celular fraco. Com a máquina dos testes cheia, bem mais: por isso a conta usa
    // os quadros que saíram de verdade, e só travada acima de 0,2 s pode ficar de fora do relógio.
    let on = true;
    let last = 0;
    let due = 0;
    const slow = (now: number) => {
      if (last) due += Math.min(now - last, 200);
      last = now;
      const t = performance.now();
      while (performance.now() - t < 45);
      if (on) requestAnimationFrame(slow);
    };
    requestAnimationFrame(slow);
    await new Promise((ok) => setTimeout(ok, 600));
    const from = app.current.match.tick;
    due = 0;
    await new Promise((ok) => setTimeout(ok, 2500));
    on = false;
    return ((app.current.match.tick - from) / 30) * 1000 / due;
  });
  expect(rate).toBeGreaterThan(0.8);
  expect(rate).toBeLessThan(1.15);
});

test('casa atacada longe do herói: placa com lado, vida e passos; e a meta curta é passar quem está à frente', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => {
    const { app, stage } = (window as any).domina;
    const m = app.current.match;
    app.current.bots.length = 0;
    const h = m.units.find((u: any) => u.kind === 'hero' && u.owner === 0);
    const s = m.sites[m.empires[0].throneSite];
    const far = m.sites.find((o: any) => !o.throne && o.owner === -1 && Math.abs(o.x - s.x) + Math.abs(o.y - s.y) > 16);
    Object.assign(h, { x: far.x + 2, y: far.y + 2 });
    m.empires[2].cells = m.empires[0].cells + 300;
    m.tick += 90 * 30;
    s.hp = s.maxHp * 0.6;
    setInterval(() => { s.lastHit = m.tick; }, 100);
    void stage;
  });
  await expect(page.locator('.sign.home.on b')).toHaveText(/%.*passos/);
  await expect(page.locator('.goal-text')).toHaveText(/\dº · passe .+: \d+%/);
  if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/casa.png` });
});
