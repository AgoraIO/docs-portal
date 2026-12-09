import { normalizeCnApiSymbol } from './cn-api-symbol';
import { getRestFieldUrl } from './cn-rest-declaration';
import { getCnSearchFamily } from './cn-search-family';
import {
  getCnSearchFamilyOrder,
  resolveCnSearchQuery,
} from './cn-search-intent';
import { getSearchPageGroupKey, type SearchPageGroup } from './cn-search-page';
import { getCnSearchNavigationLanguage } from './cn-search-terms';
import {
  normalizeMeilisearchQuery,
  type SearchHit,
} from './meilisearch-client';

export function getCnSearchResponseFamilyOrder(
  groups: SearchPageGroup[],
  query: string,
  platform?: string,
) {
  return getCnSearchFamilyOrder(
    normalizeMeilisearchQuery(query),
    groups.flatMap((group) =>
      group.sections.map((section) => ({
        family: getCnSearchFamily(group),
        title: section.sectionTitle,
        url: section.url,
        languageEntryTerms: section.languageEntryTerms,
        languageEntryRank: section.languageEntryRank,
        exactRestMatch: section.exactRestMatch,
      })),
    ),
    platform,
  );
}

export type CnSearchResultEntry = {
  key: string;
  group: SearchPageGroup;
  hit: SearchHit;
  sectionRank: number;
  otherSections: SearchHit[];
};

// Both surfaces preserve the matched destination. Group related child sections
// without moving a later match ahead of an earlier hit from another page.
export function getCnSearchResultEntries(
  groups: SearchPageGroup[],
  query: string,
  platform?: string,
): CnSearchResultEntry[] {
  const q = normalizeMeilisearchQuery(query);
  const selectedPlatform = resolveCnSearchQuery(q, platform).platform;
  const language = getCnSearchNavigationLanguage(q);
  const families = [...new Set(groups.map(getCnSearchFamily))];
  const entries = groups.flatMap((group) => {
    if (!group.sections.length) return [];
    const api = getCnSearchFamily(group) === 'api';
    const hits = api
      ? group.sections
      : [getDocumentEntry(group, selectedPlatform, language)];
    const entries: CnSearchResultEntry[] = [];
    const members = new Map<string, CnSearchResultEntry>();
    for (const section of hits) {
      const path = section.headingPath;
      const symbol =
        api && normalizeCnApiSymbol(section.sectionTitle, section.url);
      const ancestors = path.slice(0, -1);
      let ownerIndex = -1;
      if (api && !symbol) {
        for (let i = ancestors.length - 1; i > 0; i--) {
          if (normalizeCnApiSymbol(ancestors[i])) {
            ownerIndex = i;
            break;
          }
        }
      }
      const owner = ancestors[ownerIndex];
      const member = symbol || owner;
      const key = JSON.stringify([
        section.url.split('#')[0],
        owner ? ancestors.slice(0, ownerIndex + 1) : path,
      ]);
      const sibling = member && members.get(key);
      // A flat parameter path can recur under several methods on the same page.
      // Combine method subsections only when the hierarchy identifies an owner.
      if (
        sibling &&
        (owner || sibling.hit.sectionTitle !== section.sectionTitle)
      ) {
        sibling.otherSections.push(section);
        continue;
      }
      // Keep separate overloads, platforms and versions. Every link and snippet
      // still identifies an actual indexed section, including expanded matches.
      const hit = owner
        ? {
            ...section,
            highlights: {
              ...section.highlights,
              sectionTitle: [
                { text: owner + ' · ', highlighted: false },
                ...section.highlights.sectionTitle,
              ],
            },
          }
        : section;
      const entry = {
        key: `${getSearchPageGroupKey(group)}\0${section.id}`,
        group,
        hit,
        sectionRank: group.sections.indexOf(section) + 1,
        otherSections: api
          ? (hit.otherRestFields ?? []).map((field) => {
              const url = getRestFieldUrl(hit.url, field.anchor);
              return {
                ...hit,
                id: url,
                sectionTitle: field.path,
                url,
                highlights: {
                  ...hit.highlights,
                  sectionTitle: [{ text: field.path, highlighted: true }],
                },
              };
            })
          : group.sections.filter((item) => item.id !== section.id),
      };
      if (member) members.set(key, entry);
      entries.push(entry);
    }
    return entries;
  });
  const rank = (entry: CnSearchResultEntry) =>
    (getCnSearchFamily(entry.group) === 'api'
      ? entry.hit.resultRank
      : entry.group.sections[0]?.resultRank) ?? Number.MAX_SAFE_INTEGER;
  return families.flatMap((family) =>
    entries
      .filter((entry) => getCnSearchFamily(entry.group) === family)
      .sort((a, b) => rank(a) - rank(b)),
  );
}

function getDocumentEntry(
  group: SearchPageGroup,
  selectedPlatform?: string,
  language?: string,
) {
  const first = group.sections[0];
  const canonical = first.canonicalUrl?.split(/[?#]/, 1)[0];
  const defaultPlatform = first.defaultPlatform;
  if (selectedPlatform || language || !canonical || !defaultPlatform)
    return first;
  const defaultUrl = `${canonical}/${defaultPlatform}`;
  // Prefer a default entrance only among real hits with comparable title evidence.
  // In particular, never attach a snippet or a fragment to a different platform.
  return (
    group.sections.find(
      (section) =>
        section.url.split('#', 1)[0] === defaultUrl &&
        (!first.highlights.sectionTitle.some((part) => part.highlighted) ||
          section.highlights.sectionTitle.some((part) => part.highlighted)),
    ) ?? first
  );
}
