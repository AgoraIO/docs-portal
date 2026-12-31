import { Link, useRouter } from '@tanstack/react-router';
import type { TOCItemType } from 'fumadocs-core/toc';
import type { OpenAPIPageProps } from 'fumadocs-openapi/ui';
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  Edit3Icon,
  ExternalLinkIcon,
  HistoryIcon,
  ListIcon,
} from 'lucide-react';
import {
  type MouseEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { AccountGuidance } from '@/components/account-guidance/AccountGuidance';
import { IntroductionSdkDemoActions } from '@/components/docs-overview/IntroductionSdkDemoActions';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { DocsPageAnalyticsContext } from '@/lib/analytics/docs-page-context';
import {
  captureDocsTocClicked,
  type DocsPageType,
  registerDocsPageContext,
} from '@/lib/analytics/posthog';
import {
  type ApiReferenceLink,
  appendApiReferenceTrail,
  isApiReferencePath,
  readApiReferenceTrail,
  withApiReferenceTrail,
} from '@/lib/api-reference-context';
import { cn } from '@/lib/cn';
import { isCnPublicDocsPath } from '@/lib/cn-public-routing';
import {
  findDocsHeadingForHash,
  getActiveDocsScrollContainer,
  getDocsHashHref,
  scrollDocsHashTargetAfterLayout,
  syncDocsHashTargetFromLocation,
} from '@/lib/docs-hash';
import {
  type DocsLastUpdatedMetadata,
  ensureDocsLastUpdatedMetadata,
} from '@/lib/docs-last-updated';
import type { DocsLayoutMode } from '@/lib/docs-layout';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import { filterDocsToc, getDocsHeadingTitle } from '@/lib/docs-toc';
import type { DocsBreadcrumbItem } from '@/lib/docs-tree';
import {
  type AppLocale,
  DEFAULT_LOCALE,
  normalizeLocale,
} from '@/lib/i18n/i18n-config';
import { isPublicMarkdownLocale } from '@/lib/machine-readable-docs';
import { getPlatformLabel, type PlatformKey } from '@/lib/platforms/registry';
import { toCnContentSearchUrl } from '@/lib/search/cn-search-urls.mjs';
import { DOCS_REGION } from '@/lib/site-region';
import {
  PlatformHeaderTabs,
  PlatformPageProvider,
  PlatformPanel,
  PlatformTabsGroup,
  PlatformTabsPlacementProvider,
  usePlatformPageContext,
} from '../mdx/PlatformTabsGroup';
import { FumadocsOpenApiContent } from '../openapi/FumadocsOpenApiContent';
import { DocsContentBody } from './DocsContentBody';
import { DocsMeasurementContext } from './DocsContentMeasurement';
import { DocsSearchLandingEngagement } from './DocsSearchLandingEngagement';
import { DocsVersionDropdown } from './DocsVersionDropdown';
import { DocVersionNotice } from './DocVersionControls';
import { DocsCopyMenu } from './docs-copy-menu';
import { getDocsSourceLinks } from './docs-source-links';

const DOCS_ARTICLE_RETURN_STORAGE_KEY = 'docs-portal:article-return:v1';
const TOC_ACTIVE_OFFSET = 96;
const TOC_VISIBLE_INTERSECTION_THRESHOLD = 4;
const ARTICLE_RETURN_MAX_AGE_MS = 30 * 60 * 1000;

type DocsArticleReturnRecord = {
  createdAt: number;
  source: {
    href: string;
    title: string;
  };
  targetPage: string;
};

type DocsArticleReturnLink = {
  href: string;
  title: string;
};

function PlatformTitleBadges({
  fallbackPlatforms,
  locale,
  platformTabs,
}: {
  fallbackPlatforms: PlatformKey[];
  locale: AppLocale | string;
  platformTabs?: {
    initialPlatform?: PlatformKey;
  };
}) {
  const pageContext = usePlatformPageContext();
  const selectedPlatform =
    platformTabs?.initialPlatform ?? pageContext?.activePlatform;
  const platforms = selectedPlatform ? [selectedPlatform] : fallbackPlatforms;
  const labels = platforms.map((platform) =>
    getPlatformLabel(platform, normalizeLocale(locale) ?? DEFAULT_LOCALE),
  );

  if (labels.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label={locale === 'zh-CN' ? '适用平台' : 'Platforms'}
      className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0"
    >
      {labels.map((label) => (
        <li
          className="inline-flex h-6 items-center rounded-md border border-[color:color-mix(in_srgb,var(--accent-brand)_36%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-brand)_12%,transparent)] px-2 text-xs font-semibold leading-none text-[color:var(--accent-brand)]"
          key={label}
        >
          {label}
        </li>
      ))}
    </ul>
  );
}

export function DocsContent({
  activePath,
  activeTab,
  analyticsPageContext,
  analyticsPageType,
  body,
  breadcrumb = [],
  contentPath,
  description,
  locale = DEFAULT_LOCALE,
  markdownUrl,
  layoutMode = 'docs',
  hideToc = false,
  lastUpdated,
  sidebarHeader,
  slug,
  title,
  titlePlatforms = [],
  titleVersionSwitcher,
  toc,
  tocMaxDepth,
}: {
  activePath?: string;
  activeTab?: string;
  analyticsPageContext?: DocsPageAnalyticsContext;
  analyticsPageType?: DocsPageType;
  body?: DocsContentBodyPayload;
  breadcrumb?: DocsBreadcrumbItem[];
  contentPath?: string;
  description?: string;
  locale?: AppLocale | string;
  layoutMode?: DocsLayoutMode;
  hideToc?: boolean;
  lastUpdated?: DocsLastUpdatedMetadata;
  markdownUrl?: string;
  sidebarHeader?: DocsSidebarHeader;
  slug?: string;
  title?: string;
  titlePlatforms?: PlatformKey[];
  titleVersionSwitcher?: DocsSidebarHeader['versionSwitcher'];
  toc: TOCItemType[];
  tocMaxDepth?: number;
}) {
  const { i18n } = useTranslation('common');
  const currentLocale = normalizeLocale(locale) ?? DEFAULT_LOCALE;
  const canCopyMarkdownContent = isPublicMarkdownLocale(currentLocale);
  const t = i18n.getFixedT(currentLocale, 'common');
  const displayTitle = title ?? slug;
  const lastUpdatedMetadata = ensureDocsLastUpdatedMetadata(lastUpdated);
  const sourceTitle = displayTitle ?? t('app.name');
  const currentPageKey = getCurrentDocsPageKey();
  const searchLandingPathname =
    analyticsPageContext?.pathname ??
    activePath ??
    (typeof window === 'undefined' ? '' : window.location.pathname);
  const storedArticleReturnLink = useDocsArticleReturnLink(currentPageKey);
  const [apiTrail, setApiTrail] = useState<ApiReferenceLink[]>([]);
  useEffect(() => {
    const url = currentPageKey
      ? new URL(currentPageKey, window.location.origin)
      : null;
    setApiTrail(url ? readApiReferenceTrail(url) : []);
  }, [currentPageKey]);
  const sharedReturnLink = apiTrail.at(-1);
  const articleReturnLink = sharedReturnLink
    ? {
        ...sharedReturnLink,
        href: withApiReferenceTrail(
          sharedReturnLink.href,
          apiTrail.slice(0, -1),
          window.location.origin,
        ),
      }
    : storedArticleReturnLink?.href === breadcrumb[0]?.url
      ? null
      : storedArticleReturnLink;
  const sourceLinks = getDocsSourceLinks(contentPath);
  const { bodyRef: articleBodyRef, handleClick: handleArticleBodyLinkClick } =
    useTrackDocsArticleLinkNavigation({ sourceTitle, currentPageKey });
  // A single crumb that just repeats the page title (the H1 right below) adds no
  // wayfinding — suppress it. Multi-item breadcrumbs always render.
  const isDemoGallery = contentPath === 'zh-CN/reference/demo/index.mdx';
  const showBreadcrumb =
    breadcrumb.length > 1 ||
    (breadcrumb.length === 1 && breadcrumb[0].title !== displayTitle);
  const resolvedBody =
    body ??
    (contentPath
      ? ({
          contentPath,
          kind: 'mdx',
        } satisfies DocsContentBodyPayload)
      : undefined);
  const isOpenApiBody = resolvedBody?.kind === 'openapi';
  const effectiveLayoutMode = isOpenApiBody ? 'openapi' : layoutMode;
  const isOpenApiLayout = effectiveLayoutMode === 'openapi';
  // openapi and hideToc both let the article fill the width and hide the toc.
  const isHomePage = contentPath === 'zh-CN/introduction/index.mdx';
  const accountGuidanceEnabled =
    currentLocale === 'zh-CN' &&
    (contentPath === 'zh-CN/reference/sdks' ||
      contentPath === 'zh-CN/reference/sdks.mdx' ||
      contentPath?.startsWith('zh-CN/reference/demo/'));
  const contentFillsWidth = isOpenApiLayout || hideToc || isHomePage;
  const platformTabs =
    resolvedBody?.kind === 'mdx' || resolvedBody?.kind === 'platform-group'
      ? resolvedBody.platformTabs
      : undefined;
  const hidePlatformTabs =
    resolvedBody?.kind === 'mdx'
      ? resolvedBody.hidePlatformTabs === true
      : false;
  const isMdxBody =
    resolvedBody?.kind === 'mdx' || resolvedBody?.kind === 'platform-group';
  const analyticsContentKind = isOpenApiBody ? 'openapi' : 'mdx';

  useEffect(() => {
    if (currentLocale !== 'en') return;
    registerDocsPageContext({
      canonicalProduct: analyticsPageContext?.product,
      contentId: analyticsPageContext?.contentId,
      contentKind: analyticsContentKind,
      journeyStage: analyticsPageContext?.journeyStage,
      locale: currentLocale,
      navSection: analyticsPageContext?.navSection,
      navSectionTitle: analyticsPageContext?.navSectionTitle,
      pageType: analyticsPageContext?.pageType ?? analyticsPageType,
      pathname: analyticsPageContext?.pathname ?? activePath,
      tab: activeTab,
      title: analyticsPageContext?.title,
      version: analyticsPageContext?.version,
    });
  }, [
    activePath,
    activeTab,
    analyticsContentKind,
    analyticsPageContext,
    analyticsPageType,
    currentLocale,
  ]);

  useEffect(() => {
    if (!isMdxBody) {
      return;
    }

    const handleHashChange = () => {
      syncDocsHashTargetFromLocation('auto');
    };

    const frame = window.requestAnimationFrame(handleHashChange);
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [isMdxBody]);

  const article = (
    <article
      lang={currentLocale}
      data-docs-home={isHomePage ? 'true' : undefined}
      className={cn(
        'flex min-w-0 flex-col',
        platformTabs ? 'gap-3' : 'gap-4',
        contentFillsWidth
          ? 'max-w-none'
          : 'mx-auto max-w-[var(--docs-content-max)]',
      )}
    >
      <DocsSearchLandingEngagement
        locale={currentLocale}
        pathname={searchLandingPathname}
      />
      {isHomePage ? (
        <h1 className="sr-only">{displayTitle}</h1>
      ) : (
        <header
          className={cn(
            'flex flex-col gap-4 border-b border-[color:var(--line-soft)]',
            platformTabs ? 'pb-0' : 'pb-4',
          )}
        >
          {articleReturnLink ? (
            <a
              className="inline-flex min-w-0 w-fit items-center gap-1.5 rounded-md text-[13px] leading-5 font-medium text-[color:var(--ink-3)] transition-colors hover:text-[color:var(--ink-1)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              href={articleReturnLink.href}
            >
              <ArrowLeftIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">
                {t('docs.returnToSource', { title: articleReturnLink.title })}
              </span>
            </a>
          ) : null}
          {showBreadcrumb && !isDemoGallery ? (
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 text-[color:var(--ink-4)]">
                {breadcrumb.map((item, index) => {
                  const isLast = index === breadcrumb.length - 1;

                  return (
                    <li
                      className="flex min-w-0 items-center gap-2"
                      key={item.url ?? item.title}
                    >
                      {index > 0 ? (
                        <span
                          aria-hidden="true"
                          className="text-[color:var(--line-strong)]"
                        >
                          /
                        </span>
                      ) : null}
                      {item.url && !isLast ? (
                        <a
                          className="truncate transition-colors hover:text-[color:var(--ink-1)]"
                          href={item.url}
                        >
                          {item.title}
                        </a>
                      ) : (
                        <span
                          aria-current={isLast ? 'page' : undefined}
                          className={cn(
                            'truncate',
                            isLast && 'text-[color:var(--ink-2)]',
                          )}
                        >
                          {item.title}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          ) : null}
          <div className="flex flex-col gap-3 min-[87.5rem]:flex-row min-[87.5rem]:items-start min-[87.5rem]:gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex max-w-4xl flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="min-w-0 text-[2rem] leading-[1.12] font-bold tracking-[-0.022em] text-[color:var(--ink-1)] sm:text-[2.375rem]">
                  {displayTitle}
                </h1>
                {currentLocale === 'zh-CN' && (
                  <PlatformTitleBadges
                    fallbackPlatforms={titlePlatforms}
                    locale={currentLocale}
                    platformTabs={platformTabs}
                  />
                )}
                {titleVersionSwitcher && (
                  <DocsVersionDropdown
                    locale={currentLocale}
                    versionSwitcher={titleVersionSwitcher}
                  />
                )}
              </div>
              {lastUpdatedMetadata.source !== 'fallback' && (
                <p
                  className="mt-2 inline-flex items-center gap-1.5 text-[13px] leading-5 text-[color:var(--ink-4)]"
                  data-testid="docs-last-updated"
                >
                  <HistoryIcon
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                    data-testid="docs-last-updated-icon"
                  />
                  <span>{t('docs.lastUpdated')} </span>
                  <time dateTime={lastUpdatedMetadata.iso}>
                    {lastUpdatedMetadata.formatted}
                  </time>
                </p>
              )}
              {description && !isDemoGallery ? (
                <p className="mt-3 max-w-2xl text-[17.5px] leading-[1.55] text-[color:var(--ink-3)] [overflow-wrap:anywhere]">
                  {description}
                </p>
              ) : null}
            </div>
            {!contentFillsWidth || (canCopyMarkdownContent && markdownUrl) ? (
              <div
                className={cn(
                  'flex w-full min-w-0 flex-wrap items-center justify-between gap-2 min-[87.5rem]:w-auto min-[87.5rem]:shrink-0 min-[87.5rem]:translate-y-1',
                  !(canCopyMarkdownContent && markdownUrl) &&
                    'min-[87.5rem]:hidden',
                )}
              >
                {!contentFillsWidth ? (
                  <DocsTableOfContents
                    className="min-[87.5rem]:hidden"
                    locale={currentLocale}
                    sourceLinks={sourceLinks}
                    toc={toc}
                    tocMaxDepth={tocMaxDepth}
                    variant="menu"
                  />
                ) : null}
                {canCopyMarkdownContent && markdownUrl ? (
                  <DocsCopyMenu
                    className="ml-auto"
                    locale={currentLocale}
                    markdownUrl={markdownUrl}
                    slug={slug ?? ''}
                    title={displayTitle ?? ''}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
          {sidebarHeader?.versionSwitcher?.presentation === 'tabs' ? (
            <DocsHeaderScopeTabs header={sidebarHeader} />
          ) : null}
          {platformTabs && !hidePlatformTabs ? (
            <PlatformHeaderTabs
              canonicalPlatform={platformTabs.canonicalPlatform}
              className="pt-1"
              defaultPlatform={platformTabs.defaultPlatform}
              initialPlatform={platformTabs.initialPlatform}
              locale={currentLocale}
              platforms={platformTabs.platforms}
            />
          ) : null}
        </header>
      )}
      {isHomePage ? <IntroductionSdkDemoActions /> : null}
      {activePath ? <DocVersionNotice activePath={activePath} /> : null}
      <AccountGuidance enabled={Boolean(accountGuidanceEnabled)}>
        {isOpenApiBody ? (
          <div
            data-static-docs-body
            onClickCapture={handleArticleBodyLinkClick}
            ref={articleBodyRef}
          >
            <FumadocsOpenApiContent
              contentPath={contentPath}
              locale={currentLocale}
              pageProps={resolvedBody.pageProps}
            />
          </div>
        ) : (
          <div
            className="prose prose-neutral dark:prose-invert max-w-none"
            data-platform-header-tabs={platformTabs ? 'true' : undefined}
            data-static-docs-body
            onClickCapture={handleArticleBodyLinkClick}
            ref={articleBodyRef}
          >
            {resolvedBody?.kind === 'mdx' ? (
              <Suspense fallback={<DocsContentSkeleton />}>
                <PlatformTabsPlacementProvider
                  defaultPlatform={platformTabs?.defaultPlatform}
                  initialPlatform={platformTabs?.initialPlatform}
                  value={platformTabs || hidePlatformTabs ? 'header' : 'inline'}
                >
                  <DocsContentBody
                    contentPath={resolvedBody.contentPath}
                    linkBase={resolvedBody.linkBase}
                    locale={currentLocale}
                  />
                </PlatformTabsPlacementProvider>
              </Suspense>
            ) : null}
            {resolvedBody?.kind === 'platform-group' ? (
              <div className="flex flex-col gap-4" data-platform-group-shell>
                <Suspense fallback={<DocsContentSkeleton />}>
                  <DocsContentBody
                    contentPath={resolvedBody.contentPath}
                    locale={currentLocale}
                  />
                </Suspense>
                <PlatformTabsPlacementProvider
                  defaultPlatform={platformTabs?.defaultPlatform}
                  initialPlatform={platformTabs?.initialPlatform}
                  value="header"
                >
                  <PlatformTabsGroup
                    canonicalPlatform={resolvedBody.canonicalPlatform}
                    defaultPlatform={platformTabs?.defaultPlatform}
                    groupMode="structured"
                    initialPlatform={platformTabs?.initialPlatform}
                    locale={currentLocale}
                    platforms={JSON.stringify(resolvedBody.platforms)}
                    showTabs="false"
                  >
                    {resolvedBody.panels.map((panel) => (
                      <PlatformPanel
                        key={panel.platform}
                        platform={panel.platform}
                      >
                        <div className="prose prose-neutral dark:prose-invert max-w-none">
                          <Suspense fallback={<DocsContentSkeleton />}>
                            <DocsContentBody
                              contentPath={panel.contentPath}
                              locale={currentLocale}
                            />
                          </Suspense>
                        </div>
                      </PlatformPanel>
                    ))}
                  </PlatformTabsGroup>
                </PlatformTabsPlacementProvider>
              </div>
            ) : null}
          </div>
        )}
      </AccountGuidance>
    </article>
  );

  const measuredArticle = (
    <DocsMeasurementContext.Provider
      value={{
        contentPath,
        contentType: resolvedBody?.kind ?? 'unknown',
        platform: titlePlatforms.length === 1 ? titlePlatforms[0] : undefined,
        version: sidebarHeader?.versionSwitcher?.currentId,
      }}
    >
      {article}
    </DocsMeasurementContext.Provider>
  );

  if (!platformTabs) {
    return measuredArticle;
  }

  return (
    <PlatformPageProvider
      locale={currentLocale}
      canonicalPlatform={platformTabs.canonicalPlatform}
      defaultPlatform={platformTabs.defaultPlatform}
      initialPlatform={platformTabs.initialPlatform}
      platforms={platformTabs.platforms}
    >
      {measuredArticle}
    </PlatformPageProvider>
  );
}

function useDocsArticleReturnLink(currentPageKey: string | null) {
  const [returnLink, setReturnLink] = useState<DocsArticleReturnLink | null>(
    null,
  );

  useEffect(() => {
    setReturnLink(readDocsArticleReturnLink(currentPageKey));
  }, [currentPageKey]);

  return returnLink;
}

function useTrackDocsArticleLinkNavigation({
  sourceTitle,
  currentPageKey,
}: {
  sourceTitle: string;
  currentPageKey: string | null;
}) {
  const router = useRouter();
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const body = bodyRef.current;
    const source = getCurrentUrl();
    if (
      !currentPageKey ||
      !body ||
      !source ||
      !isApiReferencePath(source.pathname)
    )
      return;

    // Populate real hrefs so native new-tab navigation and Copy Link Address
    // carry the same context as ordinary clicks, including lazily loaded MDX.
    const prepareLinks = () => {
      const sourceUrl = new URL(source);
      for (const element of body.querySelectorAll<HTMLElement>(
        'a[href], a[id], h2[id], h3[id], h4[id]',
      )) {
        if (
          element instanceof HTMLAnchorElement &&
          element.hasAttribute('href') &&
          !element.hasAttribute('download')
        ) {
          const href = appendApiReferenceTrail(
            element.href,
            sourceUrl,
            sourceTitle,
          );
          if (new URL(href, sourceUrl).href !== element.href)
            element.href = href;
        }
        if (element.id) sourceUrl.hash = element.id;
      }
    };
    prepareLinks();
    const observer = new MutationObserver(prepareLinks);
    observer.observe(body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    });
    return () => observer.disconnect();
  }, [currentPageKey, sourceTitle]);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>('a[href]');

      if (!anchor || !event.currentTarget.contains(anchor)) {
        return;
      }

      trackDocsArticleLinkNavigation(anchor, sourceTitle);
      if (
        anchor.hasAttribute('download') ||
        (anchor.target && anchor.target !== '_self')
      )
        return;
      const sourceUrl = getCurrentUrl();
      if (!sourceUrl) return;
      // Return to the field/section containing the clicked type, even if the
      // reader scrolled there without changing the address bar's hash.
      const precedingAnchor = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>(
          'a[id], h2[id], h3[id], h4[id]',
        ),
      )
        .filter((element) =>
          Boolean(
            element.compareDocumentPosition(anchor) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        )
        .at(-1);
      if (precedingAnchor) sourceUrl.hash = precedingAnchor.id;
      const href = appendApiReferenceTrail(anchor.href, sourceUrl, sourceTitle);
      if (href !== anchor.href) {
        event.preventDefault();
        void router.navigate({ href });
      }
    },
    [router, sourceTitle],
  );
  return { bodyRef, handleClick };
}

function trackDocsArticleLinkNavigation(
  anchor: HTMLAnchorElement,
  sourceTitle: string,
) {
  if (
    anchor.hasAttribute('download') ||
    (anchor.target && anchor.target !== '_self')
  ) {
    return;
  }

  const targetUrl = getSameOriginUrl(anchor.href);
  const sourceUrl = getCurrentUrl();

  if (!targetUrl || !sourceUrl) {
    return;
  }

  const targetPage = getDocsPageKey(targetUrl);
  const sourcePage = getDocsPageKey(sourceUrl);

  if (!targetPage || !sourcePage || targetPage === sourcePage) {
    return;
  }

  const record: DocsArticleReturnRecord = {
    createdAt: Date.now(),
    source: {
      href: getPathHref(sourceUrl),
      title: sourceTitle.trim() || getPathHref(sourceUrl),
    },
    targetPage,
  };

  writeArticleReturnRecord(record);
}

function readDocsArticleReturnLink(
  currentPage: string | null,
): DocsArticleReturnLink | null {
  const record = readArticleReturnRecord();

  if (!record || !currentPage) {
    return null;
  }

  if (
    Date.now() - record.createdAt > ARTICLE_RETURN_MAX_AGE_MS ||
    record.targetPage !== currentPage
  ) {
    removeArticleReturnRecord();
    return null;
  }

  const safeSourceHref = getSafeStoredDocsHref(record.source.href);

  if (!safeSourceHref) {
    removeArticleReturnRecord();
    return null;
  }

  // Keep the matched record in sessionStorage so the duplicated mobile and
  // desktop DocsContent renders can both read it. The record is scoped to one
  // target page and expires, so it is cleared on stale or mismatched routes.
  return {
    href: safeSourceHref,
    title: record.source.title,
  };
}

function readArticleReturnRecord(): DocsArticleReturnRecord | null {
  const storage = getSessionStorage();
  const value = storage?.getItem(DOCS_ARTICLE_RETURN_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    const record = JSON.parse(value) as Partial<DocsArticleReturnRecord>;

    if (
      typeof record.createdAt !== 'number' ||
      typeof record.targetPage !== 'string' ||
      typeof record.source?.href !== 'string' ||
      typeof record.source.title !== 'string'
    ) {
      removeArticleReturnRecord();
      return null;
    }

    return {
      createdAt: record.createdAt,
      source: {
        href: record.source.href,
        title: record.source.title,
      },
      targetPage: record.targetPage,
    };
  } catch {
    removeArticleReturnRecord();
    return null;
  }
}

function writeArticleReturnRecord(record: DocsArticleReturnRecord) {
  try {
    getSessionStorage()?.setItem(
      DOCS_ARTICLE_RETURN_STORAGE_KEY,
      JSON.stringify(record),
    );
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

function removeArticleReturnRecord() {
  try {
    getSessionStorage()?.removeItem(DOCS_ARTICLE_RETURN_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

function getSessionStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function getCurrentUrl() {
  if (typeof window === 'undefined') {
    return null;
  }

  return new URL(window.location.href);
}

function getCurrentDocsPageKey() {
  const currentUrl = getCurrentUrl();

  return currentUrl ? getDocsPageKey(currentUrl) : null;
}

function getSameOriginUrl(href: string) {
  const currentUrl = getCurrentUrl();

  if (!currentUrl) {
    return null;
  }

  try {
    const url = new URL(href, currentUrl);
    return url.origin === currentUrl.origin ? url : null;
  } catch {
    return null;
  }
}

function getSafeStoredDocsHref(href: string) {
  const url = getSameOriginUrl(href);

  if (!url || !getDocsPageKey(url)) {
    return null;
  }

  return getPathHref(url);
}

function getDocsPageKey(url: URL) {
  const rawPath = normalizePathname(url.pathname);
  const pathname =
    DOCS_REGION === 'cn' && isCnPublicDocsPath(rawPath)
      ? toCnContentSearchUrl(rawPath)
      : rawPath;

  if (!isDocsPagePath(pathname)) {
    return null;
  }

  return `${pathname}${url.search}`;
}

function isDocsPagePath(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);
  const locale = segments[0];

  return Boolean(
    locale && segments.length >= 2 && normalizeLocale(locale) === locale,
  );
}

function getPathHref(url: URL) {
  return `${normalizePathname(url.pathname)}${url.search}${url.hash}`;
}

function normalizePathname(pathname: string) {
  const normalized = pathname.replace(/\/+$/, '');

  return normalized || '/';
}

function DocsHeaderScopeTabs({ header }: { header: DocsSidebarHeader }) {
  const versionSwitcher = header.versionSwitcher;

  if (!versionSwitcher) {
    return null;
  }

  return (
    <Tabs className="w-auto max-w-full" value={versionSwitcher.currentId}>
      <TabsList
        className="max-w-full justify-start gap-1 overflow-visible px-0"
        variant="line"
      >
        {versionSwitcher.versions.map((version) => (
          <TabsTrigger asChild key={version.id} value={version.id}>
            <Link
              className="h-9 rounded-none px-0 pr-4 text-[13.5px] font-medium after:!bottom-[-3px] data-[state=active]:font-semibold"
              params={{}}
              search={{}}
              to={version.href}
            >
              {version.label}
            </Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export type DocsContentBodyPayload =
  | {
      contentPath: string;
      hidePlatformTabs?: boolean;
      linkBase?: string;
      kind: 'mdx';
      platformTabs?: {
        canonicalPlatform: PlatformKey;
        defaultPlatform?: PlatformKey;
        initialPlatform?: PlatformKey;
        platforms: string;
      };
    }
  | {
      canonicalPlatform: PlatformKey;
      contentPath: string;
      kind: 'platform-group';
      panels: {
        contentPath: string;
        platform: PlatformKey;
      }[];
      platformTabs: {
        canonicalPlatform: PlatformKey;
        defaultPlatform?: PlatformKey;
        initialPlatform?: PlatformKey;
        platforms: string;
      };
      platforms: PlatformKey[];
    }
  | { kind: 'openapi'; pageProps: OpenAPIPageProps };

function DocsContentSkeleton() {
  const { t } = useTranslation('common');
  return (
    <div
      role="status"
      aria-live="polite"
      className="not-prose flex flex-col gap-5 py-1"
      data-testid="docs-content-skeleton"
    >
      <span className="sr-only">{t('docs.contentLoading')}</span>
      <div className="flex flex-col gap-2">
        <span
          className="h-4 w-24 rounded bg-[color:var(--surface-muted)]"
          data-skeleton-line="eyebrow"
        />
        <span
          className="h-7 w-full max-w-xl rounded bg-[color:var(--surface-muted)]"
          data-skeleton-line="hero"
        />
      </div>
      <div className="flex flex-col gap-3">
        <span className="h-4 w-full rounded bg-[color:var(--surface-muted)]" />
        <span className="h-4 w-[92%] rounded bg-[color:var(--surface-muted)]" />
        <span className="h-4 w-[76%] rounded bg-[color:var(--surface-muted)]" />
      </div>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <span className="h-24 rounded-lg border border-[color:var(--line-soft)] bg-card" />
        <span className="h-24 rounded-lg border border-[color:var(--line-soft)] bg-card" />
      </div>
    </div>
  );
}

export function DocsTableOfContents({
  className,
  locale = DEFAULT_LOCALE,
  sourceLinks = null,
  toc,
  tocMaxDepth,
  variant = 'rail',
}: {
  className?: string;
  locale?: AppLocale | string;
  sourceLinks?: ReturnType<typeof getDocsSourceLinks>;
  toc: TOCItemType[];
  tocMaxDepth?: number;
  variant?: 'mobile' | 'rail' | 'menu';
}) {
  const { i18n } = useTranslation('common');
  const currentLocale = normalizeLocale(locale) ?? DEFAULT_LOCALE;
  const t = i18n.getFixedT(currentLocale, 'common');
  const [derivedItems, setDerivedItems] = useState<TOCItemType[]>([]);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const skipMenuRestoreFocus = useRef(false);
  const items = useMemo(() => {
    if (derivedItems.length === 0) {
      return filterDocsToc(toc, tocMaxDepth).filter(
        (item) => typeof item.title === 'string',
      );
    }

    const sourceByUrl = new Map(toc.map((item) => [item.url, item]));

    // Rendered headings define reading order and the active platform's IDs.
    return filterDocsToc(derivedItems, tocMaxDepth)
      .map((item) => sourceByUrl.get(item.url) ?? item)
      .filter((item) => typeof item.title === 'string');
  }, [derivedItems, toc, tocMaxDepth]);
  const [primaryActiveUrl, setPrimaryActiveUrl] = useState(
    () => items[0]?.url ?? '',
  );
  const [visibleUrls, setVisibleUrls] = useState<Set<string>>(
    () => new Set(items[0]?.url ? [items[0].url] : []),
  );

  const scrollToHeading = useCallback(
    (url: string) => {
      if (variant === 'menu') skipMenuRestoreFocus.current = true;
      setPrimaryActiveUrl(url);
      setVisibleUrls((current) => {
        const next = new Set(current);
        next.add(url);
        return next;
      });
      setIsMobileOpen(false);
      scrollDocsHashTargetAfterLayout(url, {
        behavior: 'auto',
        locale: currentLocale,
      });
    },
    [currentLocale, variant],
  );

  useEffect(() => {
    if (variant !== 'menu') return;
    const desktop = window.matchMedia('(min-width: 87.5rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) setIsMobileOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [variant]);

  useEffect(() => {
    let frame = 0;
    const updateDerivedItems = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      frame = window.requestAnimationFrame(() => {
        setDerivedItems(getVisibleArticleHeadingItems());
      });
    };
    const observer = new MutationObserver(updateDerivedItems);

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'inert', 'data-state'],
      childList: true,
      subtree: true,
    });
    updateDerivedItems();

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (items.length === 0) {
      return;
    }

    let frame = 0;
    const updateActiveUrl = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      frame = requestAnimationFrame(() => {
        const scrollContainer = getActiveDocsScrollContainer();
        const boundary =
          (scrollContainer?.getBoundingClientRect().top ?? 0) +
          TOC_ACTIVE_OFFSET;
        const viewportRect = getScrollViewportRect(scrollContainer);
        const headings = items.map((item) => {
          const heading = findDocsHeadingForHash(item.url);

          return heading && isHeadingActiveForToc(heading) ? heading : null;
        });
        const firstActiveHeadingIndex = headings.findIndex(Boolean);
        let nextActiveUrl =
          firstActiveHeadingIndex >= 0
            ? (items[firstActiveHeadingIndex]?.url ?? '')
            : locale === 'zh-CN'
              ? ''
              : (items[0]?.url ?? '');
        const nextVisibleUrls = new Set<string>();

        for (const [index, item] of items.entries()) {
          const heading = headings[index];

          if (!heading) {
            continue;
          }

          const sectionTop = heading.getBoundingClientRect().top;
          const sectionBottom = getSectionBottomForItem(index, headings, items);

          if (
            sectionBottom - viewportRect.top >
              TOC_VISIBLE_INTERSECTION_THRESHOLD &&
            viewportRect.bottom - sectionTop >
              TOC_VISIBLE_INTERSECTION_THRESHOLD
          ) {
            nextVisibleUrls.add(item.url);
          }

          if (sectionTop <= boundary) {
            nextActiveUrl = item.url;
          }
        }

        setPrimaryActiveUrl(nextActiveUrl);
        setVisibleUrls(nextVisibleUrls);
      });
    };

    const scrollContainer = getActiveDocsScrollContainer();
    const observer = new MutationObserver(updateActiveUrl);

    scrollContainer?.addEventListener('scroll', updateActiveUrl, {
      passive: true,
    });
    window.addEventListener('scroll', updateActiveUrl, { passive: true });
    window.addEventListener('resize', updateActiveUrl);
    observer.observe(document.body, {
      attributeFilter: ['data-state'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    updateActiveUrl();

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      scrollContainer?.removeEventListener('scroll', updateActiveUrl);
      window.removeEventListener('scroll', updateActiveUrl);
      window.removeEventListener('resize', updateActiveUrl);
      observer.disconnect();
    };
  }, [items, locale]);

  const linkItems =
    items.length > 0 ? (
      <TocLinks
        items={items}
        locale={currentLocale}
        onHeadingClick={scrollToHeading}
        primaryActiveUrl={primaryActiveUrl}
        visibleUrls={visibleUrls}
        variant={variant === 'menu' ? 'mobile' : variant}
      />
    ) : (
      <p className="text-sm text-muted-foreground">{t('docs.tocEmpty')}</p>
    );

  const sourceActions = sourceLinks ? (
    <div className="mt-2 flex flex-col gap-1 border-t border-[color:var(--line)] pt-3">
      <a
        className="inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-[color:var(--ink-3)] transition-colors hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)]"
        href={sourceLinks.editUrl}
        rel="noreferrer"
        target="_blank"
      >
        <Edit3Icon className="size-3.5" />
        {t('docs.editPage')}
      </a>
      <a
        className="inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-[color:var(--ink-3)] transition-colors hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)]"
        href={sourceLinks.viewUrl}
        rel="noreferrer"
        target="_blank"
      >
        <ExternalLinkIcon className="size-3.5" />
        {t('docs.viewGithub')}
      </a>
    </div>
  ) : null;

  if (variant === 'menu') {
    return (
      <aside
        aria-label={t('docs.toc')}
        className={className}
        data-testid="docs-toc-menu"
      >
        <Popover
          open={isMobileOpen}
          onOpenChange={(open) => {
            if (open) skipMenuRestoreFocus.current = false;
            setIsMobileOpen(open);
          }}
        >
          <PopoverTrigger asChild>
            <button
              aria-label={t('docs.toc')}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-[color:var(--line-soft)] bg-card px-2.5 text-xs font-medium text-[color:var(--ink-3)] outline-none transition-colors hover:bg-[color:var(--surface-muted)] hover:text-[color:var(--ink-1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-9"
              type="button"
            >
              <ListIcon aria-hidden="true" className="size-4" />
              <span>{t('docs.toc')}</span>
              <ChevronDownIcon
                aria-hidden="true"
                className={cn(
                  'size-3.5 transition-transform',
                  isMobileOpen && 'rotate-180',
                )}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            aria-label={t('docs.toc')}
            collisionPadding={16}
            sideOffset={8}
            className="not-prose max-h-[min(70dvh,var(--radix-popover-content-available-height,70dvh))] w-[min(20rem,calc(100vw-2rem))] max-w-[var(--radix-popover-content-available-width)] overflow-y-auto rounded-xl p-2"
            onCloseAutoFocus={(event) => {
              if (skipMenuRestoreFocus.current) {
                event.preventDefault();
                skipMenuRestoreFocus.current = false;
              }
            }}
          >
            {linkItems}
            {sourceActions}
          </PopoverContent>
        </Popover>
      </aside>
    );
  }

  return (
    <aside
      className={cn(
        'flex flex-col',
        variant === 'mobile' ? 'gap-2' : 'gap-4',
        className,
      )}
    >
      {variant === 'mobile' ? (
        <button
          aria-expanded={isMobileOpen}
          className="flex min-h-10 w-full items-center justify-between rounded-md border border-[color:var(--line-soft)] bg-card px-3 py-2 text-left text-[13px] font-semibold text-[color:var(--ink-2)] transition-colors hover:border-[color:var(--line-strong)] hover:bg-[color:var(--surface-muted)]"
          onClick={() => setIsMobileOpen((isOpen) => !isOpen)}
          type="button"
        >
          <span>{t('docs.toc')}</span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              'size-4 text-[color:var(--ink-4)] transition-transform',
              isMobileOpen && 'rotate-180',
            )}
          />
        </button>
      ) : (
        <div className="px-3 text-[11px] font-semibold tracking-[0.08em] text-[color:var(--ink-3)] uppercase">
          {t('docs.toc')}
        </div>
      )}
      {variant === 'mobile' ? (
        isMobileOpen ? (
          <div className="rounded-md border border-[color:var(--line-soft)] bg-card p-2">
            {linkItems}
          </div>
        ) : null
      ) : (
        linkItems
      )}
      {variant === 'rail' || isMobileOpen ? sourceActions : null}
    </aside>
  );
}

function TocLinks({
  items,
  locale,
  onHeadingClick,
  primaryActiveUrl,
  variant,
  visibleUrls,
}: {
  items: TOCItemType[];
  locale: AppLocale;
  onHeadingClick: (url: string) => void;
  primaryActiveUrl: string;
  variant: 'mobile' | 'rail';
  visibleUrls: Set<string>;
}) {
  const activeRailLinkRef = useRef<HTMLAnchorElement | null>(null);
  const [shareHrefs, setShareHrefs] = useState<Record<string, string>>({});
  useEffect(() => {
    setShareHrefs(
      Object.fromEntries(
        items.map((item) => [item.url, getDocsHashHref(item.url)]),
      ),
    );
  }, [items]);
  const scrollActiveLinkIntoView = useCallback(() => {
    if (variant !== 'rail') {
      return;
    }

    activeRailLinkRef.current?.scrollIntoView?.({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [variant]);
  const setActiveRailLinkRef = useCallback(
    (node: HTMLAnchorElement | null) => {
      activeRailLinkRef.current = node;
      scrollActiveLinkIntoView();
    },
    [scrollActiveLinkIntoView],
  );

  useEffect(() => {
    if (variant !== 'rail' || !primaryActiveUrl) {
      return;
    }

    scrollActiveLinkIntoView();
    window.addEventListener('resize', scrollActiveLinkIntoView);

    return () => {
      window.removeEventListener('resize', scrollActiveLinkIntoView);
    };
  }, [primaryActiveUrl, scrollActiveLinkIntoView, variant]);

  return (
    <nav
      className={cn(
        'flex flex-col',
        variant === 'rail' && 'border-l border-border',
      )}
    >
      {items.map((item) => {
        const isPrimary = item.url === primaryActiveUrl;
        const isVisible = visibleUrls.has(item.url);

        return (
          <a
            aria-current={isPrimary ? 'location' : undefined}
            className={cn(
              'min-w-0 [overflow-wrap:anywhere] leading-5 transition-colors hover:bg-[color:var(--docs-soft-fill)]',
              variant === 'rail'
                ? '-ml-px rounded-r-md border-l-2 border-transparent px-3 py-1.5 text-[12.5px] text-[color:var(--ink-3)] hover:text-[color:var(--ink-2)]'
                : 'rounded-md px-2 py-2 text-sm text-[color:var(--ink-3)] hover:text-[color:var(--ink-1)]',
              isVisible &&
                variant === 'rail' &&
                'border-[color:var(--line-strong)] text-[color:var(--ink-3)]',
              isPrimary &&
                variant === 'rail' &&
                'border-[color:var(--line-strong)] font-medium text-[color:var(--ink-2)]',
              isPrimary &&
                variant === 'mobile' &&
                'bg-[color:var(--docs-soft-fill)] text-[color:var(--ink-1)]',
              item.depth > 2 && (variant === 'rail' ? 'pl-6' : 'pl-4'),
              item.depth > 3 && (variant === 'rail' ? 'pl-8' : 'pl-6'),
            )}
            data-primary={isPrimary ? 'true' : undefined}
            data-visible={isVisible ? 'true' : undefined}
            href={shareHrefs[item.url] ?? item.url}
            key={item.url}
            onClick={(event) => {
              if (
                !item.url.startsWith('#') ||
                event.button !== 0 ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }

              event.preventDefault();
              captureDocsTocClicked({
                anchor: item.url,
                depth: item.depth,
                locale,
                variant,
              });
              onHeadingClick(item.url);
            }}
            ref={
              isPrimary && variant === 'rail' ? setActiveRailLinkRef : undefined
            }
          >
            {item.title}
          </a>
        );
      })}
    </nav>
  );
}

function getVisibleArticleHeadingItems(): TOCItemType[] {
  const article = document.querySelector('article');

  if (!article) {
    return [];
  }

  return Array.from(
    article.querySelectorAll<HTMLHeadingElement>('h2, h3, h4, h5, h6'),
  )
    .filter((heading) => heading.id && !isHiddenFromToc(heading))
    .map((heading) => {
      const headingDepth = Number(heading.tagName.slice(1));

      return {
        depth: heading.hasAttribute('data-accordion-value')
          ? Math.min(headingDepth + 1, 4)
          : headingDepth,
        title: getDocsHeadingTitle(heading),
        url: `#${heading.id}`,
      };
    })
    .filter((item) => item.title.length > 0);
}

function isHeadingActiveForToc(heading: HTMLElement) {
  return (
    !heading.hasAttribute('data-accordion-value') ||
    isOpenAccordionHeading(heading)
  );
}

function isOpenAccordionHeading(heading: HTMLElement) {
  if (!heading.hasAttribute('data-accordion-value')) {
    return false;
  }

  return (
    heading.parentElement
      ?.closest('[data-state]')
      ?.getAttribute('data-state') === 'open'
  );
}

function isHiddenFromToc(element: HTMLElement) {
  for (
    let current: HTMLElement | null = element;
    current;
    current = current.parentElement
  ) {
    if (
      current.hidden ||
      current.getAttribute('aria-hidden') === 'true' ||
      current.getAttribute('data-toc-hidden') === 'true' ||
      current.hasAttribute('inert') ||
      (current.getAttribute('role') === 'tabpanel' &&
        current.getAttribute('data-state') === 'inactive') ||
      ((current.getAttribute('role') === 'region' ||
        current.tagName === 'SECTION') &&
        current.getAttribute('data-state') === 'closed')
    ) {
      return true;
    }
  }

  return false;
}

function getScrollViewportRect(scrollContainer: HTMLElement | null) {
  if (scrollContainer) {
    const rect = scrollContainer.getBoundingClientRect();

    return {
      bottom: rect.bottom,
      top: rect.top,
    };
  }

  return {
    bottom: window.innerHeight,
    top: 0,
  };
}

function getSectionBottomForItem(
  itemIndex: number,
  headings: Array<HTMLElement | null>,
  items: TOCItemType[],
) {
  const currentItem = items[itemIndex];

  for (let index = itemIndex + 1; index < items.length; index += 1) {
    const nextHeading = headings[index];
    const nextItem = items[index];

    if (nextHeading && nextItem.depth <= currentItem.depth) {
      return nextHeading.getBoundingClientRect().top;
    }
  }

  return (
    headings[itemIndex]?.closest('.prose, article')?.getBoundingClientRect()
      .bottom ?? document.body.getBoundingClientRect().bottom
  );
}

function requestAnimationFrame(callback: FrameRequestCallback) {
  if (typeof window.requestAnimationFrame === 'function') {
    return window.requestAnimationFrame(callback);
  }

  return window.setTimeout(() => callback(window.performance.now()), 0);
}
