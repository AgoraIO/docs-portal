import { liteClient } from 'algoliasearch/lite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAlgoliaDocsClient } from './algolia-client';
import {
  createEnglishOpenApiLookup,
  type EnglishOpenApiDefinition,
  loadEnglishOpenApiLookup,
} from './english-openapi-lookup';

vi.mock('algoliasearch/lite', () => ({ liteClient: vi.fn() }));
vi.mock('./english-sdk-destinations', () => ({
  publishedEnglishSdkHits: async () => [],
  englishAppleMemberUrl: async () => undefined,
}));
vi.mock('./english-openapi-lookup', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./english-openapi-lookup')>()),
  loadEnglishOpenApiLookup: vi.fn(),
}));

const base = {
  method: 'POST',
  path: '/v9/widgets/{id}/archive',
  tab: 'api-reference',
  platform: [],
  breadcrumbs: ['Reference', 'API reference'],
};
const widgets: EnglishOpenApiDefinition = {
  ...base,
  url: '/en/api-reference/api-ref/widgets/archive',
  title: 'Archive a widget',
  operationId: 'archive-widget',
  product: 'widgets',
};
const gadgets: EnglishOpenApiDefinition = {
  ...base,
  url: '/en/api-reference/api-ref/gadgets/archive',
  title: 'Archive a gadget',
  operationId: 'archive-gadget',
  product: 'gadgets',
};

const docsHits = [
  {
    objectID: 'mention',
    objectType: 'docs',
    title: 'Archiving guide',
    url: '/en/widgets/archiving',
  },
  {
    objectID: 'hosted',
    objectType: 'openapi',
    section_id: 'archive-widget',
    title: 'Archive a widget',
    url: widgets.url,
  },
];
const apiHits = [
  {
    objectID: 'sdk',
    hierarchy: { lvl0: 'API Reference ❯ widget-sdk', lvl1: 'archive' },
    product: 'widget-sdk',
    url: 'https://api-ref.agora.io/en/widget-sdk/web/archive.html',
  },
];

function client(
  rankingV2: boolean,
  locale = 'en',
  product?: string,
  hits = docsHits,
) {
  const searchForHits = vi.fn().mockResolvedValue({
    results: [{ hits }, { hits: apiHits }],
  });
  vi.mocked(liteClient).mockReturnValue({ searchForHits } as never);
  return createAlgoliaDocsClient({
    apiReferenceIndexName: 'api',
    appId: 'test',
    indexName: 'docs',
    locale,
    rankingV2,
    searchApiKey: 'test',
    ...(product ? { scope: { field: 'product', value: product } } : {}),
  });
}

describe.each([false, true])('OpenAPI exact lookup (rankingV2=%s)', (v2) => {
  beforeEach(() => {
    vi.mocked(loadEnglishOpenApiLookup).mockReset();
    vi.mocked(loadEnglishOpenApiLookup).mockResolvedValue(
      createEnglishOpenApiLookup([widgets, gadgets]),
    );
  });

  it('opens every shared definition first and keeps the other results in order', async () => {
    const plain = await client(v2).search('archive');
    const results = await client(v2).search('post /v9/widgets/{id}/archive');
    expect(results.slice(0, 2).map((result) => result.url)).toEqual([
      gadgets.url,
      widgets.url,
    ]);
    expect(results[0]).toMatchObject({
      objectType: 'openapi',
      title: 'Archive a gadget',
    });
    // The hosted hit opens at the canonical URL, not its section anchor.
    expect(results[1]).toMatchObject({
      url: widgets.url,
      title: widgets.title,
      objectType: 'openapi',
    });
    const rest = (list: { url: string }[]) =>
      list
        .map((result) => result.url.split('#')[0])
        .filter((url) => url !== widgets.url && url !== gadgets.url);
    expect(rest(results)).toEqual(rest(plain));
  });

  it('opens an operation page for a partial query without treating its ID as a heading', async () => {
    const urls = async (id: string, locale = 'en') => {
      const hits = [{ ...docsHits[1], section_id: id }];
      const results = await client(v2, locale, undefined, hits).search(
        'archive',
      );
      return results.map((item) => item.url);
    };
    expect(await urls(widgets.operationId)).toContain(widgets.url);
    expect(await urls('parameters-path')).toContain(
      `${widgets.url}#parameters-path`,
    );
    expect(await urls(gadgets.operationId)).toContain(
      `${widgets.url}#${gadgets.operationId}`,
    );
    expect(await urls(widgets.operationId, 'zh-CN')).toContain(
      `${widgets.url}#${widgets.operationId}`,
    );
    vi.mocked(loadEnglishOpenApiLookup).mockResolvedValue(undefined);
    expect(await urls(widgets.operationId)).toContain(
      `${widgets.url}#${widgets.operationId}`,
    );
  });

  it('applies the selected product to shared identities', async () => {
    const results = await client(v2, 'en', 'widgets').search(
      'POST /v9/widgets/{id}/archive',
    );
    expect(results[0]?.url).toBe(widgets.url);
    expect(results.map((result) => result.url)).not.toContain(gadgets.url);
  });

  it('leaves results unchanged without the catalog or for other locales', async () => {
    const urls = async (locale: string) =>
      (await client(v2, locale).search('Archive a gadget')).map(
        (result) => result.url,
      );
    expect(await urls('en')).toContain(gadgets.url);
    vi.mocked(loadEnglishOpenApiLookup).mockResolvedValue(undefined);
    expect(await urls('en')).not.toContain(gadgets.url);
    vi.mocked(loadEnglishOpenApiLookup).mockClear();
    expect(await urls('zh-CN')).not.toContain(gadgets.url);
    expect(loadEnglishOpenApiLookup).not.toHaveBeenCalled();
  });
});
