'use client';

import { Link } from '@tanstack/react-router';
import { CheckIcon } from 'lucide-react';
import {
  getPlatformIconSrc,
  isMonochromePlatformIcon,
} from '@/components/docs-overview/platform-icon-src';
import type { resolveApiAlternatives } from '@/lib/api-correspondence/client';
import { toPublicApiUrl } from '@/lib/api-correspondence/types';
import { resolveZhCnApiReferenceEntry } from '@/lib/api-reference-breadcrumb';
import type { ApiReferenceCardEntry } from '@/lib/api-reference-cards-data.zh-cn';
import { cn } from '@/lib/cn';

type Result = ReturnType<typeof resolveApiAlternatives>;

export function ApiPlatformList({
  platforms,
  currentPlatform,
  result,
  mode,
  onSelect,
}: {
  platforms: ApiReferenceCardEntry[];
  currentPlatform?: string;
  result?: Result;
  mode: 'desktop' | 'mobile';
  onSelect: () => void;
}) {
  function renderEntry(entry: ApiReferenceCardEntry) {
    const current = entry.platform === currentPlatform;
    const targets = result
      ? [...result.exact, ...result.related].filter(
          (target) =>
            resolveZhCnApiReferenceEntry(target.member.url)?.href ===
            entry.href,
        )
      : [];
    const icon = getPlatformIconSrc(entry.platformId);
    const identity = (detail?: string) => (
      <>
        <img
          alt=""
          src={icon}
          referrerPolicy="no-referrer"
          className={cn(
            'size-4 shrink-0 transition-[filter,opacity]',
            !current &&
              'grayscale opacity-70 group-hover:grayscale-0 group-hover:opacity-100 group-focus-visible:grayscale-0 group-focus-visible:opacity-100',
            isMonochromePlatformIcon(icon) && 'dark:invert',
          )}
        />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span>{entry.platform}</span>
          {detail ? (
            <span className="block text-xs leading-5 text-muted-foreground">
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
    if (targets.length)
      return (
        <div key={entry.href}>
          {targets.map((target) => (
            <Link
              key={target.target}
              to={target.href.split('#')[0]}
              hash={target.member.anchor}
              params={{}}
              search={{}}
              preload={false}
              onClick={onSelect}
              className="flex flex-col rounded-md hover:bg-accent"
            >
              <span className={rowClass}>
                {identity(target.member.name)}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {target.relation === 'exact' ? '对应 API' : '相关 API'}
                  {' · '}
                  {target.member.version}
                </span>
              </span>
              {target.difference ? (
                <span className="pr-3 pb-2 pl-9 text-xs leading-5 text-muted-foreground">
                  {target.difference}
                </span>
              ) : null}
            </Link>
          ))}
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
    return (
      <Link
        key={entry.href}
        to={toPublicApiUrl(entry.href)}
        params={{}}
        search={{}}
        preload={false}
        onClick={onSelect}
        className={cn(rowClass, 'hover:bg-accent')}
      >
        {identity()}
        <span className="shrink-0 text-xs text-muted-foreground">
          {entry.apiType === 'client-api' ? '概览' : 'API 参考'}
        </span>
      </Link>
    );
  }
  const sdkPlatforms = platforms.filter(
    (entry) => entry.apiType === 'client-api',
  );
  const otherReferences = platforms.filter(
    (entry) => entry.apiType !== 'client-api',
  );
  return (
    <>
      {sdkPlatforms.length ? (
        <div className="min-h-0 max-h-[min(500px,65dvh)] flex-1 overflow-y-auto overscroll-contain p-1">
          {sdkPlatforms.map(renderEntry)}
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
        </div>
      ) : null}
    </>
  );
}
