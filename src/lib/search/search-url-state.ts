import {
  defaultParseSearch,
  defaultStringifySearch,
} from '@tanstack/react-router';

// TanStack parses both repeated keys and a single JSON array as arrays.
// Remember only the former so redirects can round-trip the original shape.
const repeatedValues = new WeakSet<unknown[]>();

// Legacy English links store q as plain text, including JSON-like error codes.
// Keep TanStack's existing encoding for unrelated English route parameters.
export function parseEnglishSearch(search: string) {
  const parsed = defaultParseSearch(search);
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(parsed)) {
    if (Array.isArray(value) && params.getAll(key).length > 1)
      repeatedValues.add(value);
  }
  const query = params.get('q');
  return query === null ? parsed : { ...parsed, q: query };
}

export function stringifyEnglishSearch(search: Record<string, unknown>) {
  const { q, ...other } = search;
  const repeats = Object.entries(other).filter(
    (entry): entry is [string, unknown[]] =>
      Array.isArray(entry[1]) && repeatedValues.has(entry[1]),
  );
  if (typeof q !== 'string' && !repeats.length)
    return defaultStringifySearch(search);
  const params = new URLSearchParams(
    defaultStringifySearch(typeof q === 'string' ? other : search),
  );
  for (const [key, value] of repeats) {
    params.delete(key);
    for (const item of value) params.append(key, String(item));
  }
  if (typeof q === 'string') params.set('q', q);
  return params.size ? `?${params}` : '';
}

// Preserve URL values rather than coercing arbitrary business parameters into
// JSON. A repeated key and one JSON-array string are different URL parameters.
export function parseDocsSearch(search: string) {
  const parsed: Record<string, string | string[]> = Object.create(null);
  for (const [key, value] of new URLSearchParams(search)) {
    const previous = parsed[key];
    parsed[key] =
      previous === undefined
        ? value
        : [...(Array.isArray(previous) ? previous : [previous]), value];
  }
  if (typeof parsed.q === 'string') parsed.q = decodeSearchQueryText(parsed.q);
  return parsed;
}

// Existing router-generated search links may contain JSON-quoted search text.
// Keep this compatibility limited to q, with a symmetric encoder below.
export function decodeSearchQueryText(value: string): string {
  try {
    const decoded: unknown = JSON.parse(value);
    return typeof decoded === 'string' ? decoded : value;
  } catch {
    return value;
  }
}

export function stringifyDocsSearch(search: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      let encoded =
        typeof item === 'object' && item !== null
          ? JSON.stringify(item)
          : String(item);
      if (key === 'q' && typeof value === 'string') {
        try {
          JSON.parse(value);
          encoded = JSON.stringify(value);
        } catch {
          // Ordinary search text needs no JSON quoting.
        }
      }
      params.append(key, encoded);
    }
  }
  return params.size ? `?${params}` : '';
}
