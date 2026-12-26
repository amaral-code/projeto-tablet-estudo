/** Pinta o ícone do aplicativo com a marca do jogo: `node tools/icons.mjs`. Rode o build antes, por causa da fonte. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const RES = 'android/app/src/main/res';
const font = readdirSync('dist/assets').find((f) => /^lalezar-latin-400.*woff2$/.test(f));
const face = readFileSync(`dist/assets/${font}`).toString('base64');
const STAR = 'M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.3 6 20.6l1.3-6.7-5-4.7 6.8-.8z';
const page = (size, zoom, round, back) => `<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${face})}
*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden;background:transparent}
div{position:relative;width:432px;height:432px;zoom:${size / 432};${back ? `background:#1C8AB2;border-radius:${round ? '50%' : '96px'};` : ''}}
p{position:absolute;left:0;right:0;top:${216 - 122 * zoom}px;text-align:center;font:400 ${250 * zoom}px/1 L;color:#2F6BFF;-webkit-text-stroke:${34 * zoom}px #2A1636;paint-order:stroke fill;transform:rotate(-3deg)}
svg{position:absolute;left:${216 + 52 * zoom}px;top:${216 - 150 * zoom}px;width:${92 * zoom}px;overflow:visible;transform:rotate(12deg)}
path{fill:#FFC21A;stroke:#2A1636;stroke-width:4.2;stroke-linejoin:round;paint-order:stroke}</style><div><p>80</p><svg viewBox="0 0 24 24"><path d="${STAR}"/></svg></div>`;

const browser = await chromium.launch();
const tab = await browser.newPage();
const shot = async (file, size, zoom, round, back) => {
  await tab.setViewportSize({ width: size, height: size });
  await tab.setContent(page(size, zoom, round, back));
  await tab.evaluate(() => document.fonts.ready);
  mkdirSync(file.replace(/\/[^/]+$/, ''), { recursive: true });
  writeFileSync(file, await tab.screenshot({ omitBackground: true }));
};
for (const [name, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  // Na versão adaptável o celular corta as beiras: a marca fica dentro dos 66 pontos centrais de 108.
  await shot(`${RES}/mipmap-${name}/ic_launcher_foreground.png`, 108 * k, 0.86, false, false);
  await shot(`${RES}/mipmap-${name}/ic_launcher.png`, 48 * k, 1.3, false, true);
  await shot(`${RES}/mipmap-${name}/ic_launcher_round.png`, 48 * k, 1.15, true, true);
}
await shot('out/icone.png', 432, 0.86, true, true);
await browser.close();
