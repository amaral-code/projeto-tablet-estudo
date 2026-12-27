import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** O jogo como vai para as pessoas, sem a porta de teste: abre, joga e não reclama de nada. */
export default defineConfig({
  ...base,
  testDir: 'tests/pronto',
  use: { ...base.use, baseURL: 'http://127.0.0.1:4174' },
  webServer: {
    command: 'npx vite build --outDir out/dist-pronto --emptyOutDir && npx vite preview --outDir out/dist-pronto --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
  },
});
