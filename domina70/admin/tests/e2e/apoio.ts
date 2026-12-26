import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';

/** Porta gravada no jogo compilado para o teste. Veja `game` no package.json. */
export const PORT = 8787;
export const PANEL = join(import.meta.dirname, '../../dist');
const GAME = join(import.meta.dirname, '../../../out/dist-contagem');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

export async function serveGame(): Promise<{ url: string; close(): void }> {
  const site = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    const file = await readFile(join(GAME, path === '/' ? 'index.html' : path)).catch(() => null);
    res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(file ?? '');
  });
  await new Promise<void>((ok) => site.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${(site.address() as AddressInfo).port}`, close: () => site.close() };
}

/** FOTOS=pasta guarda as capturas. */
export async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env.FOTOS;
  if (!dir) return;
  // Página inteira: estica a tela, para o menu de baixo não cair no meio da foto.
  const size = page.viewportSize()!;
  if (name.startsWith('inteiro')) {
    await page.setViewportSize({ width: size.width, height: Math.max(844, await page.evaluate(() => document.querySelector('main')!.scrollHeight)) });
    await page.evaluate(() => document.fonts.ready);
  }
  await page.screenshot({ path: join(dir, `${name}.png`) });
  await page.setViewportSize(size);
}
/** O botão pulsa: o toque não espera ele parar. */
export const play = (game: Page) => game.getByRole('button', { name: 'Jogar' }).click({ force: true });
