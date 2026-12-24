import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { z } from 'zod';
import { type Language, listOpenItems, readText } from './index.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'text-'));
});

afterEach(() => rmSync(folder, { recursive: true }));

const read = (content: string, language: Language = 'en') => {
  writeFileSync(join(folder, 'page.yaml'), `frenchReviewed: true\n${content}`);
  return readText(
    'page.yaml',
    language,
    ({ orGap, text }) => z.strictObject({ title: text, story: orGap(z.array(text)).optional() }),
    folder,
  );
};

test('gives the text in the language asked for', () => {
  const content = 'title: { en: Work, fr: Parcours }';
  expect(read(content, 'en')).toEqual({ title: 'Work' });
  expect(read(content, 'fr')).toEqual({ title: 'Parcours' });
});

test('puts non-breaking spaces in French punctuation only', () => {
  const content = 'title: { en: "Why ?", fr: "Pourquoi ? « Oui »" }';
  expect(read(content, 'fr').title).toBe('Pourquoi\u00a0? «\u00a0Oui\u00a0»');
  expect(read(content, 'en').title).toBe('Why ?');
});

test('names the file and field of a missing translation, whatever the language', () => {
  for (const language of ['en', 'fr'] as const) {
    expect(() => read('title: { en: Work }', language)).toThrow(/page\.yaml\n {2}title\.fr: /);
    expect(() => read('title: { en: Work, fr: " " }', language)).toThrow(/title\.fr: /);
  }
});

test('refuses an unknown field', () => {
  expect(() => read('title: { en: Work, fr: Parcours }\nphone: "1"')).toThrow(/phone/);
});

test('returns a gap where one is allowed, and refuses it elsewhere', () => {
  const title = 'title: { en: Work, fr: Parcours }';
  expect(read(`${title}\nstory: { gap: What happened? }`).story).toEqual({ gap: 'What happened?' });
  expect(() => read('title: { gap: What happened? }')).toThrow(/title/);
  expect(() => read(`${title}\nstory: [{ en: One }]`)).toThrow(/story\.0\.fr: /);
});

test('lists every gap and every French text to review', () => {
  writeFileSync(join(folder, 'a.yaml'), 'frenchReviewed: true\nstory: [{ gap: What happened? }]');
  writeFileSync(join(folder, 'b.yaml'), 'frenchReviewed: false\ntitle: { en: Work, fr: Parcours }');
  expect(listOpenItems(folder)).toEqual([
    { file: 'a.yaml', field: 'story.0', question: 'What happened?' },
    { file: 'b.yaml', field: 'frenchReviewed', question: 'Is the French text right?' },
  ]);
});
