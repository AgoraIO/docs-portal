import { isApiQueryIdentityCandidate } from './api-query-identity';
import { isProductLabel } from './search-domain-terms';
import {
  normalizeSearchText,
  tokenizeSearchText,
} from './search-normalization';

export type SearchIntent =
  | 'api-symbol'
  | 'api-task'
  | 'task'
  | 'support'
  | 'product'
  | 'unknown';

export type SearchIntentResult = {
  intent: SearchIntent;
  matchedPhrase?: string;
  originalQuery: string;
  normalizedQuery: string;
  terms: string[];
  majorTerms: string[];
};

// These are language cues. They describe the shape of a request; they never
// name a destination or change the document query sent to the index.
const operationVerb =
  /^(?:acquire|create|delete|fetch|get|list|query|refresh|renew|retrieve|revoke|update)$/;
const guideVerb =
  /^(?:add|build|call|capture|configure|connect|disable|enable|export|import|install|integrate|join|manage|migrate|mute|publish|record|remove|send|set|share|start|stop|stream|subscribe|transcribe|use)$/;
const supportCue =
  /\b(?:cannot|unable|troubleshoot\w*|fail(?:ed|ure)?|issue|problem|errors?|not working|authentication|polic(?:y|ies)|requirements?)\b/i;
const documentationPrefix =
  /^(?:(?:how (?:can|do|should) (?:i|we)|how to|(?:can|could|would) you|(?:i|we) (?:need|want)(?: to)?|(?:help me )?find (?:the )?(?:docs|documentation) for|where (?:is|are) (?:the )?(?:docs|documentation) for|where is|(?:show|tell) me|please|the)\s+)+/i;

export function classifySearchIntent(query: string): SearchIntentResult {
  const normalizedQuery = normalizeSearchText(query);
  const terms = normalizedQuery.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const majorTerms = /^\S+$/.test(query.trim())
    ? tokenizeSearchText(
        query.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ''),
      )
    : [...terms, ...(terms.length > 1 ? [terms.join('')] : [])];
  const phrase = normalizedQuery
    .replace(documentationPrefix, '')
    .replace(/[?.!]+$/, '')
    .trim();
  const words = phrase.split(/\s+/);
  let intent: SearchIntent = 'unknown';
  if (isApiQueryIdentityCandidate(query.normalize('NFKC').trim()))
    intent = 'api-symbol';
  else if (
    terms.length &&
    !normalizedQuery.endsWith('()') &&
    supportCue.test(normalizedQuery)
  )
    intent = 'support';
  else if (
    words.length > 1 &&
    (operationVerb.test(words[0]) ||
      (/^(send|publish|subscribe|dispatch|receive)$/.test(words[0]) &&
        !/^(a|an|the|my|your|our|to|from)$/.test(words[1])) ||
      /\brest(?:ful)?\s+api\b/i.test(phrase) ||
      (guideVerb.test(words[0]) &&
        /\b(?:task|request|operation)$/.test(phrase)))
  )
    intent = 'api-task';
  else if (isProductLabel(normalizedQuery)) intent = 'product';
  else if (
    words.some((word) => guideVerb.test(word)) ||
    /\b(?:how to|quick\s?start|setup|configuration|getting started|sharing)\b/i.test(
      normalizedQuery,
    )
  )
    intent = 'task';
  return {
    intent,
    ...(intent === 'api-task'
      ? {
          matchedPhrase: operationVerb.test(words[0])
            ? phrase.replace(
                /(?:\s+(?:rest(?:ful)?|api|method|function))+$/i,
                '',
              )
            : phrase,
        }
      : {}),
    originalQuery: query,
    normalizedQuery,
    terms,
    majorTerms,
  };
}
