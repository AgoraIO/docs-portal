import { describe, expect, it } from 'vitest';
import {
  createEnglishOpenApiLookup,
  type EnglishOpenApiDefinition,
  promoteOpenApiDefinitions,
} from './english-openapi-lookup';

function definition(
  values: Partial<EnglishOpenApiDefinition> &
    Pick<EnglishOpenApiDefinition, 'url' | 'title' | 'operationId'>,
): EnglishOpenApiDefinition {
  return {
    method: 'GET',
    path: '/v9/widgets',
    product: 'widgets',
    tab: 'api-reference',
    platform: [],
    breadcrumbs: ['Reference', 'Widgets'],
    ...values,
  };
}

// Synthetic products that no published lane uses.
const list = definition({
  url: '/en/api-reference/api-ref/widgets/list',
  title: 'List widgets',
  operationId: 'list-widgets',
  platform: ['web'],
});
const gadgetList = definition({
  url: '/en/api-reference/api-ref/gadgets/list',
  title: 'List widgets',
  operationId: 'gadget-list',
  path: '/v9/gadgets',
  product: 'gadgets',
});
const create = definition({
  url: '/en/api-reference/api-ref/widgets/create',
  title: 'Create a widget',
  operationId: 'create-widget',
  method: 'POST',
});
const mirror = definition({
  url: '/en/api-reference/api-ref/gadgets/mirror',
  title: 'Mirror widgets',
  operationId: 'mirror',
  method: 'POST',
  product: 'gadgets',
});
const lookup = createEnglishOpenApiLookup([list, gadgetList, create, mirror]);

describe('createEnglishOpenApiLookup', () => {
  it('resolves a complete title, operation ID or method and path', () => {
    expect(lookup('Create a widget')).toEqual([create]);
    expect(lookup('  create-widget ')).toEqual([create]);
    expect(lookup('create-WIDGET')).toEqual([]);
    expect(lookup('GET /v9/Widgets')).toEqual([]);
    expect(lookup('post   /v9/widgets')).toEqual([mirror, create]);
    expect(lookup('GET /v9/widgets')).toEqual([list]);
  });

  it('returns every definition that shares an identity', () => {
    expect(lookup('List widgets')).toEqual([gadgetList, list]);
  });

  it('does not treat partial identities as exact', () => {
    for (const query of ['/v9/widgets', 'widgets', 'Create', 'POST', 'list'])
      expect(lookup(query)).toEqual([]);
  });

  it('narrows shared identities to the selected product, tab and platform', () => {
    const scope = { field: 'product' as const, value: 'gadgets' };
    expect(lookup('List widgets', { scope })).toEqual([gadgetList]);
    expect(lookup('POST /v9/widgets', { scope })).toEqual([mirror]);
    expect(lookup('List widgets', { platform: 'web' })).toEqual([list]);
    expect(
      lookup('List widgets', {
        scope: { field: 'tab', value: 'api-reference' },
      }),
    ).toHaveLength(2);
    expect(
      lookup('List widgets', { scope: { field: 'tab', value: 'guides' } }),
    ).toEqual([]);
  });
});

describe('promoteOpenApiDefinitions', () => {
  const results = [
    { url: '/en/widgets/guide', title: 'Guide' },
    {
      url: `${create.url}#create-widget`,
      title: 'Previous release title',
    },
    { url: 'https://api-ref.agora.io/en/widget-sdk/web', title: 'Widget' },
  ];

  it('opens exact definitions first at their canonical URL', () => {
    const promoted = promoteOpenApiDefinitions(
      results,
      [create, mirror],
      'POST /v9/widgets',
    );
    expect(promoted.map((result) => result.url)).toEqual([
      create.url,
      mirror.url,
      '/en/widgets/guide',
      'https://api-ref.agora.io/en/widget-sdk/web',
    ]);
    // The current published title wins even when the index is stale.
    expect(promoted[0]).toMatchObject({
      title: create.title,
      titleExactMatch: false,
    });
    expect(promoted[1]).toMatchObject({
      content: 'Mirror widgets',
      objectType: 'openapi',
      path: ['Reference', 'Widgets'],
      recordKind: 'rest-api',
      snippet: 'POST /v9/widgets',
      title: 'Mirror widgets',
    });
  });

  it('keeps the fallback order without an exact definition', () => {
    expect(promoteOpenApiDefinitions(results, [], 'unknown')).toEqual(results);
  });
});
