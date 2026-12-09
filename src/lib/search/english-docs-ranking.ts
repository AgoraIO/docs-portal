import type { SearchIntentResult } from './search-intent';
import {
  normalizeSearchText,
  tokenizeSearchText,
} from './search-normalization';

// Use the same identity for published navigation labels, route slugs and queries.
export function normalizeOverviewName(value: string) {
  return (normalizeSearchText(value).match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
}

// Only release headings consisting of a version (optionally with a release date)
// define a destination. A version mentioned inside prose is not a release heading.
export function publishedReleaseVersion(heading: string) {
  const version =
    /^(?:version\s+|v)?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)(?:\s*[([]\d{4}-\d{2}-\d{2}[)\]])?$/iu.exec(
      heading.trim(),
    );
  return version ? `v${version[1].toLowerCase()}` : undefined;
}

export function englishNumericQuery(query: string) {
  const value = query.trim().toLowerCase();
  const version = publishedReleaseVersion(value);
  if (version) return { version };
  const code = /^(error codes?\s+)?(-?\d+)$/.exec(value);
  return code
    ? {
        signedCode: code[2],
        explicitCode: Boolean(code[1]) || code[2].startsWith('-'),
      }
    : undefined;
}

const stopWords = new Set(['a', 'an', 'and', 'the', 'with', 'to', 'of']);
function terms(text: string) {
  return tokenizeSearchText(text)
    .filter((word) => !stopWords.has(word))
    .map((word) => word.replace(/([^s])s$/u, '$1'));
}

type Doc = {
  title: string;
  url: string;
  section?: string;
  snippet?: string;
  recordKind: string;
};

export function rankEnglishDocs<T extends Doc>(
  docs: T[],
  intent: SearchIntentResult,
) {
  const numeric = englishNumericQuery(intent.originalQuery);
  if (!numeric && !['product', 'task', 'support'].includes(intent.intent))
    return docs;
  const query = terms(intent.normalizedQuery);
  // Plain numbers also denote sample rates, dimensions and ports. Only an
  // explicit error query can boost error prose; indexed exact codes are resolved
  // separately from the publication's table metadata.
  const code = /\berror codes?\s+(-?\d+)\b/u.exec(intent.normalizedQuery)?.[1];
  function score(doc: Doc) {
    const title = terms(doc.title);
    if (numeric?.version) return 0;
    if (numeric?.signedCode && !numeric.explicitCode) {
      // A prefix inside a larger number (or an internal version component)
      // is weaker evidence than the entire value, including values with units.
      const visible = [doc.title, doc.section, doc.snippet]
        .join(' ')
        .replace(/<\/?mark>/gi, '');
      return Number(
        visible
          .match(/(?<![\d.])-?\d+(?![\d.])/gu)
          ?.includes(numeric.signedCode) === true,
      );
    }
    if (intent.intent === 'product') {
      return Number(
        title.filter((word) => word !== 'overview').join(' ') ===
          query.join(' '),
      );
    }
    if (code) {
      const codeTable = title.includes('error') && title.includes('code');
      if (doc.recordKind === 'faq' && terms(doc.section ?? '').includes(code))
        return 5;
      return (
        Number(codeTable) +
        Number(terms(doc.section ?? '').includes(code)) +
        Number(codeTable && terms(doc.snippet ?? '').includes(code))
      );
    }
    if (query.length < 2) return 0;
    if (query.every((word) => title.includes(word))) {
      return doc.recordKind === 'faq' ? 2 : 3;
    }
    // An authentication reference with a matching section is more useful
    // than a feature guide which only mentions authentication in its body.
    const section = terms(doc.section ?? '');
    if (
      intent.intent === 'support' &&
      title.some((word) => query.includes(word)) &&
      query.filter((word) => section.includes(word)).length >= 2
    )
      return 1;
    return 0;
  }
  // Algolia can return identical reference titles and section names for several
  // products. Keep the group's first relevance position and give its members a
  // reproducible order across full index replacements.
  const firstByLabel = new Map<string, number>();
  const ranked = docs.map((doc, index) => {
    const relevance = score(doc);
    const label = [
      relevance,
      normalizeSearchText(doc.title),
      normalizeSearchText(doc.section ?? ''),
    ].join('\n');
    const group = relevance > 0 ? (firstByLabel.get(label) ?? index) : index;
    firstByLabel.set(label, group);
    return { doc, relevance, group };
  });
  ranked.sort(
    (a, b) =>
      b.relevance - a.relevance ||
      a.group - b.group ||
      a.doc.url.localeCompare(b.doc.url),
  );
  return ranked.map(({ doc }) => doc);
}
