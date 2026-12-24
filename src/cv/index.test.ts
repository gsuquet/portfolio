import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { readProfile } from '../profile/index.ts';
import { languages } from '../text/index.ts';
import { printStandardCv, printTailoredCv, readPdf } from './index.ts';
import { tailorCv } from './tailor.ts';

const phone = '+33 6 00 00 00 00';
const words = (text: string) => text.replace(/\s+/g, ' ');
const read = async (pdf: Uint8Array) => {
  const { pages, text } = await readPdf(pdf);
  return { pages, text: words(text) };
};

describe.each(languages)('the standard CV in %s', (language) => {
  test('names every job and leaves gaps out, on two pages', async () => {
    const { pages, text } = await read(await printStandardCv(language));
    const profile = readProfile(language);
    expect(pages).toBe(2);
    expect(text).toContain(profile.name);
    for (const { cv, period, place } of profile.jobs) {
      expect(text).toContain(words(place));
      expect(text).toContain(words(period.short));
      for (const highlight of cv) {
        if (typeof highlight.text === 'string') expect(text).toContain(words(highlight.text));
        else expect(text).not.toContain(highlight.text.gap);
      }
    }
  });
});

describe('a tailored CV', () => {
  test('adds private details, puts favoured highlights first and omits others', async () => {
    const { text } = await read(
      await printTailoredCv(
        `language: en\ntitle: Cloud Engineer\nphone: "${phone}"\nfavour: [security]\nomit: [ci-cd-scope]`,
      ),
    );
    expect(text).toContain(phone);
    expect(text).toContain('Gabriel Suquet Cloud Engineer');
    expect(text.indexOf('Applied security baselines')).toBeLessThan(
      text.indexOf('Designed and delivered a GCP landing zone'),
    );
    expect(text).not.toContain('Modernised the delivery platform');
  });

  test('stops when it takes more than two pages', async () => {
    const summary = 'I build platforms. '.repeat(600);
    await expect(printTailoredCv(`language: en\nsummary: ${summary}`)).rejects.toThrow(
      /limit is 2/,
    );
  });

  test.each([
    ['an unknown tag', `favour: ["${phone}"]`],
    ['an unknown highlight', `omit: ["${phone}"]`],
    ['an unknown field', `"${phone}": yes`],
    ['a wrong value', `phone: ["${phone}"]`],
    ['broken YAML', `phone: "${phone}`],
  ])('never repeats a private value when it refuses %s', async (_name, content) => {
    const print = async () => printTailoredCv(`language: en\n${content}`);
    const error = await print().catch((reason: Error) => reason);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain('00 00');
  });
});

describe('the tailoring file', () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'tailoring-'));
  });

  afterEach(() => rmSync(folder, { recursive: true }));

  const save = (content: string) => {
    const file = join(folder, 'acme.yaml');
    writeFileSync(file, content);
    return file;
  };

  test('produces a PDF beside it, and nothing else', async () => {
    const output = await tailorCv(save(`language: en\nphone: "${phone}"`), { inCi: false });
    expect(output).toBe(join(folder, 'acme.pdf'));
    expect((await read(readFileSync(output))).text).toContain(phone);
    expect(readdirSync(folder).sort()).toEqual(['acme.pdf', 'acme.yaml']);
  });

  test('leaves nothing behind when the CV is refused', async () => {
    const file = save(`language: en\nphone: "${phone}"\nsummary: ${'Too long. '.repeat(1200)}`);
    await expect(tailorCv(file, { inCi: false })).rejects.toThrow();
    expect(readdirSync(folder)).toEqual(['acme.yaml']);
  });

  test('is refused in CI and inside a Git repository', async () => {
    const file = save('language: en');
    await expect(tailorCv(file, { inCi: true })).rejects.toThrow(/not in CI/);
    await expect(tailorCv('content/pages/cv.yaml', { inCi: false })).rejects.toThrow(/outside/);
  });
});
