import { liteClient } from 'algoliasearch/lite';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { englishIndexObjects } from '../../../scripts/search/english-index-objects';
import { includePublishedDestinations } from '../../../scripts/search/published-golden-destinations';
import { createAlgoliaDocsClient } from './algolia-client';
import { getAlgoliaDocsRecords } from './algolia-records.server';
import {
  getEnglishSearchSourceCoverage,
  requireEnglishSearchCoverage,
} from './algolia-search-source.server';
import { ENGLISH_DESTINATION_CASES } from './english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from './golden-search-queries';
import { normalizeSearchText } from './search-normalization';

vi.mock('algoliasearch/lite', () => ({ liteClient: vi.fn() }));

const cases = [...GLOBAL_GOLDEN_SEARCH_CASES, ...ENGLISH_DESTINATION_CASES];
type Row = ReturnType<typeof englishIndexObjects>[number];
const pages = new Map<string, Row[]>();
const records: Row[] = [];

beforeAll(async () => {
  for (const page of await getAlgoliaDocsRecords()) {
    for (const row of englishIndexObjects(page)) {
      records.push(row);
      for (const path of new Set([page.url, row.url])) {
        const rows = pages.get(path);
        if (rows) rows.push(row);
        else pages.set(path, [row]);
      }
    }
  }
}, 120000);

describe('English candidate publication', () => {
  it('exports a page summary for every eligible destination in the built site', async () => {
    const urls = new Set(
      records.filter((row) => row.page_title).map((row) => row.url),
    );
    requireEnglishSearchCoverage(await getEnglishSearchSourceCoverage(urls));
  });

  it('exports every expected document with its current title, requested platform and heading', () => {
    for (const entry of cases) {
      if (!entry.expectedUrl?.startsWith('/en/')) continue;
      const [path, hash] = entry.expectedUrl.split('#');
      const docs = pages.get(path) ?? [];
      expect(
        docs.some((row) => {
          const title = normalizeSearchText(row.title);
          const expectedTitle = normalizeSearchText(entry.expectedTitle ?? '');
          return (
            (entry.firstResult
              ? title === expectedTitle
              : title.includes(expectedTitle)) &&
            (!entry.platform || row.platform?.includes(entry.platform)) &&
            (!hash || (row.section_id === hash && row.url === path))
          );
        }),
        entry.query + ' → ' + entry.expectedUrl,
      ).toBe(true);
    }
  });

  it.each(['get-started-sdk', 'voice-quickstart'])(
    'exports a searchable React.js useJoin section for %s',
    (slug) => {
      const url = `/en/realtime-media/rtc/${slug}/react-js`;
      const sections = pages.get(url) ?? [];
      expect(
        sections.some(
          (row) =>
            row.product === 'rtc' &&
            row.platform?.includes('react-js') &&
            row.section_id &&
            /\buseJoin\b/.test(row.content),
        ),
      ).toBe(true);
    },
  );

  it('resolves unscoped SDK symbols to real published destinations across platforms', async () => {
    const checked = await includePublishedDestinations(cases);
    for (const entry of checked.filter((c) => c.publishedSdkSymbol)) {
      expect(
        Object.keys(entry.publishedDestinationKeys ?? {}).length,
        entry.query,
      ).toBeGreaterThan(0);
    }
  });
});

// Only the remote transport is substituted. The exported publication and the client under test are real.
// Existing text results deliberately rank an unrelated page first, independent of the input query.
type Request = { indexName: string; filters: string; query: string };
function exactFilterHits(rows: Row[], request: Request) {
  const filters = request.filters.split(' AND ').map((clause) => {
    const negative = clause.startsWith('NOT ');
    const [field, ...rest] = (negative ? clause.slice(4) : clause).split(':');
    const raw = rest.join(':');
    return {
      field,
      value: raw.startsWith('"') ? (JSON.parse(raw) as string) : raw,
      negative,
    };
  });
  return rows
    .filter((row) => {
      const fields: Record<string, unknown> = row;
      return (
        filters.every(({ field, value, negative }) => {
          const data = fields[field];
          const matches = Array.isArray(data)
            ? data.includes(value)
            : String(data) === value;
          return negative ? !matches : matches;
        }) &&
        (!request.query ||
          row.declared_product_names?.includes(
            normalizeSearchText(request.query),
          ))
      );
    })
    .slice(0, 10);
}

