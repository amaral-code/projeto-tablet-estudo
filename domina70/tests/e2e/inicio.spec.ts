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
const tick = (page: Page) => page.evaluate(() => (window as any).domina.app.current?.match.tick ?? -1 as number);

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
      app.save.matches ||= 2;
      app.start(3);
      app.keep();
      app.showTitle();
    });
    await expect(page.locator('.go-on')).toBeVisible();
  }
  // Com o nick mais comprido que existe: ele encolhe, e a linha de cima nunca quebra.
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.name = 'Wanderwolmax';
    app.showTitle();
  });
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(120);
    expect(await clash(page, ['.whoami', '.purse', '.round', '.dock button', '.logo strong', '.modes button', '.bottom .go-on', '.bottom .aim > :not(:empty)', '.seat']), `${w}x${h}`).toEqual([]);
    // O herói aparece inteiro, com a placa dele embaixo do pé.
    expect(await page.evaluate(() => document.querySelector('.vista')!.classList.contains('tight')), `${w}x${h}`).toBe(false);
    const off = await page.evaluate(() => Math.abs(document.querySelector('.doll')!.getBoundingClientRect().x - (document.querySelector('.seat.me')!.getBoundingClientRect().x + document.querySelector('.seat.me')!.getBoundingClientRect().width / 2)));
    expect(off, `${w}x${h}`).toBeLessThan(2);
    const small = await page.evaluate(() => [...document.querySelectorAll('.face button')].map((b) => b.getBoundingClientRect()).filter((r) => Math.min(r.width, r.height) < 44).length);
    expect(small, `${w}x${h}`).toBe(0);
  }
});

test('jogar apresenta os cinco rivais com a partida parada; o toque que fecha já anda', async ({ page }) => {
  // O relógio que fecha sozinho tem teste próprio, logo abaixo: aqui ele para, senão a máquina cheia perde a tela.
  await page.evaluate(() => {
    const { meet } = (window as any).domina.app;
    meet.settle = () => meet.root.classList.add('go');
    (document.querySelector('.play') as HTMLElement).click();
  });
  await expect(page.locator('.meet.on .foes li')).toHaveCount(5);
  await expect(page.locator('.meet .me')).toContainText('Você');
  await expect(page.locator('.meet')).toContainText('5 rivais do computador');
  const names = await page.locator('.meet .foes b').allTextContents();
  expect(names).toEqual(await page.evaluate(() => (window as any).domina.app.current.names.slice(1)));
  await page.waitForTimeout(300);
  expect(await tick(page)).toBe(0);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const at = await page.evaluate(() => { const r = document.querySelector('.stick')!.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  await touch('touchStart', at.x, at.y);
  await expect(page.locator('.meet.on')).toHaveCount(0);
  await touch('touchMove', at.x - 40, at.y + 40);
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

test('esquecida sem toque, a tela de início para de se mexer; um toque acorda', async ({ page }) => {
  const moving = () => page.evaluate(() => document.querySelector('.title')!.getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && a instanceof CSSAnimation).length);
  await expect(page.locator('.vista.done')).toHaveCount(1);
  expect(await moving()).toBeGreaterThan(5);
  await page.clock.install();
  await page.keyboard.press('Shift');
  await page.clock.fastForward(55_000);
  expect(await moving()).toBeGreaterThan(5);
  await page.clock.fastForward(6_000);
  expect(await moving()).toBe(0);
  await page.keyboard.press('Shift');
  expect(await moving()).toBeGreaterThan(5);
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
  await page.locator('.to-heroes').click();
  await page.locator('[data-hero=maga]').click();
  await page.locator('.shop-act .cta').click();
  await page.locator('.shop .back').click();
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
    app.save.matches ||= 2;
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
    app.save.matches ||= 2;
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
    app.save.matches ||= 2;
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
    app.save.matches ||= 2;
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
    app.save.matches ||= 2;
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
  await expect(page.locator('.play b')).toHaveText('10 min');
  (page as any).errors.length = 0;
  await page.locator('.play').dispatchEvent('click');
  await expect.poll(() => tick(page), { timeout: 10_000 }).toBeGreaterThan(5);
});

test('partida rápida: abre com três rivais, conta cinco minutos e continua rápida depois de fechar', async ({ page }) => {
  await page.locator('.quick').click();
  await expect(page.locator('.meet.on')).toContainText('3 rivais');
  await expect(page.locator('.foes li')).toHaveCount(3);
  await page.locator('.meet').dispatchEvent('pointerdown');
  await page.waitForFunction(() => (window as any).domina.app.current.match.tick > 10);
  await expect(page.locator('.race .lane:visible')).toHaveCount(4);
  await expect(page.locator('.clock')).toHaveText(/^[45]:/);
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    for (let i = 0; i < 40; i++) app.current.advance(1, () => {});
    app.keep();
  });
  await page.reload();
  await page.locator('.go-on').dispatchEvent('click');
  await page.waitForFunction(() => (window as any).domina.app.state === 'playing');
  expect(await page.evaluate(() => (window as any).domina.app.current.plan.mode)).toBe('rapida');
  expect(await page.evaluate(() => (window as any).domina.app.current.match.empires.length)).toBe(4);
});

test('relâmpago e duplas abrem com o tempo e a mesa certos', async ({ page }) => {
  await page.locator('.flash').click();
  await expect(page.locator('.meet.on .where')).toContainText('2 min');
  await expect(page.locator('.foes li')).toHaveCount(3);
  await page.locator('.meet').dispatchEvent('pointerdown');
  await expect(page.locator('.clock')).toHaveText(/^(2:00|1:5\d)$/);
  await page.evaluate(() => (window as any).domina.app.start(3, { ...(window as any).domina.app.planFor(3, 'duplas') }, true));
  await expect(page.locator('.meet .mine.duo li')).toHaveCount(2);
  await expect(page.locator('.meet .mine .way')).toHaveText('sua dupla');
  await expect(page.locator('.foes li')).toHaveCount(4);
  await page.locator('.meet').dispatchEvent('pointerdown');
  await expect(page.locator('.clock')).toHaveText(/^(10:00|9:5\d)$/);
  // A porcentagem de cima é a da dupla.
  const pct = await page.evaluate(() => {
    const m = (window as any).domina.app.current.match;
    return Math.floor(((m.empires[0].cells + m.empires[3].cells) / m.map.conquerable) * 100);
  });
  await expect.poll(async () => Math.abs(parseInt((await page.locator('.pct').textContent())!) - pct)).toBeLessThanOrEqual(1);
});

test('primeira partida mostra só o que já se tem e avisa a novidade da próxima', async ({ page }) => {
  await page.locator('.play').dispatchEvent('click');
  await expect(page.locator('.meet .news')).toHaveCount(0);
  await page.locator('.meet').dispatchEvent('pointerdown');
  // Começa com a madeira do primeiro posto e a comida de dois soldados. Pedra e moeda aparecem quando existirem.
  await expect(page.locator('.left .res:visible')).toHaveCount(2);
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.current.match.empires[0].stone = 3;
  });
  await expect(page.locator('.left .res:visible')).toHaveCount(3);
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.close({ won: false, cause: 'time', by: 1 });
    app.finish();
  });
  await expect(page.locator('.result .news')).toContainText('Mercador');
  // Na segunda, a novidade chega e é dita de novo; os rivais jogam pela mesma regra.
  await page.locator('.result .cta').click();
  await expect(page.locator('.meet .news')).toContainText('Novidade nesta partida');
  expect(await page.evaluate(() => (window as any).domina.app.current.match.setup)).toMatchObject({ merchant: true, wheel: true, boss: false });
});

