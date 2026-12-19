import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { normalizeCnReleaseVersion } from '../../src/lib/search/cn-release-version';
import { getCnSearchHitLabels } from '../../src/lib/search/cn-search-context';
import { getCnSearchFamily } from '../../src/lib/search/cn-search-family';
import type { CnSearchPageResponse } from '../../src/lib/search/cn-search-page';
import { isCnSearchPlatform } from '../../src/lib/search/cn-search-platforms';
import {
  getCnSearchResponseFamilyOrder,
  getCnSearchResultEntries,
} from '../../src/lib/search/cn-search-presentation';
import { toCnPublicSearchUrl } from '../../src/lib/search/cn-search-urls.mjs';
import {
  checkJourneyCase,
  deriveCnJourneyCases,
  type JourneyCase,
  type JourneyRecord,
  matchesFirstPageDestinations,
  type VisibleEntry,
} from './cn-journey-cases';
import cases from './fixtures/cn-user-journeys.json';

// Query the public search API and read the results through the projection that
// the dialog and the results page share. Two sets of journeys are checked:
//
// 1. Fixed journeys from fixtures/cn-user-journeys.json: known regressions.
// 2. Held-out journeys derived from the exported records of this build. They
//    follow the published content, and their expected destination, title,
//    platform and version are the fields of the raw records (see
//    cn-journey-cases.ts).
const { values } = parseArgs({
  options: {
    origin: { type: 'string' },
    // The records that the searched index was built from.
    records: { type: 'string' },
    // Only for a deployed site whose records are not available.
    'fixtures-only': { type: 'boolean', default: false },
  },
  strict: true,
});
assert.ok(values.origin, 'Pass the Chinese search origin with --origin');
assert.ok(
  values.records || values['fixtures-only'],
  'Pass --records=<cn-records.json> to derive held-out journeys, or --fixtures-only',
);
const base = new URL('/api/search', values.origin);
let failures = 0;

type Query = { q: string; product?: string; platform?: string; type?: string };

async function search(query: Query) {
  const url = new URL(base);
  for (const [name, value] of Object.entries(query))
    if (value) url.searchParams.set(name, value);
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, `Search HTTP ${response.status} for ${query.q}`);
  return (await response.json()) as CnSearchPageResponse;
}

// What a reader sees for each result, in display order: destination, title,
// platform, version and the context labels next to the title.
async function visibleEntries(query: Query) {
  const { groups, totalHits } = await search(query);
  const order = getCnSearchResponseFamilyOrder(groups, query.q, query.platform);
  const entries = order
    .flatMap((family) =>
      getCnSearchResultEntries(
        groups.filter((group) => getCnSearchFamily(group) === family),
        query.q,
        query.platform,
      ),
    )
    .map(({ hit, group, otherSections }): VisibleEntry => {
      const version = hit.version ?? group.version;
      return {
        url: toCnPublicSearchUrl(hit.url),
        title: hit.highlights.sectionTitle.map((part) => part.text).join(''),
        platform: hit.platform,
        version,
        labels: getCnSearchHitLabels(hit.url, hit.platform, version),
        sections: otherSections.map((other) => toCnPublicSearchUrl(other.url)),
      };
    });
  return { entries, totalHits, groups };
}

for (const { path, fragment, ...query } of cases) {
  const { entries, groups } = await visibleEntries(query);
  const first = entries[0];
  const paths = Array.isArray(path) ? path : [path];
  const expected = paths.map((url) => (fragment ? `${url}#${fragment}` : url));
  const urls = entries.map(({ url }) =>
    fragment || Array.isArray(path) ? url : url.split('#')[0],
  );
  const expectedFamily = getCnSearchFamily({
    pageUrl: paths[0],
    docType: 'docs',
  });
  const ok =
    Boolean(groups[0]) &&
    getCnSearchFamily(groups[0]) === expectedFamily &&
    matchesFirstPageDestinations(urls, expected);
  if (!ok) failures++;
  console.log(
    JSON.stringify({
      query,
      expected,
      first: first?.url ?? null,
      ok,
    }),
  );
}
console.log(
  `${cases.length} fixed Chinese search journeys checked, ${failures} failed`,
);

for (const q of ['-5', '"-5"', '-987654321']) {
  const { totalHits, groups } = await search({ q });
  const hits = groups.flatMap((group) => group.sections);
  const ok =
    q === '-987654321'
      ? totalHits === 0
      : hits.length > 0 &&
        hits.every((hit) =>
          hit.highlights.content.some(
            (part) => part.highlighted && part.text === '-5',
          ),
        );
  if (!ok) failures++;
  console.log(JSON.stringify({ q, totalHits, signedCodeCheck: ok }));
}

