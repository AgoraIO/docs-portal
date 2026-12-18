import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { DocsContent } from '@/components/docs-shell/DocsContent';
import { ensureDocsLastUpdatedMetadata } from '@/lib/docs-last-updated';
import { getDocsPagePayload, getDocsTabIndex } from '@/lib/docs-page';
import type {
  DocsPagePayload,
  DocsRedirectPayload,
} from '@/lib/docs-page.server';
import { preserveRedirectSearch } from '@/lib/docs-redirect-url';
import { preloadDocsPageContent } from '@/lib/docs-route-preload';
import { isPublishedDocLocale } from '@/lib/docs-routing';
import {
  readStaticDocsPayload,
  shouldUseStaticDocsPayload,
} from '@/lib/docs-static-manifest';
import { resolveStaticLegacySitemapRedirect } from '@/lib/legacy-sitemap/static-redirects';
import { createDocsRouteSeoHead } from '@/lib/static-seo';

export const Route = createFileRoute('/$locale/$tab/')({
  loader: async ({ location, params }) => {
    if (!isPublishedDocLocale(params.locale)) {
      throw notFound();
    }

    if (shouldUseStaticDocsPayload()) {
      const legacyRedirect = resolveStaticLegacySitemapRedirect(
        `/${params.locale}/${params.tab}`,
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

    const payload = shouldUseStaticDocsPayload()
      ? await readStaticDocsPayload<DocsPagePayload | DocsRedirectPayload>({
          locale: params.locale,
          ...(params.locale === 'en' ? { preloadModule: true } : {}),
          slugSegments: [],
          tab: params.tab,
        })
      : await (async () => {
          const page = await getDocsTabIndex({
            data: {
              locale: params.locale,
              tab: params.tab,
            },
          });

          if (!page) {
            return null;
          }

          if (page.url !== `/${params.locale}/${params.tab}`) {
            throw redirect({
              href: preserveRedirectSearch(page.url, location),
            });
          }

          return getDocsPagePayload({
            data: {
              locale: params.locale,
              search: location.searchStr,
              slugSegments: [],
              tab: params.tab,
            },
          });
        })();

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

    await preloadDocsPageContent(payload);

    return {
      ...payload,
      lastUpdated: ensureDocsLastUpdatedMetadata(payload.lastUpdated),
    };
  },
  head: ({ loaderData }) =>
    loaderData ? createDocsRouteSeoHead(loaderData) : {},
  component: TabIndexPage,
});

function TabIndexPage() {
  const params = Route.useParams();
  const {
    activePath,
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
  } = Route.useLoaderData();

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
      toc={toc}
      tocMaxDepth={tocMaxDepth}
    />
  );
}
