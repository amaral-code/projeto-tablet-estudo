// Joga pela tela com toques reais. O bot só sugere a direção; quem anda é o dedo.
// Exemplo: node tools/qa/jogar.cjs --url http://localhost:5203/?teste --shots 3,15,40 --tag onda1 --dir out/prints/3-botoes/
// Outros: --until weak|tame|claim  --speed 4  --seed 2  --limit 60  --final 1500  --w 390 --h 844 --dpr 2 --lang en-US
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const S = arg('dir', 'out/prints/');
mkdirSync(S, { recursive: true });
(async () => {
  const url = arg('url', 'http://localhost:4173/?teste');
  const shots = arg('shots', '3,8,15,25').split(',').map(Number);
  const tag = arg('tag', 'g'); const speed = +arg('speed', '1'); const seed = +arg('seed', '1'); const limit = +arg('limit', '60');
  const until = arg('until', '');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +arg('w', 390), height: +arg('h', 844) }, hasTouch: true, isMobile: true, deviceScaleFactor: +arg('dpr', 1), locale: arg('lang', 'pt-BR') });
  const p = await c.newPage(); const cdp = await c.newCDPSession(p);
  p.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto(url); await p.waitForSelector('.title.on', { timeout: 20000 });
  await p.evaluate(([seed, speed]) => { const d = window.domina; d.app.start(seed); d.stage.speed = speed; d.pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5); d.frames = 0; const f = () => { d.frames++; requestAnimationFrame(f); }; f(); }, [seed, speed]);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  let down = false; const t0 = Date.now(); const bx = 195, by = 640; let n = 0;
  while ((Date.now() - t0) / 1000 < limit) {
    const s = await p.evaluate((until) => { const d = window.domina, a = d.app; if (a.state !== 'playing') return { end: true };
      const m = a.current.match; const cmd = d.pilot.command(m); const e = m.empires[0];
      if (cmd.tool && a.controls.command.tool !== cmd.tool) document.querySelectorAll('.tool')[['axe', 'sword', 'bow'].indexOf(cmd.tool)].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      const weak = m.units.some(u => u.mood === 'weak' && u.captor === 0 && u.owner < 0);
      return { t: m.tick / 30, dx: cmd.dx, dy: cmd.dy, goal: d.pilot.goal.kind, hint: a.currentHint?.text, coin: e.coin, house: e.house, wall: e.wall, tool: a.controls.command.tool, w: e.wood, s: e.stone, f: e.food, n: e.soldiers, l: e.wolves, posts: e.posts, cells: e.cells, frames: d.frames, hit: until === 'weak' ? weak : until === 'tame' ? m.events.some(x => x.type === 'tame' && x.empire === 0) || e.wolves > 0 : until === 'claim' ? e.posts > 0 : false }; }, until);
    if (s.end) { console.log('fim aos', ((Date.now() - t0) / 1000).toFixed(0), 's'); break; }
    if (Math.abs(s.dx) + Math.abs(s.dy) > 0.05) { const x = bx + s.dx * 56, y = by + s.dy * 56; if (!down) { await touch('touchStart', bx, by); down = true; } await touch('touchMove', x, y); }
    else if (down) { await touch('touchEnd'); down = false; }
    if (s.hit) { console.log('achou', until, JSON.stringify(s)); for (let k = 0; k < 4; k++) { await p.screenshot({ path: `${S}${tag}-${until}${k}.png` }); await p.waitForTimeout(140); } break; }
    if (n < shots.length && s.t >= shots[n]) { await p.screenshot({ path: `${S}${tag}${n}.png` }); console.log(n, JSON.stringify(s)); n++; }
    if (n >= shots.length && !until) break;
    await p.waitForTimeout(40);
  }
  if (arg('final', '')) { await p.waitForSelector('.result.on', { timeout: 15000 }); await p.waitForTimeout(+arg('final', 0)); await p.screenshot({ path: `${S}${tag}-final.png` }); }
  await b.close();
})().catch(e => { console.log(e); process.exit(1); });
