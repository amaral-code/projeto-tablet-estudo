// node rec.cjs cena [rascunho] : grava quadros e som de uma cena
const { chromium } = require('playwright'), fs = require('fs');
const [nome, rasc] = process.argv.slice(2), D = __dirname, Q = D + '/../../out/tiktok-q';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 432, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: rasc ? 1 : 2.5, locale: 'en-US' })).newPage();
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500))); p.on('console', m => m.text().startsWith('>') && console.log(nome, m.text()));
  await p.goto('http://localhost:5203/?teste'); await p.waitForFunction(() => window.domina?.app, null, { timeout: 60000 });
  await p.evaluate(() => document.fonts.load('40px Lalezar'));
  await p.addScriptTag({ path: D + '/env.js' }); await p.addScriptTag({ path: D + '/cenas.js' }); await p.addScriptTag({ path: D + '/geral.js' });
  const secs = await p.evaluate(async (n) => { const c = CENAS[n]; await preparar(n, c.secs, c.trilha);
    env.cell = 64;
    env.luta = () => { const { m, h, b, me } = env, u = b && m.byId.get(b.unit); if (!u?.alive) return { dx: 0, dy: 0, tool: 'sword' }; const dx = u.x - h.x, dy = u.y + 1.7 - h.y, r = Math.hypot(dx, dy); return { dx: r > .7 ? dx / r : 0, dy: r > .7 ? dy / r : 0, tool: 'sword', power: m.tick >= me.powerAt }; };
    await c.arma(env); for (let i = 0; i < 3; i++) env.quadro(1); env.liga(); return c.secs; }, nome);
  const dir = `${Q}/${nome}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const n = Math.round(secs * 30), passo = rasc ? +rasc : 1; let k = 0; const nomes = []; const t0 = Date.now();
  await p.evaluate(() => { env.pausa = env.proximo(1 / 30); env.render(); });
  for (let i = 0; i < n; i++) {
    await p.evaluate(async ([n, i, fim]) => { await env.pausa; const c = CENAS[n], t = i / 30;
      c.quadro?.(env, t, i); env.quadro(1000 / 30); const x = (c.texto ?? []).find(([a, b]) => t >= a && t < b); env.texto(x?.[2], x?.[3] ?? 150, x ? t - x[0] + (x[4] ?? 0) : 0);
      if (!fim) env.pausa = env.proximo((i + 2) / 30); env.anda(); }, [nome, i, i === n - 1]);
    if (nome.startsWith('z-')) nomes.push(await p.evaluate(() => env.nomes?.() ?? null));
    if (!nome.startsWith('t-') && (!rasc || i % passo === 0)) { const c = await p.evaluate(() => CENAS.mudo); await p.screenshot({ path: `${dir}/${String(k++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 }); }
  }
  if (nomes.some(Boolean)) fs.writeFileSync(`${Q}/${nome}.json`, JSON.stringify(nomes));
  fs.writeFileSync(`${Q}/${nome}.pcm`, Buffer.from(await p.evaluate(() => env.wav()), 'base64'));
  console.log(nome, k, 'quadros', ((Date.now() - t0) / 1000).toFixed(0), 's'); await b.close();
})().catch(e => { console.log(nome, e.message.slice(0, 700)); process.exit(1); });
