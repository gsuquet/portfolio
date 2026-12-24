import { tailorCv } from '../cv/tailor.ts';

const [file] = process.argv.slice(2);
if (!file) {
  console.error('Usage: mise run cv:tailor <tailoring.yaml>');
  process.exit(2);
}

try {
  console.log(await tailorCv(file, { inCi: Boolean(process.env.CI) }));
} catch (error) {
  console.error(error instanceof Error ? error.message : 'The tailored CV could not be printed');
  process.exit(1);
}
