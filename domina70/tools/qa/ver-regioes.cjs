const { chromium } = require('playwright');
(async () => {
  // Foto da tela inicial, da loja e do gigante de cada região. S=pasta de saída, servidor na porta 5203.
  const S = process.env.S || 'out/prints', dpr = +(process.env.DPR || 2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: dpr, locale: 'pt-BR' })).newPage();
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600))); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 900)); });
  await p.goto('http://localhost:5203/?teste'); await p.waitForSelector('.title.on', { timeout: 15000 });
  await p.waitForTimeout(900); await p.screenshot({ path: S + '/a-titulo.png' });
  await p.locator('.open-shop').click(); await p.locator('[data-hero=maga]').click(); await p.waitForTimeout(500); await p.screenshot({ path: S + '/b-loja.png' });
  await b.close();
  const q = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const t = await (await q.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'pt-BR' })).newPage();
  t.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
  await t.goto('http://localhost:5203/?teste'); await t.waitForSelector('.title.on', { timeout: 15000 });
  // Um passeio parado em cada região: câmera em cima do gigante.
  const list = await t.evaluate(() => { const a = window.domina.app; a.start(1); return a.current.match.map.dens.filter(d => d.giant).map(d => [d.x, d.y, d.species]); });
  for (const [x, y, id] of list) {
    await t.evaluate(([x, y]) => { const a = window.domina.app, m = a.current.match, h = m.byId.get(m.empires[0].heroId); h.x = h.px = x; h.y = h.py = y + 3.4; h.hp = 100; window.domina.stage.camX = x; window.domina.stage.camY = y; }, [x, y]);
    await t.waitForTimeout(500); await t.screenshot({ path: `${S}/c-${id}.png` });
  }
  await q.close();
})().catch(e => { console.log(e); process.exit(1); });
