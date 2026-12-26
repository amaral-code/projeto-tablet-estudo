import { defineConfig } from 'vitest/config';

export default defineConfig({ define: { __APP_VERSION__: '"0.2.0"' }, test: { include: ['tests/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000 } });
