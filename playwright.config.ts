import { defineConfig } from '@playwright/test';

const port = 8788;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 780 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx --prefix deploy wrangler dev --config deploy/wrangler.jsonc --port ${port}`,
    env: { WRANGLER_SEND_METRICS: 'false' },
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
