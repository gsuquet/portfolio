import { drawLinkPreviews } from '../social/index.ts';
import { run } from './run.ts';

await run(async () => {
  for (const file of await drawLinkPreviews('dist')) console.log(file);
});
