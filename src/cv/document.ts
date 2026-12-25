import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { z } from 'zod';
import type { Profile } from '../profile/index.ts';
import { type Language, readText, typeset } from '../text/index.ts';
import { html, trusted } from './html.ts';
import { contactIcon, employerLogo, toolIcon } from './images.ts';
import { createMarker } from './marks.ts';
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
  const words = readText('pages/cv.yaml', language, ({ text }) =>
    z.strictObject({
      experience: text,
      results: text,
      tools: text,
      projects: text,
      skills: text,
      education: text,
      certifications: text,
      languages: text,
    }),
  );
  const { certifications, contact, education, jobs, languages, name, projects, skills } = profile;
  const title = tailoring.title ?? profile.title;
  const skillTools = skills.flatMap(({ cvOnlyTools = [], tools }) => [...tools, ...cvOnlyTools]);
  const mark = createMarker([...skillTools, ...jobs.flatMap(({ tools }) => tools)]);
  const introduce = (label: string) =>
    typeset[language](language === 'fr' ? `${label} :` : `${label}:`);

  return html`<!doctype html>
<html lang="${language}">
<head><meta charset="utf-8"><title>${name}, ${title}</title><style>${trusted(readStyles())}</style></head>
<body>
<header>
<div class="identity">
<div><h1>${name}</h1><p class="title">${title}</p></div>
<address>
${tailoring.phone && html`<span>${contactIcon('phone')}${tailoring.phone}</span>`}
<span>${contactIcon('email')}<a href="mailto:${contact.email}">${contact.email}</a></span>
<span>${contactIcon('linkedin')}<a href="${contact.linkedin}">${withoutProtocol(contact.linkedin)}</a></span>
<span>${contactIcon('github')}<a href="${contact.github}">${withoutProtocol(contact.github)}</a></span>
<span>${contactIcon('country')}${profile.country}</span>
</address>
</div>
<p class="summary">${tailoring.summary ?? profile.summary}</p>
</header>
<main>
<section class="experience">
<div class="heading"><h2>${words.experience}</h2><p class="key"><mark>${words.results}</mark> <strong class="tool">${words.tools}</strong></p></div>
${selectHighlights(profile, tailoring).map(
  ({
    company,
    end,
    highlights,
    logo,
    period,
    role,
    tools,
    via,
  }) => html`<article class="${end ? 'past' : 'current'}">
<div class="company">${logo ? employerLogo(logo, '') : company.split(',')[0]}</div>
<div class="job">
<div class="line"><h3>${role}, <span class="employer">${company}</span>${via && html`<span class="via">, ${via}</span>`}</h3><span class="tools">${tools.map((tool) => toolIcon(tool, tool))}</span><span class="period">${period.short}</span></div>
${highlights.length > 0 ? html`<ul>${highlights.map((highlight) => html`<li>${mark(highlight)}</li>`)}</ul>` : undefined}
</div>
</article>`,
)}</section>
<section class="skills">
<div class="heading"><h2>${words.skills}</h2></div>
<div class="cards">${skills.map(
    ({ cvOnlyTools = [], name, tools }) => html`<div><h3>${name}</h3>
<ul>${[...tools, ...cvOnlyTools].map((tool) => html`<li>${toolIcon(tool)}${tool}</li>`)}</ul></div>`,
  )}</div>
</section>
${projects.map(
  ({ cv, title }) =>
    cv &&
    html`<section class="project"><h2>${introduce(words.projects)} ${title}</h2>
<p>${mark(cv)}</p></section>`,
)}
<div class="background">
<section><h2>${words.education}</h2>
${education.filter(({ cv }) => cv).map(({ school, title, years }) => html`<p><strong>${title}</strong><br>${school}, ${years}</p>`)}</section>
<section><h2>${words.certifications}</h2>
${certifications.map(({ detail, name }) => html`<div class="certification">${toolIcon(skillTools.find((tool) => name.includes(tool)) ?? '')}<p><strong>${name}</strong><br>${detail}</p></div>`)}</section>
<section><h2>${words.languages}</h2>
${languages.map(({ level, name }) => html`<p><strong>${introduce(name)}</strong> ${level}</p>`)}</section>
</div>
</main>
</body>
</html>`.source;
};