if (values.records) {
  const records: (JourneyRecord & {
    content: string;
    docType: 'docs' | 'openapi';
  })[] = JSON.parse(await readFile(values.records, 'utf8'));
  // Enumerate published numeric tokens independently of how the index classifies
  // a definition. Markdown code blocks are examples, not source expectations.
  const parser = unified().use(remarkParse);
  for (const record of records.filter((row) => row.docType === 'openapi')) {
    assert.ok(
      record.openApiOperations?.length,
      `OpenAPI page has no published operation: ${record.url}`,
    );
  }
  const signedByFamily = new Map<string, Set<string>>();
  for (const record of records) {
    if (!/-\d/.test(record.content)) continue;
    const family = getCnSearchFamily({
      pageUrl: record.url,
      docType: record.docType,
    });
    const numbers = signedByFamily.get(family) ?? new Set<string>();
    visit(parser.parse(record.content), ['text', 'inlineCode'], (node) => {
      if (node.type !== 'text' && node.type !== 'inlineCode') return;
      for (const m of node.value.matchAll(
        /(?:^|[\s|（(])(-\d+)(?=$|[\s|:：）)])/g,
      ))
        numbers.add(m[1]);
    });
    signedByFamily.set(family, numbers);
  }
  let signedChecks = 0;
  for (const [type, numbers] of signedByFamily) {
    for (const q of numbers) {
      const { groups } = await search({ q, type });
      const first = groups[0]?.sections[0];
      if (
        !first?.highlights.content.some(
          (part) => part.highlighted && part.text === q,
        )
      ) {
        failures++;
        console.error('Missing exact signed result', {
          q,
          type,
          url: first?.url,
        });
      }
      signedChecks++;
    }
  }
  assert.ok(signedChecks > 0, 'No published signed values to check');
  console.log(
    `Checked ${signedChecks} distinct published signed values across search categories`,
  );
  const derived = deriveCnJourneyCases(records, {
    // Releases that an earlier one-sided rule lost: a heading without the
    // "v" prefix and a dated release.
    pinnedReleases: ['4.4.151', '2026.11.13'],
    isPlatform: isCnSearchPlatform,
  });
  // A release heading can rank first even if the service lost every API
  // reference to that version. Probe both spellings in the API category.
  const versions = new Set(
    [...cases, ...derived.map(({ query }) => query)]
      .map(({ q }) => normalizeCnReleaseVersion(q))
      .filter((v) => v !== undefined),
  );
  const mentioned = new Set<string>();
  for (const record of records) {
    if (
      getCnSearchFamily({ pageUrl: record.url, docType: record.docType }) !==
        'api' ||
      !/v?\d+\.\d+/i.test(record.content)
    )
      continue;
    visit(
      parser.parse(record.content),
      ['text', 'code', 'inlineCode'],
      (node) => {
        if (
          node.type !== 'text' &&
          node.type !== 'code' &&
          node.type !== 'inlineCode'
        )
          return;
        for (const word of node.value.split(/[\s，。；："'()（）`]+/u)) {
          const version = normalizeCnReleaseVersion(word);
          if (version && versions.has(version)) mentioned.add(version);
        }
      },
    );
  }
  for (const version of mentioned) {
    for (const q of [version, 'v' + version]) {
      const { groups } = await search({ q, type: 'api' });
      const first = groups[0]?.sections[0];
      if (
        !first?.highlights.content.some(
          (part) =>
            part.highlighted &&
            normalizeCnReleaseVersion(part.text) === version,
        )
      ) {
        failures++;
        console.error('Missing visible API version reference', {
          q,
          url: first?.url,
        });
      }
    }
  }
  console.log(
    `Checked API body references in both spellings for ${mentioned.size} tested releases`,
  );
  const kinds: JourneyCase['kind'][] = [
    'release',
    'outline',
    'overload',
    'member',
    'subsection',
    // Needs openApiOperations and openApiFields on the exported REST records.
    'rest-operation',
    'rest-field',
  ];
  for (const kind of kinds)
    assert.ok(
      derived.some((journey) => journey.kind === kind),
      `The records produced no ${kind} journey; the gate would check nothing`,
    );
  let derivedFailures = 0;
  for (const journey of derived) {
    const { entries, groups } = await visibleEntries(journey.query);
    const problems = checkJourneyCase(journey, entries);
    if (
      journey.kind === 'phrase' &&
      (!groups[0] || getCnSearchFamily(groups[0]) !== 'docs')
    )
      problems.push(
        'The search service placed an inferred API name before the literal guide heading',
      );
    for (const q of journey.sameAs ?? []) {
      const other = (await visibleEntries({ ...journey.query, q })).entries[0];
      if (other?.url !== entries[0]?.url || other?.title !== entries[0]?.title)
        problems.push(
          `"${q}" opens ${other?.url ?? 'nothing'}, "${journey.query.q}" opens ${entries[0]?.url ?? 'nothing'}`,
        );
    }
    if (problems.length) derivedFailures++;
    console.log(
      JSON.stringify({
        kind: journey.kind,
        query: journey.query,
        ok: problems.length === 0,
        ...(problems.length
          ? { problems, first: entries[0] ?? null }
          : { first: entries[0]?.url }),
      }),
    );
  }
  // A release that nothing publishes must not be turned into unrelated hits.
  for (const q of ['987.654.321', 'v987.654.321']) {
    const { totalHits } = await search({ q });
    if (totalHits !== 0) derivedFailures++;
    console.log(
      JSON.stringify({ q, totalHits, unpublishedRelease: totalHits === 0 }),
    );
  }
  failures += derivedFailures;
  console.log(
    `${derived.length} held-out Chinese search journeys derived from the records, ${derivedFailures} failed`,
  );
}
if (failures) process.exitCode = 1;
