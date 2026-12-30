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

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('domina70') ?? '{}'));
/** Ouro e o que mais o teste precisar, como se a pessoa já tivesse jogado. */
const rich = (page: Page, more: Record<string, unknown>) =>
  page.evaluate((more) => {
    const { app } = (window as any).domina;
    Object.assign(app.save, more);
    app.storage.save(app.save);
    app.writeTitle();
  }, more);
const again = async (page: Page) => {
  await page.reload();
  await page.waitForSelector('.vista.done');
};
/** Corre as regras até uma condição da partida, entregando os avisos ao jogo como ele os receberia. */
const until = (page: Page, cond: string, max = 20000) =>
  page.evaluate(
    ({ cond, max }) => {
      const { app } = (window as any).domina;
      const f = new Function('m', `return !!(${cond})`);
      let n = 0;
      while (!f(app.current.match) && n++ < max) app.current.advance(1 / 30, (ev: any[]) => app.listen(ev));
      return f(app.current.match) as boolean;
    },
    { cond, max },
  );

test('personagem comprado fica no inventário, desconta uma vez só, e é ele que entra na partida', async ({ page }) => {
  await rich(page, { gold: 500 });
  await page.locator('.to-heroes').click();
  await expect(page.locator('.shop.on .card-hero')).toHaveCount(17);
  await page.locator('.shop [data-hero=lenhadora]').click();
  await expect(page.locator('.rarity')).toHaveText('Lendário');
  await expect(page.locator('.perk')).toContainText('20%');
  await page.locator('.shop-act .cta').dblclick();
  await expect(page.locator('.shop-act .cta')).toHaveText('Em uso');
  await expect(page.locator('.shop-top .gold')).toHaveText('350');
  expect(await saved(page)).toMatchObject({ gold: 350, hero: 'lenhadora', outfit: 0 });
  // A roupa: compra, aparece na vitrine e no retrato da partida.
  await page.locator('.look').nth(3).click();
  await page.locator('.shop-act .cta').click();
  await expect(page.locator('.shop-top .gold')).toHaveText('130');
  await again(page);
  expect(await saved(page)).toMatchObject({ gold: 130, hero: 'lenhadora', outfit: 3 });
  await expect(page.locator('.purse b')).toHaveText('130');
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet.on')).toBeVisible();
  const cast = await page.evaluate(() => (window as any).domina.app.current.match.empires.map((e: any) => ({ hero: e.hero, outfit: e.outfit })));
  expect(cast[0]).toEqual({ hero: 'lenhadora', outfit: 3 });
  // Ninguém mais aparece com o personagem da pessoa.
  expect(cast.slice(1).some((e: any) => e.hero === 'lenhadora')).toBe(false);
});

test('cada pessoa tem o seu inventário: o que se compra num aparelho não aparece no outro', async ({ browser }) => {
  const [a, b] = await Promise.all([1, 2].map(async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto('/?teste');
    await page.waitForSelector('.vista.done');
    return page;
  }));
  await rich(a, { gold: 100 });
  await a.locator('.dock [data-tab=items]').click();
  await a.locator('.shop [data-item=pocao]').click();
  await expect(a.locator('.shop .note')).toHaveText('Poção de vida na mochila!');
  expect((await saved(a)).items).toEqual({ pocao: 1 });
  await again(b);
  expect((await saved(b)).items ?? {}).toEqual({});
  expect((await saved(b)).gold ?? 0).toBe(0);
  await a.context().close();
  await b.context().close();
});

