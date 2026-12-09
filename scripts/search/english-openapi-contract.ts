import type { AppLocale } from '../../src/lib/i18n/i18n-config';
import {
  getOpenApiEndpointUrl,
  getOpenApiLaneLocales,
  getOpenApiLanes,
  getOpenApiOperationIds,
  type OpenApiLane,
} from '../../src/lib/openapi/lanes';
import {
  getOpenApiOperations,
  type NormalizedOpenApiOperation,
} from '../../src/lib/openapi/source.server';

// Exact-lookup cases for English OpenAPI operations. The published lane
// catalog and its OpenAPI sources define every expected destination. The
// cases use the question fixture shape, so the replay scores them with
// scoreEnglishMcpQuery. Run this file with Bun to print the cases as JSON.

export const ENGLISH_DOCS_ORIGIN = 'https://docs.agora.io';
const LOCALE: AppLocale = 'en';

export type OpenApiDefinition = {
  lane: string;
  method: string;
  operationId: string;
  path: string;
  title: string;
  url: string;
};

export type OpenApiCatalogLane = {
  lane: Pick<OpenApiLane, 'id' | 'operations' | 'routePrefix'> &
    Partial<OpenApiLane>;
  operations: Pick<
    NormalizedOpenApiOperation,
    'method' | 'operationId' | 'path'
  >[];
};

export async function loadEnglishOpenApiCatalog(): Promise<
  OpenApiCatalogLane[]
> {
  const lanes = getOpenApiLanes().filter((lane) =>
    getOpenApiLaneLocales(lane).includes(LOCALE),
  );
  return Promise.all(
    lanes.map(async (lane) => ({
      lane,
      operations: await getOpenApiOperations(lane, LOCALE),
    })),
  );
}

