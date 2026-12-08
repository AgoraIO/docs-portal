import { expect, it, vi } from 'vitest';
import { compareEnglishGuideTitles } from './english-guide-title-replay';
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
