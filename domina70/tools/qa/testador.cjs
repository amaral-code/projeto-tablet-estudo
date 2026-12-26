// Testador geral: exerce cada função do jogo no navegador e imprime uma tabela.
// Uso: node tools/qa/testador.cjs [--url http://localhost:5190/?teste] [--only texto] [--dir out/prints/2-testador/]
// Precisa do jogo servido com ?teste. A situação é preparada pelo estado; a função é exercida pelo jogo de verdade.
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('url', 'http://localhost:5190/?teste');
const DIR = arg('dir', 'out/prints/2-testador/');
const ONLY = arg('only', '');
mkdirSync(DIR, { recursive: true });

const rows = [];
const errors = [];
let p, cdp;

/** Ajudantes que rodam dentro da página. */
const HELPERS = () => {
  const d = window.domina;
  window.toasts = [];
  new MutationObserver((list) => {
    for (const r of list) for (const n of r.addedNodes) if (n.classList?.contains('toast')) window.toasts.push(n.textContent);
  }).observe(document.body, { childList: true, subtree: true });
  const T = (window.T = {
    get m() { return d.app.current.match; },
    hero(i = 0) { return T.m.byId.get(T.m.empires[i].heroId); },
    put(u, x, y) { u.x = u.px = x; u.y = u.py = y; },
    start(seed = 1) {
      d.stage.speed = 1;
      d.app.start(seed);
      const s = d.app.current;
      // Rivais parados: o teste decide o que acontece.
      for (let i = 1; i < s.bots.length; i++) s.bots[i] = { command: () => ({ dx: 0, dy: 0 }) };
      T.m.cfg = structuredClone(T.m.cfg);
      window.toasts.length = 0;
    },
    tough(i = 0) { const h = T.hero(i); h.maxHp = h.hp = 1e6; },
    neutralSites() {
      const t = T.m.sites[T.m.empires[0].throneSite];
      return T.m.sites.filter((s) => s.owner === -1).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y));
    },
    node(kind) {
      const m = T.m;
      return m.nodes.find((n) => n.kind === kind && n.left === n.max && m.paths.walkable(n.x + 0.9, n.y));
    },
    wild() { return T.m.units.find((u) => u.alive && u.owner === -1); },
    enemyThrone(i = 1) { return T.m.sites[T.m.empires[i].throneSite]; },
    hint() { return { id: d.app.currentHint?.text ?? null, dom: document.querySelector('.hint.on')?.textContent ?? '' }; },
  });
};

const ev = (f, a) => p.evaluate(f, a);
const wait = (ms) => p.waitForTimeout(ms);
const until = (f, a, ms = 8000) => p.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false);
const shot = (name) => p.screenshot({ path: `${DIR}${name}.png` });
const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
const tap = async (sel) => { const b = await p.locator(sel).boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };

async function test(name, fn) {
  if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return;
  const before = errors.length;
  const t0 = Date.now();
  try {
    const [ok, note] = await fn();
    const err = errors.slice(before);
    rows.push({ name, ok: ok && !err.length, note: (note ?? '') + (err.length ? ' ERRO: ' + err[0] : ''), s: (Date.now() - t0) / 1000 });
  } catch (e) {
    rows.push({ name, ok: false, note: 'teste quebrou: ' + e.message.split('\n')[0], s: (Date.now() - t0) / 1000 });
  }
  const r = rows[rows.length - 1];
  console.log(`${r.name} — ${r.ok ? 'passou' : 'FALHOU'} — ${r.note} (${r.s.toFixed(1)}s)`);
}

async function open(browser, opts) {
  const c = await browser.newContext(opts);
  p = await c.newPage();
  cdp = await c.newCDPSession(p);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await load();
  return c;
}
async function load() {
  await p.goto(URL_);
  await p.waitForSelector('.title.on', { timeout: 30000 });
  await p.waitForFunction(() => window.domina, null, { timeout: 15000 });
  await p.evaluate(HELPERS);
}
const start = async (seed) => { await ev((s) => window.T.start(s), seed ?? 1); await wait(150); };
const save = () => ev(() => JSON.parse(localStorage.getItem('domina70') ?? 'null'));

