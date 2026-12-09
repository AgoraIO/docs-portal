'use client';

import { Link } from '@tanstack/react-router';
import { CheckIcon, LoaderCircleIcon } from 'lucide-react';
import {
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  getPlatformIconSrc,
  isMonochromePlatformIcon,
} from '@/components/docs-overview/platform-icon-src';
import type { resolveApiAlternatives } from '@/lib/api-correspondence/client';
import type { ApiPageNavigationContext } from '@/lib/api-correspondence/page-navigation';
import { toPublicApiUrl } from '@/lib/api-correspondence/types';
import { resolveZhCnApiReferenceEntry } from '@/lib/api-reference-breadcrumb';
import type { ApiReferenceCardEntry } from '@/lib/api-reference-cards-data.zh-cn';
import { useApiSwitchFeedback } from '@/lib/api-reference-context.react';
import {
  type ApiReferenceContext,
  sharedApiDestination,
} from '@/lib/api-reference-context.zh-cn';
import { cn } from '@/lib/cn';

type Result = ReturnType<typeof resolveApiAlternatives>;

export function ApiPlatformList({
  open = true,
  platforms,
  currentPlatform,
  currentCatalogHref,
  navigationContext,
  result,
  mode,
  pageNavigation,
  platformVersions,
  pendingCatalogs = [],
  feedback,
  onSelect,
}: {
  open?: boolean;
  platforms: ApiReferenceCardEntry[];
  currentPlatform?: string;
  currentCatalogHref?: string;
  navigationContext?: ApiReferenceContext;
  result?: Result;
  mode: 'desktop' | 'mobile';
  pageNavigation?: ApiPageNavigationContext;
  platformVersions?: Record<string, string>;
  pendingCatalogs?: string[];
  feedback?: ReactNode;
  onSelect: () => void;
}) {
  const uniquePlatforms = [
    ...new Map(platforms.map((entry) => [entry.href, entry])).values(),
  ];
  const selectedHref =
    currentCatalogHref ??
    uniquePlatforms.find((entry) => entry.platform === currentPlatform)?.href;
  const selectedRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const switchFeedback = useApiSwitchFeedback();
  useLayoutEffect(() => {
    if (!open || !selectedHref) return;
    const reveal = () => {
      const container = scrollRef.current;
      const selected = selectedRef.current;
      if (!container || !selected || !container.contains(selected)) return;
      const row = selected.getBoundingClientRect();
      const viewport = container.getBoundingClientRect();
      if (row.top >= viewport.top && row.bottom <= viewport.bottom) return;
      container.scrollTop +=
        (row.top + row.bottom - viewport.top - viewport.bottom) / 2;
    };
    reveal();
    const frame = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frame);
  }, [open, selectedHref]);

  function selectWithFeedback(
    event: MouseEvent<HTMLAnchorElement>,
    kind: 'shared' | 'overview',
    catalog: ApiReferenceCardEntry,
    targetUrl: string,
  ) {
    if (event.defaultPrevented) return;
    if (
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey
    ) {
      switchFeedback?.({
        kind,
        catalog,
        targetUrl,
        correspondenceReady: pageNavigation?.state === 'ready',
      });
    }
    onSelect();
  }
  function renderEntry(entry: ApiReferenceCardEntry) {
    const current = entry.href === selectedHref;
    const matchesCatalog = (target: Result['exact'][number]) =>
      resolveZhCnApiReferenceEntry(target.member.url)?.href === entry.href;
    const exactTargets = result?.exact.filter(matchesCatalog) ?? [];
    const relatedTargets = result?.related.filter(matchesCatalog) ?? [];
    const icon = getPlatformIconSrc(entry.platformId);
    const identity = (detail?: string) => (
      <>
        <img
          alt=""
          src={icon}
          referrerPolicy="no-referrer"
          className={cn(
            'size-4 shrink-0',
            isMonochromePlatformIcon(icon) && 'dark:invert',
          )}
        />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span>{entry.platform}</span>
          {detail ? (
            <span className="block text-xs font-normal text-muted-foreground">
              {detail}
            </span>
          ) : null}
        </span>
      </>
    );
    const rowClass = cn(
      'group flex min-h-10 items-center gap-2 rounded-md px-3 py-2 text-sm',
      mode === 'mobile' && 'min-h-11',
    );
    if (current)
      return (
        <button
          key={entry.href}
          type="button"
          aria-current="true"
          ref={selectedRef}
          onClick={onSelect}
          className={cn(
            rowClass,
            'w-full bg-accent text-left font-medium text-accent-foreground',
          )}
        >
          {identity()}
          <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
        </button>
      );
    if (pendingCatalogs.includes(entry.href))
      return (
        <button
          key={entry.href}
          type="button"
          disabled
          aria-busy="true"
          title="正在确认对应 API，请稍候"
          className={cn(rowClass, 'w-full cursor-wait text-left')}
        >
          {identity()}
          <LoaderCircleIcon
            aria-hidden="true"
            className="size-3 shrink-0 animate-spin"
          />
          <span className="sr-only">正在确认对应 API</span>
          <span className="text-xs text-muted-foreground">
            {platformVersions?.[entry.href] ??
              pageNavigation?.targets[entry.href]?.version}
          </span>
        </button>
      );
    const shared = sharedApiDestination(navigationContext, entry.href);
    if (shared)
      return (
        <Link
          key={entry.href}
          to={toPublicApiUrl(shared.url)}
          params={{}}
          search={(previous) => ({ ...previous, ...shared.search })}
          resetScroll={false}
          hash={
            typeof window === 'undefined'
              ? ''
              : window.location.hash.replace(/^#/, '')
          }
          preload={false}
          onClick={(event) =>
            selectWithFeedback(event, 'shared', entry, shared.url)
          }
          title="保留当前共用文档，切换导航平台"
          className={cn(rowClass, 'hover:bg-accent')}
        >
          {identity()}
          {platformVersions?.[entry.href] ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              {platformVersions[entry.href]}
            </span>
          ) : null}
        </Link>
      );
    const renderMember = (target: Result['exact'][number]) => (
      <Link
        key={target.target}
        to={target.href.split('#')[0]}
        hash={target.member.anchor}
        params={{}}
        search={{}}
        preload={false}
        onClick={onSelect}
        title={`${target.member.name} · ${target.member.version}${target.difference ? ` · ${target.difference}` : ''}`}
        className="flex flex-col rounded-md hover:bg-accent"
      >
        <span className={rowClass}>
          {identity(target.member.name)}
          <span className="sr-only">
            {target.relation === 'exact' ? '对应 API' : '相关 API'} ·{' '}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {target.member.version}
          </span>
        </span>
        {target.difference ? (
          <span className="pr-3 pb-2 pl-9 text-xs leading-5 text-muted-foreground">
            {target.difference}
          </span>
        ) : null}
      </Link>
    );
    if (exactTargets.length)
      return (
        <div key={entry.href}>
          {exactTargets.map(renderMember)}
          {relatedTargets.map(renderMember)}
        </div>
      );
    const pageTarget =
      pageNavigation?.state === 'ready'
        ? pageNavigation.targets[entry.href]
        : undefined;
    if (pageTarget)
      return (
        <div key={entry.href}>
          <Link
            to={toPublicApiUrl(pageTarget.url)}
            hash=""
            params={{}}
            search={{}}
            preload={false}
            onClick={onSelect}
            title={`${pageTarget.title}${pageTarget.version ? ` · ${pageTarget.version}` : ''}`}
            className={cn(rowClass, 'hover:bg-accent')}
          >
            {identity()}
            <span className="sr-only">
              对应页{pageTarget.version ? ' · ' : ''}
            </span>
            {pageTarget.version ? (
              <span className="shrink-0 text-xs text-muted-foreground">
                {pageTarget.version}
              </span>
            ) : null}
          </Link>
          {relatedTargets.map(renderMember)}
        </div>
      );
    if (/^https?:\/\//.test(entry.href))
      return (
        <a
          key={entry.href}
          href={entry.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSelect}
          className={cn(rowClass, 'hover:bg-accent')}
        >
          {identity()}
          <span className="shrink-0 text-xs text-muted-foreground">
            外部文档<span className="sr-only">（在新标签页打开）</span>
          </span>
        </a>
      );
    const overviewVersion =
      platformVersions?.[entry.href] ??
      pageNavigation?.overviews[entry.href]?.version;
    return (
      <div key={entry.href}>
        <Link
          to={toPublicApiUrl(entry.href)}
          hash=""
          params={{}}
          search={{}}
          preload={false}
          onClick={(event) =>
            selectWithFeedback(event, 'overview', entry, entry.href)
          }
          title={`${entry.platform}${entry.apiType === 'client-api' ? '平台概览' : ' API 参考'}${overviewVersion ? ` · ${overviewVersion}` : ''}`}
          className={cn(rowClass, 'hover:bg-accent')}
        >
          {identity()}
          <span className="sr-only">
            {entry.apiType === 'client-api' ? '概览' : 'API 参考'}
            {overviewVersion ? ' · ' : ''}
          </span>
          {overviewVersion ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              {overviewVersion}
            </span>
          ) : null}
        </Link>
        {relatedTargets.map(renderMember)}
      </div>
    );
  }
  const sdkPlatforms = uniquePlatforms.filter(
    (entry) => entry.apiType !== 'restful-api',
  );
  const otherReferences = uniquePlatforms.filter(
    (entry) => entry.apiType === 'restful-api',
  );
  const solutions = [...new Set(sdkPlatforms.map((entry) => entry.solutionId))];
  return (
    <>
      {sdkPlatforms.length ? (
        <div
          ref={scrollRef}
          data-testid="api-platform-scroll"
          className="min-h-0 max-h-[min(500px,65dvh)] flex-1 overflow-y-auto overscroll-contain px-1 py-3"
        >
          {solutions.length > 1
            ? solutions.map((solution) => {
                const entries = sdkPlatforms.filter(
                  (entry) => entry.solutionId === solution,
                );
                const title = entries[0].solutionTitle ?? '其他 SDK';
                return (
                  <fieldset
                    key={solution ?? 'other'}
                    aria-label={title}
                    className="min-w-0"
                  >
                    <legend className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">
                      {title}
                    </legend>
                    {entries.map(renderEntry)}
                  </fieldset>
                );
              })
            : sdkPlatforms.map(renderEntry)}
          {feedback}
        </div>
      ) : null}
      {otherReferences.length ? (
        <div
          className={cn(
            'shrink-0 p-1',
            sdkPlatforms.length > 0 && 'border-t border-border',
          )}
        >
          {otherReferences.map(renderEntry)}
          {!sdkPlatforms.length ? feedback : null}
        </div>
      ) : null}
    </>
  );
}
