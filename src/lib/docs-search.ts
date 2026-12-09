import type { OpenApiSearchOperation } from './search/kb-record';
export type SearchEntry = {
  breadcrumbs?: string[];
  content?: string;
  description?: string;
  objectType?: 'docs' | 'openapi' | 'sdk-api';
  platform?: string[];
  platformUrls?: Record<string, string>;
  /** Maintained applicability from the published page, not inferred body words. */
  titlePlatforms?: string[];
  /** Authored alternate page titles. Only the Chinese search export reads them. */
  searchAliases?: string[];
  openapiOperation?: OpenApiSearchOperation;
  product?: string;
  tab?: string;
  title: string;
  url: string;
  version?: string;
};

const SEARCH_PLATFORMS = [
  'android',
  'ios',
  'web',
  'windows',
  'macos',
  'unity',
  'flutter',
  'react-native',
  'electron',
  'unreal',
] as const;

export function getSearchEntryMetadata(
  url: string,
  content: string,
  objectType: Exclude<
    NonNullable<SearchEntry['objectType']>,
    'sdk-api'
  > = 'docs',
) {
  const [, tab = '', product = tab] = url.split('/').filter(Boolean);
  const searchableText = `${url}\n${content}`.toLowerCase();

  return {
    objectType,
    platform: inferSearchPlatforms(searchableText),
    product,
    tab,
  } satisfies Pick<SearchEntry, 'objectType' | 'platform' | 'product' | 'tab'>;
}

export function inferSearchPlatforms(sourceText: string) {
  const normalized = sourceText.toLowerCase();

  return SEARCH_PLATFORMS.filter((platform) =>
    new RegExp(`(^|[^a-z0-9])${platform}($|[^a-z0-9])`).test(normalized),
  );
}
