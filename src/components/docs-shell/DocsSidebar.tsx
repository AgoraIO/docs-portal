'use client';

import { useEffect } from 'react';
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/cn';
import { hasDocVersionCatalog } from '@/lib/doc-version-navigation';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import {
  addIntroductionResourceLinks,
  type DocsSidebarNode,
} from '@/lib/docs-tree';
import type { AppLocale } from '@/lib/i18n/i18n-config';
import { getDocsSidebarMode } from '@/lib/reference-center-navigation';
import { ApiReferenceProductNav } from './ApiReferenceProductNav';
import { DocsSidebarHeaderBlock } from './DocsSidebarHeaderBlock';
import { DocsSidebarProductLink } from './DocsSidebarProductLink';
import { DocsSidebarTree } from './DocsSidebarTree';
import { DocVersionSelector } from './DocVersionControls';
import { useTransientScrollbar } from './useTransientScrollbar';

export function DocsSidebar({
  activePath,
  header,
  locale,
  nodes,
  onSelectPath,
  resetKey,
}: {
  activePath: string;
  header?: DocsSidebarHeader;
  locale: AppLocale;
  nodes: DocsSidebarNode[];
  onSelectPath: () => void;
  resetKey: string;
}) {
  const { isScrollbarVisible, scrollContainerRef, scrollToTop } =
    useTransientScrollbar<HTMLDivElement>();
  const productDocsHref =
    (locale === 'zh-CN' ? header?.apiNavigation?.productDocsHref : undefined) ??
    header?.productDocsHref;
  const sidebarMode = getDocsSidebarMode(activePath, locale);
  const hasPrimaryResourceLinks = sidebarMode === 'reference';
  const hasApiProductNav = sidebarMode === 'api';
  const sidebarNodes = addIntroductionResourceLinks({
    activePath,
    locale,
    nodes,
  });

  useEffect(() => {
    void resetKey;

    scrollToTop();
  }, [resetKey, scrollToTop]);

  return (
    <ShadcnSidebar
      className={cn(
        'hidden overflow-hidden bg-transparent text-[color:var(--ink-3)] lg:sticky lg:top-[var(--docs-shell-header-offset)] lg:flex lg:min-h-0 lg:self-start',
        locale === 'zh-CN'
          ? 'lg:h-[var(--docs-shell-rail-height,var(--docs-shell-body-height))]'
          : 'lg:h-[var(--docs-shell-body-height)]',
      )}
      collapsible="none"
      data-testid="docs-sidebar"
      style={
        {
          '--sidebar-width': '16rem',
        } as React.CSSProperties
      }
      variant="inset"
    >
      <SidebarContent
        className={cn(
          'h-full min-h-0',
          sidebarMode ? 'overflow-y-hidden' : 'docs-scrollbar overflow-y-auto',
          !sidebarMode && isScrollbarVisible && 'docs-scrollbar-visible',
        )}
        data-testid="docs-sidebar-scroll"
        data-docs-rail-scroll
        ref={scrollContainerRef}
      >
        <div
          className={cn(
            'pr-3',
            sidebarMode ? 'flex h-full min-h-0 flex-col pt-4' : 'py-4 pb-8',
          )}
        >
          {sidebarMode ? (
            <>
              {hasPrimaryResourceLinks ? (
                <div className="shrink-0">
                  <DocsSidebarTree
                    activePath={activePath}
                    nodes={sidebarNodes}
                    onSelectPath={onSelectPath}
                  />
                </div>
              ) : null}
              {hasApiProductNav ? <ApiReferenceProductNav /> : null}
            </>
          ) : (
            <div>
              {header ? (
                <DocsSidebarHeaderBlock
                  sourceUrl={activePath}
                  header={header}
                  locale={locale}
                  mode="desktop"
                  onSelectPath={onSelectPath}
                />
              ) : null}
              {!hasDocVersionCatalog(nodes, activePath) ? (
                <DocVersionSelector
                  activePath={activePath}
                  className="mx-2 mb-5"
                />
              ) : null}
              <DocsSidebarTree
                activePath={activePath}
                nodes={sidebarNodes}
                onSelectPath={onSelectPath}
              />
            </div>
          )}
          {productDocsHref ? (
            <DocsSidebarProductLink
              href={productDocsHref}
              locale={locale}
              mode="desktop"
              onSelectPath={onSelectPath}
            />
          ) : null}
        </div>
      </SidebarContent>
    </ShadcnSidebar>
  );
}
