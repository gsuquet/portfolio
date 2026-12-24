import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { z } from 'zod';
import { contentFolder, type Language, readText, type Vocabulary } from '../text/index.ts';
import { formatPeriod } from './period.ts';

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected a month such as 2024-01');
const identifier = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Expected a slug such as s3-access');
const names = z.array(z.string().min(1));

const describeJob = ({ text, orGap }: Vocabulary) =>
  z.strictObject({
    start: month,
    end: month.optional(),
    role: text,
    client: z.string().min(1).optional(),
    employer: text,
    title: text,
    summary: text,
    tools: names,
    layer: text.optional(),
    page: z
      .strictObject({
        heading: text,
        lead: text,
        context: text,
        built: orGap(z.array(text).min(1)),
        result: orGap(text),
        parts: z.strictObject({
          caption: text,
          items: z.array(z.strictObject({ name: text, detail: text })).min(1),
        }),
      })
      .optional(),
    cv: z
      .array(z.strictObject({ id: identifier, tags: z.array(identifier), text: orGap(text) }))
      .min(1),
    linkedin: orGap(text),
  });

const describeProjects = ({ text, orGap }: Vocabulary) =>
  z.strictObject({
    projects: z.array(
      z.strictObject({
        slug: identifier,
        title: text,
        description: text,
        status: orGap(text).optional(),
        planned: z.boolean(),
        parts: z.array(z.strictObject({ name: text, detail: text })).min(1),
        code: z.url().optional(),
        layer: text.optional(),
        cv: text.optional(),
      }),
    ),
  });

const describePerson = ({ text }: Vocabulary) =>
  z.strictObject({
    name: z.string().min(1),
    title: text,
    country: text,
    contact: z.strictObject({ email: z.email(), linkedin: z.url(), github: z.url() }),
    summary: text,
    skills: z.array(z.strictObject({ name: text, tools: names, cvOnlyTools: names.optional() })),
    education: z.array(z.strictObject({ title: text, school: text, years: text, cv: z.boolean() })),
    certifications: z.array(z.strictObject({ name: text, detail: text })),
    languages: z.array(z.strictObject({ name: text, level: text })),
    linkedin: z.strictObject({ headline: text, about: text }),
  });

const describePlace = ({ client, employer }: { client?: string | undefined; employer: string }) =>
  client ? `${client}, via ${employer}` : employer;

const at = { en: 'at', fr: 'chez' } as const;

const readJobs = (language: Language, folder: string) => {
  const jobs = readdirSync(join(folder, 'profile/jobs'))
    .filter((file) => file.endsWith('.yaml'))
    .map((file) => {
      const job = readText(`profile/jobs/${file}`, language, describeJob, folder);
      if (job.end && job.end < job.start) {
        throw new Error(`profile/jobs/${file}\n  end: Expected a month after ${job.start}`);
      }
      const place = describePlace(job);
      return {
        ...job,
        slug: basename(file, '.yaml'),
        place,
        position: `${job.role} ${at[language]} ${place}`,
        period: formatPeriod(job, language),
      };
    });
  const ids = jobs.flatMap(({ cv }) => cv.map(({ id }) => id));
  const repeated = ids.find((id, index) => ids.indexOf(id) !== index);
  if (repeated) throw new Error(`profile/jobs\n  cv: Two highlights are named ${repeated}`);
  return jobs.sort((a, b) => b.start.localeCompare(a.start));
};

export const readProfile = (language: Language, folder: string = contentFolder) => ({
  ...readText('profile/person.yaml', language, describePerson, folder),
  ...readText('profile/projects.yaml', language, describeProjects, folder),
  jobs: readJobs(language, folder),
});

export type Profile = ReturnType<typeof readProfile>;
export type Job = Profile['jobs'][number];
export type Project = Profile['projects'][number];
export type Highlight = Job['cv'][number];
