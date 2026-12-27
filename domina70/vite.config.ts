import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { motor } from './tools/motor.ts';

const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string };

/** Impressão das regras: entre pessoas, só senta junto quem tem as mesmas. Muda sozinha quando qualquer regra ou número muda. */
const rules = (() => {
  const h = createHash('sha256');
  for (const dir of ['src/sim', 'src/ai', 'src/config', 'src/net', 'src/game']) for (const f of readdirSync(dir).sort()) h.update(f).update(readFileSync(`${dir}/${f}`));
  return h.digest('hex').slice(0, 10);
})();

/**
 * Lista do que a página pode carregar e com quem pode falar. Código de fora injetado na página não roda, e nada sai
 * para endereço que não esteja aqui. Só entra no jogo pronto: o servidor de desenvolvimento precisa de mais liberdade.
 */
function guard(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const origins = [env.VITE_CONTA_URL, env.VITE_COLETOR_URL, env.VITE_ONLINE_URL].filter(Boolean).map((u) => new URL(u).origin);
  if (env.VITE_ONLINE_URL) origins.push(new URL(env.VITE_ONLINE_URL).origin.replace(/^http/, 'ws'));
  const google = env.VITE_CONTA_URL && env.VITE_GOOGLE_CLIENT_ID ? 'https://accounts.google.com/gsi/' : '';
  const rules: Record<string, string[]> = {
    'default-src': ["'none'"],
    'script-src': ["'self'", google && `${google}client`],
    'style-src': ["'self'", "'unsafe-inline'", google && `${google}style`],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", 'data:', 'blob:', ...origins, google],
    'frame-src': [google || "'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
  };
  const content = Object.entries(rules).map(([k, v]) => `${k} ${v.filter(Boolean).join(' ')}`).join('; ');
  return {
    name: 'guarda',
    apply: 'build',
    // Quem hospeda o link de teste já tem a própria lista e põe código dele na página: lá a nossa atrapalha.
    transformIndexHtml: () => (env.VITE_SEM_GUARDA ? [] : [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content }, injectTo: 'head-prepend' }]),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [motor(), guard(mode)],
  // Caminhos relativos: o mesmo build serve para link, pasta e aplicativo (Capacitor).
  base: './',
  cacheDir: process.env.MOTOR ? 'node_modules/.vite-inteiro' : 'node_modules/.vite',
  define: { __RULES__: JSON.stringify(rules), __APP_VERSION__: JSON.stringify(version) },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'motor', test: /node_modules[\\/]\.motor/ }] },
      },
    },
  },
  // Partida inteira simulada: em máquina ocupada, cinco segundos acusavam erro onde só faltava tempo.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 120000 },
}));
