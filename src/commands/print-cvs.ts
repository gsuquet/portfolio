import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { printStandardCv } from '../cv/index.ts';
import { cvAddress } from '../page/address.ts';
import { languages } from '../text/index.ts';

await Promise.all(
  languages.map(async (language) => {
    const file = join('dist', cvAddress(language));
    const pdf = await printStandardCv(language);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, pdf);
    console.log(file);
  }),
);
