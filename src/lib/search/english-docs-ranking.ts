import {
  englishQueryWords,
  englishWords,
  questionTerms,
} from './english-query';
import type { SearchIntentResult } from './search-intent';
import { normalizeSearchText } from './search-normalization';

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

function stem(word: string) {
  return word.length > 4
    ? word.replace(/([^s])s$/u, '$1').replace(/(\w{3,})ing$/, '$1')
    : word;
}
function terms(text: string) {
  return englishQueryWords(text).map(stem);
}

export { terms as englishRankingTerms };

type Doc = {
  title: string;
  url: string;
  section?: string;
  snippet?: string;
  passage?: string;
  description?: string;
  recordKind: string;
  breadcrumbs?: string[];
  product?: string;
  platform?: string[];
};

export function rankEnglishDocs<T extends Doc>(
  docs: T[],
  intent: SearchIntentResult,
  {
    fullText = false,
    partialPassages = false,
    guideTerms,
  }: {
    fullText?: boolean;
    partialPassages?: boolean;
    guideTerms?: ReadonlySet<string>;
  } = {},
) {
  const numeric = englishNumericQuery(intent.originalQuery);
  if (
    !numeric &&
    (intent.intent === 'api-symbol' ||
      (!fullText && intent.intent === 'api-task'))
  )
    return docs;
  const query = terms(intent.normalizedQuery);
  const question = partialPassages && questionTerms(intent);
  if (question) {
    // Optional words allow a hosted passage to omit part of a sentence.
    // Require every term in the pool or in published guide metadata.
    const vocabulary = new Set(
      docs.flatMap((doc) =>
        terms(
          [
            doc.title,
            doc.section,
            doc.description,
            doc.passage ?? doc.snippet,
            doc.product,
            ...(doc.platform ?? []),
            ...(doc.breadcrumbs ?? []),
          ].join(' '),
        ),
      ),
    );
    if (query.some((word) => !vocabulary.has(word) && !guideTerms?.has(word)))
      return [];
  }
  // A named subject in a sentence is stronger evidence than a shared verb.
  const names = question
    ? (intent.originalQuery.match(/(?<=\s)[A-Z][a-z]{2,}\b/g) ?? [])
        .flatMap(terms)
        .filter((term) => query.includes(term))
    : [];
  const version = /\bv?(\d+\.\d+\.\d+)\b/i.exec(intent.originalQuery)?.[1];
  // Plain numbers also denote sample rates, dimensions and ports. Only an
  // explicit error query can boost error prose; indexed exact codes are resolved
  // separately from the publication's table metadata.
  const code = /\berror codes?\s+(-?\d+)\b/u.exec(intent.normalizedQuery)?.[1];
  function score(doc: Doc) {
    const title = terms(doc.title);
    if (
      normalizeSearchText(doc.title) ===
      normalizeSearchText(intent.originalQuery)
    )
      return Number.MAX_SAFE_INTEGER;
    if (version && fullText) {
      const versions = [doc.title, doc.section, doc.snippet]
        .join(' ')
        .toLowerCase()
        .match(/(?<![\d.])\d+\.\d+\.\d+(?![\d.])/g);
      if (!versions?.includes(version)) return -1;
    }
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
    if (!query.length) return 0;
    const section = terms(doc.section ?? '');
    const heading = new Set([...title, ...section]);
    const summary = new Set(terms(doc.description ?? ''));
    const context = new Set(
      terms(
        [
          doc.product,
          doc.url.split('#')[0],
          ...(doc.breadcrumbs ?? []),
          ...(doc.platform ?? []),
        ].join(' '),
      ),
    );
    const body = new Set(
      englishWords(doc.passage ?? doc.snippet ?? '').map(stem),
    );
    const count = (matches: (word: string) => boolean) =>
      query.filter(matches).length;
    const supports = (word: string) =>
      heading.has(word) ||
      summary.has(word) ||
      context.has(word) ||
      body.has(word);
    const covered = count(supports);
    const inHeading = count((word) => heading.has(word));
    const inTitle = count((word) => title.includes(word));
    const inSummary = count((word) => summary.has(word));
    const inScope = count((word) => context.has(word));
    if (question) {
      // A partial question needs corroboration beyond one heading word and
      // scattered body mentions. Count distinct terms, not repetitions.
      const topical = count((word) => heading.has(word) || summary.has(word));
      if (
        !topical ||
        !names.every(supports) ||
        (covered < query.length && topical < 2)
      )
        return -1;
    }
    // Prefer a complete answer to an incidental mention, then the most
    // specific heading. Equal evidence preserves provider ordering.
    // Orama matches any word, including incidental mentions in long pages.
    // Hosted snippets are truncated, so missing terms there are not evidence
    // that the page lacks them.
    if (
      fullText &&
      covered < query.length &&
      (covered < Math.max(2, Math.ceil(query.length / 2)) ||
        (!inHeading && !inSummary) ||
        (covered < Math.ceil((query.length * 2) / 3) && !inHeading))
    )
      return -1;
    return (
      covered +
      inHeading +
      inTitle +
      inSummary +
      inScope +
      Number(title.join(' ') === query.join(' '))
    );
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
  return ranked.filter(({ relevance }) => relevance >= 0).map(({ doc }) => doc);
}
