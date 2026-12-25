import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

export const languages = ['en', 'fr'] as const;
export type Language = (typeof languages)[number];

export interface Gap {
  gap: string;
}

export interface OpenItem {
  file: string;
  field: string;
  question: string;
}

export const contentFolder = resolve('content');

export const isGap = (value: unknown): value is Gap =>
  typeof value === 'object' && value !== null && Object.keys(value).join() === 'gap';

const nonBreakingSpace = '\u00a0';

export const typeset: Record<Language, (text: string) => string> = {
  en: (text) => text,
  fr: (text) =>
    text.replace(/ (?=[:;?!»])/g, nonBreakingSpace).replace(/(?<=«) /g, nonBreakingSpace),
};

const written = z.string().trim().min(1);

const icon = z
  .string()
  .refine((name) => existsSync(resolve('src/components/icons', `${name}.svg`)), {
    error: ({ input }) => `Expected the file src/components/icons/${input}.svg`,
  });

const createVocabulary = (language: Language) => {
  const text = z
    .strictObject({ en: written, fr: written })
    .transform((both) => typeset[language](both[language]));
  const gap = z.strictObject({ gap: written });
  const orGap = <Schema extends z.ZodType>(schema: Schema) =>
    z.unknown().transform((value, context): z.output<Schema> | Gap => {
      const result = (isGap(value) ? gap : schema).safeParse(value);
      if (result.success) return result.data as z.output<Schema> | Gap;
      for (const { message, path } of result.error.issues) {
        context.addIssue({ code: 'custom', message, path });
      }
      return z.NEVER;
    });
  return { text, orGap, icon };
};

export type Vocabulary = ReturnType<typeof createVocabulary>;

const describeIssues = (error: z.ZodError): string[] =>
  error.issues.map(({ message, path }) => `${path.join('.') || 'file'}: ${message}`);

const readYaml = (folder: string, file: string) => {
  try {
    return parse(readFileSync(join(folder, file), 'utf8'));
  } catch (error) {
    throw new Error(`${file}\n  ${error instanceof Error ? error.message : 'Not readable'}`);
  }
};

export const readText = <Schema extends z.ZodObject>(
  file: string,
  language: Language,
  describe: (vocabulary: Vocabulary) => Schema,
  folder: string = contentFolder,
): Omit<z.output<Schema>, 'frenchReviewed'> => {
  const schema = describe(createVocabulary(language)).extend({ frenchReviewed: z.boolean() });
  const result = schema.safeParse(readYaml(folder, file));
  if (!result.success) {
    throw new Error([file, ...describeIssues(result.error)].join('\n  '));
  }
  const { frenchReviewed, ...text } = result.data;
  return text as unknown as Omit<z.output<Schema>, 'frenchReviewed'>;
};

const findGaps = (value: unknown, path: string[] = []): { field: string; question: string }[] => {
  if (isGap(value)) return [{ field: path.join('.'), question: value.gap }];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => findGaps(child, [...path, key]));
};

export const listOpenItems = (folder: string = contentFolder): OpenItem[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .sort()
    .flatMap((file) => {
      const content = readYaml(folder, file);
      const review = content.frenchReviewed
        ? []
        : [{ field: 'frenchReviewed', question: 'Is the French text right?' }];
      return [...findGaps(content), ...review].map((item) => ({ file, ...item }));
    });
