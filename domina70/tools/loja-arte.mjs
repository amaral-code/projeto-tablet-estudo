/**
 * Gera os materiais da Google Play a partir dos desenhos e do jogo de verdade. Uso:
 *   node tools/loja-arte.mjs icones     ícone da loja (as três opções em loja/icone-comparacao.jpg) e ícones do Android
 *   node tools/loja-arte.mjs destaque   imagem de destaque da loja, imagem de link e ícone da aba da versão web
 *   node tools/loja-arte.mjs perfil     foto de perfil das redes, com e sem o nome
 *   node tools/loja-arte.mjs capturas   as 8 telas em português e inglês; --cena chefe,onda e --lingua pt-BR fazem só parte
 * Porta: --porta 5214
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { SCENES, stageScene } from './loja-cenas.mjs';
import { ROOT } from './loja-comum.mjs';

const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const PORT = Number(arg('porta', 5214));
const URL = `http://127.0.0.1:${PORT}`;
const what = process.argv[2];
const RES = 'android/app/src/main/res';

const save = (file, data) => {
  const path = join(ROOT, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  console.log(`${(data.length / 1024).toFixed(0).padStart(5)} KB  ${file}`);
};
const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

process.env.VITE_LOJA = '1';
// Sem vigiar arquivos: uma gravação no meio recarregaria a página e estragaria a cena.
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: PORT, strictPort: true, host: '127.0.0.1', hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`${URL}/tools/loja-arte.html`);
  await page.waitForFunction(() => document.title === 'pronto');

  if (what === 'icones') {
    const icon = (id, size, layer) => page.evaluate(([id, size, layer]) => window.arte.icon(id, size, layer).toDataURL('image/png'), [id, size, layer]).then(bytes);
    save('loja/icone-comparacao.jpg', await page.evaluate(() => window.arte.compare().toDataURL('image/jpeg', 0.86)).then(bytes));
    for (const id of ['heroi', 'ilha', 'numero']) save(`out/loja/icone-${id}.png`, await icon(id, 512));
    save('loja/icone-512.png', await icon('heroi', 512));
    for (const [name, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
      save(`${RES}/mipmap-${name}/ic_launcher_foreground.png`, await icon('heroi', 108 * k, 'frente'));
      save(`${RES}/mipmap-${name}/ic_launcher_mono.png`, await icon('heroi', 108 * k, 'mono'));
      for (const round of [false, true]) save(`${RES}/mipmap-${name}/ic_launcher${round ? '_round' : ''}.png`, await page.evaluate(([s, r]) => window.arte.legacy(s, r).toDataURL('image/png'), [48 * k, round]).then(bytes));
    }
    const back = await page.evaluate(() => window.arte.BACK);
    save(
      `${RES}/drawable/ic_launcher_back.xml`,
      `<?xml version="1.0" encoding="utf-8"?>
<!-- Gerado por tools/loja-arte.mjs: mude lá. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
${back.map(([color, d]) => `    <path android:fillColor="${color}" android:pathData="${d}" />`).join('\n')}
</vector>
`,
    );
    save('out/loja/icone-no-celular.png', await page.evaluate(() => window.arte.phone().toDataURL('image/png')).then(bytes));
  }

  if (what === 'destaque') {
    const banner = (w, h, q) => page.evaluate(([w, h, q]) => window.arte.banner(w, h).toDataURL('image/jpeg', q), [w, h, q]).then(bytes);
    save('loja/destaque-1024x500.jpg', await banner(1024, 500, 0.9));
    save('loja/web/link-1200x630.jpg', await banner(1200, 630, 0.84));
    for (const s of [32, 180]) save(`loja/web/icone-${s}.png`, await page.evaluate((s) => window.arte.legacy(s, false).toDataURL('image/png'), s).then(bytes));
  }

  if (what === 'perfil') {
    for (const [id, name] of [['com-nome', true], ['sem-nome', false]]) save(`loja/redes/perfil-${id}.png`, await page.evaluate((n) => window.arte.profile(n).toDataURL('image/png'), name).then(bytes));
  }

  if (what === 'capturas') {
    const only = arg('cena', '').split(',').filter(Boolean);
    for (const lang of arg('lingua', 'pt-BR,en-US').split(',')) {
      for (const [i, scene] of SCENES.entries()) {
        if (only.length && !only.includes(scene.id)) continue;
        const from = Date.now();
        let shot = null;
        // Cena que não aconteceu: página nova e a próxima partida da lista.
        for (let skip = Number(arg('pular', 0)); !shot && skip < scene.tries.length; skip++) {
          const ctx = await browser.newContext({ viewport: { width: 440, height: 713 }, deviceScaleFactor: 2.2, hasTouch: true, isMobile: true, locale: lang });
          const game = await ctx.newPage();
          game.on('pageerror', (e) => console.error(scene.id, e.message));
          if (process.argv.includes('--tempos')) game.on('console', (m) => console.log('       ', m.text()));
          game.setDefaultTimeout(400_000);
          await game.goto(`${URL}/?teste`);
          await game.waitForSelector('.vista.done');
          const why = await game.evaluate(stageScene, { ...scene, skip }).then(() => '', (e) => e.message.split('\n')[0]);
          if (!why) shot = await game.screenshot({ type: 'png' });
          else console.log(`       ${why}`);
          await ctx.close();
          if (why.includes('nenhuma partida')) break;
        }
        if (!shot) throw new Error(`nenhuma partida serviu para ${scene.id}`);
        const url = `data:image/png;base64,${shot.toString('base64')}`;
        const poster = await page.evaluate(async ([u, t, k]) => (await window.arte.poster(u, t, k)).toDataURL('image/jpeg', 0.86), [url, scene[lang.slice(0, 2)], scene.ink]);
        save(`loja/${lang}/${i + 1}-${scene.id}.jpg`, bytes(poster));
        console.log(`       ${Math.round((Date.now() - from) / 1000)} s`);
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
