import type { Language } from '../text/index.ts';

const folders = {
  home: '',
  work: 'work/',
  projects: 'projects/',
  platform: 'projects/platform/',
  about: 'about/',
  site: 'how-this-site-is-built/',
};

export type Destination = keyof typeof folders | { job: string };

export const addressOf = (destination: Destination, language: Language) => {
  const folder =
    typeof destination === 'string' ? folders[destination] : `${folders.work}${destination.job}/`;
  return `/${language === 'en' ? '' : `${language}/`}${folder}`;
};

export const cvAddress = (language: Language) => `/cv/gabriel-suquet-cv-${language}.pdf`;

export const listDestinations = (jobs: { slug: string; page?: unknown }[]): Destination[] => [
  ...(Object.keys(folders) as (keyof typeof folders)[]),
  ...jobs.filter(({ page }) => page).map(({ slug }) => ({ job: slug })),
];
