import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'warm-paper-notebook',
    compatibilityDate: '2026-12-26',
    entrypoint: './worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      NOTION_TOKEN: bindings.secret(),
      NOTION_DATA_SOURCE_ID: bindings.text('442d9d56-a831-8065-95ea-000be9473fe8'),
      API_PASSCODE: bindings.secret(),
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
