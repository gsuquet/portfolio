import { defineConfig } from 'astro/config';
import { componentsRoute } from './src/dev/route.ts';
import { reloadOnContentChange } from './src/text/reload.ts';

export default defineConfig({
  site: 'https://gsuquet.com',
  trailingSlash: 'always',
  build: { format: 'preserve', inlineStylesheets: 'never' },
  integrations: [componentsRoute()],
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 0 }, plugins: [reloadOnContentChange()] },
});
