import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getAlgoliaDocsRecords } from '../../../../src/lib/search/algolia-records.server';
import { englishIndexObjects } from '../../english-index-objects';

const target = process.argv[2];
if (!target || process.env.VITE_DOCS_REGION !== 'global') {
  throw new Error(
    'Use VITE_DOCS_REGION=global bun <export.ts> RECORDS_JSON from the repository root.',
  );
}
const records = (await getAlgoliaDocsRecords()).flatMap(englishIndexObjects);
if (!records.length || records.some((r) => r.locale !== 'en'))
  throw new Error('Expected an English publication.');
await writeFile(resolve(target), JSON.stringify(records));
