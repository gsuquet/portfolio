import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { html } from '../document/html.ts';
import { logoName } from '../profile/index.ts';
import { contentFolder } from '../text/index.ts';

const embed = (file: string | URL, label: string, kind: string) => {
  const data = readFileSync(file).toString('base64');
  return html`<img class="${kind}" src="data:image/svg+xml;base64,${data}" alt="${label}">`;
};

export const contactIcon = (name: 'country' | 'email' | 'github' | 'linkedin' | 'phone') =>
  embed(new URL(`icons/${name}.svg`, import.meta.url), '', 'contact-icon');

export const employerLogo = (logo: string, company: string) =>
  embed(join(contentFolder, 'logos/employers', `${logo}.svg`), company, 'logo');

export const toolIcon = (tool: string, label = '') => {
  const file = join(contentFolder, 'logos/tools', `${logoName(tool)}.svg`);
  return existsSync(file) ? embed(file, label, 'tool-icon') : undefined;
};
