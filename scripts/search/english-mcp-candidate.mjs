import { englishMcpPagePath } from './english-mcp-replay-result.mjs';

// Read-only experiment. Production Algolia Public MCP does not execute this module.
const headingFields = ['title', 'description', 'section'];

function normalizeTitle(text) {
  return ((text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
}

export function selectEnglishPages(query, results) {
  const [headings, body, broad] = results;
  const input = ` ${normalizeTitle(query)} `;
  const named =
    body.hits.find((hit) => {
      const title = normalizeTitle(hit.title);
      return title && input.includes(` ${title} `);
    }) ??
    headings.hits.find(
      (hit) => normalizeTitle(hit.title) === input.trim() && input.trim(),
    );
  // A single common word can match an unrelated heading after Algolia relaxes a query.
  const supportedHeadings = headings.hits.filter(
    (hit) => hit._rankingInfo.nbExactWords >= 2,
  );
  if (!named && !supportedHeadings.length && !body.hits.length) return [];

  const pages = new Map();
  for (const hit of [
    named,
    supportedHeadings[0],
    body.hits[0],
    ...broad.hits.filter((hit) => hit._rankingInfo.nbExactWords >= 2),
    ...body.hits,
    ...supportedHeadings,
  ]) {
    if (!hit) continue;
    const page = englishMcpPagePath(hit.url);
    if (!pages.has(page)) pages.set(page, hit);
  }
  return [...pages.values()];
}

export async function searchEnglishCandidate(
  client,
  indexName,
  query,
  facets = {},
) {
  const facetFilters = Object.entries(facets).map(([name, values]) =>
    values.map((value) => `${name}:${value.replace(/^-/, '\\-')}`),
  );
  const common = {
    indexName,
    query,
    distinct: 1,
    hitsPerPage: 20,
    attributesToRetrieve: [
      'title',
      'url',
      'section',
      'product',
      'platform',
      'tab',
    ],
    analytics: false,
    clickAnalytics: false,
    facetFilters,
    minWordSizefor1Typo: 5,
    getRankingInfo: true,
  };
  const { results } = await client.search({
    requests: [
      {
        ...common,
        restrictSearchableAttributes: headingFields,
        removeStopWords: ['en'],
        removeWordsIfNoResults: 'allOptional',
      },
      { ...common, typoTolerance: false, removeStopWords: ['en'] },
      { ...common, naturalLanguages: ['en'] },
    ],
  });
  return selectEnglishPages(query, results);
}
