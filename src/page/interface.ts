import { z } from 'zod';
import { type Language, readText } from '../text/index.ts';

export const readInterface = (language: Language) =>
  readText('pages/interface.yaml', language, ({ text }) =>
    z.strictObject({
      navigation: z.strictObject({
        label: text,
        home: text,
        work: text,
        projects: text,
        about: text,
        cv: text,
      }),
      skip: text,
      theme: z.strictObject({ light: text, dark: text }),
      footer: z.strictObject({ title: text, open: text, built: text }),
      downloadCv: text,
      draft: text,
      tools: text,
    }),
  );