test('janelas estranhas (tela dividida, dobrável, relógio) abrem a tela de início sem erro', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [w, h] of [[520, 420], [600, 600], [480, 400], [717, 512], [360, 380], [280, 653]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.reload();
    await expect(page.locator('.vista.done'), `${w}x${h}`).toBeAttached();
    await expect(page.locator('.modes .play'), `${w}x${h}`).toBeInViewport();
  }
  expect(errors).toEqual([]);
});

test('sem conta para ligar, o jogo pergunta só o nome: guarda, explica o que não serve e mostra na tela', async ({ page }) => {
  await page.goto('/?teste&nome');
  const card = page.locator('.accounts .card');
  await expect(card.getByRole('heading')).toHaveText('Qual vai ser o seu nick?');
  // Já vem com uma sugestão: quem tem pressa só confirma.
  await expect(card.locator('.my-name')).not.toHaveValue('');
  await expect(card.locator('.guest, .by-mail, .google-box')).toHaveCount(0);
  await card.locator('.my-name').fill('p0rr@@');
  await card.locator('.done').click();
  await expect(card.locator('.say-so')).toContainText('Use de 2 a 12');
  await card.locator('.my-name').fill('Capitã Bia');
  await card.locator('.done').click();
  await expect(page.locator('.accounts')).not.toHaveClass(/on/);
  await expect(page.locator('.whoami b')).toHaveText('Capitã Bia');
  await page.reload();
  await page.waitForSelector('.vista.done');
  await expect(page.locator('.accounts')).not.toHaveClass(/on/);
  await expect(page.locator('.whoami b')).toHaveText('Capitã Bia');
  await page.locator('.whoami').click();
  await expect(card.locator('.my-name')).toHaveValue('Capitã Bia');
  // Trocar pede confirmação, porque é uma vez só; depois disso o nick fica preso.
  await card.locator('.my-name').fill('Trovão');
  await card.locator('.done').click();
  await expect(card.locator('.say-so')).toContainText('uma vez');
  await card.locator('.done').click();
  await expect(page.locator('.whoami b')).toHaveText('Trovão');
  await page.locator('.seat.me').click();
  await expect(card.locator('.my-name')).toHaveCount(0);
  await expect(card.locator('.name-row.fixed b')).toHaveText('Trovão');
});

