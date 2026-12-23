// The CN dialog and full search page normally call a separate search service.
// Use the portal's local Orama client and its existing CN result format.
import { readStaticDocsSearchIndex } from '../../src/lib/docs-search-index';
import { getCnSearchFamily } from '../../src/lib/search/cn-search-family';
import { groupSearchSections } from '../../src/lib/search/cn-search-page';
import { normalizeMeilisearchHit } from '../../src/lib/search/meilisearch-client';
import { createOramaDocsClient } from '../../src/lib/search/orama-client';

let index;
export async function search(params) {
  index ??= readStaticDocsSearchIndex('zh-CN');
  const pages = await index;
  const facets = { platform: {}, product: {} };
  for (const page of pages) {
    for (const platform of page.platform ?? []) {
      facets.platform[platform] = (facets.platform[platform] ?? 0) + 1;
    }
    if (page.product) {
      facets.product[page.product] = (facets.product[page.product] ?? 0) + 1;
    }
  }
  const field = params.has('product') ? 'product' : 'tab';
  const client = createOramaDocsClient({
    pages,
    platform: params.get('platform') || undefined,
    scope: params.has(field) ? { field, value: params.get(field) } : undefined,
  });
  const hits = await client.search(params.get('q') ?? '');
  const groups = groupSearchSections(
    hits.map((hit) =>
      normalizeMeilisearchHit({
        ...hit,
        pageTitle: hit.title,
        sectionTitle: hit.title,
        headingPath: hit.path.filter((label) => label !== '{flat}'),
        docType: hit.objectType === 'openapi' ? 'openapi' : 'docs',
        locale: 'zh-CN',
      }),
    ),
  ).filter(
    (group) =>
      params.get('type') === 'all' ||
      params.get('type') === getCnSearchFamily(group),
  );
  return { groups, facets, totalHits: groups.length, page: 1, totalPages: 1 };
}
