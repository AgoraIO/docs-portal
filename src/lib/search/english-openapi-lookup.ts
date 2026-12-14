import type { DocsSearchScope } from './search-provider';
import type { FederatedSearchResult } from './search-result';

// A published English OpenAPI operation. The build generates the catalog from
// the lane registry, the OpenAPI sources and the search publication
// (scripts/search/generate-english-openapi-lookup.ts). Scope fields equal the
// values in the docs index, so a filter selects the same definitions here.
export type EnglishOpenApiDefinition = {
  url: string;
  title: string;
  method: string;
  path: string;
  operationId: string;
  product: string;
  tab: string;
  platform: string[];
  breadcrumbs: string[];
};

export type EnglishOpenApiLookup = (
  query: string,
  filters?: { platform?: string; scope?: DocsSearchScope },
) => EnglishOpenApiDefinition[];

function normalizeTitle(text: string) {
  return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

// A complete title, operation ID or "METHOD path" identifies a definition.
// Every definition that shares the identity is an equally valid destination.
export function createEnglishOpenApiLookup(
  definitions: readonly EnglishOpenApiDefinition[],
): EnglishOpenApiLookup {
  const ordered = [...definitions].sort((a, b) => a.url.localeCompare(b.url));
  return (query, { platform, scope } = {}) => {
    const literal = query.trim();
    const title = normalizeTitle(literal);
    const [method, ...path] = literal.split(/\s+/);
    return ordered.filter(
      (definition) =>
        (!platform || definition.platform.includes(platform)) &&
        (!scope || definition[scope.field] === scope.value) &&
        (literal === definition.operationId ||
          (method.toUpperCase() === definition.method &&
            path.length === 1 &&
            path[0] === definition.path) ||
          title === normalizeTitle(definition.title)),
    );
  };
}

// The catalog is an optional build output. Without it, search keeps its
// ordinary results. The browser downloads the chunk once, not per query.
let pending: Promise<EnglishOpenApiLookup | undefined> | undefined;
export function loadEnglishOpenApiLookup() {
  const name = 'english-openapi-lookup';
  pending ??= import(`./generated/${name}.json`)
    .then(({ default: definitions }) => createEnglishOpenApiLookup(definitions))
    .catch(() => undefined);
  return pending;
}

export type EnglishOpenApiSearchResult = FederatedSearchResult & {
  breadcrumbs: string[];
  content: string;
  objectType: 'openapi';
  section: string;
  tab: string;
  type: 'page';
};

function openApiSearchResult(
  definition: EnglishOpenApiDefinition,
  query: string,
): EnglishOpenApiSearchResult {
  const titleMatch = normalizeTitle(definition.title) === normalizeTitle(query);
  const operation = `${definition.method} ${definition.path}`;
  return {
    allMajorTermsMatch: true,
    breadcrumbs: definition.breadcrumbs,
    category: 'default',
    content: definition.title,
    contentMatch: false,
    id: `openapi:${definition.url}`,
    intentMatch: true,
    objectType: 'openapi',
    path: definition.breadcrumbs,
    platform: definition.platform,
    product: definition.product,
    recordKind: 'rest-api',
    section: operation,
    sectionMatch: false,
    snippet: operation,
    tab: definition.tab,
    title: definition.title,
    titleExactMatch: titleMatch,
    titleMatch,
    type: 'page',
    url: definition.url,
  };
}

// Use the published title and URL even while a hosted index still has the previous release.
export function promoteOpenApiDefinitions<T extends { url: string }>(
  results: readonly T[],
  matches: readonly EnglishOpenApiDefinition[],
  query: string,
): (T | EnglishOpenApiSearchResult)[] {
  if (!matches.length) return results.slice();
  const page = (url: string) => url.split('#')[0];
  const urls = new Set(matches.map((definition) => definition.url));
  return [
    ...matches.map((definition) => openApiSearchResult(definition, query)),
    ...results.filter((result) => !urls.has(page(result.url))),
  ];
}
