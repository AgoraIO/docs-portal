import { describe, expect, it, vi } from 'vitest';
import {
  searchEnglishCandidate,
  selectEnglishPages,
} from './english-mcp-candidate.mjs';

function hit(title: string, url: string, nbExactWords = 2) {
  return { title, url, _rankingInfo: { nbExactWords } };
}

describe('English MCP candidate', () => {
  const guide = hit('Client quickstart', '/en/guide');
  const provider = hit('Example', '/en/provider');
  const partial = hit('Other results', '/en/other', 1);
  it('puts a literal page title before a general heading and deduplicates sections', () => {
    const results = [
      { hits: [guide] },
      { hits: [provider] },
      {
        hits: [
          hit(
            'Example',
            'https://docs.agora.io/en/provider?platform=web#setup',
          ),
          guide,
        ],
      },
    ];
    expect(selectEnglishPages('How do I add Example?', results)).toEqual([
      provider,
      guide,
    ]);
    expect(selectEnglishPages('Examples for basic setup', results)).toEqual([
      guide,
      provider,
    ]);
  });
  it('keeps a relaxed match out when neither headings nor the full question support it', () => {
    expect(
      selectEnglishPages('An unrelated question', [
        { hits: [partial] },
        { hits: [] },
        { hits: [partial] },
      ]),
    ).toEqual([]);
  });
  it('omits a weak relaxed tail even when the leading result is supported', () => {
    expect(
      selectEnglishPages('How do I use Example?', [
        { hits: [guide] },
        { hits: [provider] },
        { hits: [partial] },
      ]),
    ).toEqual([provider, guide]);
  });
  it('does not promote a generic heading title solely because a question contains it', () => {
    const overview = hit('Overview', '/en/unrelated', 1);
    expect(
      selectEnglishPages('Where is the product overview?', [
        { hits: [overview] },
        { hits: [] },
        { hits: [] },
      ]),
    ).toEqual([]);
  });
  it('passes the original question and identical filters to every search', async () => {
    const search = vi.fn().mockResolvedValue({
      results: [{ hits: [] }, { hits: [] }, { hits: [] }],
    });
    await searchEnglishCandidate(
      { search },
      'test_index',
      'An unchanged question?',
      { product: ['alpha'], platform: ['ios', 'android'] },
    );
    const requests = search.mock.calls[0][0].requests;
    expect(requests).toHaveLength(3);
    for (const request of requests) {
      expect(request).toMatchObject({
        query: 'An unchanged question?',
        indexName: 'test_index',
        analytics: false,
        facetFilters: [['product:alpha'], ['platform:ios', 'platform:android']],
      });
    }
  });
});
