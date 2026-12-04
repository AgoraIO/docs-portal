'use client';

import {
  ArrowUpRightIcon,
  Clock3Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { DocsTaskFeedback } from '@/components/docs-shell/DocsTaskFeedback';
import { SearchBrowseFilters } from '@/components/search/SearchBrowseFilters';
import { SearchInput } from '@/components/search/SearchInput';
import { SearchResultList } from '@/components/search/SearchResultList';
import { SearchTypeTabs } from '@/components/search/SearchTypeTabs';
import { SignedNumberSearchHint } from '@/components/search/SignedNumberSearchHint';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  ResultsSnapshot,
  SearchSnapshot,
} from '@/lib/analytics/docs-measurement';
import {
  getDocsMeasurement,
  selectDocsResult,
} from '@/lib/analytics/measurement';
import { observeVisible } from '@/lib/analytics/visibility';
import type { ProductScope } from '@/lib/docs-tree';
import { getRecentPages, type RecentPage } from '@/lib/recently-viewed';
import {
  getCnProductLabel,
  getCnSearchProductGroups,
} from '@/lib/search/cn-product-labels';
import {
  getCnSearchPlatformLabel,
  getCnSearchPlatforms,
} from '@/lib/search/cn-search-context';
import {
  cnSearchFamilyLabels,
  getCnSearchFamily,
} from '@/lib/search/cn-search-family';
import {
  type CnSearchPageResponse,
  isPublicCnSearchUrl,
  loadCnSearchCatalog,
  mergeSearchPageGroups,
  type SearchFacets,
  type SearchPageGroup,
  searchCnDocsPage,
} from '@/lib/search/cn-search-page';
import { isCnSearchPlatform } from '@/lib/search/cn-search-platforms';
import {
  getCnSearchResponseFamilyOrder,
  getCnSearchResultEntries,
} from '@/lib/search/cn-search-presentation';
import {
  type SearchFailure,
  searchFailureDetails,
} from '@/lib/search/search-failure';
import {
  parseSearchPageState,
  SEARCH_MAX_LOADED_PAGES,
  type SearchPageState,
} from '@/lib/search/search-page-state';

type SearchStatus = 'loading' | 'loaded' | 'error';
const examples = ['Token', 'manualSOS', '云端录制', '降噪'];

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
const staticSearchState = parseSearchPageState({});

export function DocsSearchPage(props: {
  state: SearchPageState;
  onChange: (patch: Partial<SearchPageState>) => void;
  productScopes?: ProductScope[];
}) {
  // One prerendered HTML file serves every search URL. Hydrate its empty state
  // first, then apply the actual query/filters without replacing the SSR tree.
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientSnapshot,
    serverSnapshot,
  );
  return (
    <DocsSearchPageContent
      {...props}
      state={hydrated ? props.state : staticSearchState}
    />
  );
}

