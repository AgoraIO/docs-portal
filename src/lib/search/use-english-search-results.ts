import { useState } from 'react';
import { readStaticDocsSearchIndex } from '@/lib/docs-search-index';
import { createAlgoliaDocsClient } from './algolia-client';
import { getAlgoliaSearchConfig } from './algolia-config';
import { searchResultToEntry } from './english-search-entry';
import { createOramaDocsClient } from './orama-client';
import { useSearchRequest } from './use-search-request';

async function loadClient() {
  const config = getAlgoliaSearchConfig();
  if (config) return createAlgoliaDocsClient({ ...config, locale: 'en' });
  return createOramaDocsClient({
    pages: await readStaticDocsSearchIndex('en'),
  });
}

function createSearchRequest() {
  let client: ReturnType<typeof loadClient> | undefined;
  return async (query: string) => {
    client ??= loadClient();
    const provider = await client;
    const hits = await provider.search(query);
    const apiUnavailable =
      'getLastStatus' in provider &&
      typeof provider.getLastStatus === 'function' &&
      provider.getLastStatus().api === 'error';
    return { results: hits.map(searchResultToEntry), apiUnavailable };
  };
}

export function useEnglishSearchResults(query: string) {
  const [run, setRun] = useState(createSearchRequest);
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
    retry: () => setRun(createSearchRequest),
  } as const;
}
