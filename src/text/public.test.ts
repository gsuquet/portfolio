import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { contentFolder } from './index.ts';

const phoneNumber =
  /(?:\+|\b00)\d{1,3}[\s.-]?\(?\d(?:[\s.()-]*\d){7,}|\b0[1-9](?:[\s.-]?\d{2}){4}\b/;

test.each(['+33 6 00 00 00 00', '0033600000000', '06 00 00 00 00', '06.00.00.00.00'])(
  'recognises %s as a phone number',
  (text) => expect(text).toMatch(phoneNumber),
);

const files = readdirSync(contentFolder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));

test.each(files)('%s holds no phone number', (file) => {
  expect(readFileSync(file, 'utf8')).not.toMatch(phoneNumber);
});
