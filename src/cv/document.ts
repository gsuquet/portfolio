import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { z } from 'zod';
import type { Profile } from '../profile/index.ts';
import { type Language, readText } from '../text/index.ts';
import { html, trusted } from './html.ts';
import { selectHighlights, type Tailoring } from './tailoring.ts';

const { resolve } = createRequire(import.meta.url);

const fontFace = (weight: 400 | 600) => {
  const file = resolve(
    `@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-${weight}-normal.woff2`,
  );
  const data = readFileSync(file).toString('base64');
  return `@font-face{font-family:"IBM Plex Sans";font-weight:${weight};src:url(data:font/woff2;base64,${data})}`;
};

const readStyles = () =>
  [fontFace(400), fontFace(600), readFileSync(new URL('cv.css', import.meta.url), 'utf8')].join(
    '\n',
  );

const withoutProtocol = (address: string) => address.replace(/^https:\/\/(www\.)?/, '');

export const writeDocument = (
  profile: Profile,
  language: Language,
  tailoring: Omit<Tailoring, 'language'>,
) => {
  const headings = readText('pages/cv.yaml', language, ({ text }) =>
    z.strictObject({
      experience: text,
      projects: text,
      skills: text,
      education: text,
      certifications: text,
      languages: text,
    }),
  );
  const { contact } = profile;
  const title = tailoring.title ?? profile.title;
  const row = (name: string, detail: string) => html`<div><dt>${name}</dt><dd>${detail}</dd></div>`;

  return html`<!doctype html>
<html lang="${language}">
<head><meta charset="utf-8"><title>${profile.name}, ${title}</title><style>${trusted(readStyles())}</style></head>
<body>
<header>
<div><h1>${profile.name}</h1><p>${title}</p></div>
<address>
${tailoring.phone && html`<span>${tailoring.phone}</span>`}
<a href="mailto:${contact.email}">${contact.email}</a>
<a href="${contact.linkedin}">${withoutProtocol(contact.linkedin)}</a>
<a href="${contact.github}">${withoutProtocol(contact.github)}</a>
<span>${profile.country}</span>
</address>
</header>
<p class="summary">${tailoring.summary ?? profile.summary}</p>
<section><h2>${headings.experience}</h2>
${selectHighlights(profile, tailoring).map(
  ({ highlights, period, place, role }) => html`<article>
<div class="line"><h3>${role}</h3><span>${period.short}</span></div>
<p class="place">${place}</p>
<ul>${highlights.map((highlight) => html`<li>${highlight}</li>`)}</ul>
</article>`,
)}</section>
<section><h2>${headings.projects}</h2>
${profile.projects.map(({ cv, title }) => cv && html`<p><strong>${title}.</strong> ${cv}</p>`)}</section>
<section><h2>${headings.skills}</h2><dl>
${profile.skills.map(({ cvOnlyTools = [], name, tools }) => row(name, [...tools, ...cvOnlyTools].join(', ')))}</dl></section>
<section><h2>${headings.education}</h2><dl>
${profile.education.filter(({ cv }) => cv).map(({ school, title, years }) => row(years, `${title}, ${school}`))}</dl></section>
<section><h2>${headings.certifications}</h2>
<p>${profile.certifications.map(({ detail, name }) => `${name} (${detail})`).join(', ')}</p></section>
<section><h2>${headings.languages}</h2>
<p>${profile.languages.map(({ level, name }) => `${name} (${level})`).join(', ')}</p></section>
</body>
</html>`.source;
};
