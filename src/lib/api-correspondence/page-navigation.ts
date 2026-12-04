/** Page identity is structural navigation evidence, not API semantic approval. */
export const API_PAGE_NAVIGATION_SCHEMA = 1;
export type ApiPageMetadata = {
  schemaVersion: typeof API_PAGE_NAVIGATION_SCHEMA;
  fingerprint: string;
  sourcePath: string;
  documentId?: string;
};
export type PublishedApiPage = {
  url: string;
  sourcePath: string;
  productId: string;
  catalogHref: string;
  routeKey: string;
  title: string;
  version?: string;
  fingerprint: string;
  documentId?: string;
};
export type ApiPageNavigationIndex = {
  schemaVersion: typeof API_PAGE_NAVIGATION_SCHEMA;
  contentRevision: string;
  pages: Record<string, PublishedApiPage>;
  overviews: Record<string, { version?: string }>;
};
export type ApiPageTarget = {
  url: string;
  title: string;
  version?: string;
};
export type ApiPageNavigationContext = {
  schemaVersion: typeof API_PAGE_NAVIGATION_SCHEMA;
  contentRevision: string;
  sourceUrl: string;
  sourceFingerprint: string;
  sourceVersion?: string;
  state: 'ready' | 'unavailable' | 'incompatible';
  targets: Record<string, ApiPageTarget>;
  overviews: ApiPageNavigationIndex['overviews'];
};

export function resolveApiPageNavigation(
  index: ApiPageNavigationIndex,
  url: string,
  sourcePath: string,
  metadata: ApiPageMetadata,
  productId?: string,
  publication?: (url: string) => { searchable: boolean; version?: string },
): ApiPageNavigationContext {
  const currentPublication = (page: PublishedApiPage) => {
    if (!publication) return true;
    const current = publication(page.url);
    const catalog = publication(page.catalogHref);
    const label = page.version?.replace(/^v/i, '');
    const version =
      label && /^\d+\.\d+(?:\.\d+)?(?:[-+][\w.-]+)?$/.test(label)
        ? label
        : undefined;
    return (
      current.searchable &&
      catalog.searchable &&
      version === current.version &&
      current.version === catalog.version
    );
  };
  const source = index.pages[url];
  const incompatible =
    index.schemaVersion !== API_PAGE_NAVIGATION_SCHEMA ||
    metadata.schemaVersion !== API_PAGE_NAVIGATION_SCHEMA ||
    !/^[a-f0-9]{64}$/.test(index.contentRevision) ||
    !/^[a-f0-9]{64}$/.test(metadata.fingerprint) ||
    metadata.sourcePath !== sourcePath ||
    (source !== undefined && !currentPublication(source));
  const state = incompatible
    ? 'incompatible'
    : !source
      ? 'unavailable'
      : source.sourcePath !== sourcePath ||
          source.fingerprint !== metadata.fingerprint
        ? 'incompatible'
        : 'ready';
  const productPages = Object.values(index.pages).filter(
    (page) => page.productId === (source?.productId ?? productId),
  );
  const catalogs = new Set(productPages.map((page) => page.catalogHref));
  const overviews = Object.fromEntries(
    [...catalogs].map((catalog) => {
      if (!publication) return [catalog, index.overviews[catalog] ?? {}];
      const current = publication(catalog);
      return [
        catalog,
        current.searchable && current.version
          ? { version: `v${current.version}` }
          : {},
      ];
    }),
  );
  const targets: ApiPageNavigationContext['targets'] = {};
  if (state === 'ready' && source) {
    const candidates = productPages.filter(
      (page) => page.catalogHref !== source.catalogHref,
    );
    const catalogs = new Set(candidates.map((page) => page.catalogHref));
    for (const catalog of catalogs) {
      const pages = candidates.filter((page) => page.catalogHref === catalog);
      const routeMatches = pages.filter(
        (page) =>
          page.routeKey === source.routeKey &&
          (!source.documentId ||
            !page.documentId ||
            source.documentId === page.documentId),
      );
      const matches = routeMatches.length
        ? routeMatches
        : source.documentId
          ? pages.filter((page) => page.documentId === source.documentId)
          : [];
      // Ambiguous identities fail closed. Never pick an arbitrary category.
      if (matches.length !== 1) continue;
      const target = matches[0];
      if (target.url === catalog || !currentPublication(target)) continue; // Overview keeps its explicit label.
      targets[catalog] = {
        url: target.url,
        title: target.title,
        version: target.version,
      };
    }
  }
  return {
    schemaVersion: API_PAGE_NAVIGATION_SCHEMA,
    contentRevision: index.contentRevision,
    sourceUrl: url,
    sourceFingerprint: metadata.fingerprint,
    ...(source?.version ? { sourceVersion: source.version } : {}),
    state,
    targets,
    overviews,
  };
}
