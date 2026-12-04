import type { CheerioAPI } from 'cheerio';
import { canonicalizeApiSymbol } from '../../src/lib/search/api-query-identity';
import {
  compactSearchText,
  normalizeSearchPlatform,
  stripSearchMarks,
} from '../../src/lib/search/search-normalization';
import type { FederatedSearchResult } from '../../src/lib/search/search-result';

type Sample = {
  kind: string;
  declarationKind: 'class' | 'enum' | 'member' | 'method';
  name: string;
  owner: string;
  label?: string;
  query: string;
  page: string;
  fragment?: string;
};

// Inspect the rendered publication directly. Do not read bucket records or the
// exporter's candidate list: a missing member must remain an expectation.
export function publishedSdkExpectations(
  page: string,
  $: CheerioAPI,
): Sample[] {
  const samples: Sample[] = [];
  if (page.includes('/Classes/')) {
    const owner = page.slice(page.lastIndexOf('/') + 1, -'.html'.length);
    for (const el of $('a[name^="//api/name/"]').toArray()) {
      const fragment = $(el).attr('name');
      if (fragment) {
        const name = fragment.slice('//api/name/'.length);
        const declaration = $(el)
          .closest('.section-method')
          .find('.method-declaration code')
          .first()
          .text()
          .trim();
        samples.push({
          kind: 'AppleDoc member',
          declarationKind: declaration.startsWith('@property')
            ? 'member'
            : 'method',
          name,
          owner,
          query: owner + '::' + name,
          page,
          fragment,
        });
      }
    }
    return samples;
  }
  const topic = $('main article').first();
  const owner = topic.find('h1').first().text().trim();
  if (!owner) return samples;
  samples.push({
    kind: 'type',
    declarationKind: page.includes('/enum_') ? 'enum' : 'class',
    name: owner,
    owner,
    query: owner,
    page,
    fragment: '',
  });
  for (const el of topic.find('article[id]').toArray()) {
    const label = $(el).children('h2').first().text().trim();
    const name = label.replace(/ \[\d+\/\d+\]$/u, '');
    if (/^[A-Za-z_]\w*$/u.test(name))
      samples.push({
        kind: 'method',
        declarationKind: 'method',
        name,
        owner,
        label,
        query: owner + '::' + name + '()',
        page,
        fragment: $(el).attr('id'),
      });
  }
  for (const el of topic.find('dt.pt').toArray()) {
    if (
      $(el).closest('article').get(0) !== topic.get(0) ||
      !$(el).closest('section').attr('id')?.endsWith('__parameters')
    )
      continue;
    const name = $(el).text().trim();
    if (!/^[A-Za-z_]\w*$/u.test(name)) continue;
    const fragment = $(el).attr('id') ?? $(el).find('[id]').first().attr('id');
    samples.push({
      kind: page.includes('/enum_') ? 'enum value' : 'field',
      declarationKind: 'member',
      name,
      owner,
      query: /^[A-Za-z_]\w*$/u.test(owner) ? owner + '::' + name : name,
      page,
      fragment,
    });
  }
  return samples;
}

function targets(raw: string, sample: Sample) {
  const url = new URL(raw, 'https://docs.agora.io');
  if (url.origin !== 'https://api-ref.agora.io' || url.pathname !== sample.page)
    return false;
  if (sample.fragment !== undefined)
    return url.hash.slice(1) === sample.fragment;
  return (
    url.hash.startsWith('#:~:text=') &&
    decodeURIComponent(url.hash.slice('#:~:text='.length).split(',-')[0]) ===
      sample.name
  );
}