test('consumível: compra, usa pela mochila com o jogo parado, faz efeito e sai do inventário uma vez', async ({ page }) => {
  await rich(page, { gold: 90 });
  await page.locator('.dock [data-tab=items]').click();
  await page.locator('.shop [data-item=cesta]').click();
  await page.locator('.shop [data-item=cesta]').click();
  await page.locator('.shop [data-item=corneta]').click();
  await expect(page.locator('.shop-top .gold')).toHaveText('5');
  // Acabou o ouro: nenhum botão de compra aceita mais.
  await expect(page.locator('.shop-items .buy:enabled')).toHaveCount(0);
  await page.locator('.shop .back').click();
  await page.evaluate(() => (window as any).domina.app.start(3));
  await expect(page.locator('.to-bag b')).toHaveText('3');
  const wood = () => page.evaluate(() => (window as any).domina.app.current.match.empires[0].wood as number);
  const before = await wood();
  await page.locator('.to-bag').tap();
  await expect(page.locator('.bagbox.on')).toBeVisible();
  const at = await page.evaluate(() => (window as any).domina.app.current.match.tick);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).domina.app.current.match.tick)).toBe(at);
  await page.locator('.bagbox [data-item=cesta]').tap();
  await expect.poll(wood).toBe(before + 18);
  await expect(page.locator('.to-bag b')).toHaveText('2');
  expect((await saved(page)).items).toEqual({ cesta: 1, corneta: 1 });
  // O próximo espera um pouco, e a mochila diz quanto.
  await page.locator('.to-bag').tap();
  await expect(page.locator('.bag-card > p')).toContainText('Pode usar outro em');
  await expect(page.locator('.bagbox [data-item=cesta]')).toBeDisabled();
  // Fechar tudo e voltar: o que foi gasto continua gasto e o efeito continua valendo.
  await again(page);
  await page.locator('.go-on').dispatchEvent('click');
  await expect(page.locator('.hud.on')).toBeVisible();
  expect(await wood()).toBeGreaterThanOrEqual(before + 18);
  await expect(page.locator('.to-bag b')).toHaveText('2');
});

test('pacote cobra só pelos heróis que faltam, e o passe põe um desastre na mochila de toda partida', async ({ page }) => {
  await rich(page, { gold: 3000 });
  await page.locator('.dock [data-tab=offers]').click();
  await expect(page.locator('.offer')).toHaveCount(2);
  const price = Number((await page.locator('[data-item=pack]').textContent())!.trim().split(/\s+/).pop());
  await page.locator('[data-item=pack]').click();
  await page.locator('[data-item=pass]').click();
  await expect(page.locator('.offer .mine')).toHaveCount(2);
  const s = await saved(page);
  expect(s.gold).toBe(3000 - price - 900);
  for (const id of ['lenhadora', 'gladiador', 'arqueira', 'maga', 'domador', 'demolidor', 'ventania']) expect(s.owned).toContain(`${id}-0`);
  await page.locator('.shop .back').click();
  // A partida que estava pronta atrás do menu não tinha o passe: outra é montada.
  await page.evaluate(() => (window as any).domina.app.start());
  await expect(page.locator('.to-bag.storm b')).toHaveText('1');
  await page.locator('.to-bag').tap();
  await page.locator('.bagbox [data-item=storm]').tap();
  await expect(page.locator('.bigmap.aim.on')).toBeVisible();
  await expect(page.locator('.fire')).toBeDisabled();
  await page.locator('.aim-kinds [data-kind=tornado]').tap();
  const box = (await page.locator('.bigmap .sheet').boundingBox())!;
  await page.touchscreen.tap(box.x + box.width * 0.6, box.y + box.height * 0.6);
  await expect(page.locator('.aim-mark.on.disc')).toBeVisible();
  await page.locator('.fire').tap();
  await expect.poll(() => page.evaluate(() => (window as any).domina.app.current.match.disaster?.kind)).toBe('tornado');
  const d = await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    return { x: m.disaster.x / m.map.w, y: m.disaster.y / m.map.h, by: m.disaster.by, left: m.empires[0].storms };
  });
  expect(d.x).toBeCloseTo(0.6, 1);
  expect(d.y).toBeCloseTo(0.6, 1);
  expect(d).toMatchObject({ by: 0, left: 0 });
  await expect(page.locator('.to-bag')).toBeHidden();
  // A placa diz onde vai ser sem abrir o mapa. Dentro do desastre ela some: o herói fica ao lado dele, onde quer que a casa tenha caído.
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const h = m.units.find((u: any) => u.kind === 'hero' && u.owner === 0);
    h.x = h.px = m.disaster.x - 14;
    h.y = h.py = m.disaster.y;
  });
  await expect(page.locator('.sign.storm.on b')).toBeVisible();
});

