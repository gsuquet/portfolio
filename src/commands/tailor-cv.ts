import { resolve } from 'node:path';
import { tailorCv } from '../cv/tailor.ts';
import { run } from './run.ts';

const [file] = process.argv.slice(2);

await run(async () => {
  if (!file) throw new Error('Usage: mise run cv:tailor <tailoring.yaml>');
  const typedFrom = process.env.MISE_ORIGINAL_CWD ?? process.cwd();
  console.log(await tailorCv(resolve(typedFrom, file), { inCi: Boolean(process.env.CI) }));
});
