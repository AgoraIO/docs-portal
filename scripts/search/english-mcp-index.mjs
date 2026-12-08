import englishMcpQuestions from './fixtures/english-mcp-questions.json' with {
  type: 'json',
};

export { englishMcpQuestions };

import {
  isEnglishMcpRequirement,
  scoreEnglishMcpQuery,
} from './english-mcp-replay-result.mjs';

export const englishMcpAttributes = [
  'title',
  'url',
  'section',
  'product',
  'platform',
  'tab',
];

export async function searchEnglishIndex(client, indexName, row) {
  const facetFilters = Object.entries(row.facets ?? {}).map(([name, values]) =>
    values.map((value) => name + ':' + value.replace(/^-/, '\\-')),
  );
  const result = await client.searchSingleIndex({
    indexName,
    searchParams: {
      query: row.query,
      facetFilters,
      hitsPerPage: 20,
      attributesToRetrieve: englishMcpAttributes,
      analytics: false,
      clickAnalytics: false,
    },
  });
  return result.hits;
}

export async function verifyEnglishMcpIndex(client, indexName) {
  const { loadEnglishOpenApiContractCases } = await import(
    './english-openapi-contract.ts'
  );
  const checks = [
    ...englishMcpQuestions.filter(
      (row) =>
        isEnglishMcpRequirement(row) || row.baselinePass || row.baselineRawTop,
    ),
    ...(await loadEnglishOpenApiContractCases(true)),
  ];
  const failures = [];
  for (const row of checks) {
    let hits;
    try {
      hits = await searchEnglishIndex(client, indexName, row);
    } catch (error) {
      throw new Error('Native English index request failed for ' + row.id, {
        cause: error,
      });
    }
    const result = scoreEnglishMcpQuery(row, hits);
    if (result.regression || (result.blocker && result.status !== 'pass'))
      failures.push(row.id);
  }
  if (failures.length)
    throw new Error(
      'English MCP candidate checks failed: ' + failures.join(', '),
    );
}
