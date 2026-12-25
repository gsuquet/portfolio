import { parseDocument } from 'yaml';
import { z } from 'zod';
import type { Highlight, Profile } from '../profile/index.ts';
import { isGap, languages, typeset } from '../text/index.ts';

const tailoringSchema = z.strictObject({
  language: z.enum(languages),
  title: z.string().min(1).optional(),
  summary: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  favour: z.array(z.string()).default([]),
  omit: z.array(z.string()).default([]),
});

export type Tailoring = z.infer<typeof tailoringSchema>;

export const parseTailoring = (source: string): Tailoring => {
  const document = parseDocument(source, { prettyErrors: false });
  if (document.errors.length > 0) {
    const codes = document.errors.map(({ code }) => code).join(', ');
    throw new Error(`The tailoring is not valid YAML: ${codes}`);
  }
  const result = tailoringSchema.safeParse(document.toJS());
  if (!result.success) {
    const fields = result.error.issues.map(
      ({ code, path }) => `${path.join('.') || 'file'}: ${code}`,
    );
    throw new Error(['The tailoring is not valid', ...fields].join('\n  '));
  }
  const { summary, title, ...rest } = result.data;
  const write = typeset[rest.language];
  return { ...rest, title: title && write(title), summary: summary && write(summary) };
};

const rejectUnknown = (field: string, values: string[], known: Set<string>) => {
  const unknown = values.filter((value) => !known.has(value));
  if (unknown.length > 0) {
    throw new Error(`The tailoring names ${unknown.length} unknown value(s) in ${field}`);
  }
};

const isWritten = (highlight: Highlight): highlight is Highlight & { text: string } =>
  !isGap(highlight.text);

export const selectHighlights = (
  { jobs }: Profile,
  { favour, omit }: Pick<Tailoring, 'favour' | 'omit'>,
) => {
  const highlights = jobs.flatMap(({ cv }) => cv);
  rejectUnknown('favour', favour, new Set(highlights.flatMap(({ tags }) => tags)));
  rejectUnknown('omit', omit, new Set(highlights.map(({ id }) => id)));
  const score = ({ tags }: Highlight) => tags.filter((tag) => favour.includes(tag)).length;
  return jobs.map((job) => ({
    ...job,
    highlights: job.cv
      .filter(isWritten)
      .filter(({ id }) => !omit.includes(id))
      .sort((a, b) => score(b) - score(a))
      .slice(0, job.cvLines)
      .map(({ text }) => text),
  }));
};
