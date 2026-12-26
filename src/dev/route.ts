import type { AstroIntegration } from 'astro';

export const componentsRoute = (): AstroIntegration => ({
  name: 'components-route',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command !== 'dev') return;
      injectRoute({
        pattern: '/[...lang]/dev',
        entrypoint: new URL('Components.astro', import.meta.url),
      });
    },
  },
});
