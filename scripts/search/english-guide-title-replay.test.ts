import { expect, it, vi } from 'vitest';
import { compareEnglishGuideTitles } from './english-guide-title-replay';
import { getEnglishSearchSourceCoverage } from '../../src/lib/search/algolia-search-source.server';
import type { AlgoliaDocsRecord } from '../../src/lib/search/algolia-records.server';

it('rejects a lost published title even when another title gains first place', async () => {
  const page = (title: string, url: string) =>
    ({
      _id: 'docs:' + url,
      title,
      url,
      extra_data: {
        locale: 'en',
        objectType: 'docs',
        tab: 'test',
        category: 'default',
      },
    }) as const;
  const pages: Pick<
    AlgoliaDocsRecord,
    '_id' | 'title' | 'url' | 'extra_data'
  >[] = [
    page('Connect', '/en/alpha'),
    page('Connect', '/en/alpha-second'),
    page('Listen', '/en/beta'),
  ];
  pages.push({
    ...page('CONNECT', '/en/reference'),
    extra_data: {
      locale: 'en',
      objectType: 'openapi',
      tab: 'ref',
      category: 'default',
    },
  });
  const search = vi.fn().mockResolvedValue({
    results: [
      {
        hits: [
          { url: '/en/alpha-second/web', page_id: 'docs:/en/alpha-second' },
        ],
      },
      { hits: [{ url: '/en/elsewhere' }] },
      { hits: [] },
      { hits: [{ url: '/en/beta' }] },
    ],
  });
  const diff = await compareEnglishGuideTitles(
    { search },
    'live',
    'test',
    pages,
  );
  expect(diff.total).toBe(2);
  expect(diff.gains.map((r) => r.query)).toEqual(['Listen']);
  expect(diff.losses.map((r) => r.query)).toEqual(['Connect']);
  expect(
    search.mock.calls[0][0].requests.map((r: { query: string }) => r.query),
  ).toEqual(['Connect', 'Connect', 'Listen', 'Listen']);
  search.mockResolvedValue({ results: [] });
  await expect(
    compareEnglishGuideTitles({ search }, 'live', 'test', pages),
  ).rejects.toThrow('Incomplete');
});

it('keeps a source page visible in coverage when the exporter omits its record', async () => {
  const inventory = await getEnglishSearchSourceCoverage(new Set());
  const omitted = inventory.missing.find((page) => page.source === 'docs');
  if (!omitted)
    throw new Error('The published English source has no guide page.');
  const included = new Set(inventory.missing.map((page) => page.url));
  included.delete(omitted.url);
  included.add('/retired-test-destination');
  const coverage = await getEnglishSearchSourceCoverage(included);
  expect(coverage.missing).toEqual([omitted]);
  expect(coverage.extra).toEqual(['/retired-test-destination']);
  expect(coverage.matchedPages + 1).toBe(coverage.sourcePages);
  expect(coverage.exportedPages).toBe(included.size);
});
