import type { SearchClient } from 'fumadocs-core/search/client';
import type { PublishedOpenApiFieldTarget } from '../openapi/search-targets';
import type { OpenApiSearchOperation } from './kb-record';

export type SearchResult = {
  id: string;
  title: string;
  content: string;
  url: string;
  headingPath: string[];
  type: 'page';
  path: string[];
  highlights?: Record<string, string>;
};

export type HighlightSegment = {
  text: string;
  highlighted: boolean;
};

export type SearchHit = {
  // Assigned by our search service before grouping, within the result family.
  // This is response metadata, not an indexed attribute or a ranking weight.
  resultRank?: number;
  defaultPlatform?: string;
  languageEntryTerms?: string[];
  languageEntryRank?: number;
  id: string;
  sourceId: string;
  canonicalUrl?: string;
  openapiOperation?: OpenApiSearchOperation;
  openapiField?: PublishedOpenApiFieldTarget;
  pageTitle: string;
  sectionTitle: string;
  content: string;
  snippet: string;
  url: string;
  headingPath: string[];
  locale: string;
  product?: string;
  products?: string[];
  platform?: string[];
  availablePlatforms?: string[];
  version?: string;
  docType: 'docs' | 'openapi';
  audience: string[];
  status: 'published' | 'deprecated' | 'internal';
  hidden: boolean;
  highlights: {
    sectionTitle: HighlightSegment[];
    content: HighlightSegment[];
  };
};

type MeilisearchHit = {
  defaultPlatform?: string;
  languageEntryTerms?: string[];
  languageEntryRank?: number;
  id: string;
  sourceId?: string;
  canonicalUrl?: string;
  openapiOperation?: OpenApiSearchOperation;
  openapiField?: PublishedOpenApiFieldTarget;
  url: string;
  pageTitle: string;
  sectionTitle: string;
  content: string;
  summary?: string;
  headingPath: string[];
  platform?: string[];
  availablePlatforms?: string[];
  product?: string;
  products?: string[];
  locale: string;
  version?: string;
  docType: 'docs' | 'openapi';
  audience: string[];
  status: 'published' | 'deprecated' | 'internal';
  hidden: boolean;
  _formatted?: Record<string, string>;
};

type MeilisearchResponse = {
  hits: MeilisearchHit[];
};

export type MeilisearchClientConfig = {
  host: string;
  indexUid: string;
  searchOnlyKey: string;
};

export function normalizeMeilisearchQuery(query: string): string {
  return query.trim().replace(/^#+/, '');
}

export function createMeilisearchClient({
  host,
  indexUid,
  searchOnlyKey,
}: MeilisearchClientConfig): SearchClient & {
  searchCnDocuments(
    query: string,
    options?: { filters?: string[] },
  ): Promise<SearchResult[]>;
} {
  if (!host || !indexUid || !searchOnlyKey) {
    throw new Error(
      'Meilisearch requires host, index UID, and search-only key',
    );
  }
  if (/master/i.test(searchOnlyKey)) {
    throw new Error('Meilisearch client requires a search-only key');
  }

  const searchCnDocuments = async (
    query: string,
    options: { filters?: string[] } = {},
  ): Promise<SearchResult[]> => {
    const normalizedQuery = normalizeMeilisearchQuery(query);
    if (!normalizedQuery) return [];

    const response = await fetch(
      `${host.replace(/\/$/, '')}/indexes/${encodeURIComponent(indexUid)}/search`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${searchOnlyKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: normalizedQuery,
          filter: [
            'locale = "zh-CN"',
            'hidden = false',
            'status = "published"',
            ...(options.filters ?? []),
          ].join(' AND '),
          attributesToHighlight: ['sectionTitle', 'content'],
          highlightPreTag: '<mark>',
          highlightPostTag: '</mark>',
          attributesToCrop: ['content'],
          cropLength: 30,
          limit: 10,
        }),
      },
    );
    if (!response.ok) {
      throw new Error(`Meilisearch search failed (HTTP ${response.status})`);
    }

    const result = (await response.json()) as MeilisearchResponse;
    return result.hits
      .filter(
        (hit) =>
          hit.locale === 'zh-CN' &&
          hit.status === 'published' &&
          hit.hidden === false,
      )
      .map(mapHit);
  };

  return {
    deps: [host, indexUid, searchOnlyKey],
    search: (query) => searchCnDocuments(query),
    searchCnDocuments,
  };
}

function mapHit(hit: MeilisearchHit): SearchResult & Record<string, unknown> {
  return mapSearchHit(normalizeMeilisearchHit(hit));
}

export function mapSearchHit(
  normalized: SearchHit,
): SearchResult & Record<string, unknown> {
  const hit = normalized;
  const title = segmentsToMarkup(normalized.highlights.sectionTitle);
  const content = segmentsToMarkup(normalized.highlights.content);
  return {
    id: hit.id,
    title,
    content: title,
    url: hit.url,
    headingPath: hit.headingPath,
    highlights: {
      sectionTitle: title,
      content,
    },
    section: title,
    snippet: content,
    path: hit.headingPath,
    platform: hit.platform,
    availablePlatforms: hit.availablePlatforms,
    canonicalUrl: hit.canonicalUrl,
    openapiOperation: hit.openapiOperation,
    openapiField: hit.openapiField,
    languageEntryTerms: hit.languageEntryTerms,
    languageEntryRank: hit.languageEntryRank,
    product: hit.product,
    version: hit.version,
    type: 'page',
    objectType: 'docs',
  };
}

export function normalizeMeilisearchHit(hit: MeilisearchHit): SearchHit {
  return {
    defaultPlatform: hit.defaultPlatform,
    languageEntryTerms: hit.languageEntryTerms,
    languageEntryRank: hit.languageEntryRank,
    id: hit.id,
    sourceId: hit.sourceId ?? hit.id,
    canonicalUrl: hit.canonicalUrl,
    openapiOperation: hit.openapiOperation,
    openapiField: hit.openapiField,
    pageTitle: hit.pageTitle,
    sectionTitle: hit.sectionTitle,
    content: hit.content,
    snippet: hit.content,
    url: hit.url,
    headingPath: hit.headingPath,
    locale: hit.locale,
    product: hit.product,
    products: hit.products,
    platform: hit.platform,
    availablePlatforms: hit.availablePlatforms,
    version: hit.version,
    docType: hit.docType,
    audience: hit.audience,
    status: hit.status,
    hidden: hit.hidden,
    highlights: {
      sectionTitle: parseHighlightSegments(
        hit._formatted?.sectionTitle ?? hit.sectionTitle,
      ),
      content: parseHighlightSegments(hit._formatted?.content ?? hit.content),
    },
  };
}

function parseHighlightSegments(value: string): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  const pattern = /<(?:mark|em)>(.*?)<\/(?:mark|em)>/g;
  let cursor = 0;
  for (const match of value.matchAll(pattern)) {
    const start = match.index;
    if (start > cursor) {
      segments.push({ text: value.slice(cursor, start), highlighted: false });
    }
    segments.push({ text: match[1], highlighted: true });
    cursor = start + match[0].length;
  }
  if (cursor < value.length) {
    segments.push({ text: value.slice(cursor), highlighted: false });
  }
  return segments.length ? segments : [{ text: value, highlighted: false }];
}

function segmentsToMarkup(segments: HighlightSegment[]): string {
  return segments
    .map((segment) =>
      segment.highlighted ? `<mark>${segment.text}</mark>` : segment.text,
    )
    .join('');
}
