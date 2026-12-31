import type { DocsPagePayload, DocsRedirectPayload } from './docs-page.server';
import type { DocsSidebarNode } from './docs-tree';
import { sharedArticleLink, sharedBuildEntry } from './shared-articles';

const productPathPattern =
  /^\/en\/(?:ai(?:\/[\w-]+)*|realtime-media(?:\/[\w-]+)+)$/;

export function getProductSidebarSource(value: unknown) {
  return typeof value === 'string' && productPathPattern.test(value)
    ? value
    : undefined;
}

export function productOrigin(path: string, query?: string) {
  if (!path?.startsWith('/en/api-reference/')) return;
  const search = new URLSearchParams(query);
  const from = getProductSidebarSource(search.get('from'));
  if (!from) return;
  return { from, fromScope: search.get('fromScope') ?? undefined };
}

export async function withProductSidebar(
  api: DocsPagePayload,
  from: string | undefined,
  loadProduct: (input: {
    locale: string;
    tab: string;
    slugSegments: string[];
  }) => Promise<DocsPagePayload | DocsRedirectPayload | null>,
  fromScope?: string,
): Promise<DocsPagePayload> {
  if (
    api.activeTab !== 'api-reference' ||
    !api.activePath.startsWith('/en/api-reference/') ||
    !from
  )
    return api;
  // A Build link uses the original article's navigation, including its
  // breadcrumb and neighbours. Only the approved mapping can select it.
  const entry = sharedBuildEntry(api.activePath, from, fromScope);
  const origin = entry ?? from;
  const [locale, tab, ...slugSegments] = origin.slice(1).split('/');
  const product = await loadProduct({ locale, tab, slugSegments });
  if (!product || 'redirectUrl' in product || product.activePath !== origin)
    return api;

  if (
    entry &&
    product.body.kind === 'mdx' &&
    product.contentPath === api.contentPath
  ) {
    function mapActiveEntry(node: DocsSidebarNode): DocsSidebarNode {
      if (node.type === 'section')
        return { ...node, children: node.children.map(mapActiveEntry) };
      return node.url === entry
        ? { ...node, ...sharedArticleLink(node.url) }
        : node;
    }
    return {
      ...api,
      activeTab: product.activeTab,
      sidebar: product.sidebar.map(mapActiveEntry),
      sidebarHeader: product.sidebarHeader,
      breadcrumb: product.breadcrumb,
      navigation: product.navigation,
      body: product.body,
    };
  }

  // Only restore this product if its REST menu actually contains the destination.
  function ownsPage(nodes: DocsSidebarNode[]): boolean {
    return nodes.some((node) =>
      node.type === 'section'
        ? ownsPage(node.children)
        : node.search?.from === from &&
          node.url.split('#', 1)[0] === api.activePath,
    );
  }
  if (!ownsPage(product.sidebar)) return api;
  return {
    ...api,
    activeTab: product.activeTab,
    sidebar: product.sidebar,
    sidebarHeader: product.sidebarHeader,
  };
}
