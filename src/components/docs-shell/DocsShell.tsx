'use client';

import { Link, useLocation, useRouterState } from '@tanstack/react-router';
import type { TOCItemType } from 'fumadocs-core/toc';
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  XIcon,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { SidebarProvider } from '@/components/ui/sidebar';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/cn';
import {
  getDocVersionEntryHref,
  hasDocVersionCatalog,
} from '@/lib/doc-version-navigation';
import type { DocsLayoutMode } from '@/lib/docs-layout';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import { buildDocPath } from '@/lib/docs-routing';
import type { SearchEntry } from '@/lib/docs-search';
import {
  isSidebarPageActive,
  resolveSidebarActiveSearch,
} from '@/lib/docs-sidebar-context';
import type {
  DocsNavigationLink,
  DocsSidebarNode,
  ProductScope,
  TabSummary,
} from '@/lib/docs-tree';
import { addIntroductionResourceLinks } from '@/lib/docs-tree';
import {
  type AppLocale,
  DEFAULT_LOCALE,
  normalizeLocale,
} from '@/lib/i18n/i18n-config';
import { getAppBranding, legacyDocsBannerConfig } from '@/lib/shared';
import { ApiNavigationProvider } from './ApiNavigationProvider';
import { ApiPlatformControl } from './ApiPlatformControl';
import { ApiReadingProvider } from './ApiReadingContext';
import { DocsConfiguredIcon } from './DocsConfiguredIcon';
import { DocsMainColumn } from './DocsMainColumn';
import { DocsSearchDialog } from './DocsSearchDialog';
import { DocsSidebar } from './DocsSidebar';
import { DocsSidebarEndpointLabel } from './DocsSidebarEndpointLabel';
import { DocsSidebarHeaderBlock } from './DocsSidebarHeaderBlock';
import { DocsSidebarProductLink } from './DocsSidebarProductLink';
import { DocsSidebarTree } from './DocsSidebarTree';
import { DocsSiteFooter } from './DocsSiteFooter';
import { DocsSiteMenu } from './DocsSiteMenu';
import { DocsTocRail } from './DocsTocRail';
import { DocVersionSelector } from './DocVersionControls';
import { getDocsSourceLinks } from './docs-source-links';
import { SiteLogoMark } from './SiteLogoMark';
import { useDocVersionSelections } from './useDocVersionSelections';

const DOCS_SHELL_MAX_WIDTH_CLASS_NAME =
  'max-w-[calc(256px+var(--docs-content-max)+3rem+220px+2rem)]';
// 256 sidebar + 800 readable content + 48 gutters + 220 TOC + 32 shell.
// At 1400px the TOC fits without taking space away from the 800px measure.
const DOCS_DESKTOP_GRID_CLASS_NAME =
  'min-[87.5rem]:grid-cols-[256px_minmax(0,1fr)_220px]';
const DOCS_FILL_DESKTOP_GRID_CLASS_NAME =
  'min-[87.5rem]:grid-cols-[256px_minmax(0,1fr)]';
const ENABLED_DOCS_CHROME_LOCALES = new Set<AppLocale>([DEFAULT_LOCALE]);
export const LEGACY_DOCS_BANNER_DISMISSED_STORAGE_KEY =
  'agora-docs:legacy-docs-banner-dismissed';
const LEGACY_DOCS_BANNER_DISMISSED_STORAGE_VALUE = 'true';
const mobilePageLinkClassName =
  'relative flex min-h-10 w-full min-w-0 max-w-full items-start gap-2 overflow-hidden rounded-md px-3 py-2.5 text-left text-sm leading-5 transition-colors before:absolute before:left-1 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-transparent hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>span:first-child]:min-w-0 [&>span:first-child]:flex-1 [&>span:first-child]:break-words [&>span:first-child]:whitespace-normal [&>span:first-child]:[overflow-wrap:anywhere]';
const mobileActivePageLinkClassName =
  'bg-[color:var(--accent-brand-soft)] font-semibold text-[color:var(--accent-brand)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent-brand)_22%,transparent)] before:bg-[color:var(--accent-brand)]';
const mobileInactivePageLinkClassName = 'text-muted-foreground';
const mobileSectionLabelClassName =
  'mt-4 flex min-w-0 max-w-full rounded-md px-2 py-1 text-xs font-semibold uppercase leading-4 tracking-[0.08em] text-muted-foreground [overflow-wrap:anywhere] data-[active=true]:text-[color:var(--ink-2)] [&>span]:min-w-0 [&>span]:break-words [&>span]:whitespace-normal [&>span]:[overflow-wrap:anywhere]';
const mobileSidebarNestedListClassNames = [
  'ml-2 flex min-w-0 max-w-full flex-col gap-1 border-l border-border/70 pl-2',
  'ml-1 flex min-w-0 max-w-full flex-col gap-1 border-l border-border/70 pl-2',
  'ml-0 flex min-w-0 max-w-full flex-col gap-1 border-l border-border/70 pl-2',
] as const;

const mobileSidebarGroupLabelClassName =
  'px-1 pb-0.5 text-xs font-medium uppercase leading-4 tracking-[0.14em] text-muted-foreground';

type LocaleLink = {
  href: string;
  isActive: boolean;
  locale: AppLocale;
};

