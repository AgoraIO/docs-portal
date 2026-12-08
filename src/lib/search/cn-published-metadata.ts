import type { DocsSidebarNode } from '../docs-tree';
import { toCnPublicSearchUrl } from './cn-search-urls.mjs';

type PublishedSidebarNode = Pick<DocsSidebarNode, 'type' | 'title' | 'url'> & {
  children?: readonly PublishedSidebarNode[];
};

/** Read the same maintained navigation and applicability that the page publishes. */
export function getPublishedCnSearchMetadata(payload: {
  activePath: string;
  searchProducts?: string[];
  sidebar?: readonly PublishedSidebarNode[];
}) {
  const target = toCnPublicSearchUrl(payload.activePath);
  const find = (nodes: typeof payload.sidebar): string | undefined => {
    for (const node of nodes ?? []) {
      if (node.url && toCnPublicSearchUrl(node.url) === target)
        return node.title;
      if (node.children) {
        const title = find(node.children);
        if (title) return title;
      }
    }
  };
  const navigationTitle = find(payload.sidebar);
  return {
    ...(payload.searchProducts?.length
      ? { searchProducts: payload.searchProducts }
      : {}),
    ...(navigationTitle ? { navigationTitle } : {}),
  };
}
