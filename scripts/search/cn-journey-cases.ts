import {
  joinCnApiSymbolWords,
  normalizeCnApiSymbol,
} from '../../src/lib/search/cn-api-symbol';
import { toCnPublicSearchUrl } from '../../src/lib/search/cn-search-urls.mjs';

// Held-out search journeys taken from the exported records of one build. The
// expected destination, title, platform and version are the fields of the
// published record. Nothing here imports query, index-field or ranking code.

// For definitions shared by multiple SDKs, either can lead and all must be visible.
export function matchesFirstPageDestinations(
  urls: readonly string[],
  expected: readonly string[],
) {
  return (
    expected.includes(urls[0]) && expected.every((url) => urls.includes(url))
  );
}

export type JourneyRecord = {
  url: string;
  pageTitle: string;
  sectionTitle: string;
  headingPath: string[];
  product?: string;
  platform?: string[];
  version?: string;
  docType?: string;
  // REST declarations of an OpenAPI page. anchor is the raw element id.
  openApiOperations?: { operationId?: string; method: string; path: string }[];
  openApiFields?: { path: string; anchor: string; description?: string }[];
};
export type JourneyTarget = Pick<
  JourneyRecord,
  'url' | 'platform' | 'version'
> & { title: string };
export type JourneyCase = {
  kind:
    | 'release'
    | 'outline'
    | 'overload'
    | 'member'
    | 'subsection'
    | 'phrase'
    | 'rest-operation'
    | 'rest-field';
  query: { q: string; product?: string; platform?: string; type?: string };
  // release, member, phrase: the first visible result is one of these sections.
  // outline, overload: every one of these sections is visible on page one.
  // rest-*: both. An operation opens the page entry; a field opens its anchor.
  // subsection: sections of the owner method. Each visible one is shown as
  // "owner · title" or inside the entry of the owner or of another subsection.
  targets: JourneyTarget[];
  owner?: JourneyTarget;
  // Other spellings that must open the same first destination.
  sameAs?: string[];
};
// sections: the other sections that the entry shows inside it.
export type VisibleEntry = JourneyTarget & {
  labels: string[];
  sections?: string[];
};

const leadingNumbers = /^\s*v?(\d+(?:\.\d+)+(?:-[a-z\d]+(?:\.[a-z\d]+)*)?)/i;
const overload = /^([A-Za-z_]\w*) \[\d+\/\d+\]$/;
// An Objective-C method with two or more arguments, as RTC and AppleDoc
// publish it: "setClientRole:options:", "– initWithUUID:roomToken:uid:".
const selector = /^(?:[-–+] )?(?:[A-Za-z_]\w*:){2,}$/;
const page = (record: JourneyRecord) =>
  toCnPublicSearchUrl(record.url).split('#')[0];
// Release histories are published on release routes: .../release-notes,
// .../release-notes-wb/android, .../extensions/web/release.
const isReleaseRoute = (record: JourneyRecord) =>
  /\/release(?:-[^/]*)?(?:\/|$)/.test(page(record));
const label = (record: JourneyRecord) =>
  record.sectionTitle.match(leadingNumbers)?.[1].toLowerCase();
const target = (record: JourneyRecord): JourneyTarget => ({
  url: toCnPublicSearchUrl(record.url),
  title: record.sectionTitle,
  ...(record.platform?.length ? { platform: record.platform } : {}),
  ...(record.version ? { version: record.version } : {}),
});
// Evenly spaced over a sorted list: stable for one build, and not chosen by hand.
const spread = <T>(items: T[], count: number) =>
  items.filter(
    (_, index) =>
      Math.floor((index * count) / items.length) !==
      Math.floor(((index - 1) * count) / items.length),
  );
