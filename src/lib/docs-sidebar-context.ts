import type { DocsSidebarHeader } from './docs-nav-scope';
import type { DocsSidebarPageNode } from './docs-tree';

export function isSidebarPageActive(
  node: Pick<DocsSidebarPageNode, 'url' | 'search'>,
  activePath: string,
  activeSearch: Record<string, unknown>,
): boolean {
  if (node.url !== activePath) return false;
  if (node.search?.from === undefined && node.search?.fromScope === undefined) {
    return true;
  }

  const search = new URLSearchParams();
  for (const key of ['from', 'fromScope'] as const) {
    const value = activeSearch[key];
    if (typeof value === 'string') search.set(key, value);
  }
  // Use the same canonical product and scope that generate and reveal the tree.
  const context = parseProductSidebarContext(
    search.toString(),
    activePath.split('/')[1] ?? '',
  );
  return (
    node.search?.from === (context?.pathname ?? activeSearch.from) &&
    node.search?.fromScope ===
      (context ? context.sidebarScope : activeSearch.fromScope)
  );
}

const PRODUCT_TABS = new Set(['ai', 'realtime-media', 'solutions']);

export type ProductSidebarContext = {
  locale: string;
  pathname: string;
  sidebarScope?: string;
  slugSegments: string[];
  tab: string;
};

export function parseProductSidebarContext(
  search: string | undefined,
  expectedLocale: string,
): ProductSidebarContext | null {
  const rawPathname = new URLSearchParams(search ?? '').get('from');
  const sidebarScope = new URLSearchParams(search ?? '').get('fromScope');

  if (!rawPathname?.startsWith('/')) {
    return null;
  }

  const pathname = rawPathname.replace(/\/+$/, '') || '/';
  const segments = pathname.split('/').filter(Boolean);
  const [locale, tab, ...slugSegments] = segments;

  if (
    locale !== expectedLocale ||
    !PRODUCT_TABS.has(tab ?? '') ||
    (tab !== 'ai' && slugSegments.length === 0) ||
    slugSegments.some((segment) => segment === '.' || segment === '..')
  ) {
    return null;
  }

  const productSlugCount = tab === 'ai' ? Math.min(slugSegments.length, 1) : 1;
  const productSlugSegments = slugSegments.slice(0, productSlugCount);
  const productPathname = `/${[locale, tab, ...productSlugSegments].join('/')}`;
  const derivedSidebarScope =
    sidebarScope ??
    (slugSegments.length > productSlugCount
      ? `/${[
          locale,
          tab,
          ...productSlugSegments,
          slugSegments[productSlugCount],
        ].join('/')}`
      : undefined);

  return {
    locale,
    pathname: productPathname,
    ...(derivedSidebarScope ? { sidebarScope: derivedSidebarScope } : {}),
    slugSegments: productSlugSegments,
    tab,
  };
}

export function getProductTitleVersionSwitcher(
  activePath: string,
  context: ProductSidebarContext,
  switcher: DocsSidebarHeader['versionSwitcher'],
): DocsSidebarHeader['versionSwitcher'] {
  if (
    !switcher ||
    context.pathname !== '/zh-CN/ai' ||
    !/^\/zh-CN\/api-reference\/conversational-ai\/(android|ios|web)\//.test(
      activePath,
    )
  )
    return undefined;

  return {
    ...switcher,
    search: {
      from: context.pathname,
      ...(context.sidebarScope ? { fromScope: context.sidebarScope } : {}),
    },
  };
}
