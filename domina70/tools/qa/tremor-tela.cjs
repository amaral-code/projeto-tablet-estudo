// Mede no navegador, quadro a quadro, o quanto o herói e a câmera saem da linha enquanto a pessoa anda reto.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
  await p.goto('http://localhost:5203/?teste'); await p.waitForSelector('.title.on', { timeout: 12000 });
  const r = await p.evaluate(async () => {
    const { app, stage } = window.domina; app.start(3);
    await new Promise(r => setTimeout(r, 600));
    const rows = []; const s = stage; const loop = s.sys.game.loop; loop.stop();
    // Relógio falso de 60 quadros por segundo: tira da conta a lentidão desta máquina.
    let t = 1000; const c = app.controls.command;
    let shaken = 0;
    for (let k = 0; k < 420; k++) {
      app.controls.read = () => { c.dx = Math.floor(k / 105) % 2 ? 0.9 : -0.9; c.dy = 0; return c; };
      t += 1000 / 60; s.update(t, 1000 / 60);
      const h = s.units.get(app.current.match.empires[0].heroId); if (!h) continue;
      const cam = s.cameras.main;
      if (s.shakeLeft > 0) shaken++;
      const cx = cam.scrollX + cam.width / 2, cy = cam.scrollY + cam.height / 2;
      rows.push([cx, cy, h.body.x, h.body.y, s.shakeLeft]);
    }
    return { rows, shaken, zoom: s.cameras.main.zoom };
  });
  const q = r.rows; const jerk = (i) => { let m = 0, sum = 0, n = 0; for (let k = 2; k < q.length; k++) { const a = Math.abs(q[k][i] - 2 * q[k - 1][i] + q[k - 2][i]) * r.zoom; m = Math.max(m, a); sum += a; n++; } return (sum / n).toFixed(2) + ' (máx ' + m.toFixed(1) + ')'; };
  console.log('solavanco por quadro em pixels: câmera x', jerk(0), '| câmera y', jerk(1), '| herói x', jerk(2), '| herói y', jerk(3), '| quadros com tremor ligado', r.shaken, 'de', q.length);
  await b.close();
})().catch(e => { console.log(e); process.exit(1); });
