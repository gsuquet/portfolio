import { listMissingTexts } from '../text/index.ts';
import { run } from './run.ts';

await run(() => {
  const texts = listMissingTexts();
  for (const { field, file, question } of texts) console.log(`${file}  ${field}\n  ${question}`);
  if (texts.length > 0) {
    throw new Error(`\n${texts.length} missing text(s): the site can't go live yet`);
  }
  console.log('Nothing is left to write');
});
