import type { ViteDevServer } from 'vite';
import { contentFolder } from './index.ts';

export const reloadOnContentChange = () => ({
  name: 'reload-on-content-change',
  configureServer({ watcher, ws }: ViteDevServer) {
    watcher.add(contentFolder);
    watcher.on('all', (_event, file) => {
      if (file.startsWith(contentFolder)) ws.send({ type: 'full-reload' });
    });
  },
});
