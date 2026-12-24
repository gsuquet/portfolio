import { listOpenItems } from '../text/index.ts';
import { run } from './run.ts';

await run(() => {
  const items = listOpenItems();
  for (const { field, file, question } of items) console.log(`${file}  ${field}\n  ${question}`);
  if (items.length > 0) {
    throw new Error(`\n${items.length} open item(s): the site can't go live yet`);
  }
  console.log('Nothing is left to write or review');
});
