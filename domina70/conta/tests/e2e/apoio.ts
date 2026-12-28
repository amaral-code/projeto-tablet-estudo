import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Browser, Page } from '@playwright/test';
import { startStack, type Stack } from '../../tools/stack.mjs';

const GAME = join(import.meta.dirname, '../../../out/dist-conta');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
/** Endereço gravado no jogo compilado para o teste. Veja `game` no package.json. */
const FIXED = 'http://127.0.0.1:8791';

/** Jogo e servidor da conta juntos. O jogo compilado chama uma porta fixa; cada teste a leva ao seu próprio servidor. */
export async function world(): Promise<{ s: Stack; url: string; stop(): Promise<void> }> {
  const site = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    const file = await readFile(join(GAME, path === '/' ? 'index.html' : path)).catch(() => null);
    res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(file ?? '');
  });
  await new Promise<void>((ok) => site.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
  const s = await startStack({ origins: url });
  return {
    s,
    url,
    async stop() {
      site.closeAllConnections();
      site.close();
      await s.stop();
    },
  };
}

/** Um celular novo, com memória própria. O Google é de mentira: um botão simples que devolve o crachá assinado. */
export async function phone(browser: Browser, w: { s: Stack; url: string }, o: { view?: { width: number; height: number }; google?: Record<string, unknown>; save?: object } = {}): Promise<{ page: Page; net: { up: boolean }; calls: string[] }> {
  const c = await browser.newContext(o.view ? { viewport: o.view } : {});
  const page = await c.newPage();
  const net = { up: true };
  const calls: string[] = [];
  await c.route(`${FIXED}/**`, async (route) => {
    const r = route.request();
    calls.push(`${r.method()} ${new URL(r.url()).pathname}`);
    if (!net.up) return route.abort();
    return route.fulfill({ response: await route.fetch({ url: r.url().replace(FIXED, w.s.url) }) });
  });
  const badge = await w.s.badge(o.google ?? { sub: 'google-1', email: 'pessoa@gmail.com' });
  await c.route('https://accounts.google.com/**', (route) => {
    calls.push('google');
    return route.fulfill({
      contentType: 'text/javascript',
      body: `window.google={accounts:{id:{initialize(o){this.o=o},renderButton(box,r){const b=document.createElement('button');b.textContent='Continuar com o Google';b.style.cssText='height:40px;width:'+r.width+'px;border:1px solid #747775;border-radius:4px;background:#fff;color:#1f1f1f;font:500 14px Arial';b.onclick=()=>this.o.callback({credential:${JSON.stringify(badge)}});box.append(b)}}}};`,
    });
  });
  if (o.save) await c.addInitScript((save) => localStorage.getItem('domina70') ?? localStorage.setItem('domina70', JSON.stringify(save)), o.save);
  await page.goto(`${w.url}/?teste`);
  await page.waitForSelector('.title.on');
  return { page, net, calls };
}

/** FOTOS=pasta guarda as capturas. */
export async function shot(page: Page, name: string): Promise<void> {
  if (!process.env.FOTOS) return;
  await page.waitForSelector('.vista.done');
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(process.env.FOTOS, `${name}.png`) });
}
export const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('domina70') ?? '{}') as { gold?: number; owned?: string[] });
