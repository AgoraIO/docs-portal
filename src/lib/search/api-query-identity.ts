import { platformRegistry } from '../platforms/registry';
import { isKnownProductIdentity } from './search-domain-terms';
import {
  compactSearchText,
  normalizeSearchPlatform,
} from './search-normalization';

export type ApiQueryIdentity = {
  canonicalTarget: string;
  retrievalQuery: string;
  target: string;
};

export type ApiIdentityMatch = {
  aliasesExactMatch: boolean;
  titleExactMatch: boolean;
};

const API_QUERY_MODIFIER_TERMS = new Set([
  'api',
  'class',
  'enum',
  'function',
  'interface',
  'method',
  'parameter',
  'property',
]);

// The hosted SDK index uses these binding-specific names for the root engine.
// Keep its existing group keys stable without rewriting the retrieval query.
const ROOT_CLIENT_ALIASES = new Set([
  'irtcengine',
  'agorartcenginekit',
  'rtcengine',
  'iagorartcclient',
]);

const API_IDENTIFIER_SEGMENT = '[A-Za-z][A-Za-z\\d_]*';
const API_IDENTIFIER_DELIMITER = '(?:\\.|::|->)';
const API_QUALIFIED_IDENTIFIER = `${API_IDENTIFIER_SEGMENT}(?:${API_IDENTIFIER_DELIMITER}${API_IDENTIFIER_SEGMENT})*`;
const API_IDENTIFIER_PATTERN = new RegExp(`^${API_IDENTIFIER_SEGMENT}$`, 'u');
const API_QUALIFIED_IDENTIFIER_PATTERN = new RegExp(
  `^${API_QUALIFIED_IDENTIFIER}$`,
  'u',
);
const API_IDENTIFIER_DELIMITER_PATTERN = new RegExp(
  API_IDENTIFIER_DELIMITER,
  'u',
);
const API_IDENTIFIER_DELIMITER_SPLIT_PATTERN = new RegExp(
  API_IDENTIFIER_DELIMITER,
  'u',
);
const API_IDENTIFIER_TOKEN_PATTERN = new RegExp(API_QUALIFIED_IDENTIFIER, 'gu');

const KNOWN_PLATFORM_IDENTITIES = new Set(
  Object.entries(platformRegistry)
    .flatMap(([key, platform]) => [key, platform.label.en])
    .map(compactSearchText)
    .filter(Boolean),
);

export function isKnownPlatformIdentity(value: string) {
  const compactIdentity = compactSearchText(value);
  return (
    KNOWN_PLATFORM_IDENTITIES.has(normalizeSearchPlatform(compactIdentity)) ||
    KNOWN_PLATFORM_IDENTITIES.has(compactIdentity)
  );
}

export function isApiQueryIdentityCandidate(value: string) {
  const normalizedValue = value.normalize('NFKC').trim();
  if (!isApiSymbol(normalizedValue)) return false;

  const firstSegment =
    normalizedValue.split(API_IDENTIFIER_DELIMITER_SPLIT_PATTERN)[0] ?? '';

  // An explicit native namespace or member call distinguishes a qualifier
  // from a plain product/platform query such as "iOS".
  if (
    firstSegment !== normalizedValue &&
    (/::|->/.test(normalizedValue) || normalizedValue.endsWith('()'))
  )
    return true;
  return [normalizedValue, firstSegment].every(
    (candidate) =>
      !isKnownPlatformIdentity(candidate) && !isKnownProductIdentity(candidate),
  );
}

export function canonicalizeApiSymbol(value: string) {
  const segments = value
    .normalize('NFKC')
    .trim()
    .split(API_IDENTIFIER_DELIMITER_SPLIT_PATTERN)
    .map(compactSearchText)
    .filter(Boolean);
  if (segments.length === 0) return '';
  if (ROOT_CLIENT_ALIASES.has(segments[0])) segments[0] = 'rtcengine';
  return segments.join('');
}

export function isApiSymbol(query: string) {
  // A symbol is a single identifier. Spaces make the query natural language,
  // even when one of its words happens to contain an uppercase letter.
  if (/\s/u.test(query)) return false;

  const compact = query.replace(/\s+/gu, '');
  if (!compact || compact.length < 2) return false;

  const identifier = compact.replace(/\(\)$/u, '');
  const hasCamelBoundary = /[a-z][A-Z]/u.test(identifier);
  const hasPascalBoundary =
    /[a-z]/u.test(identifier) && /[A-Z].*[A-Z]/u.test(identifier);
  const isIdentifier = API_IDENTIFIER_PATTERN.test(identifier);
  const isDelimitedIdentifier =
    API_QUALIFIED_IDENTIFIER_PATTERN.test(identifier) &&
    API_IDENTIFIER_DELIMITER_PATTERN.test(identifier);
  const hasCallSyntax = compact.endsWith('()');
  if (!API_QUALIFIED_IDENTIFIER_PATTERN.test(identifier)) return false;
  const last =
    identifier.split(API_IDENTIFIER_DELIMITER_SPLIT_PATTERN).at(-1) ?? '';
  const isEnumConstant = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/u.test(last);
  return (
    (hasCallSyntax && (isIdentifier || isDelimitedIdentifier)) ||
    (isDelimitedIdentifier && /::|->/u.test(identifier)) ||
    hasCamelBoundary ||
    hasPascalBoundary ||
    isEnumConstant
  );
}

export function parseApiQueryIdentity(
  query: string,
): ApiQueryIdentity | undefined {
  const normalizedQuery = query.normalize('NFKC').trim();
  const target = isApiQueryIdentityCandidate(normalizedQuery)
    ? normalizedQuery
    : (() => {
        const tokens =
          normalizedQuery.match(API_IDENTIFIER_TOKEN_PATTERN) ?? [];
        if (
          !tokens.some((token) =>
            API_QUERY_MODIFIER_TERMS.has(token.toLowerCase()),
          )
        ) {
          return undefined;
        }
        const identifiers = tokens.filter(
          (token) =>
            !API_QUERY_MODIFIER_TERMS.has(token.toLowerCase()) &&
            isApiQueryIdentityCandidate(token),
        );
        return identifiers.length === 1 ? identifiers[0] : undefined;
      })();
  if (!target) return undefined;

  const canonicalTarget = canonicalizeApiSymbol(target);
  return {
    canonicalTarget,
    retrievalQuery: target.replace(/\(\)$/u, ''),
    target,
  };
}

export function getApiIdentityMatch(
  fields: Array<string | undefined>,
  identity: ApiQueryIdentity | undefined,
): ApiIdentityMatch {
  if (!identity) {
    return { aliasesExactMatch: false, titleExactMatch: false };
  }

  const titleExactMatch = fields.some(
    (field) =>
      field !== undefined &&
      compactSearchText(field) === compactSearchText(identity.target),
  );
  const canonicalMatch = fields.some(
    (field) =>
      field !== undefined &&
      canonicalizeApiSymbol(field) === identity.canonicalTarget,
  );
  return {
    aliasesExactMatch: !titleExactMatch && canonicalMatch,
    titleExactMatch,
  };
}
