import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: o mesmo build serve para link, pasta e aplicativo (Capacitor).
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] },
      },
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
