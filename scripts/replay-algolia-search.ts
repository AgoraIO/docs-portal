import { createAlgoliaDocsClient } from '../src/lib/search/algolia-client';
import {
  ENGLISH_DESTINATION_CASES,
  ENGLISH_QUERY_PRESERVATION_CASES,
} from '../src/lib/search/english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from '../src/lib/search/golden-search-queries';
import {
  type GoldenReplayGateMode,
  type GoldenReplayResult,
  replayGoldenSearchCases,
} from '../src/lib/search/golden-search-replay';
import { parseReplayArguments } from './replay-algolia-search-arguments';
import { writeReplayReport } from './replay-algolia-search-report';
import { loadEnglishOpenApiContractCases } from './search/english-openapi-contract';
import { includePublishedDestinations } from './search/published-golden-destinations';

export async function replayEnglishSearch(
  {
    appId,
    searchApiKey,
    indexName,
  }: { appId: string; searchApiKey: string; indexName: string },
  gateMode: GoldenReplayGateMode = 'all',
) {
  const config = {
    apiReferenceIndexName:
      process.env.VITE_ALGOLIA_API_REFERENCE_INDEX_NAME || 'agora_APIRefSearch',
    appId,
    indexName,
    locale: 'en',
    rankingV2: true,
    searchApiKey,
  };
  const client = createAlgoliaDocsClient(config);
  return replayGoldenSearchCases(
    await includePublishedDestinations([
      ...GLOBAL_GOLDEN_SEARCH_CASES,
      ...ENGLISH_DESTINATION_CASES,
      ...ENGLISH_QUERY_PRESERVATION_CASES,
      ...(await loadEnglishOpenApiContractCases()).map((row) => ({
        query: row.query,
        expectedKind: 'rest-api' as const,
        expectedLeadingUrls: row.expectedUrls.map(
          (url) => new URL(url).pathname,
        ),
        product: row.facets?.product[0],
      })),
    ]),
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
}

if (import.meta.main) {
  const appId = process.env.VITE_ALGOLIA_APP_ID;
  const searchApiKey = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
  if (!appId || !searchApiKey)
    throw new Error(
      'VITE_ALGOLIA_APP_ID and VITE_ALGOLIA_SEARCH_API_KEY are required for live search replay.',
    );
  const indexName =
    process.env.VITE_ALGOLIA_INDEX_NAME ||
    process.env.ALGOLIA_INDEX_NAME ||
    'docs_portal_en';
  const { gateMode, outputPath } = parseReplayArguments(process.argv.slice(2));
  const report = await replayEnglishSearch(
    { appId, searchApiKey, indexName },
    gateMode,
  );
  process.exitCode = await writeReplayReport(report, outputPath);
}