function groupBy<T>(items: T[], key: (item: T) => string | undefined) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = key(item);
    if (name === undefined) continue;
    const group = groups.get(name);
    if (group) group.push(item);
    else groups.set(name, [item]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

export function deriveCnJourneyCases(
  records: JourneyRecord[],
  options: {
    pinnedReleases?: string[];
    isPlatform?: (platform: string) => boolean;
  } = {},
): JourneyCase[] {
  const isPlatform = options.isPlatform ?? (() => true);
  const numbered = records.filter(label);

  // Either spelling of a release opens a heading that publishes it for the
  // same product, and the heading keeps its published spelling.
  const releases = groupBy(numbered.filter(isReleaseRoute), (record) =>
    JSON.stringify([label(record), record.product]),
  );
  const pinned = (options.pinnedReleases ?? []).map((wanted) => {
    const found = releases.find(([key]) => JSON.parse(key)[0] === wanted);
    if (!found) throw new Error(`No published release heading for ${wanted}`);
    return found;
  });
  const releaseCases = [
    ...pinned,
    ...spread(
      releases.filter((release) => !pinned.includes(release)),
      6,
    ),
  ].map(([key, group]): JourneyCase => {
    const [q, product] = JSON.parse(key);
    return {
      kind: 'release',
      query: { q, ...(product ? { product } : {}) },
      sameAs: [`v${q}`],
      targets: group.map(target),
    };
  });

  // A numbered heading outside the release routes is an outline. Its number
  // must still find it: reading the number as a release must not hide it.
  const released = new Set(numbered.filter(isReleaseRoute).map(label));
  const outlineCases = spread(
    numbered.filter(
      (record) =>
        !isReleaseRoute(record) &&
        !released.has(label(record)) &&
        (record.platform ?? []).length <= 1 &&
        (record.platform ?? []).every(isPlatform),
    ),
    3,
  ).map(
    (record): JourneyCase => ({
      kind: 'outline',
      query: {
        q: label(record) ?? '',
        ...(record.product ? { product: record.product } : {}),
        ...(record.platform?.[0] ? { platform: record.platform[0] } : {}),
      },
      targets: [target(record)],
    }),
  );

  const apiRecords = records.filter(
    (record) =>
      /^\/api-reference\//.test(page(record)) &&
      record.product &&
      record.platform?.length === 1 &&
      isPlatform(record.platform[0]),
  );
  // API names that one product and platform publish on one page only.
  const names = groupBy(
    apiRecords.filter(
      (record) => !page(record).startsWith('/api-reference/api-ref/'),
    ),
    (record) =>
      JSON.stringify([
        record.product,
        record.platform?.[0],
        (
          record.sectionTitle.match(overload)?.[1] ?? record.sectionTitle
        ).toLowerCase(),
      ]),
  ).filter(
    ([, group]) =>
      group.every((record) => record.url.includes('#')) &&
      new Set(group.map(page)).size === 1,
  );
  const apiCase = (
    kind: 'overload' | 'member',
    group: JourneyRecord[],
  ): JourneyCase => ({
    kind,
    query: {
      q: group[0].sectionTitle.replace(/ \[\d+\/\d+\]$/, ''),
      product: group[0].product,
      platform: group[0].platform?.[0],
      type: 'api',
    },
    targets: group.map(target),
  });
  // Several overloads on one page: each stays a separate visible result.
  const overloadCases = spread(
    names.filter(
      ([, group]) =>
        group.length >= 2 &&
        group.length <= 4 &&
        group.every((record) => overload.test(record.sectionTitle)),
    ),
    3,
  ).map(([, group]) => apiCase('overload', group));
  // One member per SDK reference, spread over products, platforms and versions.
  const memberCases = spread(
    groupBy(
      names.filter(
        ([, group]) =>
          group.length === 1 && /^[A-Za-z_]\w{5,}$/.test(group[0].sectionTitle),
      ),
      ([, group]) => page(group[0]).split('/').slice(0, 4).join('/'),
    ).map(([, members]) => members[Math.floor(members.length / 2)]),
    8,
  ).map(([, group]) => apiCase('member', group));

  // One multi-argument Objective-C method per SDK reference. A reader searches
  // the selector, and the sections under its heading keep the method name.
  const ownerKey = (record: JourneyRecord, path: string[]) =>
    JSON.stringify([page(record), record.product, record.platform, path]);
  const owners = new Map(
    apiRecords
      .filter((record) => selector.test(record.sectionTitle))
      .map((record) => [ownerKey(record, record.headingPath), record]),
  );
  const subsectionCases = groupBy(
    groupBy(apiRecords, (record) => {
      const parent = record.headingPath.at(-2) ?? '';
      return selector.test(parent) && !record.sectionTitle.includes(':')
        ? ownerKey(record, record.headingPath.slice(0, -1))
        : undefined;
    }).filter(([key]) => owners.has(key)),
    ([, group]) => page(group[0]).split('/').slice(0, 4).join('/'),
  ).map(([, methods]): JourneyCase => {
    const [key, group] = methods[Math.floor(methods.length / 2)];
    const owner = owners.get(key) as JourneyRecord;
    return {
      kind: 'subsection',
      query: {
        q: owner.sectionTitle.replace(/^[-–+] /, ''),
        product: owner.product,
        platform: owner.platform?.[0],
        type: 'api',
      },
      owner: target(owner),
      targets: group.map((record) => ({
        ...target(record),
        title: `${owner.sectionTitle} · ${record.sectionTitle}`,
      })),
    };
  });

  // A published guide heading and a member can differ only in word boundaries.
  // Check every such heading; its literal spelling must open one of its definitions.
  const memberNames = new Set(
    records
      .filter((record) => page(record).startsWith('/api-reference/'))
      .map((record) => normalizeCnApiSymbol(record.sectionTitle, record.url))
      .filter((name) => name !== undefined),
  );
  const phraseCases = groupBy(records, (record) => {
    const path = page(record);
    if (
      path.startsWith('/api-reference/') ||
      path.startsWith('/reference/faq/')
    )
      return;
    const joined = joinCnApiSymbolWords(record.sectionTitle);
    if (joined && memberNames.has(joined)) return record.sectionTitle;
  }).map(
    ([q, group]): JourneyCase => ({
      kind: 'phrase',
      query: { q },
      targets: group.map((record) => ({
        url: toCnPublicSearchUrl(record.url),
        title: record.sectionTitle,
      })),
    }),
  );

  // REST declarations of the OpenAPI pages. A spelling is checked only when
  // one exact spelling owns it, no SDK member of the product shares it, each
  // page declares it once and at most four pages declare it.
  const fold = (value: string) => value.toLowerCase().replace(/[^a-z\d]/g, '');
  const sdkNames = new Set(
    records
      .filter(
        (record) =>
          record.docType !== 'openapi' &&
          page(record).startsWith('/api-reference/'),
      )
      .map((record) =>
        JSON.stringify([
          record.product,
          fold(record.sectionTitle.replace(/ \[\d+\/\d+\]$/, '')),
        ]),
      ),
  );
  type Declared = { record: JourneyRecord; spelling: string; anchor?: string };
  const restRecords = records.filter(
    (record) => record.docType === 'openapi' && record.product,
  );
  const operations = restRecords.flatMap((record) =>
    (record.openApiOperations ?? []).map((op) => ({ record, op })),
  );
  const fields = restRecords.flatMap((record) =>
    (record.openApiFields ?? []).map((field) => ({ record, field })),
  );
  const restCases = (
    kind: 'rest-operation' | 'rest-field',
    declared: Declared[],
    query: (item: Declared) => JourneyCase['query'],
  ) => {
    const groups = groupBy(declared, (item) =>
      JSON.stringify([
        query(item).product,
        kind === 'rest-field' ? fold(item.spelling) : item.spelling,
      ]),
    );
    // Exercise every published operation. Sample field names that identify
    // a small group of unambiguous destinations in the first result page.
    const selected =
      kind === 'rest-operation'
        ? groups
        : spread(
            groups.filter(
              ([, group]) =>
                group.length <= 4 &&
                new Set(group.map(({ spelling }) => spelling)).size === 1 &&
                new Set(group.map(({ record }) => page(record))).size ===
                  group.length &&
                !sdkNames.has(
                  JSON.stringify([
                    group[0].record.product,
                    fold(group[0].spelling),
                  ]),
                ),
            ),
            6,
          );
    return selected.map(
      ([, group]): JourneyCase => ({
        kind,
        query: query(group[0]),
        targets: group.map(({ record, anchor }) => ({
          ...target(record),
          url: page(record) + (anchor ? `#${encodeURIComponent(anchor)}` : ''),
        })),
      }),
    );
  };
  const scoped = (q: string, record: JourneyRecord, platform?: string) => ({
    q,
    product: record.product,
    ...(platform ? { platform } : {}),
    type: 'api',
  });
  const leaf = (path: string) => path.slice(path.lastIndexOf('.') + 1);
  const restCaseList = [
    // A REST filter names an operationId; the result is the page entry.
    ...restCases(
      'rest-operation',
      operations.flatMap(({ record, op }) =>
        op.operationId ? [{ record, spelling: op.operationId }] : [],
      ),
      ({ record, spelling }) => scoped(spelling, record, 'restful'),
    ),
    // Method and path need no product: shared requests list every owner.
    ...restCases(
      'rest-operation',
      operations.map(({ record, op }) => ({
        record,
        spelling: `${op.method.toUpperCase()} ${op.path}`,
      })),
      ({ spelling }) => ({ q: spelling, type: 'api' }),
    ),
    // A qualified field path opens its own anchor.
    ...restCases(
      'rest-field',
      fields
        .filter(({ field }) => field.path.includes('.'))
        .map(({ record, field }) => ({
          record,
          spelling: field.path,
          anchor: field.anchor,
        })),
      ({ record, spelling }) => scoped(spelling, record),
    ),
    // A field name searched over all platforms opens each declaring anchor.
    ...restCases(
      'rest-field',
      fields
        .filter(({ field }) => /^[A-Za-z_]\w{5,}$/.test(leaf(field.path)))
        .map(({ record, field }) => ({
          record,
          spelling: leaf(field.path),
          anchor: field.anchor,
        })),
      ({ record, spelling }) => scoped(spelling, record),
    ),
  ];

  return [
    ...releaseCases,
    ...outlineCases,
    ...overloadCases,
    ...memberCases,
    ...subsectionCases,
    ...phraseCases,
    ...restCaseList,
  ];
}

/** Why a visible result does not show the published section; empty when it does. */
function describeMismatch(
  entry: VisibleEntry | undefined,
  expected: JourneyTarget,
): string[] {
  if (!entry) return [`no visible result for ${expected.url}`];
  const problems: string[] = [];
  // A subsection may be shown with its owning member in front of the title.
  if (
    entry.title !== expected.title &&
    !entry.title.endsWith(` · ${expected.title}`)
  )
    problems.push(`title "${entry.title}" is not "${expected.title}"`);
  for (const platform of expected.platform ?? [])
    if (!entry.platform?.includes(platform))
      problems.push(`platform ${platform} is missing`);
  if (expected.version && entry.version !== expected.version)
    problems.push(`version ${entry.version} is not ${expected.version}`);
  // A published numeric SDK version is part of the visible context.
  if (
    expected.version &&
    /^\d/.test(expected.version) &&
    !entry.labels.some((text) => text.includes(expected.version ?? ''))
  )
    problems.push(
      `labels ${JSON.stringify(entry.labels)} omit version ${expected.version}`,
    );
  return problems;
}

export function checkJourneyCase(
  journey: JourneyCase,
  entries: VisibleEntry[],
): string[] {
  if (
    journey.kind === 'release' ||
    journey.kind === 'member' ||
    journey.kind === 'phrase'
  ) {
    const first = entries[0];
    const expected = journey.targets.find(({ url }) => url === first?.url);
    return expected
      ? describeMismatch(first, expected)
      : [
          `first visible result ${first?.url ?? 'none'} is not a published destination such as ${journey.targets[0].url}`,
        ];
  }
  if (journey.kind === 'subsection') {
    const shown = journey.targets.flatMap((expected) => {
      const entry = entries.find(
        ({ url, sections }) =>
          url === expected.url || sections?.includes(expected.url),
      );
      return entry ? [{ entry, expected }] : [];
    });
    if (!shown.length)
      return [`no section of ${journey.owner?.url} is visible on page one`];
    return shown.flatMap(({ entry, expected }) => {
      const holder = [journey.owner, ...journey.targets].find(
        (item) => item?.url === entry.url,
      );
      return holder
        ? describeMismatch(entry, holder)
        : [`${expected.url} is shown inside "${entry.title}" (${entry.url})`];
    });
  }
  const lead =
    journey.kind.startsWith('rest-') &&
    !journey.targets.some(({ url }) => url === entries[0]?.url)
      ? [
          `first visible result ${entries[0]?.url ?? 'none'} is not a declaring destination such as ${journey.targets[0].url}`,
        ]
      : [];
  return lead.concat(
    journey.targets.flatMap((expected) => {
      const matches = entries.filter(({ url }) => url === expected.url);
      return matches.length > 1
        ? [`${expected.url} is visible ${matches.length} times`]
        : describeMismatch(matches[0], expected);
    }),
  );
}
