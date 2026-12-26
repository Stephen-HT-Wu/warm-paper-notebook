import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig(({ mode }) => ({
  base: mode === 'gh-pages' ? '/warm-paper-notebook/' : '/',
  plugins: [
    react(),
    ...(mode !== 'test' && mode !== 'gh-pages' ? [cloudflare()] : []),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
}));
