import { describe, expect, it } from 'vitest';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';
import {
  englishOpenApiContractCases,
  englishOpenApiDefinitions,
  englishOpenApiPublicationScopeCases,
  loadEnglishOpenApiContractCases,
  type OpenApiCatalogLane,
} from './english-openapi-contract';

// Fictitious lanes. None of these names exist in the published catalog.
function lane(
  id: string,
  operations: [string, string, string, string, string][],
): OpenApiCatalogLane {
  return {
    lane: {
      id,
      routePrefix: `api-reference/api-ref/${id}`,
      operations: Object.fromEntries(
        operations.map(([operationId, routeLeaf, title]) => [
          operationId,
          { routeLeaf, title: { en: title, 'zh-CN': title } },
        ]),
      ),
    },
    operations: operations.map(([operationId, , , method, path]) => ({
      operationId,
      method: method as 'GET',
      path,
    })),
  };
}

const base = 'https://docs.agora.io/en/api-reference/api-ref';
const definitions = englishOpenApiDefinitions([
  lane('kettle', [
    ['brew-tea', 'brew', 'Brew a pot', 'POST', '/v1/pots/{pot}/brew'],
    ['list-pots', 'list', 'List pots', 'GET', '/v1/pots'],
    ['get-Widget', 'upper', 'Spin  Gadget', 'GET', '/Widget'],
    ['get-widget', 'lower', 'spin gadget', 'GET', '/widget'],
  ]),
  lane('teapot', [['pour-tea', 'pour', 'List pots', 'GET', '/v1/pots']]),
]);
// The product facet differs from the lane ID on purpose.
const product = (url: string) =>
  url.includes('/teapot/') ? 'tea-service' : 'kettle-service';
const cases = englishOpenApiContractCases(definitions, product);
const byId = (id: string) => {
  const row = cases.find((item) => item.id === id);
  if (!row) throw new Error(`No case ${id}`);
  return row;
};
const hit = (url: string, facet = 'kettle-service') => ({
  url,
  product: facet,
});

describe('English OpenAPI contract cases', () => {
  it('generates each original title, operation ID and method-path form', () => {
    expect(byId('openapi:Brew a pot')).toEqual({
      id: 'openapi:Brew a pot',
      group: 'openapi-exact',
      query: 'Brew a pot',
      expectedUrls: [`${base}/kettle/brew`],
      maxRank: 1,
      blocker: true,
    });
    expect(byId('openapi:brew-tea').expectedUrls).toEqual([
      `${base}/kettle/brew`,
    ]);
    expect(byId('openapi:POST /v1/pots/{pot}/brew').expectedUrls).toEqual([
      `${base}/kettle/brew`,
    ]);
  });

  it('matches titles without case but operation IDs and paths exactly', () => {
    const both = [`${base}/kettle/lower`, `${base}/kettle/upper`];
    expect(byId('openapi:Spin Gadget').expectedUrls).toEqual(both);
    expect(byId('openapi:spin gadget').expectedUrls).toEqual(both);
    expect(byId('openapi:get-Widget').expectedUrls).toEqual([
      `${base}/kettle/upper`,
    ]);
    expect(byId('openapi:get-widget').expectedUrls).toEqual([
      `${base}/kettle/lower`,
    ]);
    expect(byId('openapi:GET /Widget').expectedUrls).toEqual([
      `${base}/kettle/upper`,
    ]);
    expect(byId('openapi:GET /widget').expectedUrls).toEqual([
      `${base}/kettle/lower`,
    ]);
  });

  it('adds one product case for each product of a shared identity', () => {
    expect(byId('openapi:List pots')).toMatchObject({
      expectedUrls: [`${base}/kettle/list`, `${base}/teapot/pour`],
      maxRank: 2,
      requireAll: true,
    });
    expect(byId('openapi:tea-service:GET /v1/pots')).toMatchObject({
      query: 'GET /v1/pots',
      facets: { product: ['tea-service'] },
      expectedUrls: [`${base}/teapot/pour`],
      maxRank: 1,
    });
    expect(cases.filter((row) => row.facets)).toHaveLength(4);
    // Without published product data, no scope case is generated.
    expect(
      englishOpenApiContractCases(definitions).some((row) => row.facets),
    ).toBe(false);
  });

  it('rejects catalog entries that cannot identify a published definition', () => {
    const broken = lane('broken', [
      ['ghost', 'ghost', 'Ghost operation', 'GET', '/ghost'],
      ['untitled', 'untitled', ' ', 'GET', '/untitled'],
    ]);
    broken.operations = broken.operations.filter(
      (item) => item.operationId !== 'ghost',
    );
    expect(() => englishOpenApiDefinitions([broken])).toThrow(
      /broken\/ghost: the published operation has 0 source definitions[\s\S]*broken\/untitled: the published operation has no title/,
    );
  });
});

