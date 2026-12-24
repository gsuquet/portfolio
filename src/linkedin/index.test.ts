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

test('refuses a text that LinkedIn would cut', () => {
  const profile = readProfile('en');
  const linkedin = { ...profile.linkedin, headline: 'a'.repeat(221) };
  expect(() => writeSections({ ...profile, linkedin }, 'en')).toThrow(/221 characters.*220/);
});
