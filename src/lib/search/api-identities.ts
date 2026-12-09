import { joinCnApiSymbolWords, normalizeCnApiSymbol } from './cn-api-symbol';
import type { OpenApiSearchOperation, SearchSection } from './kb-record';

const normalized = (value: string) =>
  value
    .trim()
    .replace(/^`|`$/g, '')
    .replace(/\[\s*\d*\s*\]/g, '')
    .toLowerCase();
export function getApiQueryIdentityKeys(query: string) {
  const value = normalized(query);
  const symbol = normalizeCnApiSymbol(query) ?? joinCnApiSymbolWords(query);
  return [
    ...new Set([
      `field:${value}`,
      `path:${value}`,
      `operation:${value}`,
      ...(symbol ? [`symbol:${symbol}`] : []),
    ]),
  ];
}
export function getApiRecordIdentityKeys(record: SearchSection) {
  if (record.openapiField) {
    const field = record.openapiField;
    const keys = [
      `field:${normalized(field.name)}`,
      `path:${normalized(field.path)}`,
    ];
    if (/^request[-.]body(?:\.|$)/.test(field.scope))
      keys.push(`path:request.body.${normalized(field.path)}`);
    // Scope IDs may encode authored labels. Their internal "status" prefix
    // must not become an invented HTTP response qualifier.
    const headerStatus = field.scope.match(
      /^response-headers-([0-9]{3}|default)(?:[-.]|$)/i,
    )?.[1];
    if (headerStatus)
      keys.push(
        `path:response.${headerStatus}.headers.${normalized(field.path)}`,
      );
    const response = field.scope.match(
      /^responses?[-.]([0-9]{3}|default)(?:[-.]|$)/i,
    )?.[1];
    if (response)
      keys.push(
        `path:response.${response}.${normalized(field.path)}`,
        `path:responses.${response}.${normalized(field.path)}`,
      );
    return keys;
  }
  if (record.openapiOperation) {
    // A terminal literal URI segment is an authored operation name too. A
    // template parameter (such as {id}) is a resource value, not an action.
    const leaf = record.openapiOperation.path.split('/').filter(Boolean).at(-1);
    return [
      `operation:${normalized(record.openapiOperation.operationId)}`,
      ...(leaf && /^[A-Za-z_$][\w$.-]*$/.test(leaf)
        ? [`operation:${normalized(leaf)}`]
        : []),
      endpointIdentity(record.openapiOperation),
    ];
  }
  const signature = record.sectionTitle.match(
    /^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\([^\r\n]*\)$/,
  )?.[1];
  const symbol =
    normalizeCnApiSymbol(record.sectionTitle, record.url) ??
    (signature ? signature.split('.').at(-1)?.toLowerCase() : undefined);
  return symbol
    ? [
        `symbol:${symbol}`,
        ...(signature?.includes('.') ? [`path:${normalized(signature)}`] : []),
      ]
    : [];
}
export function endpointIdentity(
  operation: Pick<OpenApiSearchOperation, 'method' | 'path'>,
) {
  return `endpoint:${operation.method.toUpperCase()} ${operation.path}`;
}
export function parseHttpEndpointQuery(query: string) {
  const match = query
    .trim()
    .match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE)\s+(\S+)$/i);
  if (!match) return;
  try {
    const url = new URL(match[2], 'https://search.invalid');
    return { method: match[1].toUpperCase(), path: url.pathname };
  } catch {
    return;
  }
}
export function matchesEndpointTemplate(template: string, path: string) {
  const parts = (s: string) => s.replace(/\/$/, '').split('/');
  const a = parts(template);
  const b = parts(path);
  return (
    a.length === b.length &&
    a.every((p, i) => (/^\{[^{}]+\}$/.test(p) ? !!b[i] : p === b[i]))
  );
}
