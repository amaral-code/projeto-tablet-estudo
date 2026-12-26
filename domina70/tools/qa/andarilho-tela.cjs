// O Andarilho na tela: passeia pelo mapa inteiro em faixas, tira prints e registra erros de console.
// Exemplo: node tools/qa/andarilho-tela.cjs --parte inicio   (mapa inteiro no começo, 12 prints)
//          node tools/qa/andarilho-tela.cjs --parte meio     (depois de --seg segundos de partida entre bots)
//          node tools/qa/andarilho-tela.cjs --parte extras   (título, setas, borda, escolha do lobo, pausa)
// Outros: --url http://localhost:5190/?teste  --dir out/prints/1-andarilho/  --seed 1  --seg 200  --w 390 --h 844
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', 'out/prints/1-andarilho/');
mkdirSync(dir, { recursive: true });

(async () => {
  const url = arg('url', 'http://localhost:5190/?teste');
  const parte = arg('parte', 'inicio');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +arg('w', 390), height: +arg('h', 844) }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'pt-BR' });
  const p = await c.newPage();
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.stack.slice(0, 900)));
  p.on('requestfailed', (r) => errors.push('pedido falhou: ' + r.url()));
  await p.goto(url);
  await p.waitForSelector('.title.on', { timeout: 30000 });
  const shot = async (name) => { await p.screenshot({ path: `${dir}${name}.png` }); console.log(name); };
  if (parte === 'extras') await shot('x0-titulo');
  await p.evaluate((seed) => {
    const d = window.domina;
    d.app.start(seed);
    d.stage.running = false;
    /** Leva o herói (e a câmera) para a célula de terra mais próxima do ponto. */
    d.go = (x, y) => {
      const s = d.app.current, m = s.match, { w, h, terrain } = m.map;
      let best = null, bd = 1e9;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2;
        if (terrain[j * w + i] === 0 && k < bd) { bd = k; best = [i + 0.5, j + 0.5]; }
      }
      const u = m.byId.get(m.empires[0].heroId);
      u.alive = true; u.hp = u.maxHp; u.vx = u.vy = 0;
      u.x = u.px = best[0]; u.y = u.py = best[1];
      d.stage.camX = u.x; d.stage.camY = u.y;
    };
  }, +arg('seed', '1'));
  const look = async (x, y, name) => { await p.evaluate(([x, y]) => window.domina.go(x, y), [x, y]); await p.waitForTimeout(900); await shot(name); };

  // Faixas: 4 colunas por 3 alturas cobrem os 40 x 60 com sobra (a tela mostra 11,5 x 25 células).
  const grid = async (prefix) => {
    const { w, h } = await p.evaluate(() => window.domina.app.current.match.map);
    let n = 0;
    for (const fy of [1 / 6, 1 / 2, 5 / 6]) for (let col = 0; col < 4; col++) {
      const x = (w * (col + 0.5)) / 4, y = h * fy;
      await look(x, y, `${prefix}${String(++n).padStart(2, '0')}-x${Math.round(x)}-y${Math.round(y)}`);
    }
  };

  if (parte === 'inicio') await grid('a');

  if (parte === 'meio') {
    const info = await p.evaluate((seg) => {
      const d = window.domina, s = d.app.current, m = s.match;
      s.bots[0] = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
      for (let t = 0; t < seg && !m.over; t++) {
        // O império 0 não pode cair, senão a partida acaba na tela de resultado.
        const me = m.sites[m.empires[0].throneSite];
        me.hp = me.maxHp;
        s.advance(1, (ev) => d.stage.react(ev));
      }
      return { t: m.tick / 30, fim: m.over, postos: m.sites.filter((q) => q.owner >= 0 && !q.throne).length, torres: m.sites.filter((q) => q.level === 2 && !q.throne).length };
    }, +arg('seg', '200'));
    console.log(JSON.stringify(info));
    await p.waitForTimeout(2500);
    await grid('b');
  }

  if (parte === 'extras') {
    const map = await p.evaluate(() => { const m = window.domina.app.current.match.map; return { w: m.w, h: m.h }; });
    for (const [name, x, y] of [['x1-canto-no', 0, 0], ['x2-canto-ne', map.w, 0], ['x3-canto-so', 0, map.h], ['x4-canto-se', map.w, map.h]]) await look(x, y, name);
    for (const [name, dx, dy] of [['x5-seta-direita', 18, 0], ['x6-seta-esquerda', -18, 0], ['x7-seta-cima', 0, -25], ['x8-seta-baixo', 0, 25]]) {
      await p.evaluate(([dx, dy]) => {
        const d = window.domina; d.go(20, 30);
        const m = d.app.current.match, u = m.byId.get(m.empires[0].heroId);
        d.app.hintIn = 1e9; d.app.hint = { at: { x: u.x + dx, y: u.y + dy } };
      }, [dx, dy]);
      await p.waitForTimeout(900);
      await shot(name);
    }
    await p.evaluate(() => { window.domina.app.hint = null; window.domina.app.hintIn = 0; });
    // Escolha do lobo: deixa o animal mais central por um golpe de se render e o herói bate.
    await p.evaluate(() => {
      const d = window.domina, m = d.app.current.match;
      const w = m.units.find((u) => u.kind === 'wolf' && u.owner < 0);
      d.go(w.x - 1, w.y);
      w.hp = w.maxHp * m.cfg.wolf.weakAt + 1;
      m.empires[0].food = 20;
      d.stage.running = true;
    });
    await p.waitForTimeout(1500);
    await shot('x9-escolha-lobo');
    // Erguer posto parado em cima do terreno.
    await p.evaluate(() => {
      const d = window.domina, m = d.app.current.match;
      const s = m.sites.find((q) => q.owner < 0);
      d.go(s.x, s.y);
      m.empires[0].wood = 40;
    });
    await p.waitForTimeout(3500);
    await shot('x10-posto-erguido');
    await p.evaluate(() => window.domina.app.pause());
    await p.waitForTimeout(400);
    await shot('x11-pausa');
  }

  console.log(errors.length ? errors.join('\n') : 'console sem erros nem avisos');
  await b.close();
})().catch((e) => { console.log(e); process.exit(1); });
