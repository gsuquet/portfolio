import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const examples = readFileSync(new URL('Components.astro', import.meta.url), 'utf8');

test.each(readdirSync('src/components').filter((file) => file.endsWith('.astro')))(
  'the development page shows %s',
  (file) => {
    expect(examples).toContain(`file="src/components/${file}"`);
  },
);