/** Arrasta o dedo a partir de um ponto e devolve quanto o herói andou. */
async function drag(dx, dy, ms = 500) {
  const a = await ev(() => ({ x: window.T.hero().x, y: window.T.hero().y }));
  await touch('touchStart', [{ x: 195, y: 620, id: 1 }]);
  await touch('touchMove', [{ x: 195 + dx, y: 620 + dy, id: 1 }]);
  await wait(ms);
  const stick = await ev(() => document.querySelector('.stick').classList.contains('on'));
  await touch('touchEnd');
  const b = await ev(() => ({ x: window.T.hero().x, y: window.T.hero().y }));
  return { x: b.x - a.x, y: b.y - a.y, stick };
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const all0 = Date.now();
  const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'pt-BR' };
  let ctx = await open(browser, mobile);

  await test('Tela inicial', async () => {
    await shot('01-inicio');
    const s = await ev(() => ({ st: window.domina.app.state, txt: document.querySelector('.title').innerText, tick: window.T.m.tick }));
    await wait(500);
    const t2 = await ev(() => window.T.m.tick);
    return [s.st === 'title' && t2 > s.tick && /Jogar/.test(s.txt), `vitrine anda (${s.tick}→${t2}); "${s.txt.replace(/\s+/g, ' ')}"`];
  });

  await test('Idioma (trocar, salvar, voltar)', async () => {
    await tap('.title .lang');
    await wait(300);
    const en = await ev(() => document.querySelector('.title').innerText);
    await shot('02-ingles');
    await load();
    const kept = await ev(() => document.querySelector('.title .play').textContent);
    await tap('.title .lang');
    await wait(300);
    const back = await ev(() => document.querySelector('.title .play').textContent);
    return [/Play/.test(en) && kept === 'Play' && back === 'Jogar', `en="${kept}" após recarregar; volta="${back}"`];
  });

  await test('Começar (botão Jogar)', async () => {
    await tap('.title .play');
    await wait(500);
    await shot('03-comecou');
    const s = await ev(() => ({ st: window.domina.app.state, hud: document.querySelector('.hud.on') !== null, clock: document.querySelector('.clock').textContent, pct: document.querySelector('.pct').textContent }));
    return [s.st === 'playing' && s.hud, `relógio ${s.clock}, ${s.pct}`];
  });

  await test('Andar por toque (4 direções, soltar para)', async () => {
    await start();
    const r = await drag(60, 0);
    const u = await drag(0, -60);
    const l = await drag(-60, 0);
    const dn = await drag(0, 60);
    const a = await ev(() => window.T.hero().x);
    await wait(300);
    const b = await ev(() => window.T.hero().x);
    const ok = r.x > 0.5 && u.y < -0.3 && l.x < -0.5 && dn.y > 0.3 && a === b && r.stick;
    return [ok, `dir ${r.x.toFixed(1)}, cima ${u.y.toFixed(1)}, esq ${l.x.toFixed(1)}, baixo ${dn.y.toFixed(1)}; parou=${a === b}`];
  });

  await test('Toque: segundo dedo e cancelamento', async () => {
    await start();
    await touch('touchStart', [{ x: 195, y: 620, id: 1 }]);
    await touch('touchMove', [{ x: 255, y: 620, id: 1 }]);
    await touch('touchStart', [{ x: 255, y: 620, id: 1 }, { x: 80, y: 500, id: 2 }]);
    await touch('touchMove', [{ x: 255, y: 620, id: 1 }, { x: 20, y: 500, id: 2 }]);
    await wait(200);
    const dx = await ev(() => window.domina.app.current.input.dx);
    await touch('touchCancel');
    await wait(150);
    const after = await ev(() => window.domina.app.current.input.dx);
    return [dx > 0.5 && after === 0, `dx com 2 dedos=${dx.toFixed(2)}; após cancelar=${after}`];
  });

  await test('Dicas em sequência', async () => {
    await start();
    const seen = [];
    const expect = async (id) => {
      const ok = await until((i) => window.domina.app.currentHint?.text === i, id, 2500);
      const h = await ev(() => window.T.hint());
      seen.push(ok && h.dom ? id : `${id}?=${h.id}`);
      return ok && !!h.dom;
    };
    let ok = await expect('hintMoveTouch');
    await drag(60, 0, 700);
    ok = (await expect('hintWood')) && ok;
    await shot('04-dica-madeira');
    await ev(() => (window.T.m.empires[0].wood = 12));
    ok = (await expect('hintPost')) && ok;
    await ev(() => (window.T.m.empires[0].stats.postsBuilt = 1));
    ok = (await expect('hintFood')) && ok;
    await ev(() => (window.T.m.empires[0].food = 5));
    ok = (await expect('hintRecruit')) && ok;
    await ev(() => { const e = window.T.m.empires[0]; e.stats.recruited = 1; e.wood = 0; });
    ok = (await expect('hintGrow')) && ok;
    await ev(() => { const e = window.T.m.empires[0]; e.stats.postsBuilt = 3; e.food = 0; });
    ok = (await expect('hintTameFood')) && ok;
    await ev(() => (window.T.m.empires[0].food = 20));
    ok = (await expect('hintWolf')) && ok;
    await ev(() => { const e = window.T.m.empires[0]; e.stats.tamed = 1; e.soldiers = 3; });
    ok = (await expect('hintAttack')) && ok;
    return [ok, seen.join(' > ')];
  });

  for (const [kind, label] of [['wood', 'Coletar madeira'], ['stone', 'Coletar pedra'], ['food', 'Coletar comida']]) {
    await test(label, async () => {
      await start();
      const id = await ev((k) => { const n = window.T.node(k); window.T.put(window.T.hero(), n.x + 0.9, n.y); window.domina.stage.speed = 3; return n.id; }, kind);
      await wait(400);
      await shot(`05-${kind}`);
      const ok = await until((i) => window.T.m.nodes[i].left === 0, id, 10000);
      await wait(150);
      const s = await ev((k) => ({ have: window.T.m.empires[0][k], hud: document.querySelector(`.res.${k} b`).textContent }), kind);
      await ev((i) => { window.T.put(window.T.hero(), 1, 1); window.T.m.nodes[i].regrowAt = window.T.m.tick + 10; }, id);
      const back = await until((i) => window.T.m.nodes[i].left > 0, id, 4000);
      return [ok && s.have > 0 && String(s.have) === s.hud && back, `juntou ${s.have} (placar ${s.hud}), esgotou e rebrotou=${back}`];
    });
  }

  await test('Erguer posto (pagar aos poucos)', async () => {
    await start();
    const id = await ev(() => { const s = window.T.neutralSites()[0]; window.T.m.empires[0].wood = 5; window.T.put(window.T.hero(), s.x, s.y); return s.id; });
    await wait(1500);
    const half = await ev((i) => ({ w: window.T.m.empires[0].wood, pr: window.T.m.sites[i].progress, c: window.T.m.empires[0].cells }), id);
    await shot('06-posto-obra');
    await ev(() => (window.T.m.empires[0].wood = 7));
    const ok = await until((i) => window.T.m.sites[i].level === 1, id);
    await wait(900);
    await shot('07-posto-pronto');
    const s = await ev(() => ({ w: window.T.m.empires[0].wood, c: window.T.m.empires[0].cells, pct: document.querySelector('.pct strong').textContent }));
    return [ok && s.w === 0 && s.c > half.c && half.w === 0, `parcial ${(half.pr * 100) | 0}%; pronto; células ${half.c}→${s.c} (${s.pct}%)`];
  });

  await test('Erguer torre (e ela atira)', async () => {
    await start();
    const id = await ev(() => { const s = window.T.neutralSites()[0]; window.T.m.empires[0].wood = 12; window.T.put(window.T.hero(), s.x, s.y); return s.id; });
    await until((i) => window.T.m.sites[i].level === 1, id);
    await ev((i) => { const s = window.T.m.sites[i]; window.T.m.empires[0].stone = 12; window.T.put(window.T.hero(), s.x, s.y + 1.95); }, id);
    const ok = await until((i) => window.T.m.sites[i].level === 2, id);
    await wait(900);
    const shotOk = await ev((i) => { const s = window.T.m.sites[i]; const e = window.T.hero(1); window.T.put(e, s.x + 2.5, s.y); window.hp0 = e.hp; return true; }, id);
    const hit = await until(() => window.T.hero(1).hp < window.hp0, null, 4000);
    await shot('08-torre');
    const stone = await ev(() => window.T.m.empires[0].stone);
    return [ok && shotOk && hit && stone === 0, `torre=${ok}, pedra restante ${stone}, atirou=${hit}`];
  });

  await test('Recrutar (até o limite) e soldados seguem', async () => {
    await start();
    await ev(() => { const t = window.T.m.sites[window.T.m.empires[0].throneSite]; window.T.m.empires[0].food = 40; window.T.put(window.T.hero(), t.x, t.y + 1.95); window.domina.stage.speed = 2; });
    const ok = await until(() => window.T.m.empires[0].soldiers === 4);
    await wait(800);
    await shot('09-recrutas');
    const s = await ev(() => ({ n: window.T.m.empires[0].soldiers, f: window.T.m.empires[0].food, hud: document.querySelector('.res.soldier b').textContent }));
    await drag(70, -20, 1500);
    await wait(600);
    const far = await ev(() => { const h = window.T.hero(); return Math.max(...window.T.m.units.filter((u) => u.kind === 'soldier' && u.owner === 0).map((u) => Math.hypot(u.x - h.x, u.y - h.y))); });
    return [ok && s.f === 20 && s.hud === '4/4' && far < 5, `${s.hud}, comida 40→${s.f}; soldado mais longe ${far.toFixed(1)} célula`];
  });

  const weaken = async () => {
    await ev(() => { window.T.tough(); const w = window.T.wild(); w.hp = w.maxHp * 0.4; window.wolf = w; window.T.put(window.T.hero(), w.x - 0.9, w.y); });
    return until(() => window.wolf.mood === 'weak', null, 5000);
  };

  await test('Lobo: enfraquecer e caçar', async () => {
    await start();
    const weak = await weaken();
    await wait(500);
    await shot('10-escolha-lobo');
    const h = await ev(() => window.T.hint().id);
    await ev(() => window.T.put(window.T.hero(), window.wolf.huntX, window.wolf.huntY));
    const ok = await until(() => !window.wolf.alive, null, 5000);
    await wait(300);
    await shot('11-cacou');
    const s = await ev(() => ({ f: window.T.m.empires[0].food, t: window.toasts.join(' | ') }));
    return [weak && ok && s.f === 8, `fraco=${weak}, dica=${h}, comida +${s.f}`];
  });

  await test('Aviso "Caça! +8 de comida" ao caçar', async () => {
    await start();
    await weaken();
    await ev(() => window.T.put(window.T.hero(), window.wolf.huntX, window.wolf.huntY));
    await until(() => !window.wolf.alive, null, 5000);
    await wait(300);
    const t = await ev(() => window.toasts.join(' | '));
    return [/Caça/.test(t), `avisos vistos: "${t}"`];
  });

  await test('Lobo: domar', async () => {
    await start();
    await weaken();
    await ev(() => { window.T.m.empires[0].food = 10; window.T.put(window.T.hero(), window.wolf.tameX, window.wolf.tameY); });
    const ok = await until(() => window.wolf.owner === 0, null, 6000);
    await wait(200);
    await shot('12-domou');
    const s = await ev(() => ({ f: window.T.m.empires[0].food, hud: document.querySelector('.res.wolf b').textContent, hidden: document.querySelector('.res.wolf').hidden, t: window.toasts.join(' | ') }));
    return [ok && s.f === 4 && s.hud === '1' && !s.hidden && /bando/.test(s.t), `comida 10→${s.f}; lobos ${s.hud}; "${s.t}"`];
  });

  await test('Lobo domado desmaia e volta ao trono', async () => {
    await start();
    await weaken();
    await ev(() => { window.T.m.empires[0].food = 10; window.T.put(window.T.hero(), window.wolf.tameX, window.wolf.tameY); });
    await until(() => window.wolf.owner === 0, null, 6000);
    await ev(() => { const s = window.T.enemyThrone(); window.wolf.hp = 1; window.T.put(window.wolf, s.x + 2, s.y); window.domina.stage.speed = 2; });
    const down = await until(() => !window.wolf.alive, null, 5000);
    await ev(() => (window.domina.stage.speed = 6));
    // Mede a distância no instante da volta, antes de o lobo sair atrás do herói.
    await ev(() => { window.back = null; const f = () => { if (window.wolf.alive) { const t = window.T.m.sites[window.T.m.empires[0].throneSite]; window.back = Math.hypot(window.wolf.x - t.x, window.wolf.y - t.y); } else requestAnimationFrame(f); }; f(); });
    const back = await until(() => window.back !== null, null, 8000);
    const s = await ev(() => { const t = window.T.m.sites[window.T.m.empires[0].throneSite]; return { d: window.back, o: window.wolf.owner, n: window.T.m.empires[0].wolves }; });
    return [down && back && s.o === 0 && s.d < 5, `caiu=${down}, voltou=${back}, a ${s.d.toFixed(1)} do trono`];
  });

  await test('Lobo fraco sem escolha se recupera', async () => {
    await start();
    await weaken();
    await ev(() => { window.T.put(window.T.hero(), 1, 1); window.domina.stage.speed = 6; });
    const ok = await until(() => window.wolf.mood === 'calm' && window.wolf.hp === window.wolf.maxHp, null, 8000);
    return [ok, 'volta a calmo com vida cheia'];
  });

  /** Posto do rival 1 erguido pelo próprio jogo: herói dele em cima, com madeira. */
  const enemyPost = async () => {
    const id = await ev(() => { const s = window.T.neutralSites()[1]; window.T.m.empires[1].wood = 12; window.T.put(window.T.hero(1), s.x, s.y); return s.id; });
    await until((i) => window.T.m.sites[i].level === 1, id);
    await ev(() => window.T.put(window.T.hero(1), 1, 1));
    return id;
  };

  await test('Atacar e derrubar posto rival', async () => {
    await start();
    const id = await enemyPost();
    await ev((i) => { const s = window.T.m.sites[i]; s.hp = 30; window.T.tough(); window.T.put(window.T.hero(), s.x + 1.25, s.y); }, id);
    await wait(500);
    await shot('13-atacando-posto');
    const ok = await until((i) => window.T.m.sites[i].owner === -1, id);
    const s = await ev(() => ({ w: window.T.m.empires[0].wood - window.T.m.empires[0].stats.gathered.wood, c: window.T.m.empires[1].cells }));
    return [ok && s.w === 14, `derrubado=${ok}, saque ${s.w} de madeira`];
  });

  await test('Meu posto atacado e perdido (avisos)', async () => {
    await start();
    const id = await ev(() => { const s = window.T.neutralSites()[0]; window.T.m.empires[0].wood = 12; window.T.put(window.T.hero(), s.x, s.y); return s.id; });
    await until((i) => window.T.m.sites[i].level === 1, id);
    await ev((i) => { const s = window.T.m.sites[i]; s.hp = 40; window.T.tough(1); window.T.put(window.T.hero(1), s.x + 1.25, s.y); const t = window.T.m.sites[window.T.m.empires[0].throneSite]; window.T.put(window.T.hero(), t.x, t.y + 3); }, id);
    await wait(500);
    await shot('14-posto-sob-ataque');
    const ok = await until((i) => window.T.m.sites[i].owner === -1, id);
    await wait(200);
    const t = await ev(() => window.toasts.join(' | '));
    return [ok && /sob ataque/.test(t) && /perdeu/.test(t), `"${t}"`];
  });

  await test('Herói cai e renasce', async () => {
    await start();
    await ev(() => { const s = window.T.enemyThrone(); const h = window.T.hero(); h.hp = 1; window.T.put(h, s.x + 2, s.y + 1); });
    const down = await until(() => !window.T.hero().alive, null, 5000);
    await wait(700);
    await shot('15-heroi-caiu');
    const t = await ev(() => window.toasts.join(' | '));
    await ev(() => (window.domina.stage.speed = 4));
    const back = await until(() => window.T.hero().alive, null, 6000);
    await wait(500);
    await shot('16-renasceu');
    const s = await ev(() => { const th = window.T.m.sites[window.T.m.empires[0].throneSite]; const h = window.T.hero(); return { d: Math.hypot(h.x - th.x, h.y - th.y), hp: h.hp / h.maxHp }; });
    return [down && back && /De volta em 5/.test(t) && s.d < 4 && s.hp === 1, `"${t}"; renasce a ${s.d.toFixed(1)} do trono`];
  });

  await test('Derrubar trono rival (metade da terra)', async () => {
    await start();
    await ev(() => { const s = window.T.enemyThrone(); s.hp = 20; window.T.tough(); window.c0 = window.T.m.empires[0].cells; window.c1 = window.T.m.empires[1].cells; window.T.put(window.T.hero(), s.x + 1.3, s.y); });
    const ok = await until(() => !window.T.m.empires[1].alive);
    await wait(500);
    await shot('17-trono-derrubado');
    const s = await ev(() => ({ gain: window.T.m.empires[0].cells - window.c0, c1: window.c1, t: window.toasts.join(' | '), th: window.T.m.empires[0].stats.thronesTaken }));
    return [ok && s.gain === Math.ceil(s.c1 / 2) && /derrubou/.test(s.t), `ganhou ${s.gain} de ${s.c1}; "${s.t}"`];
  });

  const loseThrone = async () => {
    await ev(() => { const s = window.T.m.sites[window.T.m.empires[0].throneSite]; s.hp = 30; window.T.tough(1); window.T.put(window.T.hero(1), s.x + 1.3, s.y); window.T.put(window.T.hero(), 1, 1); });
    return until(() => !window.T.m.empires[0].alive, null, 6000);
  };

  await test('Ser eliminado (aviso e tela final)', async () => {
    await start();
    const dead = await loseThrone();
    const res = await p.waitForSelector('.result.on', { timeout: 6000 }).then(() => true, () => false);
    await wait(800);
    await shot('18-eliminado');
    const s = await ev(() => ({ h: document.querySelector('.result h1')?.textContent, t: window.toasts.join(' | ') }));
    return [dead && res && /trono caiu para/.test(s.h), `"${s.h}"; avisos "${s.t}"`];
  });

  await test('Tela final: placar, BOT, replay animado', async () => {
    const info = () => ev(() => ({ d: document.querySelector('.replay')?.toDataURL(), rank: document.querySelectorAll('.rank li').length, bot: document.querySelectorAll('.rank em').length, stats: document.querySelector('.stats')?.innerText.replace(/\s+/g, ' ') }));
    const a = await info();
    await wait(2500);
    const b = await info();
    return [a.rank === 6 && a.bot === 5 && a.d !== b.d, `${a.rank} linhas, ${a.bot} BOT, replay muda=${a.d !== b.d}; ${a.stats}`];
  });

  await test('Jogar de novo', async () => {
    await tap('.result .cta');
    await wait(500);
    await shot('19-de-novo');
    const s = await ev(() => ({ st: window.domina.app.state, tick: window.T.m.tick, on: document.querySelector('.result.on') !== null, toast: document.querySelectorAll('.toast').length, w: window.T.m.empires[0].wood }));
    return [s.st === 'playing' && s.tick < 120 && !s.on && s.w === 0, `tick ${s.tick}, avisos velhos ${s.toast}`];
  });

  await test('Pausar e continuar', async () => {
    await start();
    await tap('.hud .pause');
    await wait(150);
    const a = await ev(() => ({ t: window.T.m.tick, x: window.T.hero().x }));
    await drag(60, 0);
    await shot('20-pausa');
    const b = await ev(() => ({ t: window.T.m.tick, x: window.T.hero().x, on: document.querySelector('.pausebox.on') !== null }));
    await tap('.pausebox .resume');
    await wait(400);
    const c = await ev(() => window.T.m.tick);
    return [b.on && a.t === b.t && a.x === b.x && c > b.t, `congelado em ${a.t}, depois ${c}`];
  });

  await test('Pausar com um dedo ainda no joystick', async () => {
    await start();
    await touch('touchStart', [{ x: 195, y: 620, id: 1 }]);
    await touch('touchMove', [{ x: 255, y: 620, id: 1 }]);
    const bb = await p.locator('.hud .pause').boundingBox();
    await touch('touchStart', [{ x: 255, y: 620, id: 1 }, { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2, id: 2 }]);
    await touch('touchEnd', [{ x: 255, y: 620, id: 1 }]);
    await wait(300);
    const on = await ev(() => document.querySelector('.pausebox.on') !== null);
    await touch('touchCancel');
    return [on, on ? 'pausa abre com o segundo dedo' : 'segundo dedo no botão Pausar não faz nada enquanto o primeiro anda'];
  });

  await test('Pausa: tremor da tela liga/desliga e salva', async () => {
    await start();
    await tap('.hud .pause');
    await tap('.pausebox .shake');
    const a = await ev(() => ({ txt: document.querySelector('.pausebox .shake').textContent, fx: window.domina.stage.effectsOn }));
    const s = await save();
    await load();
    const fx = await ev(() => window.domina.stage.effectsOn);
    await start();
    await tap('.hud .pause');
    await tap('.pausebox .shake');
    const b = await ev(() => document.querySelector('.pausebox .shake').textContent);
    return [/desligado/.test(a.txt) && !a.fx && s.shake === false && !fx && /: ligado/.test(b), `"${a.txt}" mantido após recarregar; religado "${b}"`];
  });

  await test('Sair da partida', async () => {
    await start();
    await tap('.hud .pause');
    await tap('.pausebox .quit');
    await wait(500);
    await shot('21-saiu');
    const s = await ev(() => ({ st: window.domina.app.state, p: document.querySelector('.pausebox.on') !== null, hud: document.querySelector('.hud.on') !== null }));
    return [s.st === 'title' && !s.p && !s.hud, `estado ${s.st}`];
  });

  const hide = (v) => ev((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await test('Aba escondida pausa sozinha', async () => {
    await start();
    await hide(true);
    await wait(200);
    await hide(false);
    const on = await ev(() => document.querySelector('.pausebox.on') !== null);
    return [on, `pausa aberta=${on} (visibilidade simulada)`];
  });

  await test('Perder o foco solta o joystick', async () => {
    await start();
    await touch('touchStart', [{ x: 195, y: 620, id: 1 }]);
    await touch('touchMove', [{ x: 255, y: 620, id: 1 }]);
    await ev(() => window.dispatchEvent(new Event('blur')));
    await wait(200);
    const dx = await ev(() => window.domina.app.current.input.dx);
    await touch('touchCancel');
    return [dx === 0, `dx=${dx} (blur simulado)`];
  });

  await test('Pausar no instante do fim não encobre a tela final', async () => {
    await start();
    await loseThrone();
    await tap('.hud .pause');
    await p.waitForSelector('.result.on', { timeout: 6000 }).catch(() => {});
    await wait(1000);
    await shot('22-pausa-sobre-final');
    const s = await ev(() => ({ r: document.querySelector('.result.on') !== null, p: document.querySelector('.pausebox.on') !== null }));
    return [!(s.r && s.p), s.r && s.p ? 'caixa "Pausado" fica por cima da tela final' : 'ok'];
  });

  await test('Último minuto, fim do tempo e aviso do líder', async () => {
    await start();
    await ev(() => { window.T.m.empires[1].cells = Math.ceil(window.T.m.map.conquerable * 0.55); window.T.m.tick = 420 * 30 - 2; });
    await wait(1600);
    await shot('23-ultimo-minuto');
    const t = await ev(() => ({ t: window.toasts.join(' | '), late: document.querySelector('.clock.late') !== null }));
    await ev(() => (window.T.m.tick = 480 * 30 - 15));
    await p.waitForSelector('.result.on', { timeout: 20000 });
    await wait(600);
    await shot('24-fim-tempo');
    const h = await ev(() => document.querySelector('.result h1').textContent);
    return [/Último minuto/.test(t.t) && t.late && /BOT|já tem/.test(t.t) && /Fim do tempo/.test(h), `"${t.t}" / final "${h}"`];
  });

  await test('Vitória por 70% e salvamento do recorde', async () => {
    await ev(() => localStorage.setItem('domina70', JSON.stringify({ matches: 0, wins: 0, best: 0, lang: 'pt', shake: true })));
    await load();
    await start();
    await ev(() => { window.T.m.cfg.match.winShare = Math.max(...window.T.m.empires.map((e) => e.cells)) / window.T.m.map.conquerable + 0.005; const s = window.T.neutralSites()[0]; window.T.m.empires[0].wood = 12; window.T.put(window.T.hero(), s.x, s.y); });
    await p.waitForSelector('.result.on', { timeout: 20000 });
    await wait(600);
    await shot('25-vitoria');
    const s = await ev(() => ({ h: document.querySelector('.result h1').textContent, b: document.querySelector('.best').innerText.replace(/\s+/g, ' ') }));
    const v = await save();
    await load();
    const w = await save();
    return [/O mapa é seu/.test(s.h) && /novo recorde/.test(s.b) && v.wins === 1 && v.best > 0 && w.best === v.best, `"${s.h}" ${s.b}; salvo ${JSON.stringify({ m: v.matches, w: v.wins, best: +v.best.toFixed(3) })}`];
  });

  await test('Vitória: último trono de pé', async () => {
    await start();
    await ev(() => { for (let i = 2; i < 6; i++) window.T.m.empires[i].alive = false; const s = window.T.enemyThrone(); s.hp = 20; window.T.tough(); window.T.put(window.T.hero(), s.x + 1.3, s.y); });
    await p.waitForSelector('.result.on', { timeout: 20000 });
    const h = await ev(() => document.querySelector('.result h1').textContent);
    return [/Todos os tronos/.test(h), `"${h}"`];
  });

  await test('"Sua melhor marca" mostra o recorde salvo', async () => {
    await ev(() => localStorage.setItem('domina70', JSON.stringify({ matches: 5, wins: 1, best: 0.9, lang: 'pt', shake: true })));
    await load();
    await start();
    await ev(() => (window.T.m.tick = 480 * 30 - 15));
    await p.waitForSelector('.result.on', { timeout: 20000 });
    await wait(600);
    await shot('26-marca');
    const b = await ev(() => document.querySelector('.best').innerText.replace(/\s+/g, ' '));
    return [!/melhor marca/.test(b) || /90/.test(b), `recorde salvo 90%, tela diz "${b}"`];
  });

  await test('Salvamento corrompido não trava', async () => {
    await ev(() => localStorage.setItem('domina70', '{x'));
    await load();
    await start();
    const st = await ev(() => window.domina.app.state);
    return [st === 'playing', `estado ${st}`];
  });

  /** Elementos visíveis fora da tela ou uns sobre os outros. */
  const layout = (sels) => ev((sels) => {
    const out = [];
    const box = sels.map((s) => [s, document.querySelector(s)]).filter(([, e]) => e && e.getClientRects().length).map(([s, e]) => [s, e.getBoundingClientRect()]);
    for (const [s, r] of box) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${s} fora da tela`);
    for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
      const [a, b] = [box[i][1], box[j][1]];
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) out.push(`${box[i][0]} sobre ${box[j][0]}`);
    }
    return out;
  }, sels);

  await test('Girar a tela jogando (deitado e de volta)', async () => {
    await start();
    await p.setViewportSize({ width: 844, height: 390 });
    await wait(900);
    await shot('27-deitado-jogo');
    const bad = await layout(['.hud .left', '.hud .middle', '.hud .right', '.hud .pause']);
    const c = await ev(() => { const r = document.querySelector('#stage canvas').getBoundingClientRect(); return `${r.width}x${r.height}`; });
    const move = await drag(0, -50);
    await p.setViewportSize({ width: 390, height: 844 });
    await wait(600);
    await shot('28-voltou');
    return [!bad.length && c === '844x390' && move.y < -0.2, `canvas ${c}; ${bad.join(', ') || 'sem sobreposição'}`];
  });

  await test('Tela deitada: início, pausa e final', async () => {
    await load();
    await p.setViewportSize({ width: 844, height: 390 });
    await wait(700);
    await shot('29-deitado-inicio');
    const a = await layout(['.title .logo', '.title .play', '.title .lang']);
    await start();
    await tap('.hud .pause');
    await wait(300);
    await shot('30-deitado-pausa');
    const b = await layout(['.pausebox .resume', '.pausebox .shake', '.pausebox .quit']);
    await tap('.pausebox .resume');
    await ev(() => (window.T.m.tick = 480 * 30 - 15));
    await p.waitForSelector('.result.on', { timeout: 20000 });
    await wait(800);
    await shot('31-deitado-final');
    const c = await layout(['.result h1', '.result .best', '.result .mid', '.result .cta']);
    await p.setViewportSize({ width: 390, height: 844 });
    return [!a.length && !b.length && !c.length, [...a, ...b, ...c].join(', ') || 'tudo cabe'];
  });

  await test('Tela final deitada: rolar com o dedo até "Jogar de novo"', async () => {
    await p.setViewportSize({ width: 844, height: 390 });
    await load();
    await start();
    await ev(() => (window.T.m.tick = 480 * 30 - 15));
    await p.waitForSelector('.result.on', { timeout: 20000 });
    await wait(800);
    await touch('touchStart', [{ x: 422, y: 340, id: 1 }]);
    for (let y = 320; y >= 60; y -= 20) { await touch('touchMove', [{ x: 422, y, id: 1 }]); await wait(30); }
    await touch('touchEnd');
    await wait(700);
    await shot('38-final-nao-rola');
    const s = await ev(() => ({ top: document.querySelector('.result').scrollTop, btn: Math.round(document.querySelector('.result .cta').getBoundingClientRect().top), h: innerHeight }));
    await p.setViewportSize({ width: 390, height: 844 });
    return [s.btn < s.h - 40, `rolagem ${s.top}px; botão começa em y=${s.btn} numa tela de ${s.h}`];
  });

  await test('Tela pequena 320x568', async () => {
    await load();
    await p.setViewportSize({ width: 320, height: 568 });
    await start();
    await wait(900);
    await shot('32-pequena');
    const a = await layout(['.hud .left', '.hud .middle', '.hud .right']);
    await ev(() => (window.T.m.tick = 480 * 30 - 15));
    await p.waitForSelector('.result.on', { timeout: 20000 });
    await wait(600);
    await shot('33-pequena-final');
    const b = await layout(['.result h1', '.result .best', '.result .mid', '.result .cta']);
    await p.setViewportSize({ width: 390, height: 844 });
    return [!a.length && !b.length, [...a, ...b].join(', ') || 'tudo cabe'];
  });

  await test('Vitrine parada muito tempo continua viva', async () => {
    await load();
    await ev(() => (window.T.m.tick = 480 * 30 - 15));
    await wait(2500);
    const a = await ev(() => window.T.m.tick);
    await wait(1200);
    const b = await ev(() => ({ t: window.T.m.tick, over: !!window.T.m.over }));
    return [b.t > a, b.t > a ? 'segue rodando' : `partida de fundo acaba (8 min) e congela no tick ${b.t}`];
  });

  await test('Partida inteira só de bots, do início ao fim', async () => {
    await load();
    await ev(() => {
      const d = window.domina;
      d.app.start(7);
      d.app.current.bots[0] = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
      d.stage.speed = 20;
    });
    const ok = await p.waitForSelector('.result.on', { timeout: 40000 }).then(() => true, () => false);
    const s = await ev(() => ({ h: document.querySelector('.result h1')?.textContent, t: (window.T.m.tick / 30) | 0, k: window.domina.app.state }));
    return [ok, `${s.k} aos ${s.t}s: "${s.h}"`];
  });

  await ctx.close();
  // ---------------------------------------------------------- computador: mouse e teclado
  ctx = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'pt-BR' });

  const pos = () => ev(() => ({ x: window.T.hero().x, y: window.T.hero().y }));
  const mouseTest = async (tag) => {
    await p.locator('.title .play').click();
    await ev(() => { const s = window.domina.app.current; for (let i = 1; i < s.bots.length; i++) s.bots[i] = { command: () => ({ dx: 0, dy: 0 }) }; });
    await p.mouse.move(380, 500);
    await wait(900);
    const hs = await ev(() => window.domina.stage.heroOnScreen());
    await p.mouse.move(hs.x + 120, hs.y);
    const a = await pos();
    await wait(600);
    const b = await pos();
    await p.mouse.move(hs.x - 120, hs.y);
    await wait(600);
    const c = await pos();
    // Ponteiro em cima do herói: tem de parar.
    for (let i = 0; i < 3; i++) { await wait(500); const h = await ev(() => window.domina.stage.heroOnScreen()); await p.mouse.move(h.x, h.y); }
    await wait(300);
    const d = await pos();
    await wait(400);
    const e = await pos();
    await shot(tag);
    const h = await ev(() => window.domina.stage.heroOnScreen());
    const still = Math.hypot(e.x - d.x, e.y - d.y);
    return [b.x > a.x + 0.5 && c.x < b.x - 0.5 && still < 0.1, `direita ${(b.x - a.x).toFixed(1)}, esquerda ${(c.x - b.x).toFixed(1)}, sobre o herói anda ${still.toFixed(2)}; herói calculado em ${h.x | 0},${h.y | 0}`];
  };
  await test('Andar pelo mouse', () => mouseTest('34-mouse'));

  await test('Andar pelo teclado (WASD e setas)', async () => {
    await start();
    await p.mouse.move(0, 0);
    await ev(() => document.dispatchEvent(new Event('pointerleave')));
    const res = [];
    for (const [k, ax, sign] of [['KeyD', 'x', 1], ['KeyA', 'x', -1], ['KeyW', 'y', -1], ['KeyS', 'y', 1], ['ArrowRight', 'x', 1], ['ArrowLeft', 'x', -1], ['ArrowUp', 'y', -1], ['ArrowDown', 'y', 1]]) {
      const a = await pos();
      await p.keyboard.down(k);
      await wait(350);
      await p.keyboard.up(k);
      const b = await pos();
      res.push((b[ax] - a[ax]) * sign > 0.3 ? '' : k);
    }
    await p.keyboard.down('KeyW');
    await p.keyboard.down('KeyD');
    await wait(200);
    const diag = await ev(() => window.domina.app.current.input);
    await p.keyboard.up('KeyW');
    await p.keyboard.up('KeyD');
    await wait(150);
    const stop = await ev(() => ({ ...window.domina.app.current.input }));
    const bad = res.filter(Boolean);
    return [!bad.length && Math.abs(Math.hypot(diag.dx, diag.dy)) <= 1.001 && stop.dx === 0 && stop.dy === 0, bad.length ? 'não andam: ' + bad : '8 teclas andam; diagonal normalizada; soltar para'];
  });

  await test('Pausar pelo teclado (Esc ou P)', async () => {
    await start();
    await p.keyboard.press('Escape');
    await p.keyboard.press('KeyP');
    await wait(200);
    const on = await ev(() => document.querySelector('.pausebox.on') !== null);
    return [on, on ? 'pausa' : 'não há atalho; no computador só pelo botão'];
  });

  await ctx.close();
  ctx = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'pt-BR' });
  await test('Mouse em tela de alta densidade (DPR 2)', () => mouseTest('35-mouse-dpr2'));
  await test('Girar/redimensionar com DPR 2 (celular)', async () => {
    await p.setViewportSize({ width: 844, height: 390 });
    await wait(900);
    const c = await ev(() => { const r = document.querySelector('#stage canvas').getBoundingClientRect(); return `${r.width}x${r.height}`; });
    await shot('37-deitado-dpr2');
    return [c === '844x390', `canvas ${c}`];
  });
  await ctx.close();

  await browser.close();
  console.log('\nfunção — passou/falhou — observação');
  for (const r of rows) console.log(`${r.name} — ${r.ok ? 'passou' : 'FALHOU'} — ${r.note}`);
  console.log(`\n${rows.filter((r) => r.ok).length}/${rows.length} passaram em ${((Date.now() - all0) / 1000).toFixed(0)}s; prints em ${DIR}`);
  if (errors.length) console.log('erros de página:', [...new Set(errors)]);
  process.exit(rows.every((r) => r.ok) ? 0 : 1);
})().catch((e) => { console.log(e); process.exit(2); });