// Match every displayed attribute to the same declaration that supplied the URL.
// Preserve the published overload label in both the visible title and the key.
function displaysDeclaration(
  result: Partial<FederatedSearchResult> & { content?: string },
  source: Sample,
) {
  if (
    !result.url ||
    !targets(result.url, source) ||
    result.recordKind !== 'sdk-symbol'
  )
    return false;
  const title = stripSearchMarks(result.title ?? result.content ?? '').trim();
  const label = source.label ?? source.name;
  if (title !== label && title !== source.owner + ' › ' + label) return false;
  const product = source.page.split('/')[2];
  const owner = canonicalizeApiSymbol(source.owner);
  const identity =
    source.kind === 'type'
      ? [product, owner, source.declarationKind]
      : [product, owner, compactSearchText(label), source.declarationKind];
  return result.canonicalKey === identity.join('|');
}

type QueryProbe = {
  query: string;
  platform?: string;
  expected: Sample[];
  ordinary?: boolean;
};

function queryProbes(samples: Sample[]) {
  const names = new Map<string, Sample[]>();
  const sorted = [...samples].sort(
    (a, b) =>
      a.name.localeCompare(b.name, 'en') ||
      a.kind.localeCompare(b.kind, 'en') ||
      a.page.localeCompare(b.page, 'en') ||
      (a.fragment ?? '').localeCompare(b.fragment ?? '', 'en'),
  );
  for (const source of sorted) {
    const key = source.name.toLowerCase();
    const group = names.get(key) ?? [];
    group.push(source);
    names.set(key, group);
  }
  const groups = [...names.values()].sort((a, b) =>
    a[0].name.localeCompare(b[0].name, 'en'),
  );
  const methods = groups.filter(
    (group) =>
      group.every((s) => s.name === group[0].name) &&
      group.some((s) => s.kind === 'method') &&
      /^[a-z]\w*[a-z][A-Z]\w*$/u.test(group[0].name),
  );
  const identifiers = groups.filter(
    (group) =>
      group.some((s) => s.kind === 'type' || s.kind === 'enum value') &&
      /[a-z][A-Z]|^[A-Z]+_[A-Z]/u.test(group[0].name),
  );
  const ordinary = groups.filter(
    (group) =>
      group.every(
        (s) =>
          s.name === group[0].name && ['field', 'enum value'].includes(s.kind),
      ) && /^[a-z]{3,}$/u.test(group[0].name),
  );
  // Fixed quantiles sample the shape of the published vocabulary. One new
  // publication automatically changes the queries, with a bounded hosted cost.
  function choose(rows: Sample[][], variant: (row: Sample[]) => QueryProbe) {
    if (rows.length < 4)
      throw new Error(
        'Insufficient published declarations for the SDK query-form sample.',
      );
    return [1, 3, 5, 7].map((eighth) =>
      variant(rows[Math.floor((rows.length * eighth) / 8)]),
    );
  }
  return [
    ...choose(identifiers, (expected) => ({
      query: expected[0].name,
      expected,
    })),
    ...choose(methods, (expected) => ({
      query: expected[0].name.toLowerCase(),
      expected,
    })),
    ...choose(methods, (expected) => ({
      query: expected[0].name + '()',
      expected,
    })),
    ...choose(methods, (group) => {
      const method = group.find((row) => row.kind === 'method')!;
      const platform = normalizeSearchPlatform(method.page.split('/')[3]);
      return {
        query: method.name.replace(/([a-z\d])([A-Z])/gu, '$1 $2'),
        platform,
        expected: group.filter(
          (row) => normalizeSearchPlatform(row.page.split('/')[3]) === platform,
        ),
      };
    }),
    ...choose(ordinary, (row) => ({
      query: row[0].name,
      expected: [],
      ordinary: true,
    })),
  ];
}

