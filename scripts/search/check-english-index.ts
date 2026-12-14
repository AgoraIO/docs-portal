import { isDeepStrictEqual } from 'node:util';
import { algoliasearch } from 'algoliasearch';
import { getAlgoliaDocsRecords } from '../../src/lib/search/algolia-records.server';
import {
  getEnglishSearchSourceCoverage,
  requireEnglishSearchCoverage,
} from '../../src/lib/search/algolia-search-source.server';
import { buildEnglishSearchSite } from '../../src/lib/search/english-publication.server';
import { englishIndexObjects } from './english-index-objects';

type IndexRecord = Record<string, unknown> & { objectID: string };
type IndexReader = {
  count(): Promise<number>;
  read(ids: string[]): Promise<(Record<string, unknown> | null)[]>;
};

// Exact cardinality plus a match for every unique expected ID rules out stale extra records.
export async function auditEnglishIndex(
  expected: IndexRecord[],
  reader: IndexReader,
) {
  if (
    !expected.length ||
    new Set(expected.map((doc) => doc.objectID)).size !== expected.length
  )
    throw new Error(
      'The English export is empty or contains duplicate object IDs.',
    );
  const actualCount = await reader.count();
  const examples: string[] = [];
  let mismatches = 0;
  for (let offset = 0; offset < expected.length; offset += 250) {
    const batch = expected.slice(offset, offset + 250);
    const actual = await reader.read(batch.map((doc) => doc.objectID));
    for (const [i, doc] of batch.entries()) {
      // JSON is the Algolia wire format. It omits undefined properties.
      const fields = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      const result = actual[i];
      if (isDeepStrictEqual(fields, result)) continue;
      mismatches++;
      if (examples.length < 20) {
        const changed = result
          ? [...new Set([...Object.keys(fields), ...Object.keys(result)])]
              .filter((key) => !isDeepStrictEqual(fields[key], result[key]))
              .join(', ')
          : 'object missing';
        examples.push(`${doc.objectID}: ${changed}`);
      }
    }
  }
  if (actualCount !== expected.length || mismatches) {
    throw new Error(
      [
        `English index has ${actualCount} objects, expected ${expected.length}; ${mismatches} expected records differ.`,
        ...examples,
      ].join('\n'),
    );
  }
  return expected.length;
}

export async function verifyHostedEnglishIndex(
  client: ReturnType<typeof algoliasearch>,
  indexName: string,
  expected: IndexRecord[],
) {
  return auditEnglishIndex(expected, {
    async count() {
      const result = await client.searchSingleIndex({
        indexName,
        searchParams: {
          query: '',
          distinct: false,
          hitsPerPage: 0,
          analytics: false,
        },
      });
      if (
        typeof result.nbHits !== 'number' ||
        (result.exhaustive?.nbHits !== true && result.exhaustiveNbHits !== true)
      )
        throw new Error('Algolia did not return an exact object count.');
      return result.nbHits;
    },
    async read(ids) {
      const { results } = await client.getObjects<Record<string, unknown>>({
        requests: ids.map((objectID) => ({
          indexName,
          objectID,
          attributesToRetrieve: ['*'],
        })),
      });
      return results;
    },
  });
}

if (import.meta.main) {
  const indexName = process.env.ALGOLIA_INDEX_NAME || 'docs_portal_en';
  const appId = process.env.VITE_ALGOLIA_APP_ID;
  const key = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
  if (!appId || !key)
    throw new Error('Missing English search read credentials');
  await buildEnglishSearchSite();
  const client = algoliasearch(appId, key);
  const expected = (await getAlgoliaDocsRecords()).flatMap(englishIndexObjects);
  const coverage = await getEnglishSearchSourceCoverage(
    new Set(
      expected
        .filter((record) => record.page_title)
        .map((record) => record.url),
    ),
  );
  requireEnglishSearchCoverage(coverage);
  const count = await verifyHostedEnglishIndex(client, indexName, expected);
  console.log(`All ${count} English records match the published source.`);
}
