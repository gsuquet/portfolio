import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Browser, chromium } from '@playwright/test';
import { fontFace } from '../document/font.ts';
import { html, trusted } from '../document/html.ts';
import { addressOf, type Destination, listDestinations, socialAddress } from '../page/address.ts';
import { type Job, readProfile } from '../profile/index.ts';
import { contentFolder, type Language, languages } from '../text/index.ts';

const employerLogo = ({ company, logo, logoFilled }: Job) => {
  if (!logo) return;
  const data = readFileSync(join(contentFolder, 'logos/employers', `${logo}.svg`), 'base64');
  return html`<img class="logo ${logoFilled ? 'filled' : ''}" src="data:image/svg+xml;base64,${data}" alt="${company}">`;
};

const styles = () =>
  [fontFace(400), fontFace(500), readFileSync(new URL('card.css', import.meta.url), 'utf8')].join(
    '\n',
  );

const writeCard = (destination: Destination, title: string, language: Language) => {
  const { jobs, name, title: profession } = readProfile(language);
  const job =
    typeof destination === 'object' ? jobs.find(({ slug }) => slug === destination.job) : undefined;
  const heading = destination === 'home' ? name : title;
  const caption = destination === 'home' ? profession : `${name}, ${profession}`;
  return html`<!doctype html>
<html lang="${language}">
<head><meta charset="utf-8"><style>${trusted(styles())}</style></head>
<body>
<div class="text">${job && employerLogo(job)}<h1>${heading}</h1><p>${caption}</p></div>
<div class="stack"><div></div><div></div><div></div><div></div><div></div></div>
</body>
</html>`.source;
};

const readTitle = async (browser: Browser, builtPage: string) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.setContent(builtPage, { waitUntil: 'commit' });
  const title = await page.locator('meta[property="og:title"]').getAttribute('content');
  await page.close();
  if (!title) throw new Error('The built page has no title for its link preview');
  return title;
};

export const drawLinkPreviews = async (site: string) => {
  const browser = await chromium.launch({ args: ['--font-render-hinting=none'] });
  try {
    const files: string[] = [];
    for (const destination of listDestinations(readProfile('en').jobs)) {
      for (const language of languages) {
        const builtPage = join(site, addressOf(destination, language), 'index.html');
        const title = await readTitle(browser, readFileSync(builtPage, 'utf8'));
        const page = await browser.newPage({
          javaScriptEnabled: false,
          viewport: { width: 1200, height: 630 },
        });
        await page.setContent(writeCard(destination, title, language));
        const file = join(site, socialAddress(destination, language));
        await page.screenshot({ path: file });
        await page.close();
        files.push(file);
      }
    }
    return files;
  } finally {
    await browser.close();
  }
};
