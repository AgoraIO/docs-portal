import { algoliasearch } from 'algoliasearch';
import { updateDocuments } from 'fumadocs-core/search/algolia';
import { getAlgoliaDocsRecords } from '../src/lib/search/algolia-records.server.ts';
import { shouldSyncAlgoliaSearch } from '../src/lib/search/search-provider.ts';
import { DOCS_REGION } from '../src/lib/site-region.ts';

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

const { taskID } = await client.setSettings({
  indexName,
  indexSettings: {
    // Hosted MCP inherits index defaults and cannot use the portal's query rewriting.
    // Keep matches on conversational words for ranking, but require domain terms.
    // Removing all English stopwords regresses short queries such as "join a channel".
    optionalWords: [
      'how',
      'what',
      'where',
      'when',
      'why',
      'who',
      'which',
      'do',
      'does',
      'did',
      'can',
      'could',
      'would',
      'should',
      'i',
      'my',
      'we',
      'our',
      'you',
      'your',
    ],
    attributesToSnippet: [],
    attributeForDistinct: 'page_id',
    attributesForFaceting: [
      'filterOnly(locale)',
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
  },
});

// replaceAllObjects copies these settings to its temporary index and waits for the swap.
await client.waitForTask({ indexName, taskID });
await updateDocuments(client, indexName, records);

console.log(`Synced ${records.length} records to Algolia index ${indexName}.`);
