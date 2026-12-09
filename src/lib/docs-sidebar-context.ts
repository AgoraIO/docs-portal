import type { DocsSidebarHeader } from './docs-nav-scope';
import type { DocsSidebarNode, DocsSidebarPageNode } from './docs-tree';

export function isSidebarPageActive(
  node: Pick<DocsSidebarPageNode, 'url' | 'search'>,
  activePath: string,
  activeSearch: Record<string, unknown>,
): boolean {
  if (node.url !== activePath) return false;
  if (node.search?.from === undefined && node.search?.fromScope === undefined) {
    return true;
  }

  const expected = normalizeSidebarOrigin(node.search ?? {}, activePath);
  const current = normalizeSidebarOrigin(activeSearch, activePath);
  return (
    expected.from === current.from &&
    (current.fromScope === undefined ||
      expected.fromScope === current.fromScope)
  );
}

export function resolveSidebarActiveSearch(
  nodes: DocsSidebarNode[],
  activePath: string,
  search: Record<string, unknown>,
): Record<string, unknown> {
  const origin = normalizeSidebarOrigin(search, activePath);
  if (origin.fromScope !== undefined || origin.from === undefined) {
    return { ...search, ...origin };
  }

  // A product-only deep link uses the first matching scope in navigation order.
  // Resolve it once so manually expanding sibling scopes cannot select both.
  function findScope(children: DocsSidebarNode[]): string | undefined {
    for (const node of children) {
      if (node.type === 'section') {
        const scope = findScope(node.children);
        if (scope !== undefined) return scope;
      } else if (isSidebarPageActive(node, activePath, origin)) {
        const scope = normalizeSidebarOrigin(
          node.search ?? {},
          activePath,
        ).fromScope;
        if (typeof scope === 'string') return scope;
      }
    }
    return undefined;
  }

  return { ...search, ...origin, fromScope: findScope(nodes) };
}

function normalizeSidebarOrigin(
  values: Record<string, unknown>,
  activePath: string,
) {
  const search = new URLSearchParams();
  for (const key of ['from', 'fromScope'] as const) {
    const value = values[key];
    if (typeof value === 'string') search.set(key, value);
  }
  const context = parseProductSidebarContext(
    search.toString(),
    activePath.split('/')[1] ?? '',
  );
  return {
    from: context?.pathname ?? values.from,
    fromScope: context ? context.sidebarScope : values.fromScope,
  };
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
