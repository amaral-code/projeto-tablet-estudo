/**
 * Mede o jogo pronto (`npm run build`) num navegador com o processador mais lento de propósito.
 *   node tools/perf.mjs [--rotulo nome] [--lento 6] [--partidas 5] [--json arquivo]
 * Serve para comparar uma versão com a outra. Não substitui um celular de verdade: aqui a placa de vídeo é simulada.
 */
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : process.argv[i + 1];
};
const SLOW = Number(arg('lento', 6));
const MATCHES = Number(arg('partidas', 5));
const DIST = arg('pasta', 'dist');
const QUERY = arg('extra', '');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

const files = readdirSync(DIST, { recursive: true }).map((f) => join(DIST, String(f))).filter((f) => statSync(f).isFile());
const weigh = (f) => ({ raw: statSync(f).size, zip: gzipSync(readFileSync(f)).length });
const size = files.map(weigh).reduce((a, b) => ({ raw: a.raw + b.raw, zip: a.zip + b.zip }), { raw: 0, zip: 0 });

const server = createServer((q, r) => {
  const path = join(DIST, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  try {
    const body = readFileSync(path);
    r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/?teste${QUERY}`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'pt-BR' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const cdp = await page.context().newCDPSession(page);
const slow = (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
const heap = async () => {
  for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
  return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576;
};

// Abrir até o menu e tocar em jogar até o herói poder andar.
await slow(SLOW);
let t = Date.now();
await page.goto(url);
await page.waitForSelector('.title.on');
const openMs = Date.now() - t;
await page.waitForTimeout(400);
t = Date.now();
await page.evaluate(() => window.domina.app.start(1));
await page.waitForFunction(() => window.domina.app.state === 'playing' && document.querySelector('.hud.on'));
await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
const playMs = Date.now() - t;
await slow(1);

/** Avança a partida pelas regras até `sec`, com o desenho recebendo os acontecimentos. */
const skipTo = (sec) =>
  page.evaluate((sec) => {
    const d = window.domina;
    const { app, stage } = d;
    const s = app.current;
    const m = s.match;
    stage.game.loop.stop();
    const heard = stage.onEvents;
    stage.onEvents = () => {};
    d.pilot ??= new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
    // O herói da medição não pode perder: é a vida de quem está jogando que se mede.
    while (m.tick < sec * 30 && !m.over && m.empires[0].alive) {
      s.input = d.pilot.command(m);
      s.advance(1 / 30 + 1e-9, (ev) => stage.react(ev));
      if (m.tick % 6 === 0) stage.fx.update(0.2);
    }
    stage.onEvents = heard;
    return { sec: m.tick / 30, units: m.units.filter((u) => u.alive).length };
  }, sec);

/** Tempo de cada quadro, quantas ordens de desenho e o que está marcado como visível. */
const frames = async (n) => {
  await slow(SLOW);
  const r = await page.evaluate((n) => {
    const d = window.domina;
    const { app, stage } = d;
    const s = app.current;
    const m = s.match;
    const game = stage.game;
    const gl = game.renderer.gl;
    let calls = 0;
    const kept = {};
    for (const k of ['drawElements', 'drawArrays']) {
      kept[k] = gl[k];
      gl[k] = function (...a) {
        calls++;
        return kept[k].apply(gl, a);
      };
    }
    const heard = stage.onEvents;
    stage.onEvents = () => {};
    const ms = [];
    const upd = [];
    const update = stage.update;
    let spent = 0;
    stage.sys.sceneUpdate = function (...a) {
      const t0 = performance.now();
      update.apply(stage, a);
      spent = performance.now() - t0;
    };
    let clock = performance.now();
    for (let i = 0; i < n + 20; i++) {
      s.input = d.pilot ? d.pilot.command(m) : s.input;
      if (i === 20) calls = 0;
      const t0 = performance.now();
      game.step((clock += 33.3), 33.3);
      const dt = performance.now() - t0;
      if (i >= 20) {
        ms.push(dt);
        upd.push(spent);
      }
    }
    stage.sys.sceneUpdate = update;
    stage.onEvents = heard;
    Object.assign(gl, kept);
    for (const k of Object.keys(kept)) delete gl[k];
    const list = stage.children.list;
    const v = stage.cameras.main.worldView;
    const near = (o) => o.x > v.x - 130 && o.x < v.right + 130 && o.y > v.y - 130 && o.y < v.bottom + 130;
    const shown = list.filter((o) => o.visible);
    ms.sort((a, b) => a - b);
    const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    return { frame: mean(ms), p95: ms[Math.floor(ms.length * 0.95)], update: mean(upd), calls: calls / n, objects: list.length, shown: shown.length, near: shown.filter(near).length };
  }, n);
  await slow(1);
  return r;
};

const out = { rotulo: arg('rotulo', 'medida'), lento: SLOW, arquivos: size, openMs, playMs, momentos: [] };
for (const sec of [2, 240, 480]) {
  const at = await skipTo(sec);
  out.momentos.push({ ...at, ...(await frames(90)), heap: await heap() });
}
out.texturas = await page.evaluate(() => {
  const t = window.domina.stage.textures;
  let px = 0;
  const big = [];
  for (const key of t.getTextureKeys()) {
    for (const s of t.get(key).source) {
      px += s.width * s.height;
      if (s.width * s.height > 200000) big.push(`${key} ${s.width}x${s.height}`);
    }
  }
  return { mb: (px * 4) / 1048576, big };
});

// Várias partidas seguidas: a memória tem de voltar ao mesmo lugar.
const mem = [];
for (let i = 0; i < MATCHES; i++) {
  await page.evaluate((i) => {
    window.domina.pilot = null;
    window.domina.app.start(11 + i);
  }, i);
  await skipTo(150);
  await page.evaluate(() => window.domina.stage.game.step(performance.now(), 33));
  mem.push({ heap: await heap(), objects: await page.evaluate(() => window.domina.stage.children.list.length), textures: await page.evaluate(() => window.domina.stage.textures.getTextureKeys().length) });
}
out.seguidas = mem;
out.erros = errors;
await browser.close();
server.close();

const n = (v, d = 1) => v.toFixed(d).replace('.', ',');
console.log(`${out.rotulo} (processador ${SLOW} vezes mais lento)`);
console.log(`arquivos ${n(size.raw / 1048576, 2)} MB, comprimidos ${n(size.zip / 1048576, 2)} MB | abrir ${n(openMs / 1000)} s | jogar ${n(playMs / 1000)} s | texturas ${n(out.texturas.mb)} MB (${out.texturas.big.join(', ')})`);
for (const k of out.momentos) {
  console.log(`  ${String(Math.round(k.sec)).padStart(3)} s, ${k.units} unidades: quadro ${n(k.frame)} ms (pior de 20: ${n(k.p95)}), regras e cena ${n(k.update)} ms, ${n(k.calls, 0)} ordens de desenho, visíveis ${k.shown}, perto da tela ${k.near}, objetos ${k.objects}, memória do código ${n(k.heap)} MB`);
}
console.log(`  ${MATCHES} partidas seguidas: ${mem.map((k) => `${n(k.heap)} MB/${k.objects}/${k.textures}`).join('  ')}`);
if (errors.length) console.log('ERROS', errors);
if (arg('json', '')) writeFileSync(arg('json', ''), JSON.stringify(out, null, 1));
