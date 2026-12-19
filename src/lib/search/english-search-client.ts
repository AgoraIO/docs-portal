import type { SearchClient } from 'fumadocs-core/search/client';
import type { SearchEntry } from '../docs-search';
import {
  type AlgoliaSearchStatus,
  createAlgoliaDocsClient,
} from './algolia-client';
import { getAlgoliaSearchConfig } from './algolia-config';
import { createOramaDocsClient } from './orama-client';
import type { DocsSearchScope } from './search-provider';

export const ENGLISH_SEARCH_DEBOUNCE_MS = 200;

export function getEnglishSearchDelay(
  hasHostedIndex = Boolean(getAlgoliaSearchConfig()),
) {
  return hasHostedIndex ? ENGLISH_SEARCH_DEBOUNCE_MS : 0;
}

type EnglishSearchClient = SearchClient & {
  getLastStatus?: () => AlgoliaSearchStatus;
};

export function createEnglishSearchClient({
  config = getAlgoliaSearchConfig(),
  locale,
  scope,
  platform,
  loadPages,
}: {
  config?: ReturnType<typeof getAlgoliaSearchConfig>;
  locale: string;
  scope?: DocsSearchScope;
  platform?: string;
  loadPages: () => SearchEntry[] | Promise<SearchEntry[]>;
}): EnglishSearchClient {
  if (config)
    return createAlgoliaDocsClient({ ...config, locale, scope, platform });

  let local: Promise<SearchClient> | undefined;
  return {
    deps: [locale, scope, platform, loadPages],
    async search(query) {
      if (!query.trim()) return [];
      local ??= Promise.resolve(loadPages()).then((pages) =>
        createOramaDocsClient({
          pages,
          scope,
          platform,
          english: locale === 'en',
        }),
      );
      return (await local).search(query);
    },
  };
}