export function getDocsSidebarResetKey(
  activeTab: string,
  sidebarHeader?: DocsSidebarHeader,
) {
  if (!sidebarHeader) {
    return activeTab;
  }

  return [
    activeTab,
    sidebarHeader.title,
    sidebarHeader.backHref,
    sidebarHeader.versionSwitcher?.currentId ?? '',
    ...(sidebarHeader.apiNavigation?.navigationCatalog
      ? [sidebarHeader.apiNavigation.navigationCatalog.href]
      : []),
  ].join('\0');
}

function CnNavigationProgress() {
  const changingPage = useRouterState({
    select: ({ isLoading, location, resolvedLocation }) =>
      isLoading &&
      resolvedLocation !== undefined &&
      location.pathname !== resolvedLocation.pathname,
  });

  if (!changingPage) return null;

  return (
    <div className="docs-navigation-progress" role="status">
      <span className="sr-only">正在加载文档</span>
    </div>
  );
}

function isLegacyDocsBannerDismissed() {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return (
      window.localStorage.getItem(LEGACY_DOCS_BANNER_DISMISSED_STORAGE_KEY) ===
      LEGACY_DOCS_BANNER_DISMISSED_STORAGE_VALUE
    );
  } catch {
    return false;
  }
}

export function DocsShell({
  activePath,
  activeTab,
  children,
  contentPath,
  loadPages,
  localeLinks,
  locale,
  previous,
  next,
  productScopes,
  sidebar,
  sidebarHeader,
  titleVersionSwitcher,
  tabs: sourceTabs,
  toc,
  tocMaxDepth,
  layoutMode = 'docs',
  hideToc = false,
}: {
  activePath: string;
  activeTab: string;
  children: React.ReactNode;
  contentPath?: string;
  loadPages: () => Promise<SearchEntry[]>;
  layoutMode?: DocsLayoutMode;
  hideToc?: boolean;
  localeLinks: LocaleLink[];
  locale: string;
  next?: DocsNavigationLink;
  previous?: DocsNavigationLink;
  productScopes?: ProductScope[];
  sidebar: DocsSidebarNode[];
  sidebarHeader?: DocsSidebarHeader;
  titleVersionSwitcher?: DocsSidebarHeader['versionSwitcher'];
  tabs: TabSummary[];
  toc: TOCItemType[];
  tocMaxDepth?: number;
}) {
  const { i18n } = useTranslation('common');
  const entrySelections = useDocVersionSelections();
  const tabs = sourceTabs.map((tab) => ({
    ...tab,
    url: getDocVersionEntryHref(tab.url, entrySelections),
  }));
  const currentLocale = normalizeLocale(locale) ?? DEFAULT_LOCALE;
  const apiNavigation =
    currentLocale === 'zh-CN' ? sidebarHeader?.apiNavigation : undefined;
  // Title versions already use a dropdown; sidebar scope tabs remain in the article.
  const apiVersionSwitcher = titleVersionSwitcher
    ? { ...titleVersionSwitcher, presentation: 'dropdown' as const }
    : sidebarHeader?.versionSwitcher;
  const sourceLinks = getDocsSourceLinks(contentPath);
  const t = i18n.getFixedT(currentLocale, 'common');
  const { resolvedTheme, setTheme } = useTheme();
  const [hasMounted, setHasMounted] = useState(false);
  const [isHeaderPointerFocus, setIsHeaderPointerFocus] = useState(false);
  // next-themes cannot know the browser theme during static rendering.
  const isDarkTheme = hasMounted && resolvedTheme === 'dark';

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    // Radix focuses a tab during mousedown, which can retain :focus-visible
    // from the previous keyboard focus. Only the header masks that pointer
    // ring; listen outside the strip too so Tab can restore keyboard focus.
    const showKeyboardFocus = () => setIsHeaderPointerFocus(false);
    document.addEventListener('keydown', showKeyboardFocus, true);
    return () => {
      document.removeEventListener('keydown', showKeyboardFocus, true);
    };
  }, []);
  const themeLabel = `${t('controls.theme.label')}: ${
    isDarkTheme ? t('controls.theme.dark') : t('controls.theme.light')
  }`;
  const headerRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const railScrollPadding = useRef(
    new WeakMap<
      HTMLElement,
      { base: number; extra: number; original: string }
    >(),
  );
  const [headerOffset, setHeaderOffset] = useState(0);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [isLegacyDocsBannerVisible, setIsLegacyDocsBannerVisible] =
    useState(true);
  const sidebarResetKey = getDocsSidebarResetKey(activeTab, sidebarHeader);
  const branding = getAppBranding(currentLocale);
  const homeHref = buildDocPath(currentLocale, 'introduction');
  const dismissLegacyDocsBannerLabel = t('docs.dismissLegacyDocsBanner');

  useEffect(() => {
    if (currentLocale === 'zh-CN' && isLegacyDocsBannerDismissed()) {
      setIsLegacyDocsBannerVisible(false);
    }
  }, [currentLocale]);

  useLayoutEffect(() => {
    const node = headerRef.current;
    if (!node) {
      return;
    }

    const updateHeaderOffset = () => {
      setHeaderOffset(Math.ceil(node.getBoundingClientRect().height));
    };

    updateHeaderOffset();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateHeaderOffset)
        : null;
    resizeObserver?.observe(node);
    window.addEventListener('resize', updateHeaderOffset);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateHeaderOffset);
    };
  }, []);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || layoutMode === 'search') return;

    const releaseScrollPadding = (event: Event) => {
      const area = event.target;
      if (!(area instanceof HTMLElement)) return;
      const padding = railScrollPadding.current.get(area);
      if (!padding?.extra) return;
      const extra =
        area.scrollTop > 0
          ? Math.max(
              0,
              area.scrollTop +
                area.clientHeight -
                (area.scrollHeight - padding.extra),
            )
          : 0;
      if (extra >= padding.extra) return;
      area.style.paddingBottom = extra
        ? `${padding.base + extra}px`
        : padding.original;
      padding.extra = extra;
    };

    // Keep the rail tops below the header. As the site footer enters the
    // viewport, shrink the scroll areas instead of pushing their content up.
    const updateRailHeight = () => {
      const height = Math.max(
        0,
        Math.min(window.innerHeight, body.getBoundingClientRect().bottom) -
          headerOffset,
      );
      const value = `${height}px`;
      if (body.style.getPropertyValue('--docs-shell-rail-height') === value) {
        return;
      }

      const areas = Array.from(
        body.querySelectorAll<HTMLElement>(
          '[data-docs-rail-scroll], [data-docs-rail-scroll] [data-radix-scroll-area-viewport]',
        ),
      ).flatMap((area) => {
        const style = window.getComputedStyle(area);
        if (!area.clientHeight || !/^(auto|scroll)$/.test(style.overflowY)) {
          return [];
        }
        let padding = railScrollPadding.current.get(area);
        if (!padding) {
          padding = {
            base: Number.parseFloat(style.paddingBottom) || 0,
            extra: 0,
            original: area.style.paddingBottom,
          };
          railScrollPadding.current.set(area, padding);
        }
        return [
          {
            area,
            padding,
            scrollTop: area.scrollTop,
            contentHeight: area.scrollHeight - padding.extra,
          },
        ];
      });

      body.style.setProperty('--docs-shell-rail-height', value);

      // A taller viewport can clamp scrollTop even though the rail itself
      // stays fixed. Keep enough space below its content to retain the anchor.
      for (const { area, padding, scrollTop, contentHeight } of areas) {
        const extra =
          scrollTop > 0
            ? Math.max(0, scrollTop + area.clientHeight - contentHeight)
            : 0;
        if (extra !== padding.extra) {
          area.style.paddingBottom = extra
            ? `${padding.base + extra}px`
            : padding.original;
          padding.extra = extra;
        }
        area.scrollTop = scrollTop;
      }
    };

    updateRailHeight();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateRailHeight)
        : null;
    observer?.observe(body);
    body.addEventListener('scroll', releaseScrollPadding, true);
    window.addEventListener('scroll', updateRailHeight, { passive: true });
    window.addEventListener('resize', updateRailHeight);
    return () => {
      observer?.disconnect();
      body.removeEventListener('scroll', releaseScrollPadding, true);
      window.removeEventListener('scroll', updateRailHeight);
      window.removeEventListener('resize', updateRailHeight);
    };
  }, [headerOffset, layoutMode]);

  const dismissLegacyDocsBanner = () => {
    setIsLegacyDocsBannerVisible(false);

    try {
      window.localStorage.setItem(
        LEGACY_DOCS_BANNER_DISMISSED_STORAGE_KEY,
        LEGACY_DOCS_BANNER_DISMISSED_STORAGE_VALUE,
      );
    } catch {
      // The in-memory state still dismisses the banner when storage is blocked.
    }
  };

  const shellOffsetStyle = {
    '--docs-shell-header-offset': `${headerOffset}px`,
    '--docs-shell-body-height': `calc(100svh - ${headerOffset}px)`,
  } as React.CSSProperties;
  const isOpenApiLayout = layoutMode === 'openapi';
  const isSearchLayout = layoutMode === 'search';
  // openapi and hideToc drop the toc rail and let content fill the grid; every
  // layout shares the same outer shell footprint so the sidebar/nav/content
  // align across page types.
  const isHomePage = currentLocale === 'zh-CN' && activePath === homeHref;
  const contentFillsWidth = isOpenApiLayout || hideToc || isHomePage;
  const shellWidthClassName = DOCS_SHELL_MAX_WIDTH_CLASS_NAME;
  const desktopGridClassName = contentFillsWidth
    ? DOCS_FILL_DESKTOP_GRID_CLASS_NAME
    : currentLocale === 'en'
      ? 'min-[87.5rem]:grid-cols-[256px_fit-content(calc(var(--docs-content-max)+3rem))_220px]'
      : DOCS_DESKTOP_GRID_CLASS_NAME;
  const docsChromeLocaleLinks = localeLinks.filter((item) =>
    ENABLED_DOCS_CHROME_LOCALES.has(item.locale),
  );

  return (
    <ApiNavigationProvider
      context={
        currentLocale === 'zh-CN' ? sidebarHeader?.apiNavigation : undefined
      }
    >
      <ApiReadingProvider context={sidebarHeader?.apiContext}>
        <SidebarProvider
          className="block min-h-screen bg-background text-foreground"
          style={shellOffsetStyle}
        >
          <div className="flex min-h-screen min-w-0 flex-1 flex-col">
            {currentLocale === 'zh-CN' && <CnNavigationProgress />}
            <header
              className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl"
              data-testid="docs-shell-header"
              ref={headerRef}
            >
              {docsChromeLocaleLinks.length > 1 ? (
                <nav aria-label="Alternate languages" className="sr-only">
                  {docsChromeLocaleLinks.map((item) => (
                    <a
                      aria-current={item.isActive ? 'page' : undefined}
                      href={item.href}
                      hrefLang={item.locale}
                      key={item.locale}
                    >
                      {item.locale}
                    </a>
                  ))}
                </nav>
              ) : null}
              {currentLocale === 'zh-CN' && isLegacyDocsBannerVisible ? (
                <div className="flex w-full items-center gap-2 border-b border-[color:color-mix(in_srgb,var(--accent-brand)_22%,transparent)] bg-[color:var(--accent-brand-soft)] px-2 py-1.5 sm:px-4">
                  <a
                    className="min-w-0 flex-1 whitespace-normal break-words px-2 py-0.5 text-center text-sm font-medium leading-5 text-[color:var(--accent-brand)] underline-offset-4 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    data-testid="legacy-docs-banner"
                    href={legacyDocsBannerConfig.hrefs[currentLocale]}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {t('docs.legacyDocsBanner')}
                    <span className="sr-only">
                      {' '}
                      ({t('docs.opensInNewTab')})
                    </span>
                  </a>
                  <Button
                    aria-label={dismissLegacyDocsBannerLabel}
                    className="size-11 text-[color:var(--accent-brand)] hover:bg-[color:color-mix(in_srgb,var(--accent-brand)_12%,transparent)] hover:text-[color:var(--accent-brand)] sm:size-6"
                    onClick={dismissLegacyDocsBanner}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <XIcon />
                    <span className="sr-only">
                      {dismissLegacyDocsBannerLabel}
                    </span>
                  </Button>
                </div>
              ) : null}
              <div
                className={cn(
                  'mx-auto flex h-[52px] w-full items-center gap-3 px-4 sm:px-7',
                  currentLocale === 'zh-CN' &&
                    'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)_minmax(0,1fr)]',
                  shellWidthClassName,
                )}
                data-testid="docs-main-header-row"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Sheet
                    open={isMobileSheetOpen}
                    onOpenChange={setIsMobileSheetOpen}
                  >
                    <SheetTrigger asChild>
                      <Button
                        className="size-11 lg:hidden"
                        size="icon"
                        variant="ghost"
                      >
                        <MenuIcon />
                        <span className="sr-only">{t('docs.openMenu')}</span>
                      </Button>
                    </SheetTrigger>
                    <SheetContent
                      className="w-[min(92vw,24rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden p-0 sm:max-w-sm"
                      closeLabel={t('docs.close')}
                      data-testid="docs-mobile-sidebar-sheet"
                      side="left"
                    >
                      <SheetHeader className="min-w-0 border-b pr-12">
                        <SheetTitle className="min-w-0">
                          <Link
                            className="inline-flex h-8 max-w-full min-w-0 items-center gap-2 rounded-sm text-[color:var(--ink-1)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            onClick={() => setIsMobileSheetOpen(false)}
                            params={{}}
                            search={{}}
                            to={homeHref}
                          >
                            <span className="sr-only">{t('app.name')}</span>
                            <SiteLogoMark
                              aria-hidden="true"
                              className={
                                currentLocale === 'en'
                                  ? 'h-8 shrink-0 translate-y-2'
                                  : undefined
                              }
                              locale={currentLocale}
                            />
                            <span
                              aria-hidden="true"
                              className="truncate text-[15px] font-semibold"
                            >
                              {branding.docsLabel}
                            </span>
                          </Link>
                        </SheetTitle>
                        <SheetDescription className="sr-only">
                          {t('docs.openMenu')}
                        </SheetDescription>
                      </SheetHeader>
                      <MobileSidebar
                        activePath={activePath}
                        activeTab={activeTab}
                        currentLocale={currentLocale}
                        isDarkTheme={isDarkTheme}
                        onSelectPath={() => setIsMobileSheetOpen(false)}
                        sidebar={sidebar}
                        sidebarHeader={sidebarHeader}
                        themeLabel={themeLabel}
                        tabs={tabs}
                        toggleTheme={() => {
                          setTheme(isDarkTheme ? 'light' : 'dark');
                          setIsMobileSheetOpen(false);
                        }}
                      />
                    </SheetContent>
                  </Sheet>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Link
                      className="flex h-8 min-w-0 items-center gap-2 text-[15px] font-semibold text-[color:var(--ink-1)]"
                      params={{}}
                      search={{}}
                      to={homeHref}
                    >
                      <span className="sr-only">{t('app.name')}</span>
                      <SiteLogoMark
                        aria-hidden="true"
                        className={
                          currentLocale === 'en'
                            ? 'h-8 shrink-0 translate-y-2'
                            : undefined
                        }
                        locale={currentLocale}
                      />
                      <span aria-hidden="true" className="truncate">
                        {branding.docsLabel}
                      </span>
                    </Link>
                  </div>
                </div>
                {currentLocale === 'en' ? <div className="flex-1" /> : null}
                {currentLocale === 'zh-CN' && !isSearchLayout && (
                  <div
                    className="hidden min-w-0 lg:block"
                    data-testid="docs-desktop-header-search"
                  >
                    <DocsSearchDialog
                      loadPages={loadPages}
                      locale={currentLocale}
                      mode="desktop"
                      productScopes={productScopes}
                    />
                  </div>
                )}
                <div className="ml-auto flex shrink-0 items-center gap-2 lg:col-start-3 lg:ml-0 lg:justify-self-end">
                  {!isSearchLayout && (
                    <div
                      className="lg:hidden"
                      data-testid="docs-mobile-header-actions"
                    >
                      <DocsSearchDialog
                        loadPages={loadPages}
                        locale={currentLocale}
                        mode="mobile"
                        productScopes={productScopes}
                      />
                    </div>
                  )}
                  <div
                    className="hidden items-center gap-2 text-muted-foreground lg:flex"
                    data-testid="docs-desktop-header-actions"
                  >
                    {currentLocale === 'en' && !isSearchLayout ? (
                      <div className="w-80">
                        <DocsSearchDialog
                          loadPages={loadPages}
                          locale={currentLocale}
                          mode="desktop"
                          productScopes={productScopes}
                        />
                      </div>
                    ) : null}
                    <DocsSiteMenu locale={currentLocale} />
                    <Button
                      aria-label={themeLabel}
                      aria-pressed={isDarkTheme}
                      className="hidden text-[color:var(--ink-3)] hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)] dark:hover:bg-[color:var(--docs-soft-fill)] lg:inline-flex lg:size-[34px] lg:rounded-lg"
                      onClick={() => setTheme(isDarkTheme ? 'light' : 'dark')}
                      size="icon"
                      variant="ghost"
                    >
                      {isDarkTheme ? <SunIcon /> : <MoonIcon />}
                      <span className="sr-only">{themeLabel}</span>
                    </Button>
                    <Button
                      aria-label="GitHub"
                      asChild
                      className="hidden text-[color:var(--ink-3)] hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)] dark:hover:bg-[color:var(--docs-soft-fill)] lg:inline-flex lg:size-[34px] lg:rounded-lg"
                      size="icon"
                      variant="ghost"
                    >
                      <a
                        href="https://github.com/AgoraIO/docs-portal"
                        rel="noreferrer"
                        target="_blank"
                      >
                        <GithubMarkIcon />
                      </a>
                    </Button>
                  </div>
                </div>
              </div>
              <nav
                className="group/header-tabs hidden border-b border-border bg-background/80 backdrop-blur-xl md:block"
                data-pointer-focus={isHeaderPointerFocus}
                data-testid="docs-tabs-strip"
                onPointerDownCapture={() => setIsHeaderPointerFocus(true)}
              >
                <div
                  className={cn(
                    'mx-auto flex h-10 w-full justify-start px-4 sm:px-6',
                    shellWidthClassName,
                  )}
                >
                  <Tabs className="w-auto max-w-full" value={activeTab}>
                    <TabsList
                      className="max-w-full justify-start gap-0 overflow-visible px-0"
                      variant="line"
                    >
                      {tabs.map((tab) => (
                        <TabsTrigger asChild key={tab.id} value={tab.id}>
                          <Link
                            className="group/tab h-10 rounded-none px-3.5 text-[13.5px] font-medium after:!bottom-[-3px] group-data-[pointer-focus=true]/header-tabs:focus-visible:border-transparent group-data-[pointer-focus=true]/header-tabs:focus-visible:ring-0 group-data-[pointer-focus=true]/header-tabs:focus-visible:outline-none"
                            params={{}}
                            search={{}}
                            to={tab.url}
                          >
                            {tab.icon ? (
                              <span className="docs-tab-icon">
                                <DocsConfiguredIcon
                                  className="size-3.5"
                                  icon={tab.icon}
                                />
                              </span>
                            ) : null}
                            <span className="grid">
                              <span
                                aria-hidden
                                className="invisible col-start-1 row-start-1 font-semibold"
                              >
                                {tab.title}
                              </span>
                              <span className="col-start-1 row-start-1 group-data-[state=active]/tab:font-semibold">
                                {tab.title}
                              </span>
                            </span>
                          </Link>
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </div>
              </nav>
              {apiNavigation?.catalogs.length &&
              sidebarHeader &&
              !isSearchLayout ? (
                <nav
                  aria-label="API 平台与版本"
                  className="border-t border-border/60 bg-muted/20 lg:hidden"
                  data-testid="api-mobile-navigation"
                >
                  <div
                    className={cn(
                      'mx-auto min-w-0 px-8 sm:px-10',
                      shellWidthClassName,
                    )}
                  >
                    <ApiPlatformControl
                      header={sidebarHeader}
                      locale={currentLocale}
                      mode="mobile"
                      placement="navigation"
                      presentation="sheet"
                      sourceUrl={activePath}
                      versionSwitcher={apiVersionSwitcher}
                    />
                  </div>
                </nav>
              ) : null}
            </header>
            <div
              className={cn(
                isSearchLayout
                  ? 'mx-auto w-full min-w-0 flex-1 px-4'
                  : 'mx-auto grid w-full min-w-0 grid-cols-1 px-4 lg:min-h-[var(--docs-shell-body-height)] lg:grid-cols-[256px_minmax(0,1fr)] lg:items-start',
                shellWidthClassName,
                !isSearchLayout && desktopGridClassName,
              )}
              data-testid="docs-body-shell"
              ref={bodyRef}
            >
              {isSearchLayout ? (
                children
              ) : (
                <>
                  <DocsSidebar
                    activePath={activePath}
                    header={sidebarHeader}
                    locale={currentLocale}
                    nodes={sidebar}
                    onSelectPath={() => setIsMobileSheetOpen(false)}
                    resetKey={sidebarResetKey}
                  />
                  <DocsMainColumn
                    contentFillsWidth={contentFillsWidth}
                    layoutMode={layoutMode}
                    locale={currentLocale}
                    next={next}
                    previous={previous}
                    resetKey={activePath}
                  >
                    {children}
                  </DocsMainColumn>
                  {contentFillsWidth ? null : (
                    <DocsTocRail
                      locale={currentLocale}
                      sourceLinks={sourceLinks}
                      toc={toc}
                      tocMaxDepth={tocMaxDepth}
                    />
                  )}
                </>
              )}
            </div>
            <DocsSiteFooter
              className={cn(
                'mx-auto hidden w-full shrink-0 lg:block',
                shellWidthClassName,
              )}
              contentClassName="px-4 sm:px-6 lg:px-6"
              locale={currentLocale}
            />
          </div>
        </SidebarProvider>
      </ApiReadingProvider>
    </ApiNavigationProvider>
  );
}

function GithubMarkIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <path d="M12 2.25A9.75 9.75 0 0 0 8.92 21.26c.49.09.67-.21.67-.47v-1.68c-2.73.59-3.31-1.16-3.31-1.16-.45-1.14-1.09-1.44-1.09-1.44-.89-.61.07-.6.07-.6.98.07 1.5 1.01 1.5 1.01.88 1.49 2.3 1.06 2.86.81.09-.63.34-1.06.62-1.31-2.18-.25-4.48-1.09-4.48-4.85 0-1.07.38-1.95 1.01-2.64-.1-.25-.44-1.25.1-2.6 0 0 .83-.26 2.69 1.01A9.36 9.36 0 0 1 12 7.01c.83 0 1.65.11 2.43.33 1.86-1.27 2.68-1.01 2.68-1.01.54 1.35.2 2.35.1 2.6.63.69 1.01 1.57 1.01 2.64 0 3.77-2.3 4.6-4.49 4.84.35.3.67.91.67 1.83v2.55c0 .26.18.56.68.47A9.75 9.75 0 0 0 12 2.25Z" />
    </svg>
  );
}

