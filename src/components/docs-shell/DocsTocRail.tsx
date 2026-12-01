'use client';

import type { TOCItemType } from 'fumadocs-core/toc';
import { cn } from '@/lib/cn';
import type { AppLocale } from '@/lib/i18n/i18n-config';
import { DocsTableOfContents } from './DocsContent';
import type { DocsSourceLinks } from './docs-source-links';
import { useTransientScrollbar } from './useTransientScrollbar';

export function DocsTocRail({
  locale,
  sourceLinks,
  toc,
  tocMaxDepth,
}: {
  locale?: AppLocale | string;
  sourceLinks?: DocsSourceLinks | null;
  toc: TOCItemType[];
  tocMaxDepth?: number;
}) {
  const { isScrollbarVisible, scrollContainerRef } =
    useTransientScrollbar<HTMLDivElement>();

  return (
    <aside
      className={cn(
        'hidden w-[220px] shrink-0 bg-transparent min-[1400px]:sticky min-[1400px]:top-[var(--docs-shell-header-offset)] min-[1400px]:block min-[1400px]:min-h-0 min-[1400px]:self-start',
        locale === 'zh-CN'
          ? 'min-[1400px]:h-[var(--docs-shell-rail-height,var(--docs-shell-body-height))]'
          : 'min-[1400px]:h-[var(--docs-shell-body-height)]',
      )}
      data-testid="docs-toc-rail"
    >
      <div
        className={cn(
          'docs-scrollbar h-full min-h-0 overflow-y-auto px-2 py-9 pl-6',
          isScrollbarVisible && 'docs-scrollbar-visible',
        )}
        data-testid="docs-toc-rail-scroll"
        data-docs-rail-scroll
        ref={scrollContainerRef}
      >
        <DocsTableOfContents
          locale={locale}
          sourceLinks={sourceLinks}
          toc={toc}
          tocMaxDepth={tocMaxDepth}
        />
      </div>
    </aside>
  );
}
