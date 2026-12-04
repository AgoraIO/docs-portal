import { algoliasearch } from 'algoliasearch';
import { getAlgoliaDocsRecords } from '../../src/lib/search/algolia-records.server';
import { englishIndexObjects } from './english-index-objects';

const indexName = process.env.ALGOLIA_INDEX_NAME || 'docs_portal_en';
const appId = process.env.VITE_ALGOLIA_APP_ID;
const key = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
if (!key || !appId) throw new Error('Missing English search read credentials');
const client = algoliasearch(appId, key);
const expected = (await getAlgoliaDocsRecords()).flatMap(englishIndexObjects);
const fields = [
  'title',
  'url',
  'section_id',
  'platform',
  'content',
  'rtc_error_codes',
] as const;
let failed = 0;
for (let offset = 0; offset < expected.length; offset += 250) {
  const slice = expected.slice(offset, offset + 250);
  const { results } = await client.getObjects<Record<string, unknown>>({
    requests: slice.map(({ objectID }) => ({
      indexName,
      objectID,
      attributesToRetrieve: [...fields],
    })),
  });
  for (const [i, doc] of slice.entries()) {
    const record = results[i];
    if (
      record &&
      fields.every(
        (k) =>
          JSON.stringify(record[k] ?? null) === JSON.stringify(doc[k] ?? null),
      )
    )
      continue;
    failed++;
    if (failed <= 20) console.error('Missing or stale:', doc.objectID, doc.url);
  }
}
console.log(
  `${expected.length - failed}/${expected.length} English objects match the checked-out publication.`,
);
if (failed) process.exitCode = 1;