function MobileSidebar({
  activePath,
  activeTab,
  currentLocale,
  isDarkTheme,
  onSelectPath,
  sidebar,
  sidebarHeader,
  themeLabel,
  tabs,
  toggleTheme,
}: {
  activePath: string;
  activeTab: string;
  currentLocale: AppLocale;
  isDarkTheme: boolean;
  onSelectPath: () => void;
  sidebar: DocsSidebarNode[];
  sidebarHeader?: DocsSidebarHeader;
  themeLabel: string;
  tabs: TabSummary[];
  toggleTheme: () => void;
}) {
  const search = useLocation({ select: (location) => location.search });
  const { i18n } = useTranslation('common');
  const productDocsHref =
    (currentLocale === 'zh-CN'
      ? sidebarHeader?.apiNavigation?.productDocsHref
      : undefined) ?? sidebarHeader?.productDocsHref;
  const t = i18n.getFixedT(currentLocale, 'common');
  const currentTab = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];
  const sidebarNodes = addIntroductionResourceLinks({
    activePath,
    locale: currentLocale,
    nodes: sidebar,
  });
  const activeSearch = resolveSidebarActiveSearch(
    sidebarNodes,
    activePath,
    search,
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <ScrollArea
        className="min-h-0 min-w-0 flex-1 overflow-hidden px-3 py-4 sm:px-4"
        data-testid="docs-mobile-sidebar-scroll"
      >
        <div className="flex min-w-0 max-w-full flex-col gap-6 overflow-x-hidden pb-6">
          {currentTab ? (
            <div className="flex min-w-0 flex-col gap-2">
              <p className={mobileSidebarGroupLabelClassName}>
                {t('docs.sectionPickerLabel')}
              </p>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    aria-label={`${t('docs.sectionPickerLabel')}: ${currentTab.title}`}
                    className="h-10 min-w-0 w-full justify-between gap-2 px-3 text-left text-sm font-medium"
                    data-testid="docs-mobile-section-picker"
                    type="button"
                    variant="outline"
                  >
                    <span className="min-w-0 truncate">{currentTab.title}</span>
                    <ChevronDownIcon
                      aria-hidden="true"
                      data-icon="inline-end"
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  aria-label={t('docs.sectionPickerLabel')}
                  className="max-h-72 w-[var(--radix-dropdown-menu-trigger-width)] rounded-lg p-1"
                >
                  <DropdownMenuGroup>
                    {tabs.map((tab) => {
                      const isCurrentTab = tab.id === activeTab;

                      return (
                        <DropdownMenuItem
                          asChild
                          className={cn(
                            'min-h-9 cursor-pointer justify-between rounded-md px-2.5 text-sm',
                            isCurrentTab
                              ? 'font-semibold text-[color:var(--accent-brand)]'
                              : undefined,
                          )}
                          key={tab.id}
                        >
                          <Link
                            aria-current={isCurrentTab ? 'page' : undefined}
                            onClick={onSelectPath}
                            params={{}}
                            search={{}}
                            to={tab.url}
                          >
                            <span className="min-w-0 truncate">
                              {tab.title}
                            </span>
                            {isCurrentTab ? (
                              <CheckIcon
                                aria-hidden="true"
                                className="opacity-80"
                              />
                            ) : null}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null}
          <div className="flex min-w-0 flex-col gap-2.5">
            <p className={mobileSidebarGroupLabelClassName}>
              {t('docs.pagesLabel')}
            </p>
            {sidebarHeader ? (
              <DocsSidebarHeaderBlock
                sourceUrl={activePath}
                header={sidebarHeader}
                locale={currentLocale}
                mode="mobile"
                onSelectPath={onSelectPath}
              />
            ) : null}
            {currentLocale === 'zh-CN' ? (
              <>
                <div className="flex min-w-0 flex-col gap-1">
                  {sidebarNodes.map((node) => (
                    <MobileSidebarNode
                      activePath={activePath}
                      activeSearch={activeSearch}
                      depth={0}
                      key={node.id}
                      node={node}
                      onSelectPath={onSelectPath}
                      sectionDisclosureLabel={(title) =>
                        t('docs.toggleSectionPages', { title })
                      }
                    />
                  ))}
                </div>
                {productDocsHref ? (
                  <DocsSidebarProductLink
                    href={productDocsHref}
                    locale={currentLocale}
                    mode="mobile"
                    onSelectPath={onSelectPath}
                  />
                ) : null}
              </>
            ) : (
              <>
                {!hasDocVersionCatalog(sidebar, activePath) ? (
                  <DocVersionSelector
                    activePath={activePath}
                    className="mb-2"
                    onSelectPath={onSelectPath}
                  />
                ) : null}
                <DocsSidebarTree
                  activePath={activePath}
                  nodes={sidebar}
                  onSelectPath={onSelectPath}
                />
              </>
            )}
          </div>
        </div>
      </ScrollArea>
      <div
        className="flex shrink-0 items-center gap-2 border-t border-border px-3 py-2 text-muted-foreground sm:px-4"
        data-testid="docs-mobile-sidebar-tools"
      >
        <DocsSiteMenu locale={currentLocale} mobile onNavigate={onSelectPath} />
        <Button
          aria-label={themeLabel}
          aria-pressed={isDarkTheme}
          className="size-11"
          onClick={toggleTheme}
          size="icon"
          variant="ghost"
        >
          {isDarkTheme ? <SunIcon /> : <MoonIcon />}
          <span className="sr-only">{themeLabel}</span>
        </Button>
      </div>
    </div>
  );
}

function MobileSidebarNode({
  activePath,
  activeSearch,
  depth,
  node,
  onSelectPath,
  sectionDisclosureLabel,
}: {
  activePath: string;
  activeSearch: Record<string, unknown>;
  depth: number;
  node: DocsSidebarNode;
  onSelectPath: () => void;
  sectionDisclosureLabel: (title: string) => string;
}) {
  if (node.type === 'page') {
    const isActive = isSidebarPageActive(node, activePath, activeSearch);
    const content = (
      <>
        {node.method ? (
          <DocsSidebarEndpointLabel method={node.method} title={node.title} />
        ) : (
          <span className="block min-w-0 flex-1 break-words whitespace-normal [overflow-wrap:anywhere]">
            {node.title}
          </span>
        )}
        {node.showNavigationArrow ? (
          <ArrowRightIcon
            aria-hidden="true"
            className="ml-auto size-3.5 shrink-0 text-[color:var(--ink-4)] transition-colors group-hover:text-[color:var(--ink-1)] group-focus-visible:text-[color:var(--ink-1)]"
          />
        ) : node.external || node.linked ? (
          <ExternalLinkIcon className="size-4 shrink-0 text-[color:var(--ink-4)]" />
        ) : null}
      </>
    );
    const className = cn(
      mobilePageLinkClassName,
      node.showNavigationArrow && 'group',
      isActive
        ? mobileActivePageLinkClassName
        : mobileInactivePageLinkClassName,
    );

    if (node.external) {
      return (
        <a
          aria-current={isActive ? 'page' : undefined}
          className={className}
          href={node.href ?? node.url}
          onClick={onSelectPath}
          rel="noreferrer noopener"
          target="_blank"
        >
          {content}
        </a>
      );
    }

    return (
      <Link
        aria-current={isActive ? 'page' : undefined}
        className={className}
        onClick={onSelectPath}
        params={{}}
        rel={node.linked ? 'noreferrer noopener' : undefined}
        search={node.search ?? {}}
        target={node.linked ? '_blank' : undefined}
        to={node.url}
      >
        {content}
      </Link>
    );
  }

  return (
    <MobileSidebarSectionNode
      activePath={activePath}
      activeSearch={activeSearch}
      depth={depth}
      node={node}
      onSelectPath={onSelectPath}
      sectionDisclosureLabel={sectionDisclosureLabel}
    />
  );
}

function MobileSidebarSectionNode({
  activePath,
  activeSearch,
  depth,
  node,
  onSelectPath,
  sectionDisclosureLabel,
}: {
  activePath: string;
  activeSearch: Record<string, unknown>;
  depth: number;
  node: Extract<DocsSidebarNode, { type: 'section' }>;
  onSelectPath: () => void;
  sectionDisclosureLabel: (title: string) => string;
}) {
  const hasActiveChild = node.children.some((child) =>
    isMobileSidebarNodeActive(child, activePath, activeSearch),
  );
  const disclosureDefault = node.activePathOpen ?? node.defaultOpen;
  const shouldRevealActivePath =
    disclosureDefault !== false && (hasActiveChild || node.url === activePath);
  const [isOpen, setIsOpen] = useState(
    !node.collapsible || shouldRevealActivePath,
  );

  useEffect(() => {
    if (shouldRevealActivePath) {
      setIsOpen(true);
    }
  }, [shouldRevealActivePath]);

  if (!node.url && node.collapsible) {
    return (
      <div className="flex min-w-0 max-w-full flex-col gap-1">
        <button
          aria-expanded={isOpen}
          aria-label={sectionDisclosureLabel(node.title)}
          className={cn(
            mobilePageLinkClassName,
            'items-center justify-between',
            mobileInactivePageLinkClassName,
          )}
          onClick={() => setIsOpen((value) => !value)}
          type="button"
        >
          <span className="min-w-0 flex-1 break-words text-left whitespace-normal [overflow-wrap:anywhere]">
            {node.title.replaceAll('-', ' ')}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              'size-4 shrink-0 transition-transform',
              isOpen ? 'rotate-0' : '-rotate-90',
            )}
          />
        </button>
        {isOpen ? (
          <div className={getMobileSidebarNestedListClassName(depth)}>
            {node.children.map((child) => (
              <MobileSidebarNode
                activePath={activePath}
                activeSearch={activeSearch}
                depth={depth + 1}
                key={child.id}
                node={child}
                onSelectPath={onSelectPath}
                sectionDisclosureLabel={sectionDisclosureLabel}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  if (node.url) {
    const isActive = node.url === activePath;

    return (
      <div className="flex min-w-0 max-w-full flex-col gap-1">
        <div className="flex min-w-0 items-stretch gap-1">
          <Link
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              mobilePageLinkClassName,
              'min-h-11 flex-1 items-center',
              isActive
                ? mobileActivePageLinkClassName
                : mobileInactivePageLinkClassName,
            )}
            onClick={onSelectPath}
            params={{}}
            search={{}}
            to={node.url}
          >
            <span>{node.title.replaceAll('-', ' ')}</span>
          </Link>
          {node.children.length > 0 ? (
            <button
              aria-expanded={isOpen}
              aria-label={sectionDisclosureLabel(node.title)}
              className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => setIsOpen((value) => !value)}
              type="button"
            >
              <ChevronDownIcon
                aria-hidden="true"
                className={cn(
                  'size-4 transition-transform',
                  isOpen ? 'rotate-0' : '-rotate-90',
                )}
              />
            </button>
          ) : null}
        </div>
        {isOpen ? (
          <div className={getMobileSidebarNestedListClassName(depth)}>
            {node.children.map((child) => (
              <MobileSidebarNode
                activePath={activePath}
                activeSearch={activeSearch}
                depth={depth + 1}
                key={child.id}
                node={child}
                onSelectPath={onSelectPath}
                sectionDisclosureLabel={sectionDisclosureLabel}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-1">
      <p
        className={mobileSectionLabelClassName}
        data-active={hasActiveChild ? 'true' : undefined}
      >
        <span>{node.title.replaceAll('-', ' ')}</span>
      </p>
      <div className={getMobileSidebarNestedListClassName(depth)}>
        {node.children.map((child) => (
          <MobileSidebarNode
            activePath={activePath}
            activeSearch={activeSearch}
            depth={depth + 1}
            key={child.id}
            node={child}
            onSelectPath={onSelectPath}
            sectionDisclosureLabel={sectionDisclosureLabel}
          />
        ))}
      </div>
    </div>
  );
}

function getMobileSidebarNestedListClassName(depth: number) {
  return mobileSidebarNestedListClassNames[
    Math.min(depth, mobileSidebarNestedListClassNames.length - 1)
  ];
}

function isMobileSidebarNodeActive(
  node: DocsSidebarNode,
  activePath: string,
  search: Record<string, unknown>,
): boolean {
  if (node.type === 'page') {
    return isSidebarPageActive(node, activePath, search);
  }

  if (node.url === activePath) {
    return true;
  }

  return node.children.some((child) =>
    isMobileSidebarNodeActive(child, activePath, search),
  );
}
