// O servidor de partidas de verdade (o motor da Cloudflare, na máquina). Nada sai para a internet.
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';

const root = fileURLToPath(new URL('..', import.meta.url));

export async function startStack(o = {}) {
  const r = await build({ entryPoints: [`${root}server/online.ts`], bundle: true, write: false, format: 'esm', target: 'es2022', external: ['cloudflare:workers'], logLevel: 'error' });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      host: '127.0.0.1',
      port: o.port ?? 0,
      workers: [
        {
          name: 'online',
          modules: true,
          script: r.outputFiles[0].text,
          compatibilityDate: '2026-12-01',
          durableObjects: { QUEUE: { className: 'Queue', useSQLite: true }, ROOM: { className: 'Room', useSQLite: true } },
          bindings: { ORIGINS: o.origins ?? 'https://jogo.exemplo', ...(o.waitMs ? { WAIT_MS: String(o.waitMs) } : {}), ...o.env },
          ratelimits: o.noLimits ? {} : { LIMIT: { namespace_id: '2101', simple: { limit: o.limit ?? 1000, period: 60 } } },
        },
      ],
    }),
  );
  return { mf, url: (await mf.ready).origin, stop: () => mf.dispose() };
}