function mockPublicationTransport() {
  const source = records.filter(
    (row) => row.is_overview || row.release_versions || row.error_codes,
  );
  const unrelated = {
    objectID: 'distractor',
    url: '/en/unrelated',
    title: 'Other guide',
    content: '',
    locale: 'en',
  };
  const requests = vi.fn(
    async ({ requests: batch }: { requests: Request[] }) => ({
      results: batch.map((req, index) => ({
        hits:
          index === 0
            ? [unrelated]
            : req.indexName === 'docs'
              ? exactFilterHits(source, req)
              : [],
      })),
    }),
  );
  vi.mocked(liteClient).mockReturnValue({
    searchForHits: requests,
  } as unknown as ReturnType<typeof liteClient>);
  return { source, requests };
}

function candidateClient(product?: string, platform?: string) {
  return createAlgoliaDocsClient({
    indexName: 'docs',
    apiReferenceIndexName: 'sdk',
    appId: 'sample',
    searchApiKey: 'sample',
    locale: 'en',
    rankingV2: true,
    scope: product ? { field: 'product', value: product } : undefined,
    platform,
  });
}

it('ranks every release-dependent first result from the candidate publication', async () => {
  mockPublicationTransport();
  for (const entry of cases.filter(
    (c) => c.firstResult && c.previewBlocking === false,
  )) {
    const [first] = await candidateClient(entry.product, entry.platform).search(
      entry.query,
    );
    expect.soft(first?.url, entry.query).toBe(entry.expectedUrl);
    const title =
      first && 'title' in first && typeof first.title === 'string'
        ? first.title
        : '';
    expect
      .soft(normalizeSearchText(title), entry.query)
      .toBe(normalizeSearchText(entry.expectedTitle ?? ''));
  }
}, 30000);

it('preserves text ranking for generic words taken from legacy URLs and scope paths', async () => {
  mockPublicationTransport();
  for (const query of ['audio', 'voice', 'platform']) {
    expect(
      records.filter((row) => row.declared_product_names?.includes(query)),
      query,
    ).toHaveLength(0);
    const [first] = await candidateClient().search(query);
    expect(first?.url, query).toBe('/en/unrelated');
  }
});

it('resolves additional product names, versions and codes from the candidate publication', async () => {
  const oldCases = new Set(
    cases.map((entry) => normalizeSearchText(entry.query)),
  );
  const { source, requests } = mockPublicationTransport();
  for (const facet of [
    'declared_product_names',
    'release_versions',
    'error_codes',
  ] as const) {
    // Select distinct products and genuine new spellings from the checked-out publication.
    const products = new Set<string>();
    for (const row of source) {
      const product = row.product;
      if (!product || products.has(product)) continue;
      const query = row[facet]?.find(
        (value) =>
          !oldCases.has(value) && /^[a-z0-9 -]+(?:\.[0-9]+)*$/i.test(value),
      );
      if (!query) continue;
      const platform =
        facet === 'release_versions' ? row.platform?.[0] : undefined;
      const destinations = new Set(
        source
          .filter(
            (other) =>
              other.product === product &&
              other[facet]?.includes(query) &&
              (!platform || other.platform?.includes(platform)),
          )
          .map((other) =>
            facet === 'declared_product_names' || !other.section_id
              ? other.url
              : other.url + '#' + other.section_id,
          ),
      );
      if (destinations.size !== 1) continue;
      products.add(product);
      const client = candidateClient(product, platform);
      const result = await client.search(query);
      expect([...destinations], facet + ' ' + product + ' ' + query).toContain(
        result[0]?.url,
      );
      expect(requests.mock.lastCall?.[0].requests[0].query).toBe(query);
      if (products.size === 3) break;
    }
    expect(products.size, facet).toBe(3);
  }
}, 30000);