test('secreto não tem preço: aparece só a sombra até a façanha, e ganhar a terceira partida entrega', async ({ page }) => {
  await rich(page, { gold: 9000, wins: 2 });
  await page.locator('.to-heroes').click();
  await page.locator('.shop [data-hero=robo]').click();
  await expect(page.locator('.about h3')).toHaveText('???');
  await expect(page.locator('.how')).toHaveText('Ganhe 3 partidas. Faltam 1.');
  await expect(page.locator('.shop-act')).toHaveCount(0);
  await page.locator('.shop .back').click();
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    app.close({ won: true, cause: 'share', by: 0 });
    app.finish();
  });
  await expect(page.locator('.secret-won')).toContainText('Personagem secreto liberado!');
  expect((await saved(page)).owned).toContain('robo-0');
  // A colocação dos seis e os quatro números continuam inteiros, um embaixo do outro.
  const shape = await page.evaluate(() => {
    const card = document.querySelector('.result .card')!.getBoundingClientRect();
    const rows = [...document.querySelectorAll('.rank li')].map((l) => l.getBoundingClientRect());
    const cells = [...document.querySelectorAll('.stats p')].map((l) => l.getBoundingClientRect());
    return { rows: rows.length, stacked: rows.every((r, i) => i === 0 || r.top >= rows[i - 1].bottom - 1), cells: cells.length, inside: [...rows, ...cells].every((r) => r.width > 0 && r.left >= card.left && r.right <= card.right) };
  });
  expect(shape).toEqual({ rows: 6, stacked: true, cells: 4, inside: true });
  await page.evaluate(() => (window as any).domina.app.result.onShop());
  await page.locator('.shop [data-hero=robo]').click();
  await expect(page.locator('.about h3')).not.toHaveText('???');
  await page.locator('.shop-act .cta').click();
  expect(await saved(page)).toMatchObject({ hero: 'robo' });
});

test('chefe secreto: aviso com direção, barra de vida, e domar libera o Rei Cogumelo', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    // O chefe só entra a partir da quarta partida da pessoa.
    app.save.matches = 5;
    app.start(7);
    const m = app.current.match;
    m.bossAt = m.tick + 1;
    m.storm.at = 1e9;
  });
  expect(await until(page, 'm.boss')).toBe(true);
  await expect(page.locator('.herald.boss b')).toHaveText('Chefe secreto vindo!');
  await expect(page.locator('.herald.boss span')).toContainText('passos');
  await expect(page.locator('.boss-bar.on')).toContainText('acorda em');
  await expect(page.locator('.sign.boss.on b')).toBeVisible();
  expect(await until(page, 'm.boss.unit > 0')).toBe(true);
  await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    const u = m.byId.get(m.boss.unit);
    const h = m.byId.get(m.empires[0].heroId);
    // Todo mundo longe: quem doma é a pessoa.
    for (const o of m.units) if (o.owner > 0) o.x = o.px = o.y = o.py = 2;
    u.hp = u.maxHp * 0.1 + 1;
    h.hp = h.maxHp = 99999;
    m.empires[0].food = 900;
    h.x = h.px = u.x - 0.8;
    h.y = h.py = u.y + 0.8;
  });
  expect(await until(page, "!m.boss || m.byId.get(m.boss.unit).mood === 'weak'", 900)).toBe(true);
  await expect(page.locator('.boss-bar.weak')).toBeVisible();
  expect(
    await page.evaluate(() => {
      const { app } = (window as any).domina;
      const m = app.current.match;
      const u = m.byId.get(m.boss.unit);
      for (let n = 0; n < 600 && u.owner < 0; n++) {
        const h = m.byId.get(m.empires[0].heroId);
        h.x = h.px = u.tameX;
        h.y = h.py = u.tameY;
        app.current.advance(1 / 30, (ev: any[]) => app.listen(ev));
      }
      return u.owner;
    }),
  ).toBe(0);
  expect((await saved(page)).owned).toContain('cogumelo-0');
  await expect(page.locator('.boss-bar.on')).toHaveCount(0);
});

