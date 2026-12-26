'use client';

import { Link } from '@tanstack/react-router';
import { ChevronLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import type { AppLocale } from '@/lib/i18n/i18n-config';
import { ApiPlatformControl } from './ApiPlatformControl';
import { DocsVersionDropdown } from './DocsVersionDropdown';

export function DocsSidebarHeaderBlock({
  className,
  header,
  locale,
  mode,
  onSelectPath,
  platformControl,
  sourceUrl,
}: {
  className?: string;
  header: DocsSidebarHeader;
  locale: AppLocale;
  mode: 'desktop' | 'mobile';
  onSelectPath: () => void;
  /** Replaces the platform label with a platform selector when available. */
  platformControl?: ReactNode;
  sourceUrl?: string;
}) {
  const versionSwitcher = header.versionSwitcher;
  const apiNavigation = locale === 'zh-CN' ? header.apiNavigation : undefined;
  const platform = apiNavigation
    ? apiNavigation.navigationCatalog && {
        id: apiNavigation.navigationCatalog.platformId,
        label: apiNavigation.navigationCatalog.platform,
      }
    : header.platform;
  const hasPlatformContext = Boolean(
    platform || platformControl || apiNavigation,
  );
  const solution =
    apiNavigation?.navigationCatalog?.apiType !== 'restful-api'
      ? apiNavigation?.navigationCatalog?.solutionTitle
      : undefined;

  return (
    <div
      className={cn(
        mode === 'desktop'
          ? 'mb-4 pb-5'
          : hasPlatformContext
            ? 'mb-2 px-2 pt-3 pb-5'
            : 'mb-2 rounded-lg border border-border px-3 pt-3 pb-5',
        mode === 'desktop' && !apiNavigation && 'border-b border-border/70',
        className,
      )}
    >
      {header.backHref && header.backLabel ? (
        <Link
          className={cn(
            'flex items-center gap-2 rounded-[7px] font-medium text-[color:var(--ink-3)] hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)]',
            mode === 'desktop'
              ? 'mb-4 px-2 py-1.5 text-[13px]'
              : 'mb-4 px-0 py-1 text-sm text-muted-foreground hover:bg-transparent',
          )}
          onClick={onSelectPath}
          params={{}}
          search={{}}
          to={header.backHref}
        >
          <ChevronLeftIcon className="size-4" />
          <span className="min-w-0 truncate">{header.backLabel}</span>
        </Link>
      ) : null}
      <div
        className={cn(
          'flex min-w-0 flex-col items-stretch gap-2 font-semibold text-[color:var(--ink-1)]',
          hasPlatformContext &&
            'border-l-2 border-[color:var(--docs-context-line)] py-px pl-[11px]',
          mode === 'desktop'
            ? hasPlatformContext
              ? 'mx-2 text-[15px]'
              : 'px-2 text-[15px]'
            : 'text-sm text-foreground',
        )}
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {apiNavigation?.productTitle ?? header.productTitle ?? header.title}
          {solution ? <span className="font-normal"> · {solution}</span> : null}
        </span>
        {platformControl ?? (
          <ApiPlatformControl
            header={header}
            locale={locale}
            sourceUrl={sourceUrl}
            mode={mode}
            onSelectPath={onSelectPath}
          />
        )}
      </div>
      {versionSwitcher && versionSwitcher.presentation !== 'tabs' ? (
        <DocsVersionDropdown
          className={
            mode === 'desktop' ? 'mt-4 mx-2 w-[calc(100%-1rem)]' : 'mt-4 w-full'
          }
          locale={locale}
          onSelectPath={onSelectPath}
          versionSwitcher={versionSwitcher}
        />
      ) : null}
    </div>
  );
}
