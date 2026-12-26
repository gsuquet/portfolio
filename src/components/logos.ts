import { logoName } from '../profile/index.ts';

const files = import.meta.glob<string>('/content/logos/**/*.svg', {
  eager: true,
  import: 'default',
  query: '?url',
});

export const toolLogo = (tool: string) =>
  files[`/content/logos/tools/${logoName(tool)}.svg`] ??
  files[`/content/logos/services/${logoName(tool)}.svg`];

export const employerLogo = (logo: string) => files[`/content/logos/employers/${logo}.svg`];
