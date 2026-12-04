import { algoliasearch } from 'algoliasearch';
import { getAlgoliaDocsRecords } from '../src/lib/search/algolia-records.server.ts';
import { shouldSyncAlgoliaSearch } from '../src/lib/search/search-provider.ts';
import { DOCS_REGION } from '../src/lib/site-region.ts';
import { englishIndexObjects } from './search/english-index-objects.ts';

const appId = process.env.VITE_ALGOLIA_APP_ID;
const adminApiKey = process.env.ALGOLIA_ADMIN_API_KEY;
const indexName = process.env.ALGOLIA_INDEX_NAME ?? 'docs_portal_en';

if (!shouldSyncAlgoliaSearch(DOCS_REGION)) {
  console.log(`Skipping Algolia search sync for docs region: ${DOCS_REGION}.`);
  process.exit(0);
}

if (process.env.ALGOLIA_SYNC_DISABLED === 'true') {
  console.log('Skipping Algolia search sync: ALGOLIA_SYNC_DISABLED=true.');
  process.exit(0);
}

if (!appId || !adminApiKey) {
  console.log(
    'Skipping Algolia search sync: VITE_ALGOLIA_APP_ID or ALGOLIA_ADMIN_API_KEY is not configured.',
  );
  process.exit(0);
}

const client = algoliasearch(appId, adminApiKey);
const records = await getAlgoliaDocsRecords();

const desired = {
  attributesToSnippet: [],
  attributeForDistinct: 'page_id',
  attributesForFaceting: [
    'filterOnly(locale)',
    'filterOnly(rtc_error_codes)',
    'searchable(product)',
    'searchable(platform)',
    'filterOnly(tab)',
    'filterOnly(objectType)',
    'filterOnly(category)',
  ],
  attributesToRetrieve: [
    'objectID',
    'title',
    'description',
    'section',
    'content',
    'url',
    'section_id',
    'rtc_error_codes',
    'breadcrumbs',
    'locale',
    'product',
    'platform',
    'tab',
    'objectType',
    'category',
  ],
  searchableAttributes: [
    'unordered(title)',
    'unordered(section)',
    'unordered(description)',
    'unordered(content)',
    'unordered(product)',
    'unordered(platform)',
  ],
};
// Avoid queueing an identical settings task on each content-only release.
let current;
try {
  current = await client.getSettings({ indexName });
} catch (error) {
  if (error.status !== 404) throw error;
}
if (
  Object.entries(desired).some(
    ([field, value]) =>
      JSON.stringify(current?.[field]) !== JSON.stringify(value),
  )
) {
  const { taskID } = await client.setSettings({
    indexName,
    indexSettings: desired,
  });
  console.log(`Waiting for Algolia settings task ${indexName}/${taskID}.`);
  await client.waitForTask({ indexName, taskID, maxRetries: 800 });
}
const objects = records.flatMap(englishIndexObjects);
if (!objects.length)
  throw new Error('Refusing an empty English documents replacement');
const { moveOperationResponse } = await client.replaceAllObjects({
  indexName,
  objects,
  maxRetries: 800,
});
console.log(
  `Published ${objects.length} objects in swap task ${moveOperationResponse.taskID}.`,
);

console.log(`Synced ${records.length} records to Algolia index ${indexName}.`);
