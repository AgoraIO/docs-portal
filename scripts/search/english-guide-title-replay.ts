import type { Algoliasearch } from 'algoliasearch';
import type { AlgoliaDocsRecord } from '../../src/lib/search/algolia-records.server';

// Compare the same published titles on both indexes. A platform section belongs
// to its source document. All published pages with the same title are valid.
type PublishedPage = Pick<
  AlgoliaDocsRecord,
  '_id' | 'title' | 'url' | 'extra_data'
>;

export function englishGuideTitleCases(pages: PublishedPage[]) {
  const key = (title: string) =>
    title.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const queries = new Set<string>();
  const destinations = new Map<string, Map<string, string>>();
  for (const page of pages) {
    if (page.extra_data.locale !== 'en') continue;
    if (page.extra_data.objectType === 'docs') queries.add(page.title);
    const title = key(page.title);
    const accepted = destinations.get(title) ?? new Map<string, string>();
    accepted.set(page._id, page.url);
    destinations.set(title, accepted);
  }
  if (!queries.size)
    throw new Error('The published English guide title catalog is empty.');
  return [...queries].sort().map((query) => {
    const accepted = destinations.get(key(query))!;
    return {
      id: 'title:' + query,
      query,
      group: 'published-title',
      expectedUrls: [...accepted.values()],
      expectedPageIds: [...accepted.keys()],
      maxRank: 1,
      blocker: true,
    };
  });
}

export async function compareEnglishGuideTitles(
  client: Pick<Algoliasearch, 'search'>,
  production: string,
  candidate: string,
  pages: PublishedPage[],
) {
  const titles = englishGuideTitleCases(pages);
  const rows = [];
  for (let offset = 0; offset < titles.length; offset += 20) {
    const queries = titles.slice(offset, offset + 20);
    const { results } = await client.search<{ url: string; page_id?: string }>({
      requests: queries.flatMap(({ query }) =>
        [production, candidate].map((indexName) => ({
          indexName,
          query,
          analytics: false,
          clickAnalytics: false,
          hitsPerPage: 1,
          attributesToRetrieve: ['url', 'page_id'],
        })),
      ),
    });
    function first(index: number, accepted: Set<string>) {
      const result = results[index];
      if (!result || !('hits' in result) || !Array.isArray(result.hits))
        throw new Error('Incomplete English title comparison.');
      const hit = result.hits[0];
      if (hit && typeof hit.url !== 'string')
        throw new Error('English title result has no destination URL.');
      return {
        url: hit?.url ?? null,
        pass:
          !!hit &&
          (accepted.has(hit.url.split('#')[0]) ||
            accepted.has(hit.page_id ?? '')),
      };
    }
    for (const [
      i,
      { query, expectedUrls, expectedPageIds },
    ] of queries.entries()) {
      const accepted = new Set([...expectedUrls, ...expectedPageIds]);
      rows.push({
        query,
        production: first(i * 2, accepted),
        candidate: first(i * 2 + 1, accepted),
      });
    }
  }
  return {
    total: rows.length,
    gains: rows.filter((r) => !r.production.pass && r.candidate.pass),
    losses: rows.filter((r) => r.production.pass && !r.candidate.pass),
    rows,
  };
}

if (import.meta.main) {
  const { getAlgoliaDocsRecords } = await import(
    '../../src/lib/search/algolia-records.server'
  );
  const cases = englishGuideTitleCases(await getAlgoliaDocsRecords());
  const day = Math.floor(Date.now() / 86_400_000);
  console.log(
    JSON.stringify(
      process.argv.includes('--all')
        ? cases
        : cases.filter((_, i) => i % 30 === day % 30),
    ),
  );
}
