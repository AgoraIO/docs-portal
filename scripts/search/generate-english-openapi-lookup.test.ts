import { expect, it } from 'vitest';
import { createEnglishOpenApiLookup } from '../../src/lib/search/english-openapi-lookup';
import { loadEnglishOpenApiContractCases } from './english-openapi-contract';
import { getEnglishOpenApiLookupDefinitions } from './generate-english-openapi-lookup';

it('opens every published operation at its scoped canonical URL', async () => {
  const [catalog, cases] = await Promise.all([
    getEnglishOpenApiLookupDefinitions(),
    loadEnglishOpenApiContractCases(),
  ]);
  const lookup = createEnglishOpenApiLookup(catalog);
  expect(cases.length).toBeGreaterThan(0);
  for (const row of cases) {
    const expected = row.expectedUrls
      .map((url) => new URL(url, 'https://docs.agora.io').pathname)
      .sort();
    const product = row.facets?.product[0];
    const matches = lookup(
      row.query,
      product ? { scope: { field: 'product', value: product } } : undefined,
    );
    expect(matches.map((item) => item.url).sort(), row.query).toEqual(expected);
    for (const product of new Set(matches.map((item) => item.product))) {
      expect(
        lookup(row.query, { scope: { field: 'product', value: product } })
          .map((item) => item.url)
          .sort(),
      ).toEqual(
        matches
          .filter((item) => item.product === product)
          .map((item) => item.url)
          .sort(),
      );
    }
  }
}, 30000);
