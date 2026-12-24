import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import lighthouse from 'lighthouse';
import { addressOf, listDestinations } from '../src/page/address.ts';
import { readProfile } from '../src/profile/index.ts';
import { languages } from '../src/text/index.ts';

const minimum = { performance: 95, accessibility: 100, 'best-practices': 100, seo: 100 };
const reports = 'lighthouse-report';
const firstDebuggingPort = 9333;

const destinations = listDestinations(readProfile('en').jobs);
const addresses = languages.flatMap((language) =>
  destinations.map((destination) => addressOf(destination, language)),
);

for (const address of addresses) {
  test(`Lighthouse on ${address}`, async ({ baseURL }, { parallelIndex }) => {
    const port = firstDebuggingPort + parallelIndex;
    const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
    try {
      const result = await lighthouse(`${baseURL}${address}`, {
        port,
        output: 'html',
        onlyCategories: Object.keys(minimum),
        logLevel: 'error',
      });
      if (!result) throw new Error('Lighthouse gave no result');
      const { audits, categories, runtimeError } = result.lhr;
      expect(runtimeError).toBeUndefined();
      await mkdir(reports, { recursive: true });
      const name = address.replaceAll('/', ' ').trim().replaceAll(' ', '-') || 'home';
      await writeFile(join(reports, `${name}.html`), String(result.report));
      const scores = Object.fromEntries(
        Object.entries(categories).map(([id, { score }]) => [id, Math.round((score ?? 0) * 100)]),
      );
      console.log(address, JSON.stringify(scores));
      const failed = Object.values(audits)
        .filter(({ score }) => score !== null && score < 0.9)
        .map(({ id, displayValue = '' }) => `${id} ${displayValue}`);
      for (const [id, score] of Object.entries(minimum)) {
        expect(scores[id], `${id}: ${failed.join(', ')}`).toBeGreaterThanOrEqual(score);
      }
    } finally {
      await browser.close();
    }
  });
}
