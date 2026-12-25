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

const measure = async (url: string, port: number) => {
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
  try {
    const result = await lighthouse(url, {
      port,
      output: 'html',
      onlyCategories: Object.keys(minimum),
      logLevel: 'error',
    });
    if (!result) throw new Error('Lighthouse gave no result');
    const { audits, categories, runtimeError } = result.lhr;
    if (runtimeError) throw new Error(runtimeError.message);
    const scoreOf = (id: string) => Math.round((categories[id]?.score ?? 0) * 100);
    return {
      performance: scoreOf('performance'),
      scores: Object.fromEntries(Object.keys(minimum).map((id) => [id, scoreOf(id)])),
      failed: Object.values(audits)
        .filter(({ score }) => score !== null && score < 0.9)
        .map(({ displayValue = '', id }) => `${id} ${displayValue}`),
      report: String(result.report),
    };
  } finally {
    await browser.close();
  }
};

const measureFairly = async (url: string, port: number) => {
  const first = await measure(url, port);
  if (first.performance >= minimum.performance) return first;
  const runs = [first, await measure(url, port), await measure(url, port)];
  const [, median = first] = runs.sort((a, b) => a.performance - b.performance);
  console.log(`${url} performance: ${runs.map(({ performance }) => performance).join(', ')}`);
  return median;
};

for (const address of addresses) {
  test(`Lighthouse on ${address}`, async ({ baseURL }, { parallelIndex }) => {
    test.setTimeout(90_000);
    const port = firstDebuggingPort + parallelIndex;
    const { failed, report, scores } = await measureFairly(`${baseURL}${address}`, port);
    await mkdir(reports, { recursive: true });
    const name = address.replaceAll('/', ' ').trim().replaceAll(' ', '-') || 'home';
    await writeFile(join(reports, `${name}.html`), report);
    console.log(address, JSON.stringify(scores));
    for (const [id, score] of Object.entries(minimum)) {
      expect(scores[id], `${id}: ${failed.join(', ')}`).toBeGreaterThanOrEqual(score);
    }
  });
}
