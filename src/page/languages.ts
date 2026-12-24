import { languages } from '../text/index.ts';

export const everyLanguage = () =>
  languages.map((language) => ({
    params: { lang: language === 'en' ? undefined : language },
    props: { language },
  }));
