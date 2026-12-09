import { cnApiSpellingKey } from './cn-api-symbol';
import type { SearchSection } from './kb-record';
import type { SearchHit } from './meilisearch-client';

type RestRecord = Pick<SearchSection, 'openApiFields' | 'openApiOperations'>;

function fieldName(path: string) {
  return path.slice(path.lastIndexOf('.') + 1);
}

function methodPath(method: string, path: string) {
  return `${method.toUpperCase()} ${path}`;
}

// Use separate keys for fields and operations. In a mixed API search, a plain
// field name is useful while a short operationId such as "list" is ambiguous.
function spelling(kind: 'field' | 'operation', value: string) {
  return `${kind}:${cnApiSpellingKey(value)}`;
}

export function getRestDeclarationIndex(record: RestRecord) {
  const fields = new Set<string>();
  const operations = new Set<string>();
  for (const field of record.openApiFields ?? []) {
    fields.add(field.path);
    fields.add(fieldName(field.path));
  }
  for (const op of record.openApiOperations ?? []) {
    if (op.operationId) operations.add(op.operationId);
    operations.add(op.path);
    operations.add(methodPath(op.method, op.path));
  }
  if (!fields.size && !operations.size) return;
  return {
    terms: [...new Set([...fields, ...operations])],
    spellings: [
      ...Array.from(fields, (value) => spelling('field', value)),
      ...Array.from(operations, (value) => spelling('operation', value)),
    ],
  };
}

export function getRestLookup(
  input: string,
  apiOnly: boolean,
  server: boolean,
) {
  const request = /^([A-Za-z]+)\s+(\/\S*)$/.exec(input);
  const term = request ? methodPath(request[1], request[2]) : input;
  const path = Boolean(request) || /^\/\S*$/.test(term);
  if (!path && !/^[\w$][\w.$-]*$/.test(term)) return;
  const qualified = path || /[._$-]|[a-z][A-Z]/.test(term);
  if (!qualified && !apiOnly && !server) return;
  const fields = !path && (qualified || apiOnly);
  const operations = qualified || server;
  return {
    term,
    fields,
    operations,
    keys: [
      ...(fields ? [spelling('field', term)] : []),
      ...(operations ? [spelling('operation', term)] : []),
    ],
  };
}

function matchRestDeclaration(
  lookup: ReturnType<typeof getRestLookup>,
  record: RestRecord,
) {
  if (!lookup) return;
  if (
    lookup.operations &&
    record.openApiOperations?.some(
      (op) =>
        op.operationId === lookup.term ||
        op.path === lookup.term ||
        methodPath(op.method, op.path) === lookup.term,
    )
  )
    return { fields: [] };
  if (!lookup.fields) return;
  const fields = record.openApiFields;
  if (!fields?.length) return;
  const exact = fields.filter((field) => field.path === lookup.term);
  const matches = exact.length
    ? exact
    : fields.filter((field) => fieldName(field.path) === lookup.term);
  if (matches.length) return { fields: matches };
}

export function getRestFieldUrl(url: string, anchor: string) {
  return `${url.split('#', 1)[0]}#${encodeURIComponent(anchor)}`;
}

export function resolveRestHit(
  hit: SearchHit,
  lookup: ReturnType<typeof getRestLookup>,
  record: RestRecord,
): SearchHit {
  const match =
    hit.docType === 'openapi' && matchRestDeclaration(lookup, record);
  if (!match) return hit;
  const [field, ...others] = match.fields;
  if (!field) return { ...hit, exactRestMatch: true };
  const description = field.description ? ` · ${field.description}` : '';
  return {
    ...hit,
    exactRestMatch: true,
    url: getRestFieldUrl(hit.url, field.anchor),
    headingPath: [...hit.headingPath, field.path],
    snippet: field.path + description,
    highlights: {
      ...hit.highlights,
      content: [
        { text: field.path, highlighted: true },
        ...(description ? [{ text: description, highlighted: false }] : []),
      ],
    },
    ...(others.length
      ? {
          otherRestFields: others.map(({ path, anchor }) => ({ path, anchor })),
        }
      : {}),
  };
}
