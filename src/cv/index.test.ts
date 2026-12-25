import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { readProfile } from '../profile/index.ts';
import { languages } from '../text/index.ts';
import { printStandardCv, printTailoredCv, readPdf } from './index.ts';
import { tailorCv } from './tailor.ts';
import { parseTailoring } from './tailoring.ts';

const phone = '+33 6 00 00 00 00';
const words = (text: string) => text.replace(/\s+/g, '');
const plain = (text: string) => words(text.replaceAll('*', ''));
const read = async (pdf: Uint8Array) => {
  const { pages, text } = await readPdf(pdf);
  return { pages, text: words(text) };
};

describe.each(languages)('the standard CV in %s', (language) => {
  test('shows every job and its first lines, on one page', async () => {
    const { pages, text } = await read(await printStandardCv(language));
    const profile = readProfile(language);
    expect(pages).toBe(1);
    expect(text).toContain(words(profile.name));
    for (const { cv, cvLines, period, place } of profile.jobs) {
      expect(text).toContain(words(place));
      expect(text).toContain(words(period.short));
      for (const [index, highlight] of cv.entries()) {
        if (typeof highlight.text !== 'string')
          expect(text).not.toContain(words(highlight.text.gap));
        else expect(text.includes(plain(highlight.text))).toBe(index < cvLines);
      }
    }
  });
});

describe('a tailored CV', () => {
  test.each(languages)(
    'has room in %s for a phone, a long title and a longer summary',
    async (language) => {
      const { summary } = readProfile(language);
      const { pages, text } = await read(
        await printTailoredCv(
          JSON.stringify({
            language,
            title: 'Senior Platform Engineer and Developer Experience Lead',
            phone,
            summary: `${summary} ${summary.slice(0, 90)}`,
          }),
        ),
      );
      expect(pages).toBe(1);
      expect(text).toContain(words(phone));
    },
  );

  test('adds private details, puts favoured highlights first and omits others', async () => {
    const written = (id: string) => {
      const highlight = readProfile('en')
        .jobs.flatMap(({ cv }) => cv)
        .find((one) => one.id === id);
      if (typeof highlight?.text !== 'string') throw new Error(`${id} is not written`);
      return plain(highlight.text);
    };
    const { text } = await read(
      await printTailoredCv(
        `language: en\ntitle: Cloud Engineer\nphone: "${phone}"\nfavour: [security]\nomit: [ci-cd-scope]`,
      ),
    );
    expect(text).toContain(words(phone));
    expect(text).toContain(words('Gabriel Suquet Cloud Engineer'));
    expect(text).toContain(written('landing-zone-security'));
    expect(text.indexOf(written('landing-zone-security'))).toBeLessThan(
      text.indexOf(written('landing-zone-delivery')),
    );
    expect(text).not.toContain(written('ci-cd-scope'));
  });

  test('prints markup as text', async () => {
    const summary = 'I build <b>platforms</b> & "tools"';
    const { text } = await read(await printTailoredCv(`language: en\nsummary: '${summary}'`));
    expect(text).toContain(words(summary));
  });

  test('keeps French punctuation on the line of its word', () => {
    expect(parseTailoring('language: fr\nsummary: Pourquoi ?').summary).toBe('Pourquoi\u00a0?');
  });

  test('stops when it takes more than one page', async () => {
    const summary = 'I build platforms. '.repeat(600);
    await expect(printTailoredCv(`language: en\nsummary: ${summary}`)).rejects.toThrow(
      /limit is 1/,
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
    expect((await read(readFileSync(output))).text).toContain(words(phone));
    expect(readdirSync(folder).sort()).toEqual(['acme.pdf', 'acme.yaml']);
  });

  test('leaves nothing behind when the CV is refused', async () => {
    const file = save(`language: en\nphone: "${phone}"\nsummary: ${'Too long. '.repeat(1200)}`);
    await expect(tailorCv(file, { inCi: false })).rejects.toThrow();
    expect(readdirSync(folder)).toEqual(['acme.yaml']);
  });

  test('replaces an older PDF, even a shared or linked one, with a private one', async () => {
    const elsewhere = join(folder, 'elsewhere.pdf');
    writeFileSync(elsewhere, 'older', { mode: 0o644 });
    symlinkSync(elsewhere, join(folder, 'acme.pdf'));
    const output = await tailorCv(save('language: en'), { inCi: false });
    expect(lstatSync(output).mode & 0o777).toBe(0o600);
    expect(readFileSync(elsewhere, 'utf8')).toBe('older');
  });

  test('is refused when it is linked from a Git repository', async () => {
    const repository = join(folder, 'repository');
    mkdirSync(join(repository, '.git'), { recursive: true });
    mkdirSync(join(repository, 'applications'));
    writeFileSync(join(repository, 'applications/acme.yaml'), 'language: en');
    symlinkSync(join(repository, 'applications'), join(folder, 'link'));
    const linked = join(folder, 'link/acme.yaml');
    await expect(tailorCv(linked, { inCi: false })).rejects.toThrow(/outside any Git/);
  });

  test('is refused in CI', async () => {
    await expect(tailorCv(save('language: en'), { inCi: true })).rejects.toThrow(/not in CI/);
  });

  test.each(['folder', 'file'])('is refused below a .git %s', async (kind) => {
    const file = save('language: en');
    if (kind === 'folder') mkdirSync(join(folder, '.git'));
    else writeFileSync(join(folder, '.git'), 'gitdir: elsewhere');
    await expect(tailorCv(file, { inCi: false })).rejects.toThrow(/outside any Git/);
  });
});
