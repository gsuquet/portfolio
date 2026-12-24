import type { ViteDevServer } from 'vite';
import { contentFolder } from './index.ts';

export const reloadOnContentChange = () => ({
  name: 'reload-on-content-change',
  configureServer(server: ViteDevServer) {
    server.watcher.add(contentFolder);
    server.watcher.on('all', (_event, file) => {
      if (file.startsWith(contentFolder)) void server.restart();
    });
  },
});