describe('scoring with the question scorer', () => {
  it('requires a unique identity to open its definition first', () => {
    const row = byId('openapi:Brew a pot');
    expect(
      scoreEnglishMcpQuery(row, [
        hit('/en/api-reference/api-ref/kettle/brew#request-body'),
        hit('/en/guides/brewing'),
      ]).status,
    ).toBe('pass');
    expect(
      scoreEnglishMcpQuery(row, [
        hit('/en/guides/brewing'),
        hit('/en/api-reference/api-ref/kettle/brew'),
      ]),
    ).toMatchObject({ status: 'miss', failure: 'rank', rank: 2 });
    expect(
      scoreEnglishMcpQuery(row, [
        hit('/en/api-reference/api-ref/kettle/brew-legacy'),
      ]).failure,
    ).toBe('destination-not-retrieved');
  });

  it('requires every shared definition among the leading distinct results', () => {
    const row = byId('openapi:List pots');
    const kettle = hit('/en/api-reference/api-ref/kettle/list');
    const teapot = hit(`${base}/teapot/pour`, 'tea-service');
    const other = hit('/en/api-reference/api-ref/kettle/brew');
    expect(
      scoreEnglishMcpQuery(row, [teapot, kettle, kettle, other]).status,
    ).toBe('pass');
    expect(scoreEnglishMcpQuery(row, [kettle, other, teapot])).toMatchObject({
      status: 'miss',
      failure: 'rank',
      rank: 3,
    });
    expect(scoreEnglishMcpQuery(row, [kettle, kettle])).toMatchObject({
      status: 'miss',
      failure: 'destination-not-retrieved',
    });
  });

  it('fails a product case when a result is outside the product', () => {
    const row = byId('openapi:tea-service:GET /v1/pots');
    expect(
      scoreEnglishMcpQuery(row, [hit(`${base}/teapot/pour`, 'tea-service')])
        .status,
    ).toBe('pass');
    expect(
      scoreEnglishMcpQuery(row, [
        hit(`${base}/teapot/pour`, 'tea-service'),
        hit('/en/api-reference/api-ref/kettle/list'),
      ]).failure,
    ).toBe('scope');
  });
});

describe('published English catalog', () => {
  it('generates unique cases with published product scope', async () => {
    const published = await loadEnglishOpenApiContractCases();
    expect(published.length).toBeGreaterThan(0);
    expect(new Set(published.map((row) => row.id)).size).toBe(published.length);
    for (const row of published) {
      expect(row.maxRank).toBe(row.expectedUrls.length);
      for (const url of row.expectedUrls)
        expect(url).toMatch(/^https:\/\/docs\.agora\.io\/en\/api-reference\//);
    }
    const scoped = published.filter((row) => row.facets);
    expect(scoped.length).toBeGreaterThan(0);
    for (const row of scoped)
      expect(byQuery(published, row.query).requireAll).toBe(true);
  }, 120_000);
});

function byQuery(rows: { id: string; query: string }[], query: string) {
  return rows.find((row) => row.id === `openapi:${query}`) as {
    requireAll?: boolean;
  };
}

it('uses both publication facets for every current title and retains shared titles', () => {
  const definitions = [
    {
      title: 'Start run',
      url: 'https://docs.agora.io/a',
      product: 'one',
      tab: 'api-reference',
    },
    {
      title: 'Start run',
      url: 'https://docs.agora.io/b',
      product: 'one',
      tab: 'api-reference',
    },
    {
      title: 'Start run',
      url: 'https://docs.agora.io/c',
      product: 'two',
      tab: 'api-reference',
    },
  ];
  const [first, second] = englishOpenApiPublicationScopeCases(definitions);
  expect(first.facets).toEqual({ product: ['one'], tab: ['api-reference'] });
  expect(first.expectedUrls).toEqual([definitions[0].url, definitions[1].url]);
  expect(first.requireAll).toBe(true);
  expect(second.expectedUrls).toEqual([definitions[2].url]);
  expect(
    scoreEnglishMcpQuery(second, [
      { url: definitions[2].url, product: 'legacy-rest', tab: 'api-reference' },
    ]).failure,
  ).toBe('scope');
  expect(
    scoreEnglishMcpQuery(second, [
      { url: definitions[2].url, product: 'two', tab: 'api-reference' },
    ]).status,
  ).toBe('pass');
  expect(() =>
    englishOpenApiPublicationScopeCases([{ ...definitions[0], product: '' }]),
  ).toThrow();
});
