import {
  createFileRoute,
  notFound,
  redirect,
  useLocation,
  useRouter,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { DocsContent } from '@/components/docs-shell/DocsContent';
import { resolveLegacyApiHashRedirect } from '@/lib/docs-api-hash-redirects';
import { ensureDocsLastUpdatedMetadata } from '@/lib/docs-last-updated';
import {
  isPermanentMovedDocsRedirect,
  resolveMovedDocsRedirect,
} from '@/lib/docs-moved-redirects';
import { getDocsPagePayload } from '@/lib/docs-page';
import type {
  DocsPagePayload,
  DocsRedirectPayload,
} from '@/lib/docs-page.server';
import { preserveRedirectSearch } from '@/lib/docs-redirect-url';
import { preloadDocsPageContent } from '@/lib/docs-route-preload';
import { isPublishedDocLocale } from '@/lib/docs-routing';
import {
  getProductTitleVersionSwitcher,
  parseProductSidebarContext,
} from '@/lib/docs-sidebar-context';
import {
  readStaticDocsPayload,
  resolvePlatformStaticDocsPayload,
  shouldUseStaticDocsPayload,
} from '@/lib/docs-static-manifest';
import { resolveStaticLegacySitemapRedirect } from '@/lib/legacy-sitemap/static-redirects';
import {
  createPlatformQueryIndex,
  resolvePlatformQueryUrl,
} from '@/lib/platforms/query-route';
import {
  isKnownPlatform,
  normalizePlatformForPath,
  type PlatformKey,
} from '@/lib/platforms/registry';
import {
  getProductSidebarSource,
  productOrigin,
  withProductSidebar,
} from '@/lib/product-rest-sidebar';
import { recordRecentPage } from '@/lib/recently-viewed';
import { isRetiredCnDocsPath } from '@/lib/retired-cn-docs.mjs';
import { createDocsRouteSeoHead } from '@/lib/static-seo';

export const Route = createFileRoute('/$locale/$tab/$')({
  server: {
    handlers: {
      GET: async ({ next, params, request }) => {
        const { getPublicDocsMarkdownResponse } = await import(
          '@/lib/docs-markdown.server'
        );
        const response = await getPublicDocsMarkdownResponse({
          requestUrl: request.url,
          locale: params.locale,
          slugSegments: (params._splat ?? '').split('/').filter(Boolean),
          tab: params.tab,
        });

        return response ?? next();
      },
    },
  },
  loaderDeps: ({ search }) => {
    const { from, fromScope } = search as {
      from?: unknown;
      fromScope?: unknown;
    };
    // Static HTML has no product query. Keep its match ID for hydration.
    if (shouldUseStaticDocsPayload() && getProductSidebarSource(from))
      return { from: undefined, fromScope: undefined };
    return {
      from: typeof from === 'string' ? from : undefined,
      fromScope: typeof fromScope === 'string' ? fromScope : undefined,
    };
  },
  loader: async ({ deps, location, params }) => {
    if (!isPublishedDocLocale(params.locale)) {
      throw notFound();
    }

    const slugSegments = (params._splat ?? '').split('/').filter(Boolean);
    if (
      isRetiredCnDocsPath(
        `/${[params.locale, params.tab, ...slugSegments].join('/')}`,
      )
    ) {
      throw notFound();
    }
    const apiHashRedirect = resolveLegacyApiHashRedirect(
      params.locale,
      params.tab,
      slugSegments,
      location.hash,
    );
    if (apiHashRedirect) {
      throw redirect({
        href: preserveRedirectSearch(apiHashRedirect, location),
      });
    }
    const movedDocsRedirect = resolveMovedDocsRedirect(
      params.locale,
      params.tab,
      slugSegments,
    );

    if (movedDocsRedirect) {
      throw redirect({
        href: preserveRedirectSearch(movedDocsRedirect, location),
        ...(isPermanentMovedDocsRedirect(
          params.locale,
          params.tab,
          slugSegments,
        )
          ? { statusCode: 301 }
          : {}),
      });
    }

    if (shouldUseStaticDocsPayload()) {
      const legacyRedirect = resolveStaticLegacySitemapRedirect(
        `/${[params.locale, params.tab, ...slugSegments].join('/')}`,
        location.searchStr,
      );

      if (legacyRedirect) {
        throw redirect({
          href: preserveRedirectSearch(
            legacyRedirect.redirectUrl,
            location,
            legacyRedirect.preserveSearch,
          ),
          ...(legacyRedirect.statusCode
            ? { statusCode: legacyRedirect.statusCode }
            : {}),
        });
      }
    }

    const loadPayload = (segments: string[]) =>
      shouldUseStaticDocsPayload()
        ? resolvePlatformStaticDocsPayload<
            DocsPagePayload | DocsRedirectPayload
          >({
            locale: params.locale,
            slugSegments: segments,
            tab: params.tab,
          })
        : getDocsPagePayload({
            data: {
              locale: params.locale,
              search: location.searchStr,
              slugSegments: segments,
              tab: params.tab,
            },
          });

    let payload = await loadPayload(slugSegments);
    const currentPath = `/${[params.locale, params.tab, ...slugSegments].join('/')}`;
    let platformRoute:
      | { canonicalPath: string; platform: PlatformKey; url: string }
      | undefined;
    const queryPlatform = getKnownPlatformSearchParam(
      location.searchStr,
      currentPath,
    );

    if (
      payload &&
      queryPlatform &&
      !slugAlreadyTargetsPlatform(slugSegments) &&
      payloadSupportsPlatform(payload, queryPlatform)
    ) {
      const platformPayload = await loadPayload([
        ...slugSegments,
        queryPlatform,
      ]);

      if (platformPayload && !('redirectUrl' in platformPayload)) {
        platformRoute = {
          canonicalPath: currentPath,
          platform: queryPlatform,
          url: `${currentPath}/${queryPlatform}`,
        };
      }
    }

    const explicitPlatform = payload
      ? getPayloadPlatformTabs(payload)?.initialPlatform
      : undefined;
    if (
      payload &&
      explicitPlatform &&
      slugSegments.at(-1) === explicitPlatform &&
      payloadSupportsPlatform(payload, explicitPlatform)
    ) {
      platformRoute = {
        canonicalPath: currentPath.slice(0, currentPath.lastIndexOf('/')),
        platform: explicitPlatform,
        url: currentPath,
      };
    }
    if (platformRoute) {
      const target = resolvePlatformQueryUrl(
        new URL(
          preserveRedirectSearch(currentPath, location),
          'https://docs.invalid',
        ),
        createPlatformQueryIndex([platformRoute]),
      );
      if (target)
        throw redirect({
          href: `${target.pathname}${target.search}${target.hash}`,
        });
    }

    if (!payload) {
      throw notFound();
    }

    if ('redirectUrl' in payload) {
      const { redirectUrl } = payload;
      const preserveSearch =
        'preserveSearch' in payload &&
        typeof payload.preserveSearch === 'boolean'
          ? payload.preserveSearch
          : true;
      const statusCode =
        'statusCode' in payload && typeof payload.statusCode === 'number'
          ? payload.statusCode
          : undefined;

      if (!redirectUrl) {
        throw notFound();
      }

      throw redirect({
        href: preserveRedirectSearch(redirectUrl, location, preserveSearch),
        statusCode: statusCode ?? 307,
      });
    }

    if (
      shouldUseStaticDocsPayload() &&
      params.tab === 'api-reference' &&
      params.locale === 'zh-CN'
    ) {
      const productContext = parseProductSidebarContext(
        location.searchStr,
        params.locale,
      );
      if (productContext) {
        const productPayload = await readStaticDocsPayload<
          DocsPagePayload | DocsRedirectPayload
        >({
          locale: productContext.locale,
          slugSegments: productContext.slugSegments,
          tab: productContext.tab,
        });

        if (productPayload && !('redirectUrl' in productPayload)) {
          payload = {
            ...payload,
            titleVersionSwitcher: getProductTitleVersionSwitcher(
              payload.activePath,
              productContext,
              payload.sidebarHeader?.versionSwitcher,
            ),
            activeTab: productPayload.activeTab,
            sidebar: productPayload.sidebar,
            sidebarHeader: productPayload.sidebarHeader,
          };
        }
      }
    }

    const origin = shouldUseStaticDocsPayload()
      ? productOrigin(location.pathname, location.searchStr)
      : undefined;
    payload = await withProductSidebar(
      payload,
      origin?.from ?? getProductSidebarSource(deps?.from),
      (input) =>
        shouldUseStaticDocsPayload()
          ? resolvePlatformStaticDocsPayload<
              DocsPagePayload | DocsRedirectPayload
            >(input)
          : getDocsPagePayload({ data: input }),
      origin?.fromScope ?? deps?.fromScope,
    );
    await preloadDocsPageContent(payload);

    return { ...normalizeDocsPagePayload(payload), productOrigin: origin };
  },
  head: ({ loaderData }) =>
    loaderData ? createDocsRouteSeoHead(loaderData) : {},
  component: Page,
});

function Page() {
  const params = Route.useParams();
  const {
    activePath,
    productOrigin: loadedOrigin,
    activeTab,
    analyticsPageContext,
    analyticsPageType,
    body,
    breadcrumb,
    contentPath,
    description,
    lastUpdated,
    layoutMode,
    hideToc,
    markdownUrl,
    sidebarHeader,
    slug,
    toc,
    tocMaxDepth,
    title,
    titlePlatforms,
    titleVersionSwitcher,
  } = Route.useLoaderData();

  // A direct visit starts with the query-free API page. Resolve its product
  // menu after hydration, also when switching between menus on the same URL.
  const router = useRouter();
  const origin = useLocation({
    select: (location) =>
      shouldUseStaticDocsPayload()
        ? productOrigin(location.pathname, location.searchStr)
        : undefined,
  });
  useEffect(() => {
    if (
      origin?.from === loadedOrigin?.from &&
      origin?.fromScope === loadedOrigin?.fromScope
    )
      return;
    void router.invalidate({ filter: (match) => match.routeId === Route.id });
  }, [
    router,
    origin?.from,
    origin?.fromScope,
    loadedOrigin?.from,
    loadedOrigin?.fromScope,
  ]);

  // Remember this page so the search dialog can offer it under "Recent". Keyed
  // on the resolved title so a client-side navigation to another page re-records.
  useEffect(() => {
    if (typeof window === 'undefined' || !title) {
      return;
    }
    recordRecentPage({
      description,
      title,
      url: window.location.pathname,
    });
  }, [description, title]);

  return (
    <DocsContent
      activePath={activePath}
      activeTab={activeTab}
      analyticsPageContext={analyticsPageContext}
      analyticsPageType={analyticsPageType}
      body={body}
      breadcrumb={breadcrumb}
      contentPath={contentPath}
      description={description}
      lastUpdated={lastUpdated}
      layoutMode={layoutMode}
      hideToc={hideToc}
      locale={params.locale}
      markdownUrl={markdownUrl}
      sidebarHeader={sidebarHeader}
      slug={slug}
      title={title}
      titlePlatforms={titlePlatforms}
      titleVersionSwitcher={titleVersionSwitcher}
      toc={toc}
      tocMaxDepth={tocMaxDepth}
    />
  );
}

function normalizeDocsPagePayload(payload: DocsPagePayload): DocsPagePayload {
  return {
    ...payload,
    lastUpdated: ensureDocsLastUpdatedMetadata(payload.lastUpdated),
  };
}

export function getKnownPlatformSearchParam(
  searchStr?: string,
  canonicalPath = '',
) {
  const platform = new URLSearchParams(searchStr ?? '').get('platform');
  const normalizedPlatform = platform
    ? normalizePlatformForPath(platform.trim().toLowerCase(), canonicalPath)
    : null;

  return normalizedPlatform && isKnownPlatform(normalizedPlatform)
    ? normalizedPlatform
    : undefined;
}

export function payloadSupportsPlatform(
  payload: DocsPagePayload | DocsRedirectPayload,
  platform: PlatformKey,
) {
  const platformTabs = getPayloadPlatformTabs(payload);

  if (!platformTabs) {
    return false;
  }

  try {
    const platforms = JSON.parse(platformTabs.platforms) as unknown;
    return Array.isArray(platforms) && platforms.includes(platform);
  } catch {
    return false;
  }
}

function getPayloadPlatformTabs(
  payload: DocsPagePayload | DocsRedirectPayload,
) {
  if ('redirectUrl' in payload || payload.body.kind === 'openapi') {
    return undefined;
  }

  return payload.body.platformTabs;
}

function slugAlreadyTargetsPlatform(slugSegments: string[]) {
  const lastSegment = slugSegments.at(-1);

  return lastSegment ? isKnownPlatform(lastSegment) : false;
}
