import { writeSections } from '../linkedin/index.ts';
import { readProfile } from '../profile/index.ts';
import { isGap, languages } from '../text/index.ts';
import { run } from './run.ts';

await run(() => {
  const language = languages.find((candidate) => candidate === process.argv[2]);
  if (!language) throw new Error(`Usage: mise run linkedin <${languages.join('|')}>`);
  for (const { limit, name, text } of writeSections(readProfile(language), language)) {
    const length = isGap(text) ? 'to write' : `${[...text].length} of ${limit} characters`;
    console.log(`== ${name} [${length}]\n\n${isGap(text) ? text.gap : text}\n`);
  }
});
