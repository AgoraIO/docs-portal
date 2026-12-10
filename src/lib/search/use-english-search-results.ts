import { useMemo, useState } from 'react';
import { readStaticDocsSearchIndex } from '@/lib/docs-search-index';
import { createEnglishSearchClient } from './english-search-client';
import { searchResultToEntry } from './english-search-entry';
import type { DocsSearchScope } from './search-provider';
import { useSearchRequest } from './use-search-request';

function createIndexLoader() {
  let index: ReturnType<typeof readStaticDocsSearchIndex> | undefined;
  return () => (index ??= readStaticDocsSearchIndex('en'));
}

export function useEnglishSearchResults(
  query: string,
  scope?: DocsSearchScope,
  platform?: string,
) {
  const [loadPages, setLoadPages] = useState(createIndexLoader);
  const run = useMemo(() => {
    const provider = createEnglishSearchClient({
      locale: 'en',
      scope,
      platform,
      loadPages,
    });
    return async (query: string) => {
      const hits = await provider.search(query);
      return {
        results: hits.map(searchResultToEntry),
        apiUnavailable: provider.getLastStatus?.().api === 'error',
      };
    };
  }, [scope, platform, loadPages]);
  const { data, error, isLoading } = useSearchRequest(run, 0, true, query);
  const status = !query
    ? 'idle'
    : isLoading
      ? 'loading'
      : error
        ? 'error'
        : 'ready';
  return {
    status,
    results: status === 'ready' ? (data?.results ?? []) : [],
    apiUnavailable: status === 'ready' && Boolean(data?.apiUnavailable),
    retry: () => setLoadPages(createIndexLoader),
  } as const;
}
