import { type Language, languages } from '../text/index.ts';

const folders = {
  home: '',
  work: 'work/',
  projects: 'projects/',
  platform: 'projects/platform/',
  about: 'about/',
  site: 'how-this-site-is-built/',
};

export type Destination = keyof typeof folders | { job: string };

export type Section = 'home' | 'work' | 'projects' | 'about';

const sectionOf = (destination: Destination | undefined) => {
  if (typeof destination === 'object') return 'work';
  return destination === 'platform' ? 'projects' : destination;
};

export const currentIn = (section: Section, destination: Destination | undefined) => {
  if (destination === section) return 'page';
  return sectionOf(destination) === section ? 'true' : undefined;
};

const prefixOf = (language: Language) => (language === 'en' ? undefined : language);

export const everyLanguage = () =>
  languages.map((language) => ({ params: { lang: prefixOf(language) }, props: { language } }));

export const addressOf = (destination: Destination, language: Language) => {
  const folder =
    typeof destination === 'string' ? folders[destination] : `${folders.work}${destination.job}/`;
  const prefix = prefixOf(language);
  return `/${prefix ? `${prefix}/` : ''}${folder}`;
};

export const cvAddress = (language: Language) => `/cv/gabriel-suquet-cv-${language}.pdf`;

export const socialAddress = (destination: Destination, language: Language) => {
  const name = typeof destination === 'string' ? destination : `${folders.work}${destination.job}`;
  return `/social/${language}/${name}.png`;
};

export const listDestinations = (jobs: { slug: string; page?: unknown }[]): Destination[] => [
  ...(Object.keys(folders) as (keyof typeof folders)[]),
  ...jobs.filter(({ page }) => page).map(({ slug }) => ({ job: slug })),
];
