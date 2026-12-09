'use client';

import { RotateCwIcon, SearchIcon, XIcon } from 'lucide-react';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { DocVersionBadge } from '@/components/docs-shell/DocVersionBadge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { resolveDocVersion } from '@/lib/doc-versions';
import {
  getPlatformLabel,
  isKnownPlatform,
  normalizePlatformKey,
} from '@/lib/platforms/registry';
import {
  getRecentEnglishSearchPages,
  type RecentPage,
} from '@/lib/recently-viewed';
import {
  groupEnglishSearchResults,
  type RenderedSearchEntry,
} from '@/lib/search/english-search-entry';
import {
  EnglishSearchFilters,
  type EnglishSearchFiltersProps,
} from './EnglishSearchFilters';
import { HighlightedText } from './HighlightedText';

type Props = {
  query: string;
  onSubmit: (query: string) => void;
  results: RenderedSearchEntry[];
  status: 'idle' | 'loading' | 'error' | 'ready';
  apiUnavailable: boolean;
  onRetry: () => void;
  filters: EnglishSearchFiltersProps;
};

const SKELETON_ROWS = [0, 1, 2, 3];

export function EnglishDocsSearchPage({
  query,
  onSubmit,
  results,
  status,
  onRetry,
  apiUnavailable,
  filters,
}: Props) {
  const [recent, setRecent] = useState<RecentPage[]>([]);
  useEffect(() => {
    if (!query) setRecent(getRecentEnglishSearchPages('/en/search'));
  }, [query]);
  const headingId = useId();
  const inputId = useId();
  const statusId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // The draft follows the submitted query whenever the prop changes (history
  // back/forward, link navigation, external clear). Adjusting state during
  // render avoids a stale-draft frame that a useEffect would cause.
  const [draft, setDraft] = useState(query);
  const [syncedQuery, setSyncedQuery] = useState(query);
  if (query !== syncedQuery) {
    setSyncedQuery(query);
    setDraft(query);
  }

  const trimmedQuery = query;
  const hasQuery = trimmedQuery !== '';
  const hasResults = results.length > 0;
  const isLoading = status === 'loading';
  const showPrompt = status === 'idle' || (status === 'ready' && !hasQuery);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(draft.trim());
  }

  function handleClear() {
    setDraft('');
    inputRef.current?.focus();
    if (hasQuery) {
      onSubmit('');
    }
  }

  const statusMessage = getStatusMessage(status, trimmedQuery, results.length);

  return (
    <main
      aria-labelledby={headingId}
      className="mx-auto w-full max-w-[860px] pt-6 pb-12 sm:px-6 sm:pt-8"
    >
      <h1
        className="font-heading text-lg font-semibold tracking-tight text-foreground"
        id={headingId}
      >
        Search docs
      </h1>

      <search className="mt-3 block">
        <form
          className="flex items-center gap-2"
          action="/en/search"
          method="get"
          onSubmit={handleSubmit}
        >
          <label className="sr-only" htmlFor={inputId}>
            Search Agora documentation
          </label>
          <div
            className={cn(
              'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-input bg-card pr-1 pl-3 transition-[border-color,box-shadow]',
              'focus-within:border-[color:var(--docs-info)] focus-within:ring-[3px] focus-within:ring-[color:color-mix(in_srgb,var(--docs-info)_14%,transparent)]',
            )}
          >
            <SearchIcon
              aria-hidden="true"
              className="size-[18px] shrink-0 text-muted-foreground"
            />
            <input
              aria-describedby={statusId}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className="h-10 w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
              enterKeyHint="search"
              id={inputId}
              name="q"
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Search guides, API references, and error codes"
              ref={inputRef}
              spellCheck={false}
              type="search"
              value={draft}
            />
            {draft !== '' ? (
              <Button
                aria-label="Clear search"
                className="size-9 shrink-0 text-muted-foreground"
                onClick={handleClear}
                size="icon"
                type="button"
                variant="ghost"
              >
                <XIcon aria-hidden="true" />
              </Button>
            ) : null}
          </div>
          <Button className="h-11 sm:px-5" type="submit">
            Search
          </Button>
        </form>
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <EnglishSearchFilters {...filters} />
        </div>
      </search>

      <section
        aria-busy={isLoading}
        aria-labelledby={statusId}
        className="mt-5"
      >
        <p
          aria-live="polite"
          className={cn(
            'text-sm text-muted-foreground',
            // Keep the status in the accessibility tree but out of view when
            // the visible state below already says the same thing.
            (showPrompt || status === 'error') && 'sr-only',
          )}
          id={statusId}
          role="status"
        >
          {statusMessage}
        </p>

        {showPrompt && recent.length > 0 ? (
          <>
            <h2 className="text-sm font-medium text-muted-foreground">
              Recent
            </h2>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {recent.map((page) => (
                <ResultRow key={page.url} result={page} />
              ))}
            </ul>
          </>
        ) : null}
        {apiUnavailable ? (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            SDK API search is temporarily unavailable.
          </p>
        ) : null}

        {status === 'error' ? (
          <div
            className="mt-2 flex flex-col items-start gap-3 rounded-lg border border-border bg-card px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Search is unavailable right now.
              </p>
              <p className="text-sm text-muted-foreground">
                Check your connection, then try again.
              </p>
            </div>
            <Button
              className="h-11 sm:h-9"
              onClick={onRetry}
              type="button"
              variant="outline"
            >
              <RotateCwIcon aria-hidden="true" data-icon="inline-start" />
              Retry
            </Button>
          </div>
        ) : null}

        {isLoading && !hasResults ? (
          <ul aria-hidden="true" className="mt-2 divide-y divide-border">
            {SKELETON_ROWS.map((row) => (
              <li className="space-y-2 py-3.5" key={row}>
                <div className="h-3 w-1/4 animate-pulse rounded bg-muted motion-reduce:animate-none" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-muted motion-reduce:animate-none" />
                <div className="h-3 w-5/6 animate-pulse rounded bg-muted/70 motion-reduce:animate-none" />
              </li>
            ))}
          </ul>
        ) : null}

        {status === 'ready' && hasQuery && !hasResults ? (
          <div className="mt-2 space-y-1 text-sm">
            <p className="text-foreground">
              Try fewer words, a different spelling, or an API name such as{' '}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.8125rem]">
                joinChannel
              </code>
              .
            </p>
          </div>
        ) : null}

        {hasResults && (status === 'ready' || isLoading)
          ? groupEnglishSearchResults(results).map(({ kind, entries }) => (
              <section key={kind} className="mt-4">
                <h2 className="text-sm font-medium text-muted-foreground">
                  {kind === 'sdk-api' ? 'API Reference' : 'Documentation'}
                </h2>
                <ol className="mt-2 divide-y divide-border border-y border-border">
                  {entries.map(({ page }) => (
                    <ResultRow key={page.id ?? page.url} result={page} />
                  ))}
                </ol>
              </section>
            ))
          : null}
      </section>
    </main>
  );
}