async function checkQueryForms(samples: Sample[], hosted: boolean) {
  const { publishedEnglishSdkHits } = await import(
    '../../src/lib/search/english-sdk-destinations'
  );
  const { createAlgoliaDocsClient } = await import(
    '../../src/lib/search/algolia-client'
  );
  const appId = process.env.VITE_ALGOLIA_APP_ID,
    searchApiKey = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
  if (hosted && (!appId || !searchApiKey))
    throw new Error(
      'Missing read credentials for the English SDK query-form replay.',
    );
  const probes = queryProbes(samples);
  let passed = 0,
    hostedPassed = 0;
  for (const { query, platform, expected, ordinary } of probes) {
    const hits = await publishedEnglishSdkHits(query, platform);
    if (
      ordinary
        ? !hits.length
        : hits.some((hit) => expected.some((row) => targets(hit.url, row)))
    )
      passed++;
    else
      console.error(
        'Publication query-form mismatch:',
        query,
        platform,
        hits[0]?.url,
      );
    if (hosted && appId && searchApiKey) {
      const client = createAlgoliaDocsClient({
        appId,
        searchApiKey,
        indexName: process.env.VITE_ALGOLIA_INDEX_NAME || 'docs_portal_en',
        apiReferenceIndexName:
          process.env.VITE_ALGOLIA_API_REFERENCE_INDEX_NAME ||
          'agora_APIRefSearch',
        platform,
        locale: 'en',
        rankingV2: true,
      });
      const results = await client.search(query);
      const status = client.getLastStatus();
      const first:
        | (Partial<FederatedSearchResult> & { content?: string })
        | undefined = results[0];
      const correct = ordinary
        ? !status.publishedSdkMatches
        : first && expected.some((row) => displaysDeclaration(first, row));
      if (status.docs === 'success' && status.api === 'success' && correct)
        hostedPassed++;
      else
        console.error('Hosted SDK query-form mismatch:', query, platform, {
          url: first?.url,
          title: first?.title ?? first?.content,
          kind: first?.recordKind,
          canonicalKey: first?.canonicalKey,
        });
    }
  }
  console.log(
    `English SDK query forms: ${passed}/${probes.length} publication lookups passed.`,
  );
  if (hosted)
    console.log(
      `English SDK query forms: ${hostedPassed}/${probes.length} hosted searches passed.`,
    );
  if (passed !== probes.length || (hosted && hostedPassed !== probes.length))
    throw new Error('English SDK query-form replay failed.');
}

export async function checkPublishedSdkSample(samples: Sample[]) {
  const { publishedEnglishSdkHits } = await import(
    '../../src/lib/search/english-sdk-destinations'
  );
  const kinds = new Map<string, Sample[]>();
  let malformed = 0;
  for (const sample of samples) {
    if (!/^[A-Za-z_]\w*(?:(?::[A-Za-z_]\w*)*:)?$/u.test(sample.name)) {
      malformed++;
      console.warn(
        'Published SDK heading is not an identifier:',
        sample.page,
        sample.name,
      );
      continue;
    }
    const group = kinds.get(sample.kind) ?? [];
    group.push(sample);
    kinds.set(sample.kind, group);
  }
  if (malformed)
    console.warn(
      `Excluded ${malformed} malformed published declarations from SDK identifier matching.`,
    );
  let failures = 0;
  for (const [kind, group] of kinds) {
    group.sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'en') ||
        a.page.localeCompare(b.page, 'en') ||
        (a.fragment ?? '').localeCompare(b.fragment ?? '', 'en'),
    );
    let total = 0,
      passed = 0;
    for (let i = 0; i < group.length; i += 17) {
      const sample = group[i];
      const platform = normalizeSearchPlatform(sample.page.split('/')[3]);
      const found = await publishedEnglishSdkHits(sample.query, platform, {
        field: 'tab',
        value: 'api-reference',
      });
      const match = found.some((hit) => targets(hit.url, sample));
      total++;
      if (match) passed++;
      else if (++failures <= 20)
        console.error(
          'Missing published SDK destination:',
          sample.query,
          sample.page,
          sample.fragment,
        );
    }
    console.log(
      `English SDK ${kind}: ${passed}/${total} sampled published destinations match.`,
    );
  }
  await checkQueryForms(
    [...kinds.values()].flat(),
    process.argv.includes('--hosted-sample'),
  );
  if (failures)
    throw new Error(
      `${failures} sampled English SDK destinations did not match the published definition.`,
    );
}
