import { readFile } from 'node:fs/promises';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';

export const englishMcpAttributes = [
  'title',
  'url',
  'section',
  'product',
  'platform',
  'tab',
];

export async function readEnglishMcpQuestions() {
  return JSON.parse(
    await readFile(
      new URL('./fixtures/english-mcp-questions.json', import.meta.url),
      'utf8',
    ),
  );
}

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
  const checks = (await readEnglishMcpQuestions()).filter(
    (row) => row.blocker || row.baselinePass || row.baselineRawTop,
  );
  const failures = [];
  for (const row of checks) {
    const result = scoreEnglishMcpQuery(
      row,
      await searchEnglishIndex(client, indexName, row),
    );
    if (result.regression || (row.blocker && result.status !== 'pass'))
      failures.push(row.id);
  }
  if (failures.length)
    throw new Error(
      'English MCP candidate checks failed: ' + failures.join(', '),
    );
}