test('a tela se explica sem ler: cada botão tem figura, o ouro e a meta levam para o lugar certo', async ({ page }) => {
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.matches = 9;
    app.save.gold = 5000;
    app.showTitle();
  });
  expect(await page.locator('.dock button:not(:has(> img)), .modes button:not(:has(img))').count()).toBe(0);
  await expect(page.locator('.near-card.ready .portrait')).toBeVisible();
  await page.locator('.near-card').click();
  await expect(page.locator('.shop.on')).toBeVisible();
  await page.locator('.shop .back').click();
  await page.locator('.purse').click();
  await expect(page.locator('.shop.on')).toBeVisible();
});

test('o "+" abre os amigos; sem o servidor ele diz isso e oferece o código', async ({ page }) => {
  await page.locator('.seat.plus').click();
  await expect(page.locator('.friends.on')).toContainText('não respondeu');
  await expect(page.locator('.friends .code')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.friends')).not.toHaveClass(/on/);
});

/** O saguão de mentira só para a tela: quem manda, um amigo no jogo e outro fora. */
const party = (page: Page, lead = true) =>
  page.evaluate((lead) => {
    const { app } = (window as any).domina;
    const me = { id: 1, nick: 'Leo', hero: 'novato', outfit: 0, on: 1 };
    const list = [{ id: 2, nick: 'NinaComNomeG', hero: 'maga', outfit: 1, on: 1 }, { id: 3, nick: 'Tom', hero: 'pirata', outfit: 0, on: 0 }];
    app.save.name = 'Leo';
    app.lobby.state = 'in';
    app.lobby.hall = { k: 'hall', me: { id: 1, nick: 'Leo', changed: false }, friends: list, asks: [{ id: 9, nick: 'Bia' }], sent: [], calls: [], party: lead ? [me, ...list] : [list[0], me, list[1]] };
    app.sent = [];
    app.lobby.say = (m: unknown) => app.sent.push(m);
    app.lobby.onChange();
  }, lead);

test('em grupo, os amigos ficam de pé ao lado da pessoa, cada um com o nick, em todas as telas', async ({ page }) => {
  await party(page);
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(120);
    await expect(page.locator('.vista .doll')).toHaveCount(3);
    await expect(page.locator('.vista .doll.away')).toHaveCount(1);
    expect(await clash(page, ['.round', '.dock button', '.modes button', '.bottom .aim > :not(:empty)', '.seat']), `${w}x${h}`).toEqual([]);
  }
  await expect(page.locator('.seat.plus em')).toHaveText('1');
  await expect(page.locator('.aim')).toContainText('Grupo: Leo, NinaComNomeG, Tom');
});

test('em grupo só vai com todos na tela de início, e quem escolhe é quem manda', async ({ page }) => {
  await party(page);
  await page.locator('.modes .duos').click();
  await expect(page.locator('.notice')).toContainText('Espere todo o grupo');
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.lobby.hall.party[2].on = 1;
    app.lobby.onChange();
  });
  await page.locator('.modes .duos').click();
  expect(await page.evaluate(() => (window as any).domina.app.sent)).toMatchObject([{ k: 'play', mode: 'duplas' }]);
  await party(page, false);
  await page.locator('.modes .quick').click();
  await expect(page.locator('.notice')).toContainText('NinaComNomeG escolhe a partida');
  expect(await page.evaluate(() => (window as any).domina.app.state)).toBe('title');
});

test('fechar sem escolher também dá um nome', async ({ page }) => {
  await page.goto('/?teste&nome');
  const said = await page.locator('.my-name').inputValue();
  await page.evaluate(() => window.dispatchEvent(new Event('voltar', { cancelable: true })));
  await expect(page.locator('.whoami b')).toHaveText(said);
});

test('cada porta da tela de início abre a sua tela', async ({ page }) => {
  for (const [door, tab] of [['open-shop', 'offers'], ['to-heroes', 'heroes'], ['to-items', 'items']]) {
    await page.locator(`.dock .${door}`).click();
    await expect(page.locator(`.shop.on .shop-tabs [data-tab=${tab}]`)).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.shop .back').click();
    await expect(page.locator('.title.on')).toBeVisible();
  }
  await page.locator('.dock .to-pass').click();
  await expect(page.locator('.pausebox.on h2')).toHaveText('Passe de Estilo');
});
