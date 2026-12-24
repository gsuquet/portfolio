import { defineConfig } from '@playwright/test';

const port = 8788;
const servers = {
  cloudflare: `npx --prefix deploy wrangler dev --config deploy/wrangler.jsonc --port ${port}`,
  image: `mise run image:serve ${port}`,
};
const server = process.env.SITE_SERVER === 'image' ? servers.image : servers.cloudflare;
const site = 'site.spec.ts';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    {
      name: 'phone',
      testMatch: site,
      use: { viewport: { width: 360, height: 780 }, hasTouch: true },
    },
    { name: 'desktop', testMatch: site, use: { viewport: { width: 1280, height: 800 } } },
    { name: 'lighthouse', testMatch: 'lighthouse.spec.ts' },
  ],
  webServer: {
    command: server,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    env: { WRANGLER_SEND_METRICS: 'false' },
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
