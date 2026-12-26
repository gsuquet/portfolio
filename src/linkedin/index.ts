import { z } from 'zod';
import type { Profile } from '../profile/index.ts';
import { type Gap, isGap, type Language, readText } from '../text/index.ts';

export interface Section {
  name: string;
  text: string | Gap;
  limit: number;
}

const limits = { headline: 220, about: 2600, job: 2000 };

export const writeSections = (profile: Profile, language: Language): Section[] => {
  const names = readText('pages/linkedin.yaml', language, ({ text }) =>
    z.strictObject({ headline: text, about: text }),
  );
  const sections = [
    { name: names.headline, text: profile.linkedin.headline, limit: limits.headline },
    { name: names.about, text: profile.linkedin.about, limit: limits.about },
    ...profile.jobs.map(({ linkedin, period, position }) => ({
      name: `${position} (${period.short})`,
      text: linkedin,
      limit: limits.job,
    })),
  ];
  for (const { limit, name, text } of sections) {
    if (!isGap(text) && [...text].length > limit) {
      throw new Error(`${name}: ${[...text].length} characters, and LinkedIn accepts ${limit}`);
    }
  }
  return sections;
};
