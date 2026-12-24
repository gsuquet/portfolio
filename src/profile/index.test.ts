import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { contentFolder } from '../text/index.ts';
import { readProfile } from './index.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'profile-'));
  cpSync(contentFolder, folder, { recursive: true });
});

afterEach(() => rmSync(folder, { recursive: true }));

const edit = (file: string, from: string, to: string) => {
  const path = join(folder, file);
  const content = readFileSync(path, 'utf8');
  expect(content).toContain(from);
  writeFileSync(path, content.replace(from, to));
};

const s3 = (language: 'en' | 'fr') =>
  readProfile(language, folder).jobs.find(({ slug }) => slug === 's3-self-service');

test('sorts jobs from newest to oldest', () => {
  const starts = readProfile('en', folder).jobs.map(({ start }) => start);
  expect(starts).toEqual([...starts].sort().reverse());
});

test('writes the period and position of a job in each language', () => {
  expect(s3('en')).toMatchObject({
    period: { short: 'Jan to Jun 2024', long: 'January to June 2024' },
    position: 'Cloud & DevOps Engineer at Decathlon, via Ippon Technologies',
  });
  expect(s3('fr')).toMatchObject({
    period: { short: 'Janv. à juin 2024', long: 'Janvier à juin 2024' },
    position: 'Cloud & DevOps Engineer chez Decathlon, via Ippon Technologies',
  });
});

test('writes the period of a job that spans years, or goes on', () => {
  edit('profile/jobs/s3-self-service.yaml', 'end: 2024-06', 'end: 2025-02');
  expect(s3('en')?.period.short).toBe('Jan 2024 to Feb 2025');
  edit('profile/jobs/s3-self-service.yaml', 'end: 2025-02\n', '');
  expect(s3('en')?.period.short).toBe('Jan 2024 to now');
  expect(s3('fr')?.period.short).toBe('Janv. 2024 à aujourd’hui');
});

test('refuses a job that ends before it starts', () => {
  edit('profile/jobs/s3-self-service.yaml', 'end: 2024-06', 'end: 2023-06');
  expect(() => s3('en')).toThrow(/s3-self-service\.yaml\n {2}end/);
});

test('refuses a phone number in the public profile', () => {
  edit('profile/person.yaml', 'contact:\n', 'contact:\n  phone: "+33 6 00 00 00 00"\n');
  expect(() => readProfile('en', folder)).toThrow(/person\.yaml\n {2}contact: .*phone/);
});

test('refuses two highlights with the same id', () => {
  edit('profile/jobs/s3-self-service.yaml', 'id: s3-access-workflow', 'id: s3-access-platform');
  expect(() => readProfile('en', folder)).toThrow(/s3-access-platform/);
});