function ResultRow({
  result,
}: {
  result: RecentPage & Partial<RenderedSearchEntry>;
}) {
  const variants = Object.entries(result.platformUrls ?? {});
  const [selectedUrl, setSelectedUrl] = useState<string>();
  const href =
    variants.find(([, url]) => url === selectedUrl)?.[1] ?? result.url;
  const selectId = useId();

  const path = result.path?.length ? result.path : (result.breadcrumbs ?? []);
  const summary = result.snippet ?? result.description;
  const docVersion = resolveDocVersion(result.url)?.version;
  const kindLabel = getKindLabel(result.objectType);
  const platformText =
    variants.length > 1
      ? undefined
      : formatPlatforms(result.titlePlatforms ?? result.platform);

  return (
    <li className="group relative py-3.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {kindLabel ? (
          <span className="font-medium text-foreground/80">{kindLabel}</span>
        ) : null}
        {path.length > 0 ? (
          <span className="min-w-0 break-words">
            <HighlightedText value={path.join(' › ')} />
          </span>
        ) : null}
        {platformText ? <span>{platformText}</span> : null}
        {docVersion ? <DocVersionBadge version={docVersion} /> : null}
      </div>
      <h3 className="mt-1 text-base leading-snug font-medium">
        <a
          className="rounded-sm text-foreground underline-offset-4 outline-none hover:text-[color:var(--docs-info)] hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          href={href}
        >
          <HighlightedText value={result.title} />
        </a>
      </h3>
      {summary ? (
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          <HighlightedText value={summary} />
        </p>
      ) : null}
      {variants.length > 1 ? (
        <div className="mt-2 flex items-center gap-2">
          <label className="text-xs text-muted-foreground" htmlFor={selectId}>
            Platform
          </label>
          <select
            className="h-11 max-w-full rounded-md sm:h-8 border border-input bg-transparent px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
            id={selectId}
            onChange={(event) => setSelectedUrl(event.target.value)}
            value={href}
          >
            {variants.every(([, url]) => url !== result.url) ? (
              <option value={result.url}>Default</option>
            ) : null}
            {variants.map(([key, url]) => (
              <option key={key} value={url}>
                {platformLabel(key)}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </li>
  );
}

function platformLabel(key: string) {
  const normalized = normalizePlatformKey(key);
  return isKnownPlatform(normalized) ? getPlatformLabel(normalized, 'en') : key;
}

function formatPlatforms(platforms: string[] | undefined) {
  if (!platforms || platforms.length === 0) {
    return undefined;
  }

  const labels = [...new Set(platforms.map(platformLabel))];
  return labels.length <= 3
    ? labels.join(', ')
    : `${labels.slice(0, 3).join(', ')} +${labels.length - 3}`;
}

function getKindLabel(objectType: RenderedSearchEntry['objectType']) {
  if (objectType === 'sdk-api') {
    return 'SDK API';
  }
  if (objectType === 'openapi') {
    return 'REST API';
  }
  return undefined;
}

function getStatusMessage(
  status: Props['status'],
  query: string,
  count: number,
) {
  switch (status) {
    case 'idle':
      return 'Enter a search term.';
    case 'loading':
      return query ? `Searching for “${query}”…` : 'Searching…';
    case 'error':
      return 'Search is unavailable right now.';
    case 'ready':
      if (!query) {
        return 'Enter a search term.';
      }
      if (count === 0) {
        return `No results for “${query}”.`;
      }
      return `Top results for “${query}”`;
  }
}