function DocsSearchPageContent({
  state,
  onChange,
  productScopes = [],
}: {
  state: SearchPageState;
  onChange: (patch: Partial<SearchPageState>) => void;
  productScopes?: ProductScope[];
}) {
  const [draft, setDraft] = useState(state.q);
  const [status, setStatus] = useState<SearchStatus>('loading');
  const [data, setData] = useState<CnSearchPageResponse | null>(null);
  const familyOrder = getCnSearchResponseFamilyOrder(
    data?.groups ?? [],
    state.q,
    state.platform,
  );
  const [catalog, setCatalog] = useState<SearchFacets>({});
  const [recent, setRecent] = useState<RecentPage[]>([]);
  const [retry, setRetry] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterDraft, setFilterDraft] = useState(state);
  useEffect(() => {
    const controller = new AbortController();
    loadCnSearchCatalog(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setCatalog(result);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const logicalSearch = useRef<{
    key: string;
    snapshot: SearchSnapshot;
  } | null>(null);
  const resultSnapshots = useRef(
    new WeakMap<CnSearchPageResponse, ResultsSnapshot>(),
  );
  const resultsContainer = useRef<HTMLElement>(null);
  const appendStart = useRef<{
    ids: Set<string>;
    criteria: string;
    page: number;
  } | null>(null);
  const appendCriteria = JSON.stringify([
    state.q,
    state.product,
    state.platform,
    state.type,
    state.page,
  ]);
  useLayoutEffect(() => {
    const pending = appendStart.current;
    if (!pending) {
      // Full-document result links can return before the asynchronous list has
      // regained its height. Restore this entry after its final page is present.
      const saved = window.history.state?.cnSearchScroll;
      if (
        saved?.url === window.location.href &&
        Number.isFinite(saved.y) &&
        status === 'loaded' &&
        data?.page === saved.page
      ) {
        const { cnSearchScroll: _saved, ...rest } = window.history.state;
        window.history.replaceState(rest, '');
        window.scrollTo({ top: saved.y, behavior: 'instant' });
      }
      return;
    }
    if (pending.criteria !== appendCriteria) {
      appendStart.current = null;
      return;
    }
    if (!data || status !== 'loaded' || data.page !== pending.page) return;
    appendStart.current = null;
    const next = Array.from(
      resultsContainer.current?.querySelectorAll<HTMLElement>(
        '[data-search-result-id]',
      ) ?? [],
    ).find((element) => !pending.ids.has(element.dataset.searchResultId ?? ''));
    if (next) {
      next.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
      next.scrollIntoView?.({ block: 'start' });
    }
  }, [appendCriteria, data, status]);
  const failure = useRef<
    | { search: SearchSnapshot; requestId?: string; details?: SearchFailure }
    | undefined
  >(undefined);
  useEffect(() => {
    getDocsMeasurement()?.leaveContent();
  }, []);
  useEffect(() => {
    const snapshot = data ? resultSnapshots.current.get(data) : undefined;
    if (!resultsContainer.current) return;
    return observeVisible(resultsContainer.current, () => {
      if (status === 'loaded' && snapshot)
        getDocsMeasurement()?.presentResults(snapshot);
      if (status === 'error' && failure.current)
        getDocsMeasurement()?.fail(
          failure.current.search,
          failure.current.requestId,
          failure.current.details,
        );
    });
  }, [data, status]);
  const stateKey = JSON.stringify(state);
  const [progress, setProgress] = useState({
    key: stateKey,
    page: state.loaded ?? state.page,
  });
  if (progress.key !== stateKey) {
    setProgress({ key: stateKey, page: state.loaded ?? state.page });
  }
  const currentPage =
    progress.key === stateKey ? progress.page : (state.loaded ?? state.page);
  const loadedPages = useRef<{
    key: string;
    pages: Map<number, CnSearchPageResponse>;
  }>({ key: '', pages: new Map() });
  const appliedRetry = useRef(0);
  const request = useMemo(
    () => ({
      state: { ...state, page: currentPage },
      startPage: state.page,
      retry,
    }),
    [state, currentPage, retry],
  );
  useEffect(() => setDraft(state.q), [state.q]);
  useEffect(
    () =>
      setRecent(
        getRecentPages()
          .filter((page) => isPublicCnSearchUrl(page.url))
          .slice(0, 4),
      ),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    const { page: _page, loaded: _loaded, ...criteria } = request.state;
    const key = JSON.stringify(criteria);
    if (loadedPages.current.key !== key) {
      loadedPages.current = { key, pages: new Map() };
      setData(null);
    }
    const measurement = request.state.q ? getDocsMeasurement() : undefined;
    if (
      measurement &&
      (logicalSearch.current?.key !== key ||
        !measurement.searchIsCurrent(logicalSearch.current.snapshot))
    )
      logicalSearch.current = {
        key,
        snapshot: measurement.startSearch({
          surface: 'search_page',
          query: request.state.q,
          filters: {
            product: request.state.product,
            platform: request.state.platform,
            version: request.state.version,
            type: request.state.type,
          },
        }),
      };
    const snapshot = measurement ? logicalSearch.current?.snapshot : undefined;
    let requestId: string | undefined;
    const restoreStarted = Date.now();
    setStatus('loading');
    if (appliedRetry.current !== request.retry) {
      loadedPages.current.pages.delete(request.state.page);
      appliedRetry.current = request.retry;
    }
    const restoreRange = async () => {
      // Sequential, abortable and cached; a reload cannot issue an unbounded
      // fan-out, and a failed intermediate page is retried before continuing.
      let result: CnSearchPageResponse | undefined;
      for (let page = request.startPage; page <= request.state.page; page++) {
        result = loadedPages.current.pages.get(page);
        if (!result) {
          requestId = snapshot ? crypto.randomUUID() : undefined;
          result = await searchCnDocsPage(
            { ...request.state, page },
            controller.signal,
            snapshot
              ? {
                  'X-Docs-Search-Id': snapshot.searchId,
                  'X-Docs-Request-Id': requestId ?? '',
                  'X-Docs-Request-Purpose': 'results',
                }
              : undefined,
          );
          if (controller.signal.aborted) return;
          loadedPages.current.pages.set(page, result);
        }
        if (page >= result.totalPages) break;
      }
      return result;
    };
    restoreRange()
      .then((result) => {
        if (!result) return;
        if (controller.signal.aborted) return;
        const pages = [...loadedPages.current.pages.entries()]
          .filter(
            ([page]) => page >= request.startPage && page <= request.state.page,
          )
          .sort(([a], [b]) => a - b);
        const accepted = {
          ...result,
          groups: mergeSearchPageGroups(
            pages.map(([, response]) => response.groups),
          ),
        };
        if (snapshot && measurement)
          resultSnapshots.current.set(
            accepted,
            measurement.prepareResults(snapshot, {
              count: getCnSearchResultEntries(
                accepted.groups,
                request.state.q,
                request.state.platform,
              ).length,
              unit: 'result',
              page: request.state.page,
              totalHits: result.totalHits,
              serverGroupCount: result.serverGroupCount,
              indexRevision: result.indexRevision,
              requestId,
              started: request.state.page > 1 ? restoreStarted : undefined,
            }),
          );
        setData(accepted);
        setStatus('loaded');
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStatus('error');
          if (snapshot)
            failure.current = {
              search: snapshot,
              requestId,
              details: searchFailureDetails(error),
            };
        }
      });
    return () => controller.abort();
  }, [request]);

  const recordRecovery = (action: 'clear_filters' | 'retry') => {
    const snapshot = logicalSearch.current?.snapshot;
    if (snapshot) getDocsMeasurement()?.recoverSearch(snapshot, action);
  };
  const retrySearch = () => {
    recordRecovery('retry');
    setRetry((value) => value + 1);
  };
  const clearFilters = () => {
    recordRecovery('clear_filters');
    onChange({
      product: undefined,
      platform: undefined,
      version: undefined,
      type: 'all',
      page: 1,
    });
  };

  const productLabel = (product?: string) =>
    getCnProductLabel(product, productScopes);
  const hasFilters = Boolean(
    state.product || state.platform || state.type !== 'all',
  );
  const filterCount = [
    state.product,
    state.platform,
    state.type !== 'all',
  ].filter(Boolean).length;
  const controlsState = filterOpen ? filterDraft : state;
  const changeFilters = (patch: Partial<SearchPageState>) => {
    if (filterOpen) setFilterDraft((previous) => ({ ...previous, ...patch }));
    else onChange(patch);
  };
  const platforms = getCnSearchPlatforms(undefined, controlsState.platform);
  const productGroups = getCnSearchProductGroups(
    controlsState.product,
    productScopes,
  );

  const filterControls = (
    <>
      <div className="search-page-filter-label">
        <span>产品</span>
        <NativeSelect
          aria-label="产品"
          onChange={(event) =>
            changeFilters({
              product: event.target.value || undefined,
              version: undefined,
            })
          }
          value={controlsState.product ?? ''}
        >
          <NativeSelectOption value="">全部产品</NativeSelectOption>
          {productGroups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map(({ value, label }) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </div>
      <div className="search-page-filter-label">
        <span>平台</span>
        <NativeSelect
          aria-label="平台"
          onChange={(event) =>
            changeFilters({
              platform: event.target.value || undefined,
              version: undefined,
            })
          }
          value={controlsState.platform ?? ''}
        >
          <NativeSelectOption value="">全部平台</NativeSelectOption>
          {[
            ...new Set([
              ...platforms,
              ...(controlsState.platform ? [controlsState.platform] : []),
            ]),
          ].map((platform) => (
            <NativeSelectOption key={platform} value={platform}>
              {getCnSearchPlatformLabel(platform)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    </>
  );

  function submitQuery(query: string) {
    if (query.trim() === state.q) retrySearch();
    onChange({ q: query.trim(), page: 1 });
  }

  function renderResults(groups: SearchPageGroup[], rankOffset = 0) {
    if (!data) return null;
    return (
      <SearchResultList
        query={state.q}
        platform={state.platform}
        groups={groups}
        rankOffset={rankOffset}
        productLabel={productLabel}
        onSelectResult={(event, path, rank, sectionRank) => {
          if (event.type === 'auxclick' && event.button !== 1) return;
          const newTab =
            event.button === 1 ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey;
          if (!newTab && !event.altKey) {
            window.history.replaceState(
              {
                ...window.history.state,
                cnSearchScroll: {
                  url: window.location.href,
                  y: window.scrollY,
                  page: data.page,
                },
              },
              '',
            );
          }
          const href = selectDocsResult(
            resultSnapshots.current.get(data),
            {
              id: path,
              path,
              rank,
              kind: sectionRank ? 'section' : 'document',
              sectionRank,
              method:
                event.button === 1
                  ? 'middle'
                  : event.detail === 0
                    ? 'keyboard'
                    : 'mouse',
            },
            newTab,
          );
          event.currentTarget.href = href;
        }}
      />
    );
  }

  return (
    <main className="search-page" id="search-page-main">
      <section aria-label="搜索与筛选" className="search-page-controls">
        <div className="search-page-search-bar">
          <h1 className="sr-only">文档检索</h1>
          <SearchInput
            onChange={setDraft}
            onClear={() => {
              setDraft('');
              onChange({ q: '', page: 1 });
            }}
            onSubmit={() => submitQuery(draft)}
            value={draft}
          />
        </div>
        <div className="search-page-desktop-filters">
          <SearchBrowseFilters
            productScopes={productScopes}
            state={state}
            platforms={getCnSearchPlatforms(catalog.platform, state.platform)}
            onChange={onChange}
          />
          {hasFilters && (
            <Button onClick={clearFilters} size="sm" variant="ghost">
              清除筛选
            </Button>
          )}
        </div>
        <div className="search-page-filter-bar">
          <SearchTypeTabs
            onChange={(type) => onChange({ type })}
            value={state.type}
          />
          <div className="search-page-mobile-filters">
            <Sheet
              onOpenChange={(nextOpen) => {
                if (nextOpen) setFilterDraft(state);
                setFilterOpen(nextOpen);
              }}
              open={filterOpen}
            >
              <SheetTrigger asChild>
                <Button size="sm" variant="ghost">
                  <SlidersHorizontalIcon data-icon="inline-start" />
                  筛选{filterCount ? ` (${filterCount})` : ''}
                </Button>
              </SheetTrigger>
              <SheetContent closeLabel="关闭筛选" side="bottom">
                <SheetHeader>
                  <SheetTitle>筛选文档</SheetTitle>
                  <SheetDescription>
                    调整产品和平台后，点击“查看结果”应用筛选。
                  </SheetDescription>
                </SheetHeader>
                <div className="search-page-sheet-filters">
                  {filterControls}
                </div>
                <div className="flex gap-2 p-4">
                  <Button
                    onClick={() => {
                      setFilterDraft({
                        ...state,
                        product: undefined,
                        platform: undefined,
                        version: undefined,
                        type: 'all',
                      });
                    }}
                    variant="outline"
                  >
                    清除筛选
                  </Button>
                  <Button
                    onClick={() => {
                      onChange({
                        product: filterDraft.product,
                        platform: filterDraft.platform,
                        version: filterDraft.version,
                        type: filterDraft.type,
                        page: 1,
                      });
                      setFilterOpen(false);
                    }}
                  >
                    查看结果
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
          {state.q && status === 'loading' && (
            <p aria-live="polite" className="search-page-result-count">
              正在搜索…
            </p>
          )}
        </div>
        {hasFilters && (
          <fieldset
            aria-label="已选筛选条件"
            className="search-page-selected-filters"
          >
            {(['product', 'platform'] as const).map(
              (field) =>
                state[field] && (
                  <Button
                    key={field}
                    onClick={() =>
                      onChange({
                        [field]: undefined,
                        ...(field === 'product' ? { version: undefined } : {}),
                      })
                    }
                    size="sm"
                    variant="secondary"
                  >
                    {field === 'product'
                      ? productLabel(state.product)
                      : field === 'platform' &&
                          state.platform &&
                          isCnSearchPlatform(state.platform)
                        ? getCnSearchPlatformLabel(state.platform)
                        : state[field]}
                    <XIcon data-icon="inline-end" />
                  </Button>
                ),
            )}
            <Button onClick={clearFilters} size="sm" variant="ghost">
              清除筛选
            </Button>
          </fieldset>
        )}
      </section>
      {state.q ? (
        <section
          ref={resultsContainer}
          aria-label="搜索结果"
          aria-busy={status === 'loading'}
          className="search-page-results-section"
        >
          <SignedNumberSearchHint query={state.q} />
          {status === 'loading' && !data && (
            <div
              aria-label="正在加载搜索结果"
              role="status"
              className="flex flex-col gap-6 py-4"
            >
              {[0, 1, 2].map((item) => (
                <div className="flex flex-col gap-3" key={item}>
                  <Skeleton className="h-3 w-36" />
                  <Skeleton className="h-5 w-3/5" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              ))}
            </div>
          )}
          {status === 'error' && !data && (
            <SearchEmpty error onRetry={retrySearch} />
          )}
          {data &&
            (data.groups.length ? (
              <>
                {state.type === 'all'
                  ? familyOrder.map((family, familyIndex) => {
                      const groups = data.groups.filter(
                        (group) => getCnSearchFamily(group) === family,
                      );
                      if (!groups.length) return null;
                      const label = cnSearchFamilyLabels[family];
                      return (
                        <section aria-label={label} key={family}>
                          <div className="flex items-center justify-between border-b py-2">
                            <h2 className="text-sm font-semibold">{label}</h2>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                onChange({ type: family, page: 1 })
                              }
                            >
                              查看全部{label}
                            </Button>
                          </div>
                          {renderResults(
                            groups,
                            getCnSearchResultEntries(
                              data.groups.filter((group) =>
                                familyOrder
                                  .slice(0, familyIndex)
                                  .includes(getCnSearchFamily(group)),
                              ),
                              state.q,
                              state.platform,
                            ).length,
                          )}
                        </section>
                      );
                    })
                  : renderResults(data.groups)}
                <div className="search-page-pagination">
                  <span aria-live="polite">
                    已展示{' '}
                    {
                      getCnSearchResultEntries(
                        data.groups,
                        state.q,
                        state.platform,
                      ).length
                    }{' '}
                    条结果
                  </span>
                  {status === 'error' ? (
                    <Button onClick={retrySearch} variant="outline">
                      加载失败，重试
                    </Button>
                  ) : (
                    currentPage < data.totalPages && (
                      <Button
                        disabled={status === 'loading'}
                        onClick={() => {
                          if (
                            currentPage - state.page + 1 >=
                            SEARCH_MAX_LOADED_PAGES
                          ) {
                            onChange({
                              page: currentPage + 1,
                              loaded: undefined,
                            });
                          } else {
                            appendStart.current = {
                              ids: new Set(
                                Array.from(
                                  resultsContainer.current?.querySelectorAll<HTMLElement>(
                                    '[data-search-result-id]',
                                  ) ?? [],
                                  (element) =>
                                    element.dataset.searchResultId ?? '',
                                ),
                              ),
                              criteria: appendCriteria,
                              page: currentPage + 1,
                            };
                            setProgress({
                              key: stateKey,
                              page: currentPage + 1,
                            });
                            onChange({
                              page: state.page,
                              loaded: currentPage + 1,
                            });
                          }
                        }}
                        variant="outline"
                      >
                        {status === 'loading'
                          ? '正在加载…'
                          : currentPage - state.page + 1 >=
                              SEARCH_MAX_LOADED_PAGES
                            ? '下一组结果'
                            : '加载更多'}
                      </Button>
                    )
                  )}
                </div>
              </>
            ) : (
              <SearchEmpty onClear={hasFilters ? clearFilters : undefined} />
            ))}
          {status !== 'loading' ? (
            <DocsTaskFeedback surface="search_page" />
          ) : null}
        </section>
      ) : (
        <section aria-label="开始搜索" className="search-page-start">
          <h2>搜索文档</h2>
          <p>输入关键词，或选择下方示例。</p>
          <div className="search-page-examples">
            {examples.map((example) => (
              <Button
                key={example}
                onClick={() => {
                  setDraft(example);
                  submitQuery(example);
                }}
                variant="outline"
              >
                {example}
                <ArrowUpRightIcon data-icon="inline-end" />
              </Button>
            ))}
          </div>
          {status === 'error' && (
            <div className="search-page-service-error" role="status">
              搜索暂时不可用，请稍后重试。
              <Button onClick={retrySearch} size="sm" variant="link">
                重试
              </Button>
            </div>
          )}
          {recent.length > 0 && (
            <div className="search-page-recent">
              <h2>
                <Clock3Icon aria-hidden="true" className="size-4" />
                最近浏览
              </h2>
              <ul>
                {recent.map((page) => (
                  <li key={page.url}>
                    <a href={page.url}>
                      {page.title}
                      <ArrowUpRightIcon aria-hidden="true" className="size-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

function SearchEmpty({
  error,
  onRetry,
  onClear,
}: {
  error?: boolean;
  onRetry?: () => void;
  onClear?: () => void;
}) {
  return (
    <Empty className="search-page-empty" role={error ? 'alert' : 'status'}>
      <EmptyHeader>
        <EmptyMedia>
          <SearchIcon
            aria-hidden="true"
            className="size-7 text-muted-foreground"
          />
        </EmptyMedia>
        <EmptyTitle>
          <h2>{error ? '搜索暂时不可用' : '没有找到匹配的文档'}</h2>
        </EmptyTitle>
        <EmptyDescription>
          {error
            ? '请重试，或返回文档首页继续浏览。'
            : '试试更短的关键词、完整的 API 名称，或减少筛选条件。'}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center gap-2">
        {error ? (
          <>
            <Button onClick={onRetry} variant="outline">
              重新搜索
            </Button>
            <Button asChild variant="ghost">
              <a href="/zh-CN/introduction">浏览文档</a>
            </Button>
          </>
        ) : (
          onClear && (
            <Button onClick={onClear} variant="outline">
              清除筛选
            </Button>
          )
        )}
      </EmptyContent>
    </Empty>
  );
}
