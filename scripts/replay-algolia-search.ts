import { createAlgoliaDocsClient } from '../src/lib/search/algolia-client';
import { ENGLISH_DESTINATION_CASES } from '../src/lib/search/english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from '../src/lib/search/golden-search-queries';
import {
  type GoldenReplayResult,
  replayGoldenSearchCases,
} from '../src/lib/search/golden-search-replay';
import { parseReplayArguments } from './replay-algolia-search-arguments';
import { writeReplayReport } from './replay-algolia-search-report';
import { waitForEnglishSearch } from './wait-for-english-search';

const appId = process.env.VITE_ALGOLIA_APP_ID;
const searchApiKey = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
const indexName =
  process.env.VITE_ALGOLIA_INDEX_NAME ||
  process.env.ALGOLIA_INDEX_NAME ||
  'docs_portal_en';
const apiReferenceIndexName =
  process.env.VITE_ALGOLIA_API_REFERENCE_INDEX_NAME ?? 'agora_APIRefSearch';
const { gateMode, outputPath } = parseReplayArguments(process.argv.slice(2));

if (!appId || !searchApiKey) {
  throw new Error(
    'VITE_ALGOLIA_APP_ID and VITE_ALGOLIA_SEARCH_API_KEY are required for live search replay.',
  );
}

const config = {
  apiReferenceIndexName,
  appId,
  indexName,
  locale: 'en',
  rankingV2: true,
  searchApiKey,
};
let readinessError: string | undefined;
if (process.argv.includes('--wait-for-index')) {
  // Each probe needs a fresh Algolia response cache while the index propagates.
  try {
    await waitForEnglishSearch(async (query) =>
      createAlgoliaDocsClient(config).search(query),
    );
  } catch (error) {
    readinessError = error instanceof Error ? error.message : String(error);
    console.error(readinessError);
  }
}
const client = createAlgoliaDocsClient(config);
const report = await replayGoldenSearchCases(
  [...GLOBAL_GOLDEN_SEARCH_CASES, ...ENGLISH_DESTINATION_CASES],
  async (query, { platform, product }) => {
    const scoped =
      platform || product
        ? createAlgoliaDocsClient({
            ...config,
            platform,
            scope: product ? { field: 'product', value: product } : undefined,
          })
        : client;
    const results = await scoped.search(query);
    const status = scoped.getLastStatus();
    if (status.docs !== 'success' || status.api === 'error')
      throw new Error(
        `Search source unavailable (docs=${status.docs}, api=${status.api})`,
      );
    return results as unknown as GoldenReplayResult[];
  },
  { gateMode },
);
const exitCode = await writeReplayReport(
  { ...report, readinessError },
  outputPath,
);
process.exitCode = readinessError ? 1 : exitCode;
