import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { normalizeCnProduct } from '../../src/lib/search/cn-products';
import { getCnSearchFamily } from '../../src/lib/search/cn-search-family';
import {
  resolveCnSearchQuery,
  resolveCnSearchTask,
} from '../../src/lib/search/cn-search-intent';
import {
  type CnSearchPageResponse,
  mergeSearchPageGroups,
} from '../../src/lib/search/cn-search-page';
import {
  getCnSearchPlatformCategoryProducts,
  getCnSearchPlatformFilterValues,
} from '../../src/lib/search/cn-search-platforms';
import { getCnSearchResultEntries } from '../../src/lib/search/cn-search-presentation';
import {
  getCnSearchLanguageTerms,
  getCnSearchNavigationLanguage,
} from '../../src/lib/search/cn-search-terms';
import { toCnPublicSearchUrl } from '../../src/lib/search/cn-search-urls.mjs';
import type { SearchHit } from '../../src/lib/search/meilisearch-client';
import { parseSearchPageState } from '../../src/lib/search/search-page-state';

export type ReplayCase = {
  id: string;
  params: Record<string, string | number> & { q: string; type: string };
  targets: string[];
  origin?: string;
  forbiddenPrefixes?: string[];
  forbiddenMatch?: string;
  forbiddenText?: string[];
  requiredHash?: string;
};
export type ReplayResponse = {
  url: string;
  status: number;
  data: CnSearchPageResponse;
};
type Violation = { kind: string; url: string; expected?: string };
const normalizedUrl = (url: string) =>
  toCnPublicSearchUrl(url).replace(/\/react-native(?=\/|#|$)/g, '/rn');
function matches(hit: SearchHit, c: ReplayCase) {
  const page = normalizedUrl(hit.url.split('#')[0]);
  const canonical = normalizedUrl(hit.canonicalUrl ?? page);
  return c.targets.some((target) => {
    const t = normalizedUrl(target);
    if (t.includes('#')) {
      if (normalizedUrl(hit.url) === t) return true;
      const [targetPage, targetHash] = t.split('#');
      // A new locator may replace a legacy URL, but its PRIMARY click must
      // identify the same frozen field path and scope on the same page.
      const field = hit.openapiField;
      return (
        page === targetPage &&
        !!field &&
        hit.url.split('#')[1] === field.anchor &&
        targetHash.startsWith('request.body.') &&
        /^request[-.]body(?:\.|$)/.test(field.scope) &&
        field.path === targetHash.slice('request.body.'.length)
      );
    }
    return (
      (t.endsWith('/') && page.startsWith(t)) ||
      page === t ||
      (c.origin === 'observed-keyword'
        ? canonical === t
        : page.startsWith(`${t}/`))
    );
  });
}

export function summarizeReplay(c: ReplayCase, responses: ReplayResponse[]) {
  if (!responses.length) throw new Error(`Missing responses: ${c.id}`);
  // These are the same two public functions used by DocsSearchPage and SearchResultList.
  const groups = mergeSearchPageGroups(responses.map((r) => r.data.groups));
  const state = parseSearchPageState(c.params);
  const platform = state.platform;
  const entries = getCnSearchResultEntries(groups, state.q, platform);
  const hits = responses.flatMap((r) =>
    r.data.groups.flatMap((g) => g.sections),
  );
  const matched = hits
    .filter((hit) => matches(hit, c))
    .map((hit) => {
      const card = entries.findIndex((e) =>
        [e.hit, ...e.otherSections].some((s) => s.url === hit.url),
      );
      return {
        url: hit.url,
        pageRank: card < 0 ? null : card + 1,
        sectionRank: hit.resultRank,
        product: hit.product,
        products: hit.products,
        platform: hit.platform,
        docType: hit.docType,
        title: hit.sectionTitle,
      };
    });
  const firstCard = entries.findIndex((e) => matches(e.hit, c));
  const violations: Violation[] = [];
  const intent = resolveCnSearchQuery(state.q, platform, state.type);
  const task = resolveCnSearchTask(intent.query, state.product);
  const categoryProducts = intent.platform
    ? getCnSearchPlatformCategoryProducts(intent.platform)
    : undefined;
  const strictPlatform =
    !!categoryProducts ||
    getCnSearchLanguageTerms(c.params.q).length > 0 ||
    (!!intent.platform && /^sdk$/i.test(task.query));
  const platformValues = intent.platform
    ? getCnSearchPlatformFilterValues(intent.platform)
    : [];
  for (const hit of hits) {
    const url = toCnPublicSearchUrl(hit.url);
    const products = (
      hit.products?.length ? hit.products : [hit.product ?? '']
    ).map(normalizeCnProduct);
    if (
      c.forbiddenPrefixes?.some((prefix) =>
        url.startsWith(toCnPublicSearchUrl(prefix)),
      )
    )
      violations.push({ kind: 'forbidden-route', url });
    if (task.product && !products.includes(normalizeCnProduct(task.product)))
      violations.push({ kind: 'product', url, expected: task.product });
    if (intent.platform) {
      const exact = hit.platform?.some((p) => platformValues.includes(p));
      const category = categoryProducts?.some((p) => products.includes(p));
      const shared = !strictPlatform && !hit.platform?.length;
      const language =
        intent.platform === 'csharp' &&
        getCnSearchNavigationLanguage(c.params.q) === 'csharp' &&
        hit.languageEntryTerms?.includes('csharp');
      if (!exact && !category && !shared && !language)
        violations.push({ kind: 'platform', url, expected: intent.platform });
    }
    if (
      state.type !== 'all' &&
      getCnSearchFamily({ pageUrl: url, docType: hit.docType }) !== state.type
    ) {
      violations.push({ kind: 'family', url });
    }
    if (
      c.forbiddenMatch &&
      hit.sectionTitle.toLowerCase().includes(c.forbiddenMatch.toLowerCase())
    )
      violations.push({ kind: 'forbidden-symbol', url });
    const text = [
      hit.sectionTitle,
      hit.content,
      hit.snippet,
      ...(hit.headingPath ?? []),
    ].join('\n');
    for (const forbidden of c.forbiddenText ?? [])
      if (text.includes(forbidden))
        violations.push({ kind: 'forbidden-text', url, expected: forbidden });
  }
  const primary = firstCard < 0 ? undefined : entries[firstCard].hit;
  if (
    c.requiredHash &&
    primary &&
    !decodeURIComponent(primary.url.split('#')[1] ?? '').includes(
      c.requiredHash,
    )
  ) {
    violations.push({
      kind: 'required-hash',
      url: primary.url,
      expected: c.requiredHash,
    });
  }
  const rank = firstCard < 0 ? null : firstCard + 1;
  return {
    status: 'ok',
    id: c.id,
    params: c.params,
    expected: c.targets,
    totalHits: responses[0].data.totalHits,
    indexRevision: responses[0].data.indexRevision,
    matched,
    rank,
    top: entries.slice(0, 5).map((e) => ({
      pageUrl: e.group.pageUrl,
      sections: [e.hit, ...e.otherSections].map((s) => ({
        url: s.url,
        title: s.sectionTitle,
        rank: s.resultRank,
        product: s.product,
        products: s.products,
        platform: s.platform,
      })),
    })),
    violations,
    guardsPassed: violations.length === 0,
    targetFound: !c.targets.length || rank !== null,
    // The public service clamps totalPages to 500; equality is already a bounded window.
    truncated: responses.at(-1)!.data.totalPages >= 500,
    observedPages: responses.length,
    allReturnedUrls: [...new Set(hits.map((s) => s.url))],
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      origin: { type: 'string' },
      label: { type: 'string' },
      out: { type: 'string', default: '.agent/artifacts/search-rca-20261208' },
      cases: {
        type: 'string',
        default: 'scripts/search/fixtures/cn-rca-queries-20261208.json',
      },
    },
    strict: true,
  });
  if (!values.origin || !values.label)
    throw new Error('--origin and --label are required');
  const fixture = await readFile(values.cases!, 'utf8');
  const cases = (JSON.parse(fixture) as { cases: ReplayCase[] }).cases;
  const root = resolve(values.out!);
  const rawRoot = resolve(root, values.label);
  await mkdir(rawRoot, { recursive: true });
  const results = [];
  for (const c of cases) {
    const responses: ReplayResponse[] = [];
    for (let page = 1; page <= 500; page++) {
      const params = new URLSearchParams(
        Object.entries({ ...c.params, page }).map(([k, v]) => [k, String(v)]),
      );
      const url = `${values.origin.replace(/\/$/, '')}/api/search?${params}`;
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`${c.id}: HTTP ${response.status}`);
      const data = (await response.json()) as CnSearchPageResponse;
      responses.push({ url, status: response.status, data });
      if (page >= data.totalPages) break;
    }
    // Presentation functions clone groups; raw wire pages stay unchanged.
    const summary = summarizeReplay(c, responses);
    await writeFile(
      resolve(rawRoot, `${c.id}.json`),
      JSON.stringify(responses),
    );
    results.push(summary);
    console.log(
      c.id,
      summary.rank,
      summary.totalHits,
      summary.violations.length,
    );
  }
  await writeFile(
    resolve(root, `${values.label}.json`),
    JSON.stringify(
      {
        base: values.origin,
        generatedAt: new Date().toISOString(),
        querySHA256: createHash('sha256').update(fixture).digest('hex'),
        results,
      },
      null,
      2,
    ),
  );
}
if (import.meta.main) await main();
