import { expect, it } from 'vitest';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';

const row = {
  id: 'test',
  query: 'Where is the guide?',
  group: 'guides',
  expectedUrls: ['/en/guide'],
};
it('records loss of a raw top-three slot even when the distinct page rank still passes', () => {
  const hits = ['one', 'two', 'three'].map((fragment) => ({
    url: `/en/another#${fragment}`,
  }));
  hits.push({ url: 'https://docs.agora.io/en/guide#topic' });
  expect(
    scoreEnglishMcpQuery(
      { ...row, baselinePass: true, baselineRawTop: true },
      hits,
    ),
  ).toMatchObject({ rawRank: 4, rank: 2, status: 'pass', regression: true });
});
it('reports a missing launch requirement separately from a newly lost result', () => {
  expect(scoreEnglishMcpQuery({ ...row, blocker: true }, [])).toMatchObject({
    blocker: true,
    status: 'miss',
    regression: false,
  });
  expect(
    scoreEnglishMcpQuery({ ...row, baselinePass: true }, []),
  ).toMatchObject({ status: 'miss', regression: true });
});
it('checks all returned facets even when the accepted destination ranks first', () => {
  expect(
    scoreEnglishMcpQuery({ ...row, facets: { product: ['alpha'] } }, [
      { url: '/en/guide', product: 'other' },
    ]),
  ).toMatchObject({ rank: 1, status: 'miss', scopeMatches: false });
});

it('keeps external URLs and unrequested platform subpaths separate from an accepted page', () => {
  for (const url of ['https://other.example/en/guide', '/en/guide/android']) {
    expect(scoreEnglishMcpQuery(row, [{ url }]).status).toBe('miss');
  }
});

it('scores monitored full questions without marking relevance misses as launch blockers', () => {
  const blind = { ...row, group: 'fresh-blind' };
  expect(scoreEnglishMcpQuery(blind, [])).toMatchObject({
    status: 'miss',
    blocker: false,
    regression: false,
  });
  expect(scoreEnglishMcpQuery(blind, [{ url: '/en/guide' }])).toMatchObject({
    status: 'pass',
    blocker: false,
  });
});

it('distinguishes missing retrieval, low rank, wrong scope and unrelated results', () => {
  const unrelated = { url: '/en/other' };
  const target = { url: '/en/guide' };
  expect(scoreEnglishMcpQuery(row, [])).toMatchObject({
    hitsReturned: 0,
    failure: 'no-results',
  });
  expect(scoreEnglishMcpQuery(row, [unrelated]).failure).toBe(
    'destination-not-retrieved',
  );
  expect(
    scoreEnglishMcpQuery({ ...row, maxRank: 1 }, [unrelated, target]).failure,
  ).toBe('rank');
  expect(
    scoreEnglishMcpQuery({ ...row, facets: { product: ['first'] } }, [target])
      .failure,
  ).toBe('scope');
  expect(
    scoreEnglishMcpQuery({ ...row, group: 'negative' }, [unrelated]).failure,
  ).toBe('unexpected-results');
  expect(scoreEnglishMcpQuery(row, [target]).failure).toBeUndefined();
});

it('accepts a published title on its platform page and records the actual URL', () => {
  const row = {
    id: 'title:Setup',
    group: 'published-title',
    query: 'Setup',
    expectedUrls: ['/en/guide/setup'],
    expectedPageIds: ['docs:/en/guide/setup'],
    maxRank: 1,
  };
  const hit = { url: '/en/guide/setup/web', page_id: 'docs:/en/guide/setup' };
  expect(scoreEnglishMcpQuery(row, [hit])).toMatchObject({
    status: 'pass',
    rawRank: 1,
    top: [hit.url],
  });
  expect(
    scoreEnglishMcpQuery(row, [{ ...hit, page_id: 'docs:/en/another' }]).status,
  ).toBe('miss');
});
