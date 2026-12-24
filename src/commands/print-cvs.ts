import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { printStandardCv } from '../cv/index.ts';
import { cvAddress } from '../page/address.ts';
import { languages } from '../text/index.ts';
import { run } from './run.ts';

const printInto = async (folder: string) => {
  for (const language of languages) {
    const file = join(folder, cvAddress(language));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, await printStandardCv(language));
    console.log(file);
  }
};

await run(() => printInto('dist'));
