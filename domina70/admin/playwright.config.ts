import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  workers: 2,
  fullyParallel: true,
  reporter: 'list',
  // A versão reduzida do navegador nega toda notificação; a completa funciona sem tela também.
  use: { channel: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.FOTOS ? 2 : 1, hasTouch: true, isMobile: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
});
