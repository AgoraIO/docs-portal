'use client';

import { Link } from '@tanstack/react-router';
import { ArrowUpRightIcon, CheckIcon, SearchIcon } from 'lucide-react';
import { type KeyboardEvent, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';

/** Chinese API integration: browse the declared publication links, not guessed releases. */
export function ApiVersionList({
  onSelect,
  versionSwitcher,
}: {
  onSelect: () => void;
  versionSwitcher: NonNullable<DocsSidebarHeader['versionSwitcher']>;
}) {
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
  const normalizedQuery = query.trim().toLowerCase().replace(/^v/, '');
  const versions = versionSwitcher.versions.filter((version) =>
    version.label.toLowerCase().replace(/^v/, '').includes(normalizedQuery),
  );

  function moveFocus(event: KeyboardEvent<HTMLElement>) {
    const links = Array.from(
      listRef.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [],
    );
    if (!links.length) return;
    const current = links.indexOf(document.activeElement as HTMLAnchorElement);
    let index: number;
    if (event.key === 'ArrowDown') index = (current + 1) % links.length;
    else if (event.key === 'ArrowUp')
      index =
        current < 0
          ? links.length - 1
          : (current - 1 + links.length) % links.length;
    else if (event.key === 'Home' && current >= 0) index = 0;
    else if (event.key === 'End' && current >= 0) index = links.length - 1;
    else return;
    event.preventDefault();
    links[index]?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-2">
      <label className="mx-4 mb-2 flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-border bg-muted/30 px-3 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
        <SearchIcon
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
        <input
          aria-label="搜索版本"
          autoComplete="off"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
          onChange={(event) => {
            setQuery(event.target.value);
            if (listRef.current) listRef.current.scrollTop = 0;
          }}
          onKeyDown={moveFocus}
          placeholder="搜索版本，如 4.5"
          spellCheck={false}
          type="search"
          value={query}
        />
      </label>
      <p
        className="shrink-0 px-4 pb-2 text-xs text-muted-foreground"
        role="status"
      >
        {normalizedQuery ? '找到' : '共'} {versions.length} 个版本
      </p>
      <ul
        aria-label="可选版本"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 [scrollbar-gutter:stable]"
        onKeyDown={moveFocus}
        ref={listRef}
      >
        {versions.map((version) => {
          const isCurrent = version.id === versionSwitcher.currentId;
          const external = /^https?:\/\//i.test(version.href);
          const className = cn(
            'flex min-h-11 items-center gap-2 rounded-md px-3 py-2 text-sm tabular-nums transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            isCurrent && 'bg-accent font-medium',
          );
          const content = (
            <>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {version.label}
              </span>
              {isCurrent ? (
                <>
                  <span className="shrink-0 text-xs font-normal text-muted-foreground">
                    当前版本
                  </span>
                  <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
                </>
              ) : external ? (
                <ArrowUpRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
              ) : null}
              {external ? (
                <span className="sr-only">（在新标签页打开）</span>
              ) : null}
            </>
          );
          return (
            <li key={version.id}>
              {external ? (
                <a
                  aria-current={isCurrent ? 'page' : undefined}
                  className={className}
                  href={version.href}
                  onClick={onSelect}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {content}
                </a>
              ) : (
                <Link
                  aria-current={isCurrent ? 'page' : undefined}
                  className={className}
                  onClick={onSelect}
                  params={{}}
                  search={versionSwitcher.search ?? {}}
                  to={version.href}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
        {versions.length === 0 ? (
          <li className="px-3 py-8 text-center text-sm text-muted-foreground">
            未找到匹配的版本
          </li>
        ) : null}
      </ul>
    </div>
  );
}
