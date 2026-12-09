import { expect, it, vi } from 'vitest';
import clientQueries from './fixtures/english-mcp-client-queries.json';
import monitorQuestions from './fixtures/english-mcp-monitor-questions.json';
import {
  englishMcpQuestions,
  searchEnglishIndex,
  verifyEnglishMcpIndex,
} from './english-mcp-index.mjs';

it('sends one unchanged query with strict facets and native ranking defaults', async () => {
  const searchSingleIndex = vi.fn().mockResolvedValue({ hits: [] });
  const query = 'Can I use Prism for a second instrument?';
  await searchEnglishIndex({ searchSingleIndex }, 'english-test', {
    query,
    facets: { product: ['alpha', 'beta'], platform: ['web'] },
  });
  expect(searchSingleIndex).toHaveBeenCalledTimes(1);
  const { indexName, searchParams } = searchSingleIndex.mock.calls[0][0];
  expect(indexName).toBe('english-test');
  expect(searchParams).toEqual({
    query,
    hitsPerPage: 20,
    attributesToRetrieve: [
      'title',
      'url',
      'section',
      'product',
      'platform',
      'tab',
    ],
    facetFilters: [['product:alpha', 'product:beta'], ['platform:web']],
    analytics: false,
    clickAnalytics: false,
  });
});

it('keeps observed ambiguous questions separate from scored release requirements', async () => {
  const questions = englishMcpQuestions;
  expect(new Set(questions.map((row: { id: string }) => row.id)).size).toBe(
    questions.length,
  );
  for (const row of questions) {
    if (row.group === 'holdout-ambiguous')
      expect(
        Boolean(row.blocker || row.baselinePass || row.baselineRawTop),
      ).toBe(false);
    for (const facet of Object.keys(row.facets ?? {}))
      expect(['product', 'platform', 'tab']).toContain(facet);
  }
});

it('rejects a native candidate when a frozen question misses without a baseline', async () => {
  const blind = englishMcpQuestions.find(
    (row) => row.group === 'fresh-blind' && !row.baselinePass && !row.blocker,
  );
  expect(blind).toBeDefined();
  const searchSingleIndex = vi.fn().mockResolvedValue({ hits: [] });
  await expect(
    verifyEnglishMcpIndex({ searchSingleIndex }, 'english-test'),
  ).rejects.toThrow(blind?.id);
});

it('pairs each client replay with one original and two distinct keyword queries', () => {
  const questions = [...englishMcpQuestions, ...monitorQuestions];
  const originals = new Map(questions.map((row) => [row.id, row.query]));
  expect(originals.size).toBe(questions.length);
  expect(new Set(clientQueries.map((row) => row.id)).size).toBe(
    clientQueries.length,
  );
  for (const row of clientQueries) {
    expect(row.query).toBe(originals.get(row.id));
    expect(row.variations).toHaveLength(2);
    expect(
      new Set(row.variations.map((text) => text.trim().toLowerCase())).size,
    ).toBe(row.variations.length);
    expect(row.variations.every((text) => text.trim().length > 0)).toBe(true);
  }
});
