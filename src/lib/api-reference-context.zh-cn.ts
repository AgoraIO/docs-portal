import type { Folder, Node, Root } from 'fumadocs-core/page-tree';
import {
  type ApiReferenceCardEntry,
  zhCNApiReferenceCards,
} from './api-reference-cards-data.zh-cn';
import { getApiReferenceProductSectionId } from './api-reference-navigation';
import type { DocsSidebarHeader } from './docs-nav-scope';
import { isSamePathOrDescendant } from './docs-routing';
import type {
  DocsBreadcrumbItem,
  DocsNavigationLink,
  DocsPageNavigation,
  DocsSidebarNode,
} from './docs-tree';

const ZH_CN_API_REFERENCE_ENTRIES = zhCNApiReferenceCards.all;
const SIBLING_FALLBACK_BY_SCOPE = getSiblingFallbackByScope(
  ZH_CN_API_REFERENCE_ENTRIES,
);
const ZH_CN_API_REFERENCE_PRODUCT_DOCS = {
  'conversational-ai': '/zh-CN/ai',
  rtc: '/zh-CN/realtime-media/rtc',
  rtm: '/zh-CN/realtime-media/rtm',
  'fusion-cdn': '/zh-CN/realtime-media/fusion-cdn',
  rtsa: '/zh-CN/realtime-media/rtsa',
  whiteboard: '/zh-CN/realtime-media/whiteboard',
  'voip-callkit': '/zh-CN/solutions/voip-call',
  analytics: '/zh-CN/realtime-media/usage-analytics',
  'speech-to-text': '/zh-CN/realtime-media/speech-to-text',
  'cloud-recording': '/zh-CN/realtime-media/cloud-recording',
  'local-server-recording': '/zh-CN/realtime-media/local-server-recording',
  'media-push': '/zh-CN/realtime-media/media-push',
  'media-pull': '/zh-CN/realtime-media/media-pull',
  'cloud-transcoding': '/zh-CN/realtime-media/transcoding',
  'rtmp-gateway': '/zh-CN/realtime-media/rtmp-gateway',
  'rtc-server-sdk': '/zh-CN/realtime-media/rtc-server-sdk',
  'ppt-conversion-service': '/zh-CN/realtime-media/ppt-transcoding',
  console: '/zh-CN/introduction/quickstart',
  meeting: '/zh-CN/realtime-media/meeting',
  'online-ktv': '/zh-CN/solutions/online-ktv',
  'online-art-teaching': '/zh-CN/solutions/art-class',
  'online-music-teaching': '/zh-CN/solutions/online-music-class',
  teleoperation: '/zh-CN/solutions/teleoperation',
  'flexible-classroom': '/zh-CN/solutions/flexible-classroom',
} as const satisfies Record<string, string>;

export function resolveApiCatalog(
  activePath: string,
): ApiReferenceCardEntry | undefined {
  return ZH_CN_API_REFERENCE_ENTRIES.map((entry, index) => ({
    entry,
    index,
    score: scoreEntryMatch(activePath, entry),
  }))
    .filter((candidate) => candidate.score >= 0)
    .sort(
      (left, right) => right.score - left.score || left.index - right.index,
    )[0]?.entry;
}

function scoreEntryMatch(activePath: string, entry: ApiReferenceCardEntry) {
  if (isSamePathOrDescendant(activePath, entry.href)) {
    return 20_000 + entry.href.length;
  }

  const siblingScope = getParentPath(entry.href);

  if (
    SIBLING_FALLBACK_BY_SCOPE.get(siblingScope) === entry &&
    isSamePathOrDescendant(activePath, siblingScope)
  ) {
    return 10_000 + siblingScope.length;
  }

  return -1;
}

