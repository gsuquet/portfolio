import { spawnSync } from 'node:child_process';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { printTailoredCv } from './index.ts';

const isInsideWorktree = (folder: string) => {
  const { error, status } = spawnSync('git', ['-C', folder, 'rev-parse', '--git-dir'], {
    stdio: 'ignore',
  });
  if (error) throw new Error('Git is needed to check that the tailoring is outside a repository');
  return status === 0;
};

export const tailorCv = async (file: string, { inCi }: { inCi: boolean }) => {
  if (inCi) throw new Error('A tailored CV is private: print it on your own computer, not in CI');
  const source = await realpath(file);
  const folder = dirname(source);
  if (isInsideWorktree(folder)) {
    throw new Error('A tailored CV is private: move the tailoring outside any Git repository');
  }
  const output = join(folder, `${basename(source, extname(source))}.pdf`);
  await writeFile(output, await printTailoredCv(await readFile(source, 'utf8')), { mode: 0o600 });
  return output;
};
