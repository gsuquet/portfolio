import { listOpenItems } from '../text/index.ts';

const items = listOpenItems();
for (const { field, file, question } of items) console.error(`${file}  ${field}\n  ${question}`);
if (items.length > 0) {
  console.error(`\n${items.length} open item(s): the site can't go live yet`);
  process.exit(1);
}
console.log('Nothing is left to write or review');
