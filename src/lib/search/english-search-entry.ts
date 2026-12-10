import { resolveDocVersion } from '@/lib/doc-versions';
import type { SearchEntry } from '@/lib/docs-search';

export type RenderedSearchEntry = SearchEntry & {
  context: string[];
  id?: string;
  path: string[];
  snippet?: string;
};

export function searchResultToEntry(result: {
  breadcrumbs?: unknown[];
  content: unknown;
  id?: unknown;
  objectType?: unknown;
  path?: unknown[];
  platform?: unknown;
  platformUrls?: unknown;
  product?: unknown;
  section?: unknown;
  snippet?: unknown;
  tab?: unknown;
  title?: unknown;
  url: string;
  version?: unknown;
}): RenderedSearchEntry {
  const breadcrumbs = getStringArray(result.breadcrumbs);
  const platforms = getStringArray(result.platform);
  const objectType = getString(result.objectType);
  const version = getString(result.version);

  return {
    context: uniqueStrings([
      objectType === 'openapi' ? 'API' : undefined,
      ...formatPlatformContext(platforms ?? []),
      version,
      resolveDocVersion(result.url)?.version.label,
    ]),
    description: truncateSearchSnippet(
      typeof result.snippet === 'string'
        ? result.snippet
        : breadcrumbs?.filter(Boolean).join(' / '),
    ),
    id: getString(result.id),
    objectType:
      objectType === 'docs' ||
      objectType === 'openapi' ||
      objectType === 'sdk-api'
        ? objectType
        : undefined,
    path: getStringArray(result.path) ?? [],
    platform: platforms,
    platformUrls:
      result.platformUrls && typeof result.platformUrls === 'object'
        ? Object.fromEntries(
            Object.entries(result.platformUrls).filter(
              ([platform, url]) =>
                typeof platform === 'string' && typeof url === 'string',
            ),
          )
        : undefined,
    title:
      typeof result.title === 'string'
        ? result.title
        : typeof result.content === 'string'
          ? result.content
          : result.url,
    url: result.url,
    version,
  };
}

function getString(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

function getStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : undefined;
}

function uniqueStrings(values: (string | undefined)[]) {
  return [...new Set(values.filter(Boolean))] as string[];
}

function formatPlatformContext(platforms: string[]) {
  if (platforms.length <= 3) {
    return platforms;
  }

  return [...platforms.slice(0, 3), `+${platforms.length - 3}`];
}

function truncateSearchSnippet(value: string | undefined) {
  if (!value || value.length <= 360) {
    return value;
  }

  return `${value.slice(0, 360).trim()}...`;
}

// Keep provider order within each group and preserve the original rank for analytics.
export function groupEnglishSearchResults(results: RenderedSearchEntry[]) {
  type Group = {
    kind: 'sdk-api' | 'documentation';
    entries: { page: RenderedSearchEntry; rank: number }[];
  };
  const groups = new Map<Group['kind'], Group>();
  results.forEach((page, index) => {
    const kind = page.objectType === 'sdk-api' ? 'sdk-api' : 'documentation';
    const group: Group = groups.get(kind) ?? { kind, entries: [] };
    group.entries.push({ page, rank: index + 1 });
    groups.set(kind, group);
  });
  return Array.from(groups.values());
}
