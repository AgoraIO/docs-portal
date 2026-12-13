import type { CatalogPage } from '../../src/lib/search/english-sdk-catalog-key';
import { SDK_CATALOG_BUCKETS } from '../../src/lib/search/english-sdk-catalog-key';
import { ENGLISH_DESTINATION_CASES } from '../../src/lib/search/english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from '../../src/lib/search/golden-search-queries';
import reported from './fixtures/english-sdk-mcp-reported.json';

const reference = 'https://api-ref.agora.io/en/';

// Read the declaration snapshot independently of the website's query resolver.
// Catalog buckets may repeat a page for different spellings.
export function englishSdkCases(pages: CatalogPage[], queries: string[]) {
  const declarations = new Map<string, Set<string>>();
  const aliases = new Map<string, Set<string>>();
  const kinds = new Map<string, Set<string>>();
  function add(map: Map<string, Set<string>>, key: string, value: string) {
    const values = map.get(key) ?? new Set();
    values.add(value);
    map.set(key, values);
  }
  for (const page of pages) {
    for (const [kind, label, fragment] of page.members) {
      const name = label.replace(/ \[\d+\/\d+\]$/u, '');
      const url = reference + page.path + (fragment ? '#' + fragment : '');
      add(declarations, name, url);
      add(kinds, kind, name);
      if (kind === 'class' || kind === 'enum') {
        for (const alias of page.aliases ?? [])
          add(aliases, kind + ':' + alias, url);
      }
    }
  }
  const sampled = new Set(queries);
  // Sample four evenly spaced names per declaration kind. New publications
  // stay covered without a growing list of queries in the monitor.
  for (const names of kinds.values()) {
    const sorted = [...names].sort();
    for (const eighth of [1, 3, 5, 7])
      sampled.add(sorted[Math.floor((sorted.length * eighth) / 8)]);
  }
  return [...sampled].sort().flatMap((query) => {
    const declared = declarations.get(query);
    const urls = new Set(declared);
    // A binding may publish the same type under another English SDK name.
    // Keep aliases for the declared kind, preserving type/member collisions.
    for (const [kind, names] of kinds) {
      if (declared && !names.has(query)) continue;
      for (const url of aliases.get(kind + ':' + query) ?? []) urls.add(url);
    }
    return urls.size
      ? [
          {
            id: 'sdk:' + query,
            group: 'sdk-exact',
            query,
            expectedUrls: [...urls].sort(),
            maxRank: 1,
            blocker: true,
          },
        ]
      : [];
  });
}

export async function loadEnglishSdkCases() {
  const buckets = await Promise.all(
    Array.from(
      { length: SDK_CATALOG_BUCKETS },
      async (_, i) =>
        (await import(`../../src/lib/search/english-sdk-catalog/${i}.json`))
          .default as CatalogPage[],
    ),
  );
  const fixtures = [
    ...ENGLISH_DESTINATION_CASES,
    ...GLOBAL_GOLDEN_SEARCH_CASES,
  ].filter((row) => row.expectedKind === 'sdk-symbol');
  const cases = englishSdkCases(buckets.flat(), [
    ...reported.map((row) => row.query),
    ...fixtures.map((row) => row.query),
  ]);
  const covered = new Set(cases.map((row) => row.query));
  for (const { query } of reported) {
    if (!covered.has(query))
      throw new Error('No published SDK definition for ' + query);
  }
  return {
    cases,
    outsideCatalog: [
      ...new Set(
        fixtures.map((row) => row.query).filter((q) => !covered.has(q)),
      ),
    ].sort(),
  };
}

if (import.meta.main)
  process.stdout.write(JSON.stringify(await loadEnglishSdkCases()));
