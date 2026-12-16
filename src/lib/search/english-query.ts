import { isKnownPlatformIdentity } from './api-query-identity';
import { isKnownProductIdentity } from './search-domain-terms';
import type { SearchIntentResult } from './search-intent';
import { normalizeSearchText } from './search-normalization';

const functionWords = new Set(
  'a an and are can could do does for from have how i in is it my of on or our should the to we what where which with would you your'.split(
    ' ',
  ),
);

export function englishWords(text: string): string[] {
  return normalizeSearchText(text).match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function englishQueryWords(text: string) {
  return [
    ...new Set(englishWords(text).filter((word) => !functionWords.has(word))),
  ];
}

export function allowsSpellingCorrection(intent: SearchIntentResult) {
  return (
    ['unknown', 'task', 'support'].includes(intent.intent) &&
    /^[a-zA-Z\s?.!]+$/.test(intent.originalQuery) &&
    !/[a-z][A-Z]/.test(intent.originalQuery) &&
    !/^[A-Z]{2,}$/.test(intent.originalQuery.trim())
  );
}

// A complete question can contain incidental words that never appear in a
// single passage. Relax ordinary prose only, retaining explicit identities.
export function questionTerms(intent: SearchIntentResult) {
  const text = intent.originalQuery;
  if (
    intent.intent === 'product' ||
    intent.intent === 'api-symbol' ||
    text
      .split(/\s+/)
      .some(
        (token) => /[a-z][A-Z]/.test(token) && !isKnownPlatformIdentity(token),
      ) ||
    !/^[a-z\s'’.,?!-]+$/i.test(text)
  )
    return;
  const words = englishQueryWords(text);
  const hasGrammar = intent.terms.some((term) => functionWords.has(term));
  if (
    words.length < 3 ||
    (!text.includes('?') && (!hasGrammar || intent.terms.length < 5))
  )
    return;
  const optionalWords = words.filter(
    (word) => !isKnownProductIdentity(word) && !isKnownPlatformIdentity(word),
  );
  if (optionalWords.length) return { words, optionalWords };
}

// One insertion, deletion, substitution or adjacent transposition.
function oneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return a.length > b.length
      ? a.slice(i + 1) === b.slice(i)
      : b.slice(i + 1) === a.slice(i);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}

export function correctEnglishWords(words: string[], vocabulary: Set<string>) {
  return words.map((word) => {
    if (
      word.length < 4 ||
      vocabulary.has(word) ||
      isKnownPlatformIdentity(word) ||
      isKnownProductIdentity(word)
    )
      return word;
    let match: string | undefined;
    for (const candidate of vocabulary) {
      if (candidate.length < 4 || !oneEdit(word, candidate)) continue;
      if (match) return word;
      match = candidate;
    }
    return match ?? word;
  });
}