function getSiblingFallbackByScope(entries: readonly ApiReferenceCardEntry[]) {
  const entriesByScope = new Map<string, ApiReferenceCardEntry[]>();

  for (const entry of entries) {
    const scope = getParentPath(entry.href);
    const scopedEntries = entriesByScope.get(scope) ?? [];
    scopedEntries.push(entry);
    entriesByScope.set(scope, scopedEntries);
  }

  return new Map(
    Array.from(entriesByScope.entries()).flatMap(([scope, scopedEntries]) => {
      const ownershipKeys = new Set(
        scopedEntries.map((entry) => `${entry.productId}:${entry.platformId}`),
      );
      const productIds = new Set(scopedEntries.map((entry) => entry.productId));
      const clientEntries = scopedEntries.filter(
        (entry) => entry.apiType === 'client-api',
      );
      const fallbackEntry =
        ownershipKeys.size === 1
          ? scopedEntries[0]
          : productIds.size === 1 && clientEntries.length === 1
            ? clientEntries[0]
            : undefined;

      return fallbackEntry ? [[scope, fallbackEntry] as const] : [];
    }),
  );
}

function getParentPath(url: string) {
  return url.slice(0, url.lastIndexOf('/'));
}

export type ApiSharedPage = {
  url: string;
  title: string;
  catalogHrefs: string[];
};
export type ApiReferenceContext = {
  pageUrl: string;
  productId: string;
  productTitle: string;
  productDocsHref?: string;
  catalogs: ApiReferenceCardEntry[];
  navigationCatalog?: ApiReferenceCardEntry;
  articleCatalog?: ApiReferenceCardEntry;
  applicableCatalogHrefs: string[];
  sharedPages: ApiSharedPage[];
};
const sharedCache = new WeakMap<Root, ApiSharedPage[]>();
const physicalCache = new Map<string, ApiReferenceCardEntry | undefined>();
function canonicalPath(value: string) {
  return value.split(/[?#]/, 1)[0].replace(/\/$/, '');
}
function physicalCatalog(path: string) {
  if (!physicalCache.has(path))
    physicalCache.set(path, resolveApiCatalog(path));
  return physicalCache.get(path);
}

function sharedPageFor(url: string, pages: ApiSharedPage[]) {
  return pages
    .filter((page) => {
      if (page.url === url) return true;
      const catalog = physicalCatalog(page.url);
      return (
        catalog?.href === page.url &&
        catalog.breadcrumbRole === 'platform-landing' &&
        isSamePathOrDescendant(url, page.url)
      );
    })
    .sort((a, b) => b.url.length - a.url.length)[0];
}

export function apiReferenceBreadcrumb(
  context: ApiReferenceContext,
  title: string,
): DocsBreadcrumbItem[] {
  const entry = context.navigationCatalog;
  return [
    { title: 'API 参考', url: '/zh-CN/api-reference/api' },
    {
      title: context.productTitle,
      url: `/zh-CN/api-reference/api?product=${encodeURIComponent(context.productId)}#${getApiReferenceProductSectionId(context.productId)}`,
    },
    ...(entry?.apiType !== 'restful-api' && entry?.solutionTitle
      ? [{ title: entry.solutionTitle }]
      : []),
    ...(entry
      ? [
          {
            title: entry.platform,
            ...(context.pageUrl === entry.href ? {} : { url: entry.href }),
          },
        ]
      : []),
    ...(!entry ||
    context.pageUrl !== entry.href ||
    entry.breadcrumbRole === 'document'
      ? [{ title, url: context.pageUrl }]
      : []),
  ];
}

function contextCatalog(entry: ApiReferenceCardEntry): ApiReferenceCardEntry {
  if (entry.apiType !== 'restful-api') return entry;
  const { solutionId: _solution, solutionTitle: _title, ...catalog } = entry;
  return catalog;
}

/** Product ownership is independent of a selected SDK and requires published local catalogs. */
export function resolveApiReferenceContext(
  activePath: string,
  options: { sharedPages?: ApiSharedPage[]; search?: string } = {},
): ApiReferenceContext | undefined {
  const pageUrl = canonicalPath(activePath);
  if (!pageUrl.startsWith('/zh-CN/api-reference/')) return undefined;
  const physicalOwner = physicalCatalog(pageUrl);
  const physical = physicalOwner ? contextCatalog(physicalOwner) : undefined;
  const productId =
    physical?.productId ??
    ZH_CN_API_REFERENCE_ENTRIES.find(
      (entry) =>
        entry.href.startsWith(`/zh-CN/api-reference/${entry.productId}/`) &&
        isSamePathOrDescendant(
          pageUrl,
          `/zh-CN/api-reference/${entry.productId}`,
        ),
    )?.productId;
  if (!productId) return undefined;
  const catalogs = [
    ...new Map(
      ZH_CN_API_REFERENCE_ENTRIES.filter(
        (entry) => entry.productId === productId,
      ).map((entry) => [entry.href, contextCatalog(entry)]),
    ).values(),
  ];
  const sharedPages = (options.sharedPages ?? []).filter((page) =>
    page.catalogHrefs.some((href) =>
      catalogs.some((entry) => entry.href === href),
    ),
  );
  const references = sharedPageFor(pageUrl, sharedPages)?.catalogHrefs ?? [];
  const applicableCatalogHrefs = [
    ...new Set([...(physical ? [physical.href] : []), ...references]),
  ].filter((href) => catalogs.some((entry) => entry.href === href));
  const requested = new URLSearchParams(options.search ?? '').getAll(
    'apiCatalog',
  );
  const selected =
    requested.length === 1 && applicableCatalogHrefs.includes(requested[0])
      ? catalogs.find((entry) => entry.href === requested[0])
      : undefined;
  // An unclassified page with one maintained owning directory is not neutral.
  const catalog =
    selected ??
    physical ??
    (applicableCatalogHrefs.length === 1
      ? catalogs.find((entry) => entry.href === applicableCatalogHrefs[0])
      : undefined);
  return {
    pageUrl,
    productId,
    productTitle: catalogs[0].product,
    productDocsHref:
      ZH_CN_API_REFERENCE_PRODUCT_DOCS[
        productId as keyof typeof ZH_CN_API_REFERENCE_PRODUCT_DOCS
      ],
    catalogs,
    navigationCatalog: catalog,
    articleCatalog: physical,
    applicableCatalogHrefs,
    sharedPages,
  };
}

/** Multiple maintained SDK-sidebars referencing an unscoped product document establish shared applicability. */
export function collectApiSharedPages(
  root: Root,
  getNodePath?: (node: Folder | Root) => string | undefined,
): ApiSharedPage[] {
  const cached = sharedCache.get(root);
  if (cached) return cached;
  const pages = new Map<string, { title: string; catalogs: Set<string> }>();
  const visit = (folder: Root | Folder, inherited?: ApiReferenceCardEntry) => {
    const index = 'index' in folder ? folder.index : undefined;
    const direct = [
      index,
      ...folder.children.filter((node) => node.type === 'page'),
    ]
      .flatMap((node) =>
        node && 'url' in node ? [physicalCatalog(canonicalPath(node.url))] : [],
      )
      .filter((entry): entry is ApiReferenceCardEntry => !!entry);
    const candidates = [
      ...new Map(direct.map((entry) => [entry.href, entry])).values(),
    ];
    const sdkCandidates = candidates.filter(
      (entry) => entry.apiType !== 'restful-api',
    );
    const metadataPath = getNodePath?.(folder)
      ?.replaceAll('\\', '/')
      .match(/(?:^|\/)(zh-CN\/api-reference\/.+\/meta\.[^/]+)$/)?.[1];
    const metadataScope = metadataPath
      ? physicalCatalog(
          `/${metadataPath
            .split('/')
            .filter((part) => !/^\(.+\)$/.test(part))
            .slice(0, -1)
            .join('/')}`,
        )
      : undefined;
    const scope =
      metadataScope ??
      (sdkCandidates.length === 1
        ? sdkCandidates[0]
        : ((index && physicalCatalog(canonicalPath(index.url))) ??
          (candidates.length === 1
            ? candidates[0]
            : candidates.length
              ? undefined
              : inherited)));
    const page = (node: Node) => {
      if (node.type !== 'page' || !scope) return;
      const url = canonicalPath(node.url);
      const owner = resolveApiReferenceContext(url);
      if (owner?.productId !== scope.productId) return;
      const value = pages.get(url) ?? {
        title:
          typeof node.name === 'string'
            ? node.name
            : (url.split('/').at(-1) ?? ''),
        catalogs: new Set<string>(),
      };
      value.catalogs.add(scope.href);
      pages.set(url, value);
    };
    if (index) page(index);
    for (const child of folder.children) {
      if (child.type === 'folder') visit(child, scope);
      else page(child);
    }
  };
  visit(root);
  const result = [...pages]
    .filter(
      ([url, page]) =>
        page.catalogs.size > 1 ||
        !physicalCatalog(url) ||
        !page.catalogs.has(physicalCatalog(url)?.href ?? ''),
    )
    .map(([url, page]) => ({
      url,
      title: page.title,
      catalogHrefs: [...page.catalogs],
    }));
  sharedCache.set(root, result);
  return result;
}

function mergeSharedPages(pages: ApiSharedPage[]): ApiSharedPage[] {
  const merged = new Map<string, ApiSharedPage>();
  for (const page of pages) {
    const url = canonicalPath(page.url);
    const previous = merged.get(url);
    merged.set(url, {
      url,
      title: previous?.title ?? page.title,
      catalogHrefs: [
        ...new Set([...(previous?.catalogHrefs ?? []), ...page.catalogHrefs]),
      ],
    });
  }
  return [...merged.values()];
}

function withoutCatalogReferences(pages: ApiSharedPage[], catalog: string) {
  return pages.flatMap((page) => {
    const catalogHrefs = page.catalogHrefs.filter((href) => href !== catalog);
    return catalogHrefs.length ? [{ ...page, catalogHrefs }] : [];
  });
}

/** Effective directories override tree-level references for their owning catalog. */
export function withApiSidebarReferences(
  context: ApiReferenceContext | undefined,
  sidebar: DocsSidebarNode[],
): ApiReferenceContext | undefined {
  const catalog = context?.articleCatalog;
  if (!context || !catalog || context.navigationCatalog?.href !== catalog.href)
    return context;
  const references: ApiSharedPage[] = [];
  const add = (url: string, title: string) => {
    const path = canonicalPath(url);
    if (
      !path.startsWith('/zh-CN/api-reference/') ||
      physicalCatalog(path)?.href === catalog.href
    )
      return;
    if (resolveApiReferenceContext(path)?.productId !== context.productId)
      return;
    references.push({ url: path, title, catalogHrefs: [catalog.href] });
  };
  const visit = (nodes: DocsSidebarNode[]) => {
    for (const node of nodes) {
      if (node.type === 'section') {
        if (node.url) add(node.url, node.title);
        visit(node.children);
      } else if (!node.external) add(node.url, node.title);
    }
  };
  visit(sidebar);
  return {
    ...context,
    sharedPages: mergeSharedPages([
      ...withoutCatalogReferences(context.sharedPages, catalog.href),
      ...references,
    ]),
  };
}

export function sharedApiDestination(
  context: ApiReferenceContext | undefined,
  catalogHref: string,
) {
  if (
    !context ||
    !sharedPageFor(context.pageUrl, context.sharedPages) ||
    !context.applicableCatalogHrefs.includes(catalogHref)
  )
    return undefined;
  // An SDK document may be a reference inside another SDK's sidebar. That
  // grants navigation context, not cross-platform API equivalence.
  if (
    context.articleCatalog &&
    context.articleCatalog.apiType !== 'restful-api' &&
    context.articleCatalog.href !== catalogHref
  )
    return undefined;
  return {
    url: context.pageUrl,
    search: { apiCatalog: catalogHref } as Record<string, string>,
  };
}

export type ApiNavigationPayload = {
  activePath: string;
  title?: string;
  sidebar: DocsSidebarNode[];
  sidebarHeader?: DocsSidebarHeader;
  breadcrumb?: DocsBreadcrumbItem[];
  navigation?: DocsPageNavigation;
};
function contextualizeNavigationLink<T extends DocsNavigationLink>(
  link: T,
  context: ApiReferenceContext,
): T {
  const shared = sharedPageFor(canonicalPath(link.url), context.sharedPages);
  if (
    !context.navigationCatalog ||
    !shared?.catalogHrefs.includes(context.navigationCatalog.href)
  )
    return link;
  return {
    ...link,
    search: { ...link.search, apiCatalog: context.navigationCatalog.href },
  };
}

function contextualizeSidebar(
  nodes: DocsSidebarNode[],
  context: ApiReferenceContext,
): DocsSidebarNode[] {
  return nodes.map((node) => {
    if (node.type === 'section')
      return {
        ...node,
        children: contextualizeSidebar(node.children, context),
      };
    return contextualizeNavigationLink(node, context);
  });
}

function directoryNavigation(
  nodes: DocsSidebarNode[],
  context: ApiReferenceContext,
): DocsPageNavigation {
  const pages: DocsNavigationLink[] = [];
  const seen = new Set<string>();
  const add = (link: DocsNavigationLink) => {
    const url = canonicalPath(link.url);
    if (!url.startsWith('/zh-CN/') || seen.has(url)) return;
    seen.add(url);
    pages.push({
      title: link.title,
      url,
      ...(link.search ? { search: link.search } : {}),
    });
  };
  const visit = (entries: DocsSidebarNode[]) => {
    for (const node of entries) {
      if (node.type === 'section') {
        if (node.url) add({ title: node.title, url: node.url });
        visit(node.children);
      } else if (!node.external) add(node);
    }
  };
  visit(nodes);
  const index = pages.findIndex((page) => page.url === context.pageUrl);
  if (index < 0) return {};
  const contextual = (page: DocsNavigationLink | undefined) =>
    page ? contextualizeNavigationLink(page, context) : undefined;
  return {
    previous: contextual(pages[index - 1]),
    next: contextual(pages[index + 1]),
  };
}

/** Same implementation for dynamic server payloads and static client payloads. Never creates a missing sidebar. */
export async function applyApiReferenceContext<T extends ApiNavigationPayload>(
  payload: T,
  search: string | undefined,
  loadCatalog: (catalogHref: string) => Promise<ApiNavigationPayload | null>,
): Promise<T> {
  let context = payload.sidebarHeader?.apiNavigation;
  if (!context) return payload;
  // Probe only a registered same-product source. Its effective directory must
  // actually reference this article before an explicit context is accepted.
  const requested = new URLSearchParams(search ?? '').getAll('apiCatalog');
  const requestedCatalog =
    requested.length === 1
      ? context.catalogs.find(
          (entry) =>
            entry.href === requested[0] && entry.href.startsWith('/zh-CN/'),
        )
      : undefined;
  const intrinsicCatalog = resolveApiReferenceContext(context.pageUrl, {
    sharedPages: context.sharedPages,
  })?.navigationCatalog;
  let requestedSource: ApiNavigationPayload | null | undefined;
  if (
    requestedCatalog &&
    requestedCatalog.href !== intrinsicCatalog?.href &&
    requestedCatalog.href !== payload.activePath
  ) {
    requestedSource = await loadCatalog(requestedCatalog.href);
    const sourceContext =
      requestedSource?.sidebarHeader &&
      canonicalPath(requestedSource.activePath) === requestedCatalog.href
        ? withApiSidebarReferences(
            resolveApiReferenceContext(requestedCatalog.href),
            requestedSource.sidebar,
          )
        : undefined;
    context = {
      ...context,
      sharedPages: mergeSharedPages([
        ...withoutCatalogReferences(context.sharedPages, requestedCatalog.href),
        ...(sourceContext?.sharedPages ?? []),
      ]),
    };
  }
  const shared = !!sharedPageFor(context.pageUrl, context.sharedPages);
  const selected = resolveApiReferenceContext(context.pageUrl, {
    search,
    sharedPages: context.sharedPages,
  });
  if (!selected) return payload;
  let header = payload.sidebarHeader;
  let sidebar = payload.sidebar;
  const standaloneRest =
    selected.navigationCatalog?.apiType === 'restful-api' &&
    selected.navigationCatalog.href === selected.articleCatalog?.href;
  if (shared && standaloneRest) {
    header = {
      ...header,
      title: selected.productTitle,
      versionSwitcher: undefined,
    };
  } else if (shared) {
    const self = selected.navigationCatalog?.href === payload.activePath;
    const source =
      selected.navigationCatalog && !self
        ? requestedSource &&
          selected.navigationCatalog.href === requestedCatalog?.href
          ? requestedSource
          : await loadCatalog(selected.navigationCatalog.href)
        : null;
    if (source?.sidebarHeader) {
      const {
        apiContext: _api,
        apiPageNavigation: _page,
        ...sourceHeader
      } = source.sidebarHeader;
      header = {
        ...sourceHeader,
        apiContext: payload.sidebarHeader?.apiContext,
        apiPageNavigation: payload.sidebarHeader?.apiPageNavigation,
      };
      sidebar = source.sidebar;
    } else if (!self || selected.navigationCatalog?.apiType === 'restful-api') {
      if (!self) selected.navigationCatalog = undefined;
      header = {
        title: context.productTitle,
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
      };
      sidebar = context.sharedPages
        .filter(
          (page) =>
            !selected.navigationCatalog ||
            page.catalogHrefs.includes(selected.navigationCatalog.href) ||
            page.url === payload.activePath,
        )
        .map((page) => ({
          id: page.url,
          type: 'page',
          title:
            page.url === payload.activePath
              ? (payload.title ?? page.title)
              : page.title,
          url: page.url,
        }));
    }
  }
  // An unlisted SDK page can still belong to a versioned directory. Only an
  // exact match on its active version link identifies a registered SDK.
  if (!shared && !selected.navigationCatalog && header?.versionSwitcher) {
    const { currentId, versions } = header.versionSwitcher;
    const href = versions.find((version) => version.id === currentId)?.href;
    const owner = selected.catalogs.find(
      (entry) => entry.apiType !== 'restful-api' && entry.href === href,
    );
    if (owner) {
      selected.navigationCatalog = owner;
      selected.applicableCatalogHrefs = [owner.href];
    }
  }
  const catalog = selected.navigationCatalog;
  return {
    ...payload,
    ...(payload.navigation
      ? { navigation: directoryNavigation(sidebar, selected) }
      : {}),
    ...(payload.breadcrumb
      ? {
          breadcrumb: apiReferenceBreadcrumb(
            selected,
            payload.title ?? payload.activePath.split('/').at(-1) ?? '',
          ),
        }
      : {}),
    sidebar: contextualizeSidebar(sidebar, selected),
    sidebarHeader: {
      ...header,
      apiContext: payload.sidebarHeader?.apiContext,
      apiPageNavigation: payload.sidebarHeader?.apiPageNavigation,
      platformVersions:
        payload.sidebarHeader?.platformVersions ?? header?.platformVersions,
      apiNavigation: selected,
      productTitle: selected.productTitle,
      title: `${selected.productTitle}${catalog ? ` · ${catalog.platform}` : ''}`,
      productDocsHref: selected.productDocsHref,
      ...(catalog
        ? { platform: { id: catalog.platformId, label: catalog.platform } }
        : {
            platform: undefined,
            versionSwitcher: shared ? undefined : header?.versionSwitcher,
          }),
    },
  };
}

/** Enrich actual hrefs, preserving native new-tab/copy behavior and explicit link context. */
export function contextualApiHref(
  href: string,
  context: ApiReferenceContext | undefined,
): string {
  if (
    !context?.navigationCatalog ||
    !href.startsWith('/') ||
    href.startsWith('//')
  )
    return href;
  const parsed = new URL(href, 'https://docs.invalid');
  const target = parsed.pathname.startsWith('/api-reference/')
    ? `/zh-CN${parsed.pathname}`
    : parsed.pathname;
  const page = sharedPageFor(target, context.sharedPages);
  if (
    !page?.catalogHrefs.includes(context.navigationCatalog.href) ||
    parsed.searchParams.has('apiCatalog')
  )
    return href;
  parsed.searchParams.set('apiCatalog', context.navigationCatalog.href);
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
