import type { Language } from '../text/index.ts';

const words = {
  en: { locale: 'en-US', to: 'to', now: 'now' },
  fr: { locale: 'fr-FR', to: 'à', now: 'aujourd’hui' },
} as const;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const formatPeriod = (
  { start, end }: { start: string; end?: string | undefined },
  language: Language,
) => {
  const { locale, now, to } = words[language];
  const write = (width: 'short' | 'long') => {
    const format = (month: string, options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(
        new Date(`${month}-01T00:00:00Z`),
      );
    const withYear = (month: string) => format(month, { month: width, year: 'numeric' });
    if (start === end) return capitalize(withYear(start));
    const sameYear = end?.slice(0, 4) === start.slice(0, 4);
    const from = sameYear ? format(start, { month: width }) : withYear(start);
    return capitalize(`${from} ${to} ${end ? withYear(end) : now}`);
  };
  return { short: write('short'), long: write('long') };
};
