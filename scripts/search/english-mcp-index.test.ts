import { expect, it, vi } from 'vitest';
import {
  readEnglishMcpQuestions,
  searchEnglishIndex,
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
  const questions = await readEnglishMcpQuestions();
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
