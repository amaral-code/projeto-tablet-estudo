// Fotos do meio da partida sem esperar: as regras correm sem desenhar até cada minuto pedido e a tela tira a foto.
// Exemplo: node tools/qa/avanco.cjs --url http://localhost:5203/?teste --min 1,3,6,9,12 --seed 2 --dir out/prints/x/ --hero maga --outfit 0
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
(async () => {
  const dir = arg('dir', 'out/prints/avanco/'); mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: +arg('dpr', 1), locale: 'pt-BR' })).newPage();
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 700)));
  await p.goto(arg('url', 'http://localhost:4173/?teste')); await p.waitForSelector('.title.on', { timeout: 15000 });
  await p.evaluate(([seed, hero, outfit]) => { const d = window.domina, a = d.app; if (hero) Object.assign(a.save, { hero, outfit, owned: [hero + '-' + outfit] }); a.start(seed); d.pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5); a.controls.read = () => a.controls.command; }, [+arg('seed', 2), arg('hero', ''), +arg('outfit', 0)]);
  for (const min of arg('min', '1,3,6,9,12').split(',').map(Number)) {
    const s = await p.evaluate(async (min) => {
      const d = window.domina, a = d.app, m = a.current.match; d.stage.running = false;
      while (!m.over && m.empires[0].alive && m.tick < min * 1800) {
        const c = d.pilot.command(m); a.current.input = { ...c };
        const claims = []; a.current.advance(1 / 30, (ev) => d.stage.react(ev));
        if (c.tool !== a.controls.command.tool) a.pickTool(c.tool);
      }
      d.stage.running = true; d.stage.camX = m.byId.get(m.empires[0].heroId).x; d.stage.camY = m.byId.get(m.empires[0].heroId).y;
      const e = m.empires[0]; return { t: Math.round(m.tick / 30), state: a.state, coin: e.coin, casa: e.house, muro: e.wall, tropa: e.soldiers, bichos: e.pets, pct: Math.round(e.cells / m.map.conquerable * 100), poder: e.stats.powers };
    }, min);
    await p.waitForTimeout(2200); await p.screenshot({ path: `${dir}m${String(min).padStart(2, '0')}.png` });
    console.log(min, JSON.stringify(s)); if (s.state !== 'playing') break;
  }
  await b.close();
})().catch(e => { console.log(e); process.exit(1); });
