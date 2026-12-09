import { englishPath, matchesScope } from './corpus.mjs';

export function createQuestionSearch({ corpus, rank, searchHosted }) {
  return async (query, filters = {}) => {
    const ranked = await rank(query, filters);
    const wanted = new Map();
    for (const hit of ranked) {
      const route = englishPath(hit.url);
      if (
        route &&
        matchesScope(hit, filters) &&
        corpus.namesMatch(query, hit.product) &&
        !wanted.has(route)
      )
        wanted.set(route, hit);
      if (wanted.size === 4) break;
    }
    // One vendor call carries the unchanged question and up to four published routes.
    // A route lookup identifies the record even when several pages share its title.
    const facets = Object.fromEntries(
      Object.entries(filters).map(([k, v]) => ['facet_' + k, v]),
    );
    const queries = [
      { query, ...facets },
      ...Array.from(wanted, ([route, hit]) => ({
        query: route,
        ...facets,
        facet_product: [hit.product],
        facet_tab: [hit.tab],
      })),
    ];
    const live = await searchHosted(queries);
    const hits = [];
    for (const [route, candidate] of wanted) {
      const record = live.find(
        (r) =>
          englishPath(r.url) === route &&
          r.product === candidate.product &&
          r.tab === candidate.tab &&
          matchesScope(r, filters),
      );
      if (!record) continue;
      hits.push({
        title: record.title,
        url: new URL(record.url, 'https://docs.agora.io').href,
        product: record.product,
        tab: record.tab,
        platform: record.platform ?? [],
        ...(record.description ? { description: record.description } : {}),
      });
    }
    return hits;
  };
}
