import type { CheerioAPI } from 'cheerio';
import { slugOpenApiAnchorSegment } from '../openapi/anchors';
import { resolveLocalOpenApiReference } from '../openapi/schema-tree';
import type { SearchOpenApiField, SearchOpenApiOperation } from './kb-record';

/** The structured OpenAPI source a published endpoint page renders from. */
export type CnOpenApiPageSource = {
  operations: { method: string; path: string }[];
  document: unknown;
};

const maxDescriptionLength = 160;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads the endpoint source from a published static page body. Returns
 * undefined for any body that is not a complete OpenAPI page payload.
 */
export function getCnOpenApiPageSource(
  body: unknown,
): CnOpenApiPageSource | undefined {
  if (!isRecord(body) || body.kind !== 'openapi') return undefined;
  const props = body.pageProps;
  if (!isRecord(props) || !Array.isArray(props.operations)) return undefined;
  const payload = props.payload;
  const document = isRecord(payload) ? payload.bundled : undefined;
  if (!isRecord(document)) return undefined;
  const operations = props.operations.flatMap((operation) =>
    isRecord(operation) &&
    typeof operation.method === 'string' &&
    typeof operation.path === 'string'
      ? [{ method: operation.method, path: operation.path }]
      : [],
  );
  return operations.length ? { operations, document } : undefined;
}

/**
 * Returns each page operation that the bundled document defines. The
 * operationId is optional in OpenAPI, so it is kept only when present.
 */
export function getCnOpenApiOperations(
  source: CnOpenApiPageSource,
): SearchOpenApiOperation[] {
  const { document } = source;
  const paths = isRecord(document) ? document.paths : undefined;
  return source.operations.flatMap(({ method, path }) => {
    const pathItem = resolveLocalOpenApiReference(
      document,
      isRecord(paths) ? paths[path] : undefined,
    );
    const item = isRecord(pathItem)
      ? resolveLocalOpenApiReference(document, pathItem[method.toLowerCase()])
      : undefined;
    if (!isRecord(item)) return [];
    const operationId =
      typeof item.operationId === 'string' ? item.operationId.trim() : '';
    return [
      {
        method: method.toUpperCase(),
        path,
        ...(operationId ? { operationId } : {}),
      },
    ];
  });
}

/**
 * Verifies that the rendered overview shows the payload operation. A mismatch
 * means the page and its search identity disagree, so the export must stop.
 */
export function assertRenderedCnOpenApiOperations(
  url: string,
  operations: SearchOpenApiOperation[],
  $: CheerioAPI,
) {
  const overview = $('[data-openapi-operation-overview]');
  if (!overview.length) return;
  const methods = new Set(
    overview
      .find('[data-openapi-method]')
      .map((_, element) =>
        $(element).attr('data-openapi-method')?.toUpperCase(),
      )
      .get(),
  );
  const text = overview.text();
  for (const operation of operations) {
    if (!methods.has(operation.method) || !text.includes(operation.path))
      throw new Error(
        `Rendered OpenAPI operation differs from its payload: ${url} ${operation.method} ${operation.path}`,
      );
  }
}

function normalizeText(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function shortDescription(text: string) {
  const value = normalizeText(text);
  if (value.length <= maxDescriptionLength) return value || undefined;
  const sentence = value.match(/^.+?[。！？.!?](?=\s|$)/u)?.[0];
  if (sentence && sentence.length <= maxDescriptionLength) return sentence;
  return `${value.slice(0, maxDescriptionLength - 1).trimEnd()}…`;
}

function rowDescription($: CheerioAPI, row: ReturnType<CheerioAPI>) {
  const description = row
    .children('.openapi-schema-field-details')
    .children('.openapi-schema-field-description')
    .first();
  const paragraph = description.find('p').first();
  if (!paragraph.length) return shortDescription(description.text());
  const lead = normalizeText(paragraph.text());
  // A lead-in such as "支持以下值：" is completed by the list after it.
  const list = paragraph.next('ul,ol');
  if (!/[:：]$/.test(lead) || !list.length) return shortDescription(lead);
  const items = list
    .children('li')
    .map((_, item) => normalizeText($(item).text()))
    .get()
    .filter(Boolean);
  return shortDescription(`${lead}${items.join('；')}`);
}

/**
 * Reads the schema fields of the rendered documentation panel. The renderer
 * names each row with its field path and gives it permalink IDs only when the
 * path is unambiguous in its schema. A field is exported when one of those
 * IDs occurs once in the whole page. Rows in inactive tabs are skipped, and
 * the examples panel is not read.
 */
export function extractCnOpenApiFields($: CheerioAPI): SearchOpenApiField[] {
  const idCounts = new Map<string, number>();
  $('[id]').each((_, element) => {
    const id = $(element).attr('id') as string;
    idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
  });
  // A `responses-<status>-` hash opens the first status tab with that slug,
  // and `200` and `非 200` share one. Only the selected tab is rendered.
  const tabs = $('[data-openapi-response-status]');
  const statuses = tabs
    .map((_, tab) => $(tab).attr('data-openapi-response-status'))
    .get();
  const selected = tabs
    .filter('[aria-selected="true"]')
    .attr('data-openapi-response-status');
  const opensRenderedTab = (id: string) => {
    const owner = statuses.find((status) =>
      id.startsWith(`responses-${slugOpenApiAnchorSegment(status)}-`),
    );
    return owner === undefined || owner === selected;
  };
  const isUnique = (id: string) =>
    idCounts.get(id) === 1 && !/[\s#%]/.test(id) && opensRenderedTab(id);
  const fields: SearchOpenApiField[] = [];
  $('[data-openapi-operation-panel="documentation"]')
    .first()
    .find('.openapi-schema-field-row')
    .each((_, element) => {
      const row = $(element);
      if (
        row.closest('[role="tabpanel"][hidden],[data-state="inactive"]').length
      )
        return;
      const name = normalizeText(
        row.find('.openapi-schema-field-content > code').first().text(),
      );
      // A parameter row's own ID is its permalink, with the name in lower
      // case, for example `parameters.query.appid`. Body and response rows
      // name their path on the wrapper and carry permalinks as child IDs.
      const id = row.attr('id') ?? '';
      const parameter =
        row.parent('.openapi-schema-parameter-fields').length &&
        /^parameters\.(?:path|query|header|cookie)\.(.+)$/
          .exec(id)?.[1]
          .toLowerCase() === name.toLowerCase();
      const path = parameter
        ? name
        : row
            .parent('[data-openapi-schema-path]')
            .attr('data-openapi-schema-path');
      if (!name || path?.split('.').at(-1) !== name) return;
      const anchors = [
        ...(parameter ? [id] : []),
        ...row
          .children('span[aria-hidden="true"][id]')
          .map((_, span) => $(span).attr('id'))
          .get(),
      ].filter(isUnique);
      if (!anchors.length) return;
      const description = rowDescription($, row);
      fields.push({
        path,
        // Prefer the anchor spelled as the field path, then a qualified path.
        anchor:
          anchors.find((anchor) => anchor === path) ??
          anchors.find((anchor) => anchor.endsWith(`.${path}`)) ??
          anchors[0],
        ...(description ? { description } : {}),
      });
    });
  return fields;
}
