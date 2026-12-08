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

// The product facet comes from the published search records, the same source
// as the website lookup. It is not the lane ID.
export async function loadEnglishOpenApiContractCases() {
  const { getPublishedEnglishOpenApiRecords } = await import(
    '../../src/lib/search/algolia-records.server'
  );
  const { getEnglishSearchPublication } = await import(
    '../../src/lib/search/algolia-search-source.server'
  );
  const [registered, records, publication] = await Promise.all([
    loadEnglishOpenApiCatalog().then(englishOpenApiDefinitions),
    getPublishedEnglishOpenApiRecords(),
    getEnglishSearchPublication(),
  ]);
  const definitions = registered.filter(({ url }) =>
    publication.pages.has(new URL(url).pathname),
  );
  const products = new Map(
    records
      .filter(({ extra_data }) => extra_data?.locale === 'en')
      .map((record) => [
        new URL(record.url, ENGLISH_DOCS_ORIGIN).href,
        record.extra_data?.product as string | undefined,
      ]),
  );
  if (!definitions.length)
    throw new Error('The published English OpenAPI catalog is empty.');
  for (const { url } of definitions) {
    if (!products.get(url))
      throw new Error(`Missing published product for ${url}`);
  }
  return englishOpenApiContractCases(definitions, (url) => products.get(url));
}

if (import.meta.main)
  process.stdout.write(JSON.stringify(await loadEnglishOpenApiContractCases()));
