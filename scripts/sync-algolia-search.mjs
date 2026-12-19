import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { algoliasearch } from 'algoliasearch';
import { getAlgoliaDocsRecords } from '../src/lib/search/algolia-records.server.ts';
import { buildEnglishSearchSite } from '../src/lib/search/english-publication.server.ts';
import {
  getEnglishSearchSourceCoverage,
  requireEnglishSearchCoverage,
} from '../src/lib/search/algolia-search-source.server.ts';
import { shouldSyncAlgoliaSearch } from '../src/lib/search/search-provider.ts';
import { DOCS_REGION } from '../src/lib/site-region.ts';
import { replayEnglishSearch } from './replay-algolia-search.ts';
import { writeReplayReport } from './replay-algolia-search-report.ts';
import { verifyHostedEnglishIndex } from './search/check-english-index.ts';
import { compareEnglishGuideTitles } from './search/english-guide-title-replay.ts';
import { writeEnglishOpenApiLookup } from './search/generate-english-openapi-lookup.ts';
import { englishIndexObjects } from './search/english-index-objects.ts';
import { verifyEnglishMcpIndex } from './search/english-mcp-index.mjs';

const desired = {
  attributesToSnippet: [],
  attributeForDistinct: 'page_id',
  separatorsToIndex: '-',
  distinct: true,
  removeStopWords: ['en'],
  disableTypoToleranceOnAttributes: ['content'],
  attributesForFaceting: [
    'filterOnly(locale)',
    'filterOnly(error_codes)',
    'filterOnly(is_overview)',
    'filterOnly(declared_product_names)',
    'filterOnly(published_name)',
    'filterOnly(release_versions)',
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
    'error_codes',
    'declared_product_names',
    'overview_keywords',
    'is_overview',
    'is_product_home',
    'release_versions',
    'breadcrumbs',
    'locale',
    'product',
    'platform',
    'tab',
    'objectType',
    'category',
  ],
  searchableAttributes: [
    'published_name',
    'page_labels',
    'unordered(page_title)',
    'unordered(title)',
    'unordered(declared_product_names)',
    'unordered(section)',
    'unordered(description)',
    'unordered(content)',
    'unordered(product)',
    'unordered(platform)',
    'unordered(overview_keywords)',
  ],
};

