import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCorpus } from './corpus.mjs';
import { createQuestionSearch } from './question-search.mjs';

const document = {
  locale: 'en',
  page_id: 'guide',
  url: '/en/optics/calibrate',
  page_title: 'Calibration',
  title: 'Calibration',
  content: 'The Lumina reader calibrates the lens.',
  product: 'optics',
  tab: 'guides',
  platform: ['web'],
};
test('forwards the original question, confirms the published route and preserves the platform filter', async () => {
  const corpus = buildCorpus([document]);
  try {
    const query = 'Can I calibrate the Lumina reader?',
      filters = { platform: ['web'] };
    let sent;
    const search = createQuestionSearch({
      corpus,
      rank: async () => [document],
      searchHosted: async (queries) => {
        sent = queries;
        return [document];
      },
    });
    assert.equal(
      (await search(query, filters))[0].url,
      'https://docs.agora.io' + document.url,
    );
    assert.deepEqual(sent, [
      { query, facet_platform: ['web'] },
      {
        query: document.url,
        facet_platform: ['web'],
        facet_product: ['optics'],
        facet_tab: ['guides'],
      },
    ]);
    assert.deepEqual(
      await search('Can I calibrate the Norvin reader?', filters),
      [],
    );
  } finally {
    corpus.close();
  }
});
test('requires upstream confirmation with the same destination, product, tab and requested platform', async () => {
  const corpus = buildCorpus([document]);
  try {
    for (const change of [
      { url: 'https://example.org' + document.url },
      { url: '/en/other' },
      { url: document.url + '?destination=other' },
      { url: document.url + '#unverified' },
      { product: 'spectroscopy' },
      { platform: ['ios'] },
      { tab: 'api-reference' },
    ]) {
      const search = createQuestionSearch({
        corpus,
        rank: async () => [document],
        searchHosted: async () => [{ ...document, ...change }],
      });
      assert.deepEqual(
        await search('how can I calibrate my reader?', { platform: ['web'] }),
        [],
      );
    }
    assert.throws(() => buildCorpus([{ ...document, locale: 'zh-CN' }]));
    assert.throws(() => buildCorpus([]));
  } finally {
    corpus.close();
  }
});