test('a loja cabe em todas as telas, sem botão pequeno nem coisa cortada', async ({ page }) => {
  await rich(page, { gold: 400, items: { pocao: 12, isca: 3 } });
  await page.locator('.to-heroes').click();
  for (const [w, h] of [[390, 844], [320, 568], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const tab of ['heroes', 'items', 'offers']) {
      await page.locator(`.shop-tabs [data-tab=${tab}]`).click();
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        const shop = document.querySelector('.shop')!;
        if (shop.scrollWidth > shop.clientWidth + 1) out.push('passa da largura');
        for (const b of shop.querySelectorAll('button')) {
          const r = b.getBoundingClientRect();
          if (Math.min(r.width, r.height) < 44) out.push(`pequeno: ${b.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        for (const e of shop.querySelectorAll('.offer, .shop-items li, .about, .shop-act')) if (e.scrollHeight > e.clientHeight + 2) out.push(`cortado: ${e.className}`);
        return out;
      });
      expect(bad, `${w}x${h} ${tab}`).toEqual([]);
    }
  }
});

test('missão soma na partida, paga uma vez só, aparece no resultado e continua depois de fechar o jogo', async ({ page }) => {
  await rich(page, { gold: 5 });
  await page.locator('.to-pass').click();
  await page.locator('[data-pass=quests]').click();
  const always = page.locator('.pausebox .missions:not(.stars) li');
  // Hoje, semana, mês e as três sem prazo.
  await expect(page.locator('.pausebox .missions.stars li')).toHaveCount(8);
  await expect(always).toHaveCount(3);
  await expect(always.first()).toContainText('Termine 1 partida');
  await page.locator('.pausebox .cta').click();
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches ||= 2;
    app.start(3);
    Object.assign(app.current.match.empires[0].stats, { postsBuilt: 41, tamed: 3 });
    app.close({ won: false, cause: 'time', by: 0 });
    app.finish();
  });
  await expect(page.locator('.result .missions .full')).toHaveCount(1);
  await expect(page.locator('.result .missions .full')).toContainText('+30');
  const earned = Number((await page.locator('.earned').evaluate((p) => [...p.childNodes].find((n) => n.nodeType === 3)!.textContent))!.replace(/\D/g, ''));
  await again(page);
  const save = await saved(page);
  expect(save.gold).toBe(5 + earned + 30);
  expect(save.missions.open).toEqual([{ id: 'postos', n: 41 }, { id: 'doma', n: 3 }, { id: 'poder', n: 0 }]);
  await page.locator('.to-pass').click();
  await page.locator('[data-pass=quests]').click();
  await expect(always.first()).toContainText('41/60');
});

test('passe: a partida enche o baú, ele acende as estrelas, estoura e a peça já dá para vestir', async ({ page }) => {
  await rich(page, { gold: 5, matches: 5, pass: { stars: 85, opened: 0, seed: 5, open: {} } });
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.start(3);
    app.close({ won: false, cause: 'time', by: 0 });
    app.finish();
  });
  await page.locator('.result .unbox').click();
  // O prêmio já está guardado antes de a animação acabar.
  expect((await saved(page)).pass.opened).toBe(1);
  await page.locator('.chest-panel .cta').click({ timeout: 8000 });
  await expect(page.locator('.chest-card h2')).not.toBeEmpty({ timeout: 5000 });
  await page.locator('.chest-row .put').click();
  await expect(page.locator('.chest-row .put')).toHaveText('Vestido!');
  while (await page.locator('.chestbox.on').count()) {
    const next = page.locator('.chest-row .cta');
    if (await next.count()) await next.click();
    else await page.locator('.chest-panel .cta').click({ timeout: 8000 });
    await page.waitForTimeout(100);
  }
  await expect(page.locator('.result .unbox')).toHaveCount(0);
  await again(page);
  const save = await saved(page);
  const mine = save.owned.filter((k: string) => /^(hat|pants|shoes)-/.test(k));
  expect(mine.length).toBeGreaterThan(0);
  const worn = Object.values(save.worn).filter(Boolean);
  expect(worn).toHaveLength(1);
  await page.locator('.to-pass').click();
  await expect(page.locator('.gift.got')).toHaveCount(mine.length);
  // Peça que falta só se prova: nada muda no que fica guardado.
  await page.locator('.gift[data-piece=dragao]').click();
  await expect(page.locator('p.trying')).toContainText('5 estrelas');
  expect(Object.values((await saved(page)).worn).filter(Boolean)).toEqual(worn);
  await page.locator('.gift.on').click();
  expect(Object.values((await saved(page)).worn).filter(Boolean)).toHaveLength(0);
});
