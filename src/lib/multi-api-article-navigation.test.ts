import { describe, expect, it } from 'vitest';
import { loadDocsPagePayload } from './docs-page.server';
import type { DocsSidebarNode } from './docs-tree';

function leaves(
  nodes: DocsSidebarNode[],
): Extract<DocsSidebarNode, { type: 'page' }>[] {
  return nodes.flatMap((node) =>
    node.type === 'page' ? [node] : leaves(node.children),
  );
}

const articles = [
  ['media-pull', '/en/realtime-media/media-pull'],
  ['media-push', '/en/realtime-media/media-push'],
  [
    'agora-analytics/analytics-rest-api',
    '/en/realtime-media/agora-analytics/product-overview',
  ],
  [
    'flexible-classroom/classroom-rest-api',
    '/en/realtime-media/flexible-classroom/product-overview',
  ],
  ['console/solutions-agora-console-rest-api', undefined],
  ['whiteboard/room-management', '/en/realtime-media/whiteboard'],
  ['broadcast-streaming/domain-names', undefined],
] as const;

async function load(url: string) {
  const [locale, tab, ...slugs] = url.slice(1).split('/');
  const payload = await loadDocsPagePayload(locale, tab, slugs);
  if (!payload || 'redirectUrl' in payload) throw new Error(`Missing ${url}`);
  return payload;
}

describe('multiple REST APIs remain in one article', () => {
  it.each(articles)(
    'keeps %s as one article in reference and product sidebars',
    async (article, product) => {
      const url = `/en/api-reference/api-ref/${article}`;
      const reference = await load(url);
      for (const payload of [
        reference,
        ...(product ? [await load(product)] : []),
      ]) {
        const links = leaves(payload.sidebar).filter(
          (node) => node.url.split('#')[0] === url,
        );
        expect(links.map((node) => node.url)).toEqual([url]);
        expect(links[0]).not.toHaveProperty('method');
        if (product && payload.activePath === product)
          expect(links[0].search?.from).toBe(product);
      }
      expect(
        reference.toc.filter((item) => item.depth === 2).length,
      ).toBeGreaterThan(1);
      expect(reference.sidebarHeader?.backHref).toBe('/en/api-reference');
    },
  );
});
