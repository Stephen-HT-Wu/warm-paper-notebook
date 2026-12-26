import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'warm-paper-notebook',
    compatibilityDate: '2026-12-26',
    assets: {
      notFoundHandling: 'single-page-application',
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
