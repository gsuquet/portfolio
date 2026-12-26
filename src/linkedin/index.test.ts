import { expect, test } from 'vitest';
import { readProfile } from '../profile/index.ts';
import { isGap, languages } from '../text/index.ts';
import { writeSections } from './index.ts';

test.each(languages)('writes the headline, the summary and every job in %s', (language) => {
  const profile = readProfile(language);
  const sections = writeSections(profile, language);
  expect(sections).toHaveLength(2 + profile.jobs.length);
  expect(sections[0]?.text).toContain('Platform Engineer');
  expect(sections.filter(({ text }) => isGap(text)).map(({ name }) => name)).toEqual(
    profile.jobs
      .filter(({ linkedin }) => isGap(linkedin))
      .map(({ position, period }) => `${position} (${period.short})`),
  );
});

test.each([
  ['headline', 220],
  ['about', 2600],
] as const)('refuses a %s of more than %i characters', (field, limit) => {
  const profile = readProfile('en');
  const write = (length: number) =>
    writeSections(
      { ...profile, linkedin: { ...profile.linkedin, [field]: 'a'.repeat(length) } },
      'en',
    );
  expect(() => write(limit)).not.toThrow();
  expect(() => write(limit + 1)).toThrow(`${limit + 1} characters, and LinkedIn accepts ${limit}`);
});

test('refuses a job of more than 2000 characters', () => {
  const profile = readProfile('en');
  const jobs = profile.jobs.map((job) => ({ ...job, linkedin: 'a'.repeat(2001) }));
  expect(() => writeSections({ ...profile, jobs }, 'en')).toThrow(/LinkedIn accepts 2000/);
});
