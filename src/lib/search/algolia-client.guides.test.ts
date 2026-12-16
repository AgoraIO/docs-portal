import { liteClient } from 'algoliasearch/lite';
import { expect, it, vi } from 'vitest';
import { createAlgoliaDocsClient } from './algolia-client';

vi.mock('algoliasearch/lite', () => ({ liteClient: vi.fn() }));
vi.mock('./english-guide-lookup', async (original) => {
  const { createEnglishGuideLookup, namedPlatform } =
    await original<typeof import('./english-guide-lookup')>();
  return {
    namedPlatform,
    loadEnglishGuideLookup: async () =>
      createEnglishGuideLookup([
        {
          url: '/en/tools',
          title: 'Device setup',
          product: 'devices',
          tab: 'guides',
          platform: ['web', 'ios'],
          sections: [
            ['ios', '/en/tools/ios', ['configure-1']],
            ['web', '/en/tools/web', ['configure']],
          ],
        },
      ]),
  };
});
function search(query: string, platform?: string) {
  const hits = [
    {
      objectID: 'device',
      url: '/en/tools',
      title: 'Device setup',
      objectType: 'docs',
      section: 'Configure',
      section_id: 'configure-1',
      platform: ['web', 'ios'],
    },
  ];
  vi.mocked(liteClient).mockReturnValue({
    searchForHits: async () => ({ results: [{ hits }] }),
  } as never);
  return createAlgoliaDocsClient({
    locale: 'en',
    appId: 'test',
    searchApiKey: 'test',
    indexName: 'docs',
    rankingV2: true,
    platform,
  }).search(query);
}
it('opens a section on its published platform without redirecting another platform there', async () => {
  expect((await search('Configure'))[0].url).toBe('/en/tools/ios#configure-1');
  expect((await search('Configure', 'ios'))[0].url).toBe(
    '/en/tools/ios#configure-1',
  );
  expect((await search('Configure', 'web'))[0].url).toBe('/en/tools/web');
  expect((await search('Configure web'))[0].url).toBe('/en/tools/web');
  expect((await search('Device setup'))[0].url).toBe('/en/tools');
});

it('admits an exact published guide missing from hosted retrieval only in its scope', async () => {
  vi.mocked(liteClient).mockReturnValue({
    searchForHits: async () => ({ results: [{ hits: [] }] }),
  } as never);
  const find = (value: string) =>
    createAlgoliaDocsClient({
      appId: 'test',
      searchApiKey: 'test',
      indexName: 'docs',
      locale: 'en',
      rankingV2: true,
      scope: { field: 'product', value },
    }).search('Device setup');
  expect((await find('devices')).map((hit) => hit.url)).toEqual(['/en/tools']);
  expect(await find('other')).toEqual([]);
  vi.mocked(liteClient).mockReturnValue({
    searchForHits: async () => ({
      results: [
        {
          hits: [
            {
              objectID: 'old',
              title: 'Old tools',
              url: '/en/old',
              objectType: 'docs',
            },
          ],
        },
      ],
    }),
  } as never);
  expect((await find('devices')).map((hit) => hit.url)).toEqual([
    '/en/tools',
    '/en/old',
  ]);
});