export function englishOpenApiDefinitions(catalog: OpenApiCatalogLane[]) {
  const definitions: OpenApiDefinition[] = [];
  const problems: string[] = [];
  const urls = new Map<string, string>();
  for (const { lane, operations } of catalog) {
    for (const operationId of getOpenApiOperationIds(lane as OpenApiLane)) {
      const where = `${lane.id}/${operationId}`;
      const source = operations.filter(
        (item) => item.operationId === operationId,
      );
      if (source.length !== 1) {
        problems.push(
          `${where}: the published operation has ${source.length} source definitions.`,
        );
        continue;
      }
      const [operation] = source;
      const title = lane.operations[operationId].title?.[LOCALE]?.trim();
      if (!title) {
        problems.push(`${where}: the published operation has no title.`);
        continue;
      }
      if (!operation.method || !operation.path?.startsWith('/')) {
        problems.push(`${where}: the source has no HTTP method and path.`);
        continue;
      }
      const path = getOpenApiEndpointUrl(
        lane as OpenApiLane,
        LOCALE,
        operationId,
      );
      if (!path.startsWith(`/${LOCALE}/`) || /[\s?#]/.test(path)) {
        problems.push(`${where}: the published route ${path} is invalid.`);
        continue;
      }
      const url = new URL(path, ENGLISH_DOCS_ORIGIN).href;
      const owner = urls.get(url);
      if (owner) {
        problems.push(`${where}: ${url} is also published for ${owner}.`);
        continue;
      }
      urls.set(url, where);
      definitions.push({
        lane: lane.id,
        method: operation.method.toUpperCase(),
        operationId,
        path: operation.path,
        title,
        url,
      });
    }
  }
  if (problems.length)
    throw new Error(
      `The English OpenAPI catalog is inconsistent:\n${problems.join('\n')}`,
    );
  return definitions;
}

// A title and an HTTP method match without regard to case. An operation ID
// and a path match exactly, so /Widget and /widget stay different.
const spaced = (text: string) =>
  text.normalize('NFKC').trim().replace(/\s+/g, ' ');
const titleKey = (text: string) => spaced(text).toLowerCase();
function methodPathKey(text: string) {
  const [method, path, ...rest] = text.trim().split(/\s+/);
  return path && !rest.length ? `${method.toUpperCase()} ${path}` : undefined;
}

// Each original title, operation ID and "METHOD path" is one case. The case
// expects every definition that the query identifies. When the definitions
// belong to several products, one more case per product selects that product.
export function englishOpenApiContractCases(
  definitions: OpenApiDefinition[],
  productForUrl: (url: string) => string | undefined = () => undefined,
) {
  const queries = new Set(
    definitions.flatMap((item) => [
      spaced(item.title),
      item.operationId,
      `${item.method} ${item.path}`,
    ]),
  );
  return [...queries].sort().flatMap((query) => {
    const matches = definitions.filter(
      (definition) =>
        titleKey(query) === titleKey(definition.title) ||
        query === definition.operationId ||
        methodPathKey(query) === `${definition.method} ${definition.path}`,
    );
    const row = (
      id: string,
      items: OpenApiDefinition[],
      facets?: { product: string[] },
    ) => ({
      id,
      group: 'openapi-exact',
      query,
      expectedUrls: items.map((item) => item.url).sort(),
      ...(facets ? { facets } : {}),
      // A shared identity needs all of its definitions among the leading
      // distinct results. A mention in another page cannot rank first.
      maxRank: items.length,
      ...(items.length > 1 ? { requireAll: true } : {}),
      blocker: true,
    });
    const products = new Set(
      matches
        .map((item) => productForUrl(item.url))
        .filter((value) => value !== undefined),
    );
    const scoped =
      products.size > 1
        ? [...products].sort().map((product) =>
            row(
              `openapi:${product}:${query}`,
              matches.filter((item) => productForUrl(item.url) === product),
              { product: [product] },
            ),
          )
        : [];
    return [row(`openapi:${query}`, matches), ...scoped];
  });
}

// Request the title as a user would inside the published product and API tab.
// Keep all destinations when the same product publishes several operations under one title.
export function englishOpenApiPublicationScopeCases(
  definitions: { title: string; url: string; product: string; tab: string }[],
) {
  const groups = new Map<
    string,
    { query: string; product: string; tab: string; urls: Set<string> }
  >();
  for (const { title, url, product, tab } of definitions) {
    if (!product || !tab)
      throw new Error('Missing published OpenAPI scope for ' + url);
    const key = JSON.stringify([product, tab, titleKey(title)]);
    const group = groups.get(key) ?? {
      query: title,
      product,
      tab,
      urls: new Set<string>(),
    };
    group.urls.add(url);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ query, product, tab, urls }) => ({
    id: 'openapi-scope:' + JSON.stringify([product, tab, query]),
    group: 'openapi-published-scope',
    query,
    facets: { product: [product], tab: [tab] },
    expectedUrls: [...urls].sort(),
    maxRank: urls.size,
    requireAll: true,
    blocker: true,
  }));
}

// Query with the product offered by the English navigation and the tab from
// the published route. Reading either value back from a REST hit could hide
// an obsolete product identifier in the index.
export async function loadEnglishOpenApiContractCases(
  includePublicationScopes = false,
) {
  const { getPublishedSearchInputs } = await import(
    '../../src/lib/search/algolia-records.server'
  );
  const { getEnglishSearchPublication } = await import(
    '../../src/lib/search/algolia-search-source.server'
  );
  const [registered, { productForUrl }, publication] = await Promise.all([
    loadEnglishOpenApiCatalog().then(englishOpenApiDefinitions),
    getPublishedSearchInputs(),
    getEnglishSearchPublication(),
  ]);
  const definitions = registered.filter(({ url }) =>
    publication.pages.has(new URL(url).pathname),
  );
  if (!definitions.length)
    throw new Error('The published English OpenAPI catalog is empty.');
  const scoped = definitions.map(({ title, url }) => {
    const pathname = new URL(url).pathname;
    const tab = pathname.split('/')[2];
    const product = productForUrl(pathname);
    if (!product || !tab)
      throw new Error('Missing English navigation scope for ' + url);
    return { title, url, product, tab };
  });
  const owners = new Map(scoped.map((row) => [row.url, row.product]));
  const exact = englishOpenApiContractCases(definitions, (url) =>
    owners.get(url),
  );
  return includePublicationScopes
    ? [...exact, ...englishOpenApiPublicationScopeCases(scoped)]
    : exact;
}

if (import.meta.main)
  process.stdout.write(
    JSON.stringify(
      await loadEnglishOpenApiContractCases(
        process.argv.includes('--publication-scopes'),
      ),
    ),
  );