async function publishEnglishIndex({ client, indexName, objects, validate }) {
  if (
    !objects.length ||
    new Set(objects.map((row) => row.objectID)).size !== objects.length
  )
    throw new Error(
      'The English export is empty or contains duplicate object IDs.',
    );

  const candidate = `${indexName}_tmp_${randomUUID()}`;
  console.log(`Preparing English documents in ${candidate} for ${indexName}.`);
  const wait = async (action, { taskID }) => {
    console.log(`Waiting for Algolia ${action} task ${candidate}/${taskID}.`);
    await client.waitForTask({ indexName: candidate, taskID, maxRetries: 800 });
  };
  let current;
  try {
    current = await client.getSettings({ indexName });
  } catch (error) {
    if (error.status !== 404) throw error;
  }
  const objectID = 'english-published-destination';
  const backupPath = process.env.ALGOLIA_PREVIOUS_RANKING_REPORT;
  if (current && backupPath) {
    let rule = null;
    try {
      rule = await client.getRule({ indexName, objectID });
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    const {
      customRanking = [],
      separatorsToIndex = '',
      attributesForFaceting = [],
      searchableAttributes = null,
    } = current;
    await writeFile(
      backupPath,
      JSON.stringify(
        {
          indexName,
          objectID,
          rule,
          settings: {
            customRanking,
            separatorsToIndex,
            attributesForFaceting,
            searchableAttributes,
          },
        },
        null,
        2,
      ),
    );
  }
  let moveRequested = false;
  let moveTaskId;
  try {
    if (current) {
      const copied = await client.operationIndex({
        indexName,
        operationIndexParams: {
          operation: 'copy',
          destination: candidate,
          scope: ['settings', 'rules', 'synonyms'],
        },
      });
      await wait('copy', copied);
    }
    // Algolia excludes mode and enableReRanking from a settings copy. Replica
    // links stay on the live destination and receive the moved data automatically.
    const configured = await client.setSettings({
      indexName: candidate,
      indexSettings: {
        ...desired,
        customRanking: [
          ...new Set([
            'asc(published_name_length)',
            'desc(is_rest_operation)',
            ...(current?.customRanking ?? []),
            'desc(shared_platform_count)',
          ]),
        ],
        ...(current?.mode !== undefined ? { mode: current.mode } : {}),
        ...(current?.enableReRanking !== undefined
          ? { enableReRanking: current.enableReRanking }
          : {}),
      },
    });
    await wait('settings', configured);
    const batches = await client.saveObjects({
      indexName: candidate,
      objects,
      waitForTasks: false,
    });
    for (const task of batches) await wait('records', task);
    const rule = await client.saveRule({
      indexName: candidate,
      objectID,
      forwardToReplicas: false,
      rule: {
        objectID,
        conditions: [
          {
            anchoring: 'is',
            pattern: '{facet:published_name}',
            alternatives: false,
          },
        ],
        consequence: {
          params: {
            // Only matches in the name count as exact. Other attributes still
            // retrieve relevant pages when the selected scope has no owner.
            disableExactOnAttributes: desired.searchableAttributes
              .slice(1)
              .map((attribute) =>
                attribute.replace(/^unordered\((.+)\)$/, '$1'),
              ),
            distinct: 1,
            queryType: 'prefixNone',
            ranking: [
              'typo',
              'geo',
              'words',
              'filters',
              'exact',
              'attribute',
              'proximity',
              'custom',
            ],
            removeStopWords: false,
          },
        },
        description:
          'Rank the owning page first for a complete published name and retain ordinary matches.',
      },
    });
    await wait('published destination rule', rule);

    await validate(candidate, Boolean(current));
    // After submission a timeout can mean that the move is already in flight.
    // Never delete its source while Algolia may still be processing that task.
    moveRequested = true;
    const moved = await client.operationIndex({
      indexName: candidate,
      operationIndexParams: { operation: 'move', destination: indexName },
    });
    moveTaskId = moved.taskID;
    await wait(`move to ${indexName}`, moved);
    console.log(
      `Published ${objects.length} objects to ${indexName} in task ${moved.taskID}.`,
    );
  } catch (error) {
    const rejected =
      error.status >= 400 && error.status < 500 && error.status !== 408;
    if (moveRequested && (moveTaskId !== undefined || !rejected)) {
      console.error(
        `Check the Algolia move from ${candidate} to ${indexName} before retrying.`,
      );
    } else {
      try {
        const deleted = await client.deleteIndex({ indexName: candidate });
        await wait('cleanup', deleted);
      } catch (cleanupError) {
        if (cleanupError.status !== 404)
          console.error(
            `Could not clean up ${candidate}:`,
            cleanupError.message,
          );
      }
    }
    throw error;
  }
}

export async function syncEnglishSearch() {
  const appId = process.env.VITE_ALGOLIA_APP_ID;
  const adminApiKey = process.env.ALGOLIA_ADMIN_API_KEY;
  const searchApiKey =
    process.env.ALGOLIA_CANDIDATE_SEARCH_API_KEY ||
    process.env.VITE_ALGOLIA_SEARCH_API_KEY;
  const indexName = process.env.ALGOLIA_INDEX_NAME || 'docs_portal_en';
  if (
    !shouldSyncAlgoliaSearch(DOCS_REGION) ||
    process.env.ALGOLIA_SYNC_DISABLED === 'true'
  ) {
    console.log(
      `Skipping Algolia search sync for docs region ${DOCS_REGION} (ALGOLIA_SYNC_DISABLED=${process.env.ALGOLIA_SYNC_DISABLED === 'true'}).`,
    );
  } else if (!appId || !adminApiKey) {
    console.log(
      'Skipping Algolia search sync: VITE_ALGOLIA_APP_ID or ALGOLIA_ADMIN_API_KEY is not configured.',
    );
  } else {
    if (!searchApiKey)
      throw new Error(
        'A search-only key authorized for the temporary English documents index and the SDK index is required.',
      );
    const sdkIndex =
      process.env.VITE_ALGOLIA_API_REFERENCE_INDEX_NAME || 'agora_APIRefSearch';
    if (indexName === sdkIndex)
      throw new Error('Docs and SDK indexes must be different.');
    const readClient = algoliasearch(appId, searchApiKey);
    // Build the manifest at this revision before comparing or writing release records.
    await buildEnglishSearchSite();
    const pages = await getAlgoliaDocsRecords();
    const objects = pages.flatMap(englishIndexObjects);
    const coverage = await getEnglishSearchSourceCoverage(
      new Set(
        objects
          .filter((record) => record.page_title)
          .map((record) => record.url),
      ),
    );
    if (process.env.ALGOLIA_TITLE_REPLAY_REPORT)
      await writeFile(
        process.env.ALGOLIA_TITLE_REPLAY_REPORT,
        JSON.stringify({ coverage }, null, 2),
      );
    requireEnglishSearchCoverage(coverage);
    await writeEnglishOpenApiLookup();
    await publishEnglishIndex({
      client: algoliasearch(appId, adminApiKey),
      indexName,
      objects,
      async validate(candidate, hasProduction) {
        const count = await verifyHostedEnglishIndex(
          readClient,
          candidate,
          objects,
        );
        console.log(`Verified all ${count} objects in ${candidate}.`);
        async function checkTitles() {
          if (!hasProduction) return;
          const titles = await compareEnglishGuideTitles(
            readClient,
            indexName,
            candidate,
            pages,
          );
          if (process.env.ALGOLIA_TITLE_REPLAY_REPORT) {
            await writeFile(
              process.env.ALGOLIA_TITLE_REPLAY_REPORT,
              JSON.stringify({ ...titles, coverage }, null, 2),
            );
          }
          if (titles.losses.length)
            throw new Error(
              'English guide title comparison failed: ' +
                titles.losses.map((row) => row.query).join(', '),
            );
        }
        async function checkWebsite() {
          const report = await replayEnglishSearch(
            { appId, searchApiKey, indexName: candidate },
            'all',
          );
          if (
            await writeReplayReport(
              report,
              process.env.ALGOLIA_CANDIDATE_REPLAY_REPORT,
            )
          )
            throw new Error(`English runtime replay failed for ${candidate}.`);
        }
        const checks = await Promise.allSettled([
          checkTitles(),
          verifyEnglishMcpIndex(readClient, candidate),
          checkWebsite(),
        ]);
        const failures = checks
          .filter((check) => check.status === 'rejected')
          .map((check) => check.reason);
        if (failures.length)
          throw new AggregateError(
            failures,
            failures.map((err) => err.message ?? String(err)).join('\n'),
          );
      },
    });
  }
}

if (import.meta.main) await syncEnglishSearch();
