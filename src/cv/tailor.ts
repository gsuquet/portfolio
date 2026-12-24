import { existsSync } from 'node:fs';
import { mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { printTailoredCv } from './index.ts';

const isInsideRepository = (folder: string): boolean =>
  existsSync(join(folder, '.git')) ||
  (dirname(folder) !== folder && isInsideRepository(dirname(folder)));

const replacePrivately = async (output: string, pdf: Uint8Array) => {
  const draft = await mkdtemp(join(dirname(output), '.cv-'));
  try {
    const file = join(draft, basename(output));
    await writeFile(file, pdf, { mode: 0o600 });
    await rename(file, output);
  } finally {
    await rm(draft, { recursive: true });
  }
};

export const tailorCv = async (file: string, { inCi }: { inCi: boolean }) => {
  if (inCi) throw new Error('A tailored CV is private: print it on your own computer, not in CI');
  const source = await realpath(file);
  const folder = dirname(source);
  if (isInsideRepository(folder)) {
    throw new Error('A tailored CV is private: move the tailoring outside any Git repository');
  }
  const output = join(folder, `${basename(source, extname(source))}.pdf`);
  await replacePrivately(output, await printTailoredCv(await readFile(source, 'utf8')));
  return output;
};
